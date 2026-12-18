import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Env, Role, User } from './types';

export type AppEnv = { Bindings: Env; Variables: { user: User; csrf: string } };
export type Ctx = Context<AppEnv>;
const DAYS = 7;
const isLocal = (c: Ctx) => ['localhost', '127.0.0.1'].includes(new URL(c.req.url).hostname);
const sessionCookie = (c: Ctx) => (isLocal(c) ? 'nf_session' : '__Host-nf_session');

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export const sha256 = async (s: string) => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
export const now = () => new Date().toISOString();

export async function audit(c: Ctx, action: string, target = '', user: User = c.get('user')) {
  await c.env.DB.prepare('INSERT INTO audit_log (at, user_id, login, action, target) VALUES (?,?,?,?,?)').bind(now(), user.id, user.login, action, target).run();
}

export async function startSession(c: Ctx, u: User) {
  const token = randomToken(), db = c.env.DB;
  await db.batch([
    db.prepare(`INSERT INTO users (id, login, name, avatar, role, last_login_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET login=excluded.login, name=excluded.name, avatar=excluded.avatar, role=excluded.role, last_login_at=excluded.last_login_at`)
      .bind(u.id, u.login, u.name, u.avatar, u.role, now()),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    db.prepare('INSERT INTO sessions (token_hash, user_id, csrf, expires_at) VALUES (?,?,?,?)')
      .bind(await sha256(token), u.id, randomToken(), new Date(Date.now() + DAYS * 864e5).toISOString()),
  ]);
  setCookie(c, sessionCookie(c), token, { httpOnly: true, secure: !isLocal(c), sameSite: 'Lax', path: '/', maxAge: DAYS * 86400 });
}
export async function endSession(c: Ctx) {
  const t = getCookie(c, sessionCookie(c));
  if (t) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
  deleteCookie(c, sessionCookie(c), { path: '/', secure: !isLocal(c) });
}

/** Signed in, and for anything that changes data: same origin plus the session's CSRF token. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const t = getCookie(c, sessionCookie(c));
  const row = t && await c.env.DB.prepare(`SELECT u.id, u.login, u.name, u.avatar, u.role, s.csrf FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(await sha256(t), now()).first<User & { csrf: string }>();
  if (!row) return c.json({ error: 'signed_out' }, 401);
  if (!['GET', 'HEAD'].includes(c.req.method)) {
    if (c.req.header('Origin') !== new URL(c.req.url).origin || c.req.header('X-CSRF') !== row.csrf) return c.json({ error: 'csrf' }, 403);
  }
  const { csrf, ...user } = row;
  c.set('user', user); c.set('csrf', csrf);
  await next();
};
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get('user').role !== 'admin') return c.json({ error: 'admin_only' }, 403);
  await next();
};

/* ---------- GitHub sign-in ---------- */
const OAUTH = 'nf_oauth';
export async function githubLogin(c: Ctx) {
  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) return c.redirect('/?error=not_configured');
  const state = randomToken(), verifier = randomToken();
  setCookie(c, OAUTH, `${state}.${verifier}`, { httpOnly: true, secure: !isLocal(c), sameSite: 'Lax', path: '/api/auth', maxAge: 600 });
  const q = new URLSearchParams({
    client_id: c.env.GITHUB_CLIENT_ID, redirect_uri: new URL('/api/auth/callback', c.req.url).href, scope: 'read:org',
    state, code_challenge: await sha256(verifier), code_challenge_method: 'S256', allow_signup: 'false',
  });
  return c.redirect(`https://github.com/login/oauth/authorize?${q}`);
}

type GhUser = { id: number; login: string; name: string | null; avatar_url: string };
export async function githubCallback(c: Ctx) {
  const [state, verifier] = (getCookie(c, OAUTH) ?? '').split('.');
  deleteCookie(c, OAUTH, { path: '/api/auth' });
  const code = c.req.query('code');
  if (!state || !verifier || !code || c.req.query('state') !== state) return c.redirect('/?error=expired');
  const tr = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: c.env.GITHUB_CLIENT_ID, client_secret: c.env.GITHUB_CLIENT_SECRET, code, code_verifier: verifier }),
  });
  const token = tr.ok ? (await tr.json<{ access_token?: string }>()).access_token : undefined;
  if (!token) return c.redirect('/?error=github');
  const gh = (path: string) => fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'noosforge-site' },
  });
  const org = encodeURIComponent(c.env.GITHUB_ORG);
  const [ur, mr] = await Promise.all([gh('/user'), gh(`/user/memberships/orgs/${org}`)]);
  if (!ur.ok) return c.redirect('/?error=github');
  const u = await ur.json<GhUser>();
  const m = mr.ok ? await mr.json<{ state: string; role: string }>() : null;
  if (m?.state !== 'active') {
    await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
    return c.redirect('/?error=not_member');
  }
  const role: Role = m.role === 'admin' ? 'admin' : 'member';
  const user: User = { id: u.id, login: u.login, name: u.name ?? u.login, avatar: u.avatar_url, role };
  await startSession(c, user);
  await audit(c, 'login', '', user);
  // The GitHub token is used here and then dropped; it is never stored.
  if (role === 'admin') await syncMembers(c, gh, org);
  return c.redirect('/');
}

/** Copies the org's member list. New people start hidden; people who left are hidden and signed out. */
async function syncMembers(c: Ctx, gh: (p: string) => Promise<Response>, org: string) {
  const all: GhUser[] = [];
  for (let page = 1; page <= 10; page++) {
    const r = await gh(`/orgs/${org}/members?per_page=100&page=${page}`);
    if (!r.ok) return; // a partial list must not remove anyone
    const list = await r.json<GhUser[]>();
    all.push(...list);
    if (list.length < 100) break;
  }
  if (!all.length) return;
  const db = c.env.DB, ids = JSON.stringify(all.map((m) => m.id));
  await db.batch([
    ...all.map((m) => db.prepare(`INSERT INTO members (github_id, login, avatar, name) VALUES (?,?,?,?)
      ON CONFLICT(github_id) DO UPDATE SET login=excluded.login, avatar=excluded.avatar, in_org=1`).bind(m.id, m.login, m.avatar_url, m.login)),
    // Members added by hand have a negative id and are not GitHub's to remove.
    db.prepare('UPDATE members SET in_org=0, visible=0 WHERE github_id > 0 AND github_id NOT IN (SELECT value FROM json_each(?))').bind(ids),
    db.prepare('DELETE FROM sessions WHERE user_id NOT IN (SELECT value FROM json_each(?))').bind(ids),
  ]);
}

/** Local development only: needs DEV_LOGIN and a localhost address. Production sets DEV_LOGIN to "false". */
export async function devLogin(c: Ctx) {
  if (c.env.DEV_LOGIN !== 'true' || !isLocal(c)) return c.notFound();
  const admin = c.req.query('role') !== 'member';
  await startSession(c, { id: admin ? 1 : 2, login: admin ? 'dev-admin' : 'dev-member', name: admin ? 'Dev Admin' : 'Dev Member', avatar: '', role: admin ? 'admin' : 'member' });
  return c.redirect('/');
}
