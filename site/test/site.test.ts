import { applyD1Migrations, env as rawEnv } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import admin from '../worker/admin';
import { renderMarkdown, safeUrl } from '../worker/lib/markdown';
import { sha256 } from '../worker/lib/auth';
import www from '../worker/www';
import type { Env } from '../worker/lib/types';

const env = rawEnv as unknown as Env & { TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const A = 'https://admin.test';
type Who = { cookie: string };
const USERS: Record<string, [number, string]> = { boss: [1, 'admin'], an: [2, 'member'], binh: [3, 'member'] };
const as = (n: string): Who => ({ cookie: `__Host-nf_session=${n}` });
const call = (who: Who | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => admin.request(A + path, {
  method, headers: { ...(who && { Cookie: who.cookie, 'X-CSRF': 'good' }), Origin: A, 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body),
}, env);
const page = (path: string, headers = {}) => www.request(`https://www.test${path}`, { headers }, env);
const post = (o = {}) => ({ slug: 'bai-dau', title_vi: 'Bài đầu', title_en: '', excerpt_vi: 'Tóm tắt', excerpt_en: '', body_vi: 'Nội dung bí mật', body_en: '', cover: '', tags: ['ai'], ...o });
const make = async (who: Who, o = {}) => (await (await call(who, 'POST', '/api/posts', post(o))).json<{ id: string }>()).id;

beforeAll(() => applyD1Migrations(env.DB, env.TEST_MIGRATIONS));
beforeEach(async () => {
  await env.DB.batch(['sessions', 'posts', 'media', 'members', 'audit_log', 'users'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
  for (const [n, [id, role]] of Object.entries(USERS)) {
    await env.DB.prepare('INSERT INTO users (id,login,name,role,last_login_at) VALUES (?,?,?,?,?)').bind(id, n, n, role, '2026-01-01').run();
    await env.DB.prepare('INSERT INTO sessions VALUES (?,?,?,?)').bind(await sha256(n), id, 'good', '2099-01-01').run();
  }
});
afterEach(() => vi.unstubAllGlobals());

describe('access', () => {
  it('refuses visitors, expired sessions, other origins and a wrong CSRF token', async () => {
    expect((await call(null, 'GET', '/api/posts')).status).toBe(401);
    expect((await call(as('boss'), 'POST', '/api/posts', post(), { 'X-CSRF': 'bad' })).status).toBe(403);
    expect((await call(as('boss'), 'POST', '/api/posts', post(), { Origin: 'https://evil.test' })).status).toBe(403);
    await env.DB.prepare("UPDATE sessions SET expires_at='2020-01-01'").run();
    expect((await call(as('boss'), 'GET', '/api/me')).status).toBe(401);
  });
  it('keeps members out of admin areas', async () => {
    for (const [m, p] of [['GET', '/api/members'], ['PUT', '/api/members/1'], ['GET', '/api/projects'], ['DELETE', '/api/projects/noosync'], ['PUT', '/api/settings'], ['GET', '/api/audit']] as const) expect((await call(as('an'), m, p, m === 'GET' ? undefined : {})).status, `${m} ${p}`).toBe(403);
  });
  it('has no development sign-in outside localhost', async () => {
    expect((await admin.request(`${A}/api/auth/dev`, {}, { ...env, DEV_LOGIN: 'true' })).status).toBe(404);
    expect((await admin.request('http://localhost/api/auth/dev', {}, { ...env, DEV_LOGIN: 'false' })).status).toBe(404);
  });
});

describe('posts', () => {
  it('a member cannot publish, and cannot read or change a colleague\'s draft', async () => {
    const id = await make(as('an'));
    expect((await call(as('an'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 })).status).toBe(403);
    for (const [m, p, b] of [['GET', '', undefined], ['PUT', '', { ...post(), version: 1 }], ['DELETE', '', {}], ['POST', '/status', { status: 'review', version: 1 }]] as const) expect((await call(as('binh'), m, `/api/posts/${id}${p}`, b)).status).toBe(404);
    expect(await (await call(as('binh'), 'GET', '/api/posts')).json()).toEqual([]);
  });
  it('goes from draft to review to published, and only then is public', async () => {
    const id = await make(as('an'));
    const hidden = async () => { for (const p of ['/vi', '/vi/posts', '/vi/rss.xml', '/sitemap.xml']) expect(await (await page(p)).text()).not.toContain('bai-dau'); expect((await page('/vi/posts/bai-dau')).status).toBe(404); };
    await hidden();
    expect((await call(as('an'), 'POST', `/api/posts/${id}/status`, { status: 'review', version: 1 })).status).toBe(200);
    await hidden();
    expect((await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 })).status).toBe(409); // not the version on screen
    expect((await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 2 })).status).toBe(200);
    expect(await (await page('/vi/posts/bai-dau')).text()).toContain('Nội dung bí mật');
    expect(await (await page('/en/posts/bai-dau')).text()).toContain('only available in Vietnamese');
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post({ body_vi: 'đổi' }), version: 3 })).status).toBe(403);
    expect((await call(as('an'), 'DELETE', `/api/posts/${id}`, {})).status).toBe(403);
  });
  it('rejects stale edits, duplicate addresses and unsafe links', async () => {
    const id = await make(as('an'));
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post(), version: 1 })).status).toBe(200);
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post(), version: 1 })).status).toBe(409);
    expect((await call(as('binh'), 'POST', '/api/posts', post())).status).toBe(409);
    for (const o of [{ slug: '../x' }, { slug: 'b', cover: 'javascript:alert(1)' }, { slug: 'b', title_vi: ' ' }]) expect((await call(as('an'), 'POST', '/api/posts', post(o))).status).toBe(400);
  });
});

describe('content safety', () => {
  it('shows raw HTML as text and drops script links', () => {
    const h = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)> hi <b onclick=x>b</b>\n\n[a](javascript:alert(1)) [b](JaVa&#x09;script:alert(1)) [c](data:text/html,x) ![d](javascript:x) ![e"onerror="x](https://a.b/c"onerror="x)');
    expect(h).not.toMatch(/<(script|b|img src=x)/i);
    expect(h).not.toMatch(/(href|src)="(?!https:)/i);
    expect(h).not.toMatch(/<[^>]*\sonerror=/i);
    expect(renderMarkdown('## T\n\n**b** [x](https://a.b)')).toBe('<h3>T</h3>\n<p><strong>b</strong> <a href="https://a.b" rel="noopener nofollow">x</a></p>\n');
  });
  it('allows only known address types', () => {
    for (const u of ['//evil.test', '/\\evil.test', 'javascript:x', 'java\nscript:x', 'data:x', 'vbscript:x']) expect(safeUrl(u), u).toBeNull();
    for (const u of ['/img/a.webp', 'https://a.b/', '#x', 'mailto:a@b.c']) expect(safeUrl(u)).toBe(u);
  });
  it('accepts real images only and serves them inert', async () => {
    const svg = new TextEncoder().encode('<svg onload="alert(1)"/>'), png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1]);
    expect((await call(as('an'), 'POST', '/api/media', svg)).status).toBe(415);
    expect((await call(as('an'), 'POST', '/api/media', new Uint8Array(1024 * 1024 + 1))).status).toBe(413);
    const { url } = await (await call(as('an'), 'POST', '/api/media', png)).json<{ url: string }>(), r = await page(url);
    expect(r.headers.get('content-type')).toBe('image/png'); expect(r.headers.get('x-content-type-options')).toBe('nosniff'); expect(new Uint8Array(await r.arrayBuffer())).toEqual(png);
  });
});

describe('GitHub sign-in', () => {
  const github = (membership: object | null, members = [{ id: 1, login: 'boss', name: null, avatar_url: 'https://a.b/1' }]) => vi.stubGlobal('fetch', async (u: string) => {
    if (u.includes('access_token')) return Response.json({ access_token: 't' });
    if (u.endsWith('/user')) return Response.json({ id: 9, login: 'moi', name: 'Mới', avatar_url: 'https://a.b/9' });
    if (u.includes('/memberships/')) return membership ? Response.json(membership) : new Response('', { status: 404 });
    if (u.includes('/members?')) return Response.json(members);
    throw new Error(u);
  });
  const back = (state = 's', cookie = 's.v') => admin.request(`${A}/api/auth/callback?code=c&state=${state}`, { headers: { Cookie: `nf_oauth=${cookie}` } }, env);
  it('starts with state, PKCE and the smallest scope', async () => {
    const u = new URL((await admin.request(`${A}/api/auth/login`, {}, env)).headers.get('location')!);
    expect(u.searchParams.get('scope')).toBe('read:org'); expect(u.searchParams.get('code_challenge_method')).toBe('S256'); expect(u.searchParams.get('state')).toHaveLength(43);
  });
  it('refuses a wrong state, people outside the org and pending invitations', async () => {
    github({ state: 'active', role: 'admin' });
    expect((await back('other')).headers.get('location')).toBe('/?error=expired');
    for (const m of [null, { state: 'pending', role: 'admin' }]) { github(m); const r = await back(); expect(r.headers.get('location')).toBe('/?error=not_member'); expect(r.headers.get('set-cookie') ?? '').not.toContain('nf_session'); }
  });
  it('signs a member in as member, without syncing', async () => {
    github({ state: 'active', role: 'member' });
    const r = await back(), cookie = r.headers.get('set-cookie')!;
    expect(cookie).toMatch(/__Host-nf_session=.+HttpOnly.*Secure/i);
    expect(await env.DB.prepare('SELECT role FROM users WHERE id=9').first('role')).toBe('member');
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM members').first('n')).toBe(0);
  });
  it('an admin sign-in adds new people hidden and signs out people who left', async () => {
    await env.DB.prepare("INSERT INTO members (github_id, login, name, visible) VALUES (2,'an','An',1)").run();
    github({ state: 'active', role: 'admin' }, [{ id: 9, login: 'moi', name: null, avatar_url: 'https://a.b/9' }, { id: 1, login: 'boss', name: null, avatar_url: 'https://a.b/1' }]);
    expect((await back()).headers.get('location')).toBe('/');
    expect((await env.DB.prepare('SELECT github_id, visible, in_org FROM members ORDER BY github_id').all()).results).toEqual([{ github_id: 1, visible: 0, in_org: 1 }, { github_id: 2, visible: 0, in_org: 0 }, { github_id: 9, visible: 0, in_org: 1 }]);
    expect((await call(as('an'), 'GET', '/api/me')).status).toBe(401); expect((await call(as('boss'), 'GET', '/api/me')).status).toBe(200);
  });
});

describe('public pages', () => {
  it('render in both languages with strict headers', async () => {
    for (const p of ['', '/about', '/projects', '/posts', '/members', '/join']) for (const l of ['vi', 'en']) { const r = await page(`/${l}${p}`); expect(r.status, l + p).toBe(200); expect(await r.text()).toContain(`<html lang="${l}"`); expect(r.headers.get('content-security-policy')).toContain("script-src 'self'"); }
    expect(await (await page('/en/about')).text()).toContain('What Noosforge is');
    expect((await page('/vi/khong-co')).status).toBe(404);
    expect((await page('/', { 'Accept-Language': 'vi' })).headers.get('location')).toBe('/en'); expect((await page('/')).headers.get('location')).toBe('/en');
  });
  it('shows a project detail page and only embeds allowed video hosts', async () => {
    const proj = (o = {}) => ({ id: 'demo-proj', name: 'Demo Project', summary_vi: 'Tóm tắt', summary_en: 'Summary', image: '', repo: '', site: '', body_vi: 'Chi tiết **đậm**', body_en: 'Details', video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', visible: true, position: 1, ...o });
    expect((await call(as('boss'), 'POST', '/api/projects', proj())).status).toBe(201);
    const r = await page('/en/projects/demo-proj');
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(html).toContain('Details');
    expect(r.headers.get('content-security-policy')).toContain('frame-src https://www.youtube-nocookie.com https://player.vimeo.com');
    expect((await page('/en/projects/khong-co')).status).toBe(404);
    // an arbitrary or hostile video URL is rejected, never framed
    expect((await call(as('boss'), 'PUT', '/api/projects/demo-proj', proj({ video: 'https://evil.test/x' }))).status).toBe(400);
  });
  it('escapes stored text', async () => {
    const id = await make(as('boss'), { title_vi: '<script>x</script>', excerpt_vi: '"><img src=x>' });
    await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 });
    for (const p of ['/vi', '/vi/posts', '/vi/posts/bai-dau', '/vi/rss.xml']) { const h = await (await page(p)).text(); expect(h).not.toContain('<script>x'); expect(h).not.toContain('"><img src=x>'); }
  });
});
