import { applyD1Migrations, env as rawEnv } from 'cloudflare:test';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import admin from '../worker/admin';
import { formToken, salt } from '../worker/lib/contact';
import { renderDoc, renderMarkdown, safeUrl } from '../worker/lib/markdown';
import { sha256 } from '../worker/lib/auth';
import { readable, renderReadme, splitReadme, syncReadmes } from '../worker/lib/readme';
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
const post = (o = {}) => ({ slug: 'first-post', title_vi: '', title_en: 'First post', excerpt_vi: '', excerpt_en: 'Summary', body_vi: '', body_en: 'Secret text', cover: '', tags: ['ai'], ...o });
const make = async (who: Who, o = {}) => (await (await call(who, 'POST', '/api/posts', post(o))).json<{ id: string }>()).id;

beforeAll(() => applyD1Migrations(env.DB, env.TEST_MIGRATIONS));
beforeEach(async () => {
  await env.DB.batch(['sessions', 'readmes', 'posts', 'media', 'messages', 'project_members', 'members', 'audit_log', 'users'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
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
    const hidden = async () => { for (const p of ['/en', '/en/posts', '/en/rss.xml', '/sitemap.xml']) expect(await (await page(p)).text()).not.toContain('first-post'); expect((await page('/en/posts/first-post')).status).toBe(404); };
    await hidden();
    expect((await call(as('an'), 'POST', `/api/posts/${id}/status`, { status: 'review', version: 1 })).status).toBe(200);
    await hidden();
    expect((await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 })).status).toBe(409); // not the version on screen
    expect((await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 2 })).status).toBe(200);
    expect(await (await page('/en/posts/first-post')).text()).toContain('Secret text');
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post({ body_en: 'changed' }), version: 3 })).status).toBe(403);
    expect((await call(as('an'), 'DELETE', `/api/posts/${id}`, {})).status).toBe(403);
  });
  it('rejects stale edits, duplicate addresses and unsafe links', async () => {
    const id = await make(as('an'));
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post(), version: 1 })).status).toBe(200);
    expect((await call(as('an'), 'PUT', `/api/posts/${id}`, { ...post(), version: 1 })).status).toBe(409);
    expect((await call(as('binh'), 'POST', '/api/posts', post())).status).toBe(409);
    for (const o of [{ slug: '../x' }, { slug: 'b', cover: 'javascript:alert(1)' }, { slug: 'b', title_en: ' ', title_vi: 'Bài' }]) expect((await call(as('an'), 'POST', '/api/posts', post(o))).status).toBe(400);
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
  it('render in English with strict headers', async () => {
    for (const p of ['', '/about', '/projects', '/posts', '/members', '/join']) { const r = await page(`/en${p}`), html = await r.text(); expect(r.status, p).toBe(200); expect(html).toContain('<html lang="en"'); expect(html).not.toMatch(/Tiếng Việt|hreflang|"\/vi/); expect(r.headers.get('content-security-policy')).toContain("script-src 'self'"); }
    expect(await (await page('/en/about')).text()).toContain('What Noosforge is');
    expect((await page('/en/not-there')).status).toBe(404); expect((await page('/not-there')).status).toBe(404);
    expect((await page('/', { 'Accept-Language': 'vi' })).headers.get('location')).toBe('/en'); expect((await page('/')).headers.get('location')).toBe('/en');
  });
  it('sends old Vietnamese addresses to the English page', async () => {
    for (const [from, to] of [['/vi', '/en'], ['/vi/posts?kind=product', '/en/posts?kind=product'], ['/vi/projects/noosync', '/en/projects/noosync'], ['/vi/posts/ra-mat-noosync', '/en/posts/introducing-noosync'], ['/en/posts/ra-mat-noosync', '/en/posts/introducing-noosync'], ['/vi/posts/chin-du-an-mo', '/en/posts/nine-open-projects']] as const) { const r = await page(from); expect([r.status, r.headers.get('location')], from).toEqual([308, to]); }
    expect((await page('/en/posts/introducing-nothing')).status).toBe(404); expect((await page('/video')).status).toBe(404);
    expect(await (await page('/sitemap.xml')).text()).not.toContain('/vi');
  });
  it('shows a post only with an English text, and does not publish one without', async () => {
    const id = await make(as('boss'), { body_en: ' ', body_vi: 'Chữ' });
    expect((await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 })).status).toBe(400);
    await env.DB.prepare("UPDATE posts SET status='published', published_at='2026-12-20T00:00:00Z', body_en='' WHERE id=?").bind(id).run();
    expect((await page('/en/posts/first-post')).status).toBe(404); expect(await (await page('/en/posts')).text()).not.toContain('first-post');
    await env.DB.prepare("UPDATE posts SET body_en='Text' WHERE id=?").bind(id).run();
    expect((await page('/en/posts/first-post')).status).toBe(200);
    expect((await call(as('boss'), 'PUT', `/api/posts/${id}`, { ...post({ body_en: '' }), version: 1 })).status).toBe(400);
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
    const id = await make(as('boss'), { title_en: '<script>x</script>', excerpt_en: '"><img src=x>' });
    await call(as('boss'), 'POST', `/api/posts/${id}/status`, { status: 'published', version: 1 });
    for (const p of ['/en', '/en/posts', '/en/posts/first-post', '/en/rss.xml']) { const h = await (await page(p)).text(); expect(h).not.toContain('<script>x'); expect(h).not.toContain('"><img src=x>'); }
  });
});

describe('contact form', () => {
  const send = async (o: Record<string, string> = {}, ip = '203.0.113.7', age = 10_000) => {
    const body = new URLSearchParams({ kind: 'partner', name: 'Lan', email: 'lan@example.org', org: 'Example School', body: 'Chúng tôi muốn hợp tác <b>cùng</b> Noosforge.', t: await formToken(await salt(env.DB), Date.now() - age), ...o });
    return www.request('https://www.test/en/contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': ip }, body }, env);
  };
  const stored = async () => (await env.DB.prepare('SELECT * FROM messages').all<{ body: string; sender: string; kind: string }>()).results;

  it('stores a message for admins only, without keeping the address it came from', async () => {
    const form = await page('/en/contact?kind=security');
    expect(form.headers.get('cache-control')).toBe('no-store');
    expect(form.headers.get('content-security-policy')).toContain("form-action 'self'");
    expect(await form.text()).toMatch(/value="security" checked/);
    const r = await send();
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('/en/contact?sent=1');
    const rows = await stored();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.sender).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain('203.0.113.7');
    expect((await call(as('an'), 'GET', '/api/messages')).status).toBe(403);
    const inbox = await (await call(as('boss'), 'GET', '/api/messages')).json<{ id: string; body: string; status: string; sender?: string }[]>();
    expect(inbox[0]).toMatchObject({ body: 'Chúng tôi muốn hợp tác <b>cùng</b> Noosforge.', status: 'new' });
    expect(inbox[0]!.sender).toBeUndefined();
    expect((await call(as('boss'), 'PUT', `/api/messages/${inbox[0]!.id}`, { status: 'handled' })).status).toBe(200);
    expect((await call(as('boss'), 'DELETE', `/api/messages/${inbox[0]!.id}`)).status).toBe(200);
    expect(await stored()).toHaveLength(0);
  });
  it('turns away scripts: a filled trap, a missing or instant token, and bad fields', async () => {
    expect((await send({ website: 'https://spam.example' })).status).toBe(303); // told it worked
    expect((await send({ t: '' })).status).toBe(422);
    expect((await send({ t: `${Date.now() - 10_000}.${'0'.repeat(64)}` })).status).toBe(422);
    expect((await send({}, '203.0.113.7', 100)).status).toBe(422);
    const bad = await send({ email: 'not-an-address', body: 'ngắn' });
    expect(bad.status).toBe(422);
    const html = await bad.text();
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('value="Lan"'); // what was typed is kept
    expect(await stored()).toHaveLength(0);
  });
  it('limits one sender per hour and shows what a visitor typed only as text', async () => {
    for (let i = 0; i < 5; i++) expect((await send()).status).toBe(303);
    const sixth = await send({ name: '<img src=x onerror=alert(1)>' });
    expect(sixth.status).toBe(429);
    expect(await sixth.text()).not.toContain('<img src=x');
    expect((await send({}, '198.51.100.9')).status).toBe(303); // another sender is not affected
    expect(await stored()).toHaveLength(6);
  });
});

describe('team, policies and documentation pages', () => {
  it('serves each policy and a current security.txt', async () => {
    for (const p of ['privacy', 'disclosure', 'conduct', 'terms']) {
      const r = await page(`/en/${p}`);
      expect(r.status, p).toBe(200);
      const html = await r.text();
      expect(html).not.toContain('{{');
      expect(html).toContain('class="toc"');
    }
    const txt = await (await page('/.well-known/security.txt')).text();
    expect(txt).toContain('Contact: https://www.noosforge.workers.dev/en/contact?kind=security');
    expect(txt).toContain('Policy: https://www.noosforge.workers.dev/en/disclosure');
    const expires = Date.parse(/Expires: (\S+)/.exec(txt)![1]!);
    expect(expires).toBeGreaterThan(Date.now() + 100 * 864e5);
    expect(expires).toBeLessThan(Date.now() + 365 * 864e5);
    expect(Object.keys(await (await call(as('boss'), 'GET', '/api/settings')).json<Record<string, string>>())).not.toContain('_salt');
  });
  it('gives headings ids apart from the page\'s own, lists them, and keeps code as text', () => {
    const { html, toc } = renderDoc('# Phạm vi\n\n## Bước một\n\n# Phạm vi\n\n### Sâu\n\n```console\n$ echo "<script>"\n```\n\n# theme');
    expect(toc.map((t) => [t.id, t.depth])).toEqual([['s-pham-vi', 2], ['s-buoc-mot', 3], ['s-pham-vi-2', 2], ['s-theme', 2]]);
    expect(html).toContain('<h2 id="s-pham-vi">Phạm vi</h2>');
    expect(html).toContain('<h4>Sâu</h4>');
    expect(html).toContain('<figure class="code" data-lang="console"><figcaption>console</figcaption><pre><code>$ echo &quot;&lt;script&gt;&quot;</code></pre></figure>');
    expect(renderMarkdown('# A')).toBe('<h2>A</h2>\n'); // short text elsewhere gets no ids
  });
  it('shows a published post as a document with a table of contents, grouped in the index', async () => {
    const id = await make(as('boss'), { slug: 'so-tay', tags: ['security'], body_en: '# Start\n\nA\n\n# The process\n\nB' });
    const other = await make(as('boss'), { slug: 'ghi-chep', tags: ['vision'], title_en: 'A note' });
    for (const x of [id, other]) expect((await call(as('boss'), 'POST', `/api/posts/${x}/status`, { status: 'published', version: 1 })).status).toBe(200);
    const html = await (await page('/en/posts/so-tay')).text();
    expect(html).toContain('<a href="#s-the-process">The process</a>');
    expect(html).toContain('<h2 id="s-the-process">');
    const index = await (await page('/en/posts')).text();
    expect(index).toContain('class="chapters"');
    expect(index.indexOf('Security handbook')).toBeLessThan(index.indexOf('Lab notes'));
    expect(index).not.toContain('Secret text'); // lists never carry the article text
  });
  it('keeps hand-added members through a GitHub sync and shows only what was filled in', async () => {
    const { id } = await (await call(as('boss'), 'POST', '/api/members', { name: 'Trần Thị B' })).json<{ id: number }>();
    expect(id).toBeLessThan(0);
    const m = { name: 'Trần Thị B', role_vi: 'Thiết kế', role_en: 'Design', focus_vi: '', focus_en: '', bio_vi: '', bio_en: '', link: '', photo: '', email: 'b@example.org', website: 'https://b.example.org', facebook: '', linkedin: '', visible: true, position: 1 };
    expect((await call(as('boss'), 'PUT', `/api/members/${id}`, { ...m, website: 'javascript:alert(1)' })).status).toBe(400);
    expect((await call(as('boss'), 'PUT', `/api/members/${id}`, m)).status).toBe(200);
    await env.DB.prepare("INSERT INTO members (github_id, login, name, visible) VALUES (9, 'gone', 'gone', 1)").run();
    // the statement the admin sign-in runs when GitHub's list no longer has someone
    await env.DB.prepare('UPDATE members SET in_org=0, visible=0 WHERE github_id > 0 AND github_id NOT IN (SELECT value FROM json_each(?))').bind('[1]').run();
    const html = await (await page('/en/members')).text();
    expect(html).toContain('Trần Thị B');
    expect(html).toContain('mailto:b@example.org');
    expect(html).toContain('b.example.org');
    expect(html).not.toContain('github.com/"'); // no GitHub link without a login
    expect(html).not.toContain('gone');
    expect((await call(as('boss'), 'DELETE', '/api/members/9')).status).toBe(404); // GitHub members leave through GitHub
    expect((await call(as('boss'), 'DELETE', `/api/members/${id}`)).status).toBe(200);
  });
  it('shows a project with its screenshots, process, stack and contributors', async () => {
    const { id } = await (await call(as('boss'), 'POST', '/api/members', { name: 'Lê C' })).json<{ id: number }>();
    await env.DB.prepare('UPDATE members SET visible=1 WHERE github_id=?').bind(id).run();
    const proj = (o = {}) => ({ id: 'case-proj', name: 'Case', summary_vi: '', summary_en: 'Summary', image: '', repo: '', site: '', body_vi: '', body_en: 'Overview', video: '', gallery: ['/media/one', 'https://img.example.org/two.png'], process_vi: '', process_en: '# Architecture', status: 'prototype', stack: 'Rust, QUIC', members: [{ member_id: id, role_vi: '', role_en: 'Maintainer' }, { member_id: 424242, role_vi: '', role_en: 'Ghost' }], visible: true, position: 1, ...o });
    expect((await call(as('boss'), 'POST', '/api/projects', proj())).status).toBe(201);
    expect((await call(as('boss'), 'PUT', '/api/projects/case-proj', proj({ gallery: ['http://plain.example.org/x.png'] }))).status).toBe(400);
    expect((await call(as('boss'), 'PUT', '/api/projects/case-proj', proj({ status: 'world-class' }))).status).toBe(400);
    const html = await (await page('/en/projects/case-proj')).text();
    for (const x of ['href="/media/one"', 'https://img.example.org/two.png', '<h2>Architecture</h2>', 'Prototype', '<li>QUIC</li>', 'Lê C', 'Maintainer']) expect(html, x).toContain(x);
    expect(html).not.toContain('Ghost'); // an id that is not a member is dropped
    expect(await (await page('/en/members')).text()).toContain('href="/en/projects/case-proj"');
    await call(as('boss'), 'DELETE', '/api/projects/case-proj');
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM project_members').first<number>('n'))).toBe(0);
  });
  it('publishes announcements and product news apart from articles, and only admins pin', async () => {
    expect((await call(as('an'), 'POST', '/api/posts', post({ slug: 'la', kind: 'press-release' }))).status).toBe(400);
    const mine = await make(as('an'), { slug: 'giai-phap', kind: 'solution', title_en: 'The solution of An', pinned: true });
    expect((await (await call(as('an'), 'GET', `/api/posts/${mine}`)).json<{ pinned: boolean; kind: string }>())).toMatchObject({ pinned: false, kind: 'solution' });
    const news = await make(as('boss'), { slug: 'ra-mat', kind: 'product', title_en: 'A new release', project_id: 'noosync', pinned: true });
    const art = await make(as('boss'), { slug: 'bai-thuong', title_en: 'Plain article' });
    for (const x of [mine, news, art]) expect((await call(as('boss'), 'POST', `/api/posts/${x}/status`, { status: 'published', version: 1 })).status).toBe(200);
    const home = await (await page('/en')).text();
    expect(home).toMatch(/class="flash" href="\/en\/posts\/ra-mat"/); // the pinned one leads
    expect(home).toContain('id="news"');
    const only = await (await page('/en/posts?kind=solution')).text();
    expect(only).toContain('The solution of An');
    expect(only).not.toContain('Plain article');
    expect(await (await page('/en/posts?kind=nonsense')).text()).toContain('Plain article'); // an unknown filter shows everything
    expect(await (await page('/en/projects/noosync')).text()).toContain('A new release');
    expect((await (await call(as('an'), 'GET', '/api/project-names')).json<{ id: string }[]>()).some((x) => x.id === 'noosync')).toBe(true);
  });
  it('shows what a hand-added member studies and their GitHub account', async () => {
    const { id } = await (await call(as('boss'), 'POST', '/api/members', { name: 'Lê Văn Mẫu' })).json<{ id: number }>();
    const base = { name: 'Lê Văn Mẫu', role_vi: '', role_en: '', focus_vi: '', focus_en: '', bio_vi: '', bio_en: '', link: '', photo: '', email: '', website: '', facebook: '', linkedin: '', visible: true, position: 5 };
    expect((await call(as('boss'), 'PUT', `/api/members/${id}`, { ...base, github: 'https://github.com/mau' })).status).toBe(400); // a user name, not a link
    expect((await call(as('boss'), 'PUT', `/api/members/${id}`, { ...base, github: 'le-van-mau', major_vi: 'An toàn thông tin', major_en: 'Information Security', school_vi: 'Đại học Mẫu', school_en: 'Example University', class_of: '2027' })).status).toBe(200);
    const en = await (await page('/en/members')).text();
    expect(en).toContain('Information Security'); expect(en).not.toContain('An toàn thông tin');
    expect(en).toContain('Example University');
    expect(en).toContain('href="https://github.com/le-van-mau"');
    expect(en).toContain('src="https://github.com/le-van-mau.png?size=240"');
    expect(en).toMatch(/<dt>Class of<\/dt><dd>2027<\/dd>/);
  });
  it('ships a phone menu with every destination', async () => {
    const html = await (await page('/en/about')).text(), panel = html.slice(html.indexOf('<dialog id="menu-panel"'), html.indexOf('</dialog>'));
    expect(html).toMatch(/<button type="button" id="menu"[^>]*aria-controls="menu-panel"[^>]*aria-expanded="false"/);
    for (const h of ['/en"', '/en/about"', '/en/projects"', '/en/posts"', '/en/members"', '/en/join"', '/en/contact"']) expect(panel).toContain(`href="${h}`);
    expect(panel).toMatch(/href="\/en\/about" aria-current="page"/);
    expect(html).toContain('viewport-fit=cover');
  });
});

describe('READMEs as posts', () => {
  const HEAD = (name: string, a: string, b: string) => `<a id="top"></a>\n\n<div align="center">\n\n<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="d.png">\n  <img src="l.png" alt="Logo" width="96">\n</picture>\n\n<h1>${name}</h1>\n\n<p><b>${a}</b></p>\n\n<p>${b}</p>\n\n<p>\n<img src="https://img.shields.io/badge/x-y-z" alt="badge">\n</p>\n\n<p>\n<a href="#use"><b>Use</b></a>\n</p>\n\n</div>\n\n---\n\n`;
  const show = (src: string) => renderReadme(src, { org: 'Org', repo: 'tool', branch: 'main' });

  it('takes name and sentences out of the centred head', () => {
    expect(splitReadme(HEAD('Tool &amp; Co', 'Does a thing', 'It does it<br>well.') + '## Use\n\nText', 'tool')).toEqual({ title: 'Tool & Co', excerpt: 'Does a thing. It does it well.', body: '## Use\n\nText' });
    expect(splitReadme('# Plain `tool`\n\n[![ci](x)](y)\n\nA **first** [line](u).\n\n## Use\n', 'tool')).toMatchObject({ title: 'Plain tool', excerpt: 'A first line.' });
    expect(splitReadme(HEAD('Tool', 'A', 'B') + '    run me\n\nText', 'tool').body).toBe('    run me\n\nText');
    expect(readable('See [this](https://a.b/long/path).\n\n```sh\nmany words of code\n```\n<b>x</b>')).toBeLessThan(20);
    expect(splitReadme('Only text', 'tool')).toEqual({ title: 'tool', excerpt: 'Only text', body: 'Only text' });
  });
  it('lets nothing through that could run or leave the page', () => {
    const bad = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<img src="https://a.b/c.png" onerror="alert(1)">', '<a href="javascript:alert(1)">x</a>', '<a href="java&#115;cript:alert(1)">x</a>', '<a href=" JaVaScRiPt:alert(1)">x</a>', '<iframe src="https://evil.test"></iframe>', '<svg onload=alert(1)>', '<p style="position:fixed" onclick="x()">x</p>',
      '[x](javascript:alert(1))', '![x](javascript:alert(1))', '<a href="//evil.test">x</a>', '<a href="/\\\\evil.test">x</a>', '<a title=\'"><script>alert(1)</script>\' href="https://a.b">x</a>', '<form action="https://evil.test"><input name=q></form>', '<a href="data:text/html,x">x</a>', '<b\n onmouseover=alert(1)>x</b>', '<img alt="--><script>alert(1)</script>" src="https://a.b/c.png">', '<td colspan="1 onclick=x">x</td>'];
    for (const b of bad) for (const src of [b, `text ${b} text`, `<table><tr><td>${b}</td></tr></table>`]) {
      const { html } = show(src), tags = html.match(/<[a-z][^>]*>/gi) ?? [];
      for (const t of tags) { expect(t, src).toMatch(/^<(?:p|a|b|img|table|tr|td)\b/); expect(t.replace(/"[^"]*"/g, '""'), src).not.toMatch(/\son\w+|style|javascript/i); }
      expect([...html.matchAll(/ (?:href|src)="([^"]*)"/g)].map((m) => m[1]!).filter((u) => !/^(?:https:\/\/(?:a\.b|github\.com\/Org\/tool)(?:\/|$)|\/readme-files\/tool\/)/.test(u)), src).toEqual([]);
    }
  });
  it('points links and pictures of the repository to GitHub, and sections to this page', () => {
    const { html, toc } = show('## 1. Cài đặt\n\n[a](docs/A.md#x) [b](../../releases) [h](/docs/B.md) [c](README.vi.md) [d](README.md#use) [e](#1-cài-đặt) [f](#không-có) [g](https://x.test/y)\n\n![s](./img/a b.png) ![t](docs/t.png)\n\n[![n](https://img.shields.io/x)](LICENSE)\n\n```mermaid\ngraph TD\n```\n\n### Deep\n');
    expect(toc).toEqual([{ id: 's-cai-dat', text: 'Cài đặt', depth: 2 }, { id: 's-deep', text: 'Deep', depth: 3 }]);
    for (const u of ['https://github.com/Org/tool/blob/main/docs/A.md#x', 'https://github.com/Org/tool/releases', 'https://github.com/Org/tool/blob/main/docs/B.md', 'https://github.com/Org/tool/blob/main/README.vi.md', '/en/posts/readme/tool', '#s-cai-dat', `https://github.com/Org/tool#${encodeURIComponent('không-có')}`, 'https://x.test/y']) expect(html).toContain(`href="${u}"`);
    expect(html).toContain('src="/readme-files/tool/docs/t.png"');
    expect(html).toContain('See this diagram on GitHub');
    expect(html).not.toMatch(/shields|graph TD|<a [^>]*><\/a>/);
  });
  it('keeps one picture for dark pages and one for light ones', () => {
    const { html } = show('<picture>\n<source media="(prefers-color-scheme: dark)" srcset="d.png 2x">\n<img src="l.png" alt="A" width="96">\n</picture>\n\n<img src="n.png" alt="N">');
    expect(html).toContain('<img class="on-light" src="/readme-files/tool/l.png" alt="A" width="96" loading="lazy"><img class="on-dark" src="/readme-files/tool/d.png" alt="A" width="96" loading="lazy">');
    expect(html.match(/<img/g)).toHaveLength(3);
  });

  it('serves pictures itself, and only pictures of the organisation', async () => {
    const { html } = show('![a](https://raw.githubusercontent.com/Org/other/main/x.png) ![b](https://raw.githubusercontent.com/Evil/other/main/x.png) ![c](https://far.test/x.png) ![d](docs/run.js) ![e](../../../x.png)');
    expect([...html.matchAll(/<img src="([^"]*)"/g)].map((m) => m[1])).toEqual(['/readme-files/other/x.png']);
    expect(html).toContain('<a href="https://far.test/x.png" rel="noopener nofollow">c</a>');
    const asked: string[] = []; vi.stubGlobal('fetch', async (u: string) => { asked.push(u); return u.includes('gone') ? new Response('', { status: 404 }) : new Response('<svg/>'); });
    const r = await page('/readme-files/tool/docs/a%20b.svg');
    expect([r.status, r.headers.get('Content-Type'), r.headers.get('X-Content-Type-Options')]).toEqual([200, 'image/svg+xml', 'nosniff']); expect(r.headers.get('Content-Security-Policy')).toContain('sandbox');
    expect(asked).toEqual([`https://raw.githubusercontent.com/${env.GITHUB_ORG}/tool/HEAD/docs/a%20b.svg`]);
    for (const p of ['tool/gone.png', 'tool/run.js', 'tool/index.html', 'tool/x.png.html', '%2e%2e/x/y.png', 'tool/%2e%2e/%2e%2e/evil/x/HEAD/y.png', 'tool/..%2f..%2fevil.png', 'a%2fb/x.png', 'tool/x%3f.png']) expect((await page(`/readme-files/${p}`)).status, p).toBe(404);
    expect(asked.filter((u) => !u.startsWith(`https://raw.githubusercontent.com/${env.GITHUB_ORG}/tool/HEAD/`))).toEqual([]);
  });

  type Fake = { repos: Record<string, unknown>[]; files: Record<string, string>; down?: RegExp };
  const github = (f: Fake) => { const asked: string[] = []; vi.stubGlobal('fetch', async (u: string) => {
    const { pathname: p, searchParams: q } = new URL(u); asked.push(p);
    if (f.down?.test(p)) return new Response('', { status: 502 });
    if (p.startsWith('/orgs/')) return Response.json(q.get('type') === 'public' ? f.repos : []);
    if (p.endsWith('/commits')) return Response.json([{ commit: { committer: { date: '2026-12-20T10:00:00Z' } } }]);
    const text = f.files[p.replace(/^\/repos\/[^/]+\//, '').replace('/contents/', ':')];
    return text === undefined ? new Response('', { status: 404 }) : new Response(text);
  }); return asked; };
  const repo = (name: string, o = {}) => ({ name, private: false, visibility: 'public', fork: false, default_branch: 'main', homepage: '', pushed_at: '2026-12-30T00:00:00Z', ...o });

  it('copies public repositories, and shows their English README without anybody doing anything', async () => {
    github({ repos: [repo('tool', { homepage: 'https://tool.test' }), repo('.github'), repo('org.github.io'), repo('copy', { fork: true }), repo('secret', { private: true, visibility: 'private' }), repo('empty')],
      files: { 'tool:README.md': HEAD('Tool', 'Does it', 'Very well.') + '## Use\n\nEnglish text', 'tool:README.vi.md': HEAD('Tool', 'Làm việc đó', 'Rất tốt.') + '## Cách dùng\n\nTiếng Việt', '.github:README.md': '# A', 'org.github.io:README.md': '# A', 'copy:README.md': '# A', 'secret:README.md': '# Secret' } });
    expect(await syncReadmes(env)).toEqual({ saved: ['tool'], removed: [] });
    // It stands among the projects. The page with the posts holds posts only.
    const list = await (await page('/en/projects')).text();
    expect(list).toContain('href="/en/posts/readme/tool"'); expect(list).toContain('Does it. Very well.'); expect(list).not.toContain('Secret');
    for (const p of ['/en/posts', '/en/rss.xml', '/en']) expect(await (await page(p)).text(), p).not.toContain('/posts/readme/');
    const en = await (await page('/en/posts/readme/tool')).text();
    expect(en).toContain('English text'); expect(en).toContain('id="s-use"'); expect(en).toContain('href="https://tool.test"'); expect(en).not.toContain('Cách dùng');
    for (const p of ['/sitemap.xml']) expect(await (await page(p)).text()).toContain('/posts/readme/tool');
    expect((await page('/en/posts/readme/secret')).status).toBe(404);
    expect((await page('/en/posts?kind=readme')).status).toBe(200);
  });
  it('reads again only what changed, and keeps everything while GitHub does not answer', async () => {
    const f: Fake = { repos: [repo('tool'), repo('other')], files: { 'tool:README.md': '# Tool\n\nOne', 'other:README.md': '# Other\n\nTwo' } };
    github(f); await syncReadmes(env);
    const first = await (await page('/en/posts/readme/tool')).text(); expect(first).toContain('One');
    expect((await env.DB.prepare("SELECT page_en FROM readmes WHERE repo='tool'").first<{ page_en: string }>())!.page_en).toContain('One');
    expect(await (await page('/en/posts/readme/tool')).text()).toBe(first);
    let asked = github(f); await syncReadmes(env); expect(asked).toHaveLength(1);
    const now = { ...f, repos: [repo('tool', { pushed_at: '2026-12-31T00:00:00Z' }), repo('other')], files: { ...f.files, 'tool:README.md': '# Tool\n\nThree' } };
    for (const down of [/^\/orgs/, /contents/]) { github({ ...now, down }); expect(await syncReadmes(env)).toEqual({ saved: [], removed: [] }); }
    asked = github(now); expect(await syncReadmes(env)).toEqual({ saved: ['tool'], removed: [] }); expect(asked.some((p) => p.includes('other'))).toBe(false);
    expect(await (await page('/en/posts/readme/tool')).text()).toContain('Three');
  });
  it('lists a repository under projects until it has a project page, which then links to the README', async () => {
    github({ repos: [repo('noosync'), repo('tool')], files: { 'noosync:README.md': '# NooSync\n\nOne', 'tool:README.md': '# Tool\n\nTwo' } }); await syncReadmes(env);
    const list = await (await page('/en/projects')).text();
    expect(list.slice(list.indexOf('class="projects"'), list.indexOf('</section>', list.indexOf('class="projects"')))).toContain('href="/en/posts/readme/tool"'); expect(list).not.toContain('More projects');
    expect(list).toContain('href="/en/posts/readme/tool"'); expect(list).not.toContain('/posts/readme/noosync'); expect(list).toContain('href="/en/projects/noosync"');
    expect(await (await page('/en/projects/noosync')).text()).toContain('href="/en/posts/readme/noosync"');
    expect(await (await page('/en/posts/readme/noosync')).text()).toContain('href="/en/projects/noosync"');
  });
  it('takes a repository down that became private or lost its README', async () => {
    const f: Fake = { repos: [repo('tool'), repo('other')], files: { 'tool:README.md': '# Tool\n\nOne', 'other:README.md': '# Other\n\nTwo' } };
    github(f); await syncReadmes(env);
    github({ repos: [repo('tool', { pushed_at: '2026-12-31T00:00:00Z' })], files: {} });
    expect((await syncReadmes(env)).removed.sort()).toEqual(['other', 'tool']);
    expect((await page('/en/posts/readme/tool')).status).toBe(404);
  });
});

describe('moving pictures of the projects', () => {
  const post = (o: object) => ({ slug: 'introducing-noosync', title_vi: '', title_en: 'Launch', excerpt_vi: '', excerpt_en: '', body_vi: '', body_en: 'Text', cover: '', tags: [], kind: 'product', project_id: 'noosync', ...o });
  const publish = async (o: object) => { const { id } = await (await call(as('boss'), 'POST', '/api/posts', post(o))).json<{ id: string }>(); await env.DB.prepare("UPDATE posts SET status='published', published_at='2026-12-20T00:00:00Z' WHERE id=?").bind(id).run(); };
  it('shows one on the page of its project, with a still for less movement', async () => {
    const html = await (await page('/en/projects/noosync')).text();
    expect(html).toContain('<source media="(prefers-reduced-motion: reduce)" srcset="/img/demo/noosync-en-still.webp"><img src="/img/demo/noosync-en.webp" alt="NooSync in use"');
    expect(await (await page('/en/projects/noospire')).text()).not.toContain('class="demo"');
  });
  it('shows it on a launch post and its card, and the launch among the launches', async () => {
    await publish({});
    expect(await (await page('/en/posts/introducing-noosync')).text()).toContain('data-moving="/img/demo/noosync-en.webp"');
    const list = await (await page('/en/posts')).text();
    expect(list).toContain('Project launches'); expect(list).toContain('src="/img/demo/noosync-en-still.webp"');
    expect((await page('/en/posts?kind=product')).status).toBe(200);
  });
  it('shows a picture with its caption, which opens large, and never markup from a caption', () => {
    const src = 'A\n\n![The list](/img/x.webp "What <b>it</b> shows")\n\n![plain](/img/y.webp)\n\n![bad](javascript:alert(1) "x")';
    for (const html of [renderMarkdown(src), renderDoc(src).html]) {
      expect(html).toMatch(/<p>A<\/p>\s*<figure class="shot"><a class="zoom" href="\/img\/x\.webp"><img src="\/img\/x\.webp" alt="The list"/);
      expect(html).toContain('<figcaption>What &lt;b&gt;it&lt;/b&gt; shows</figcaption></figure>');
      expect(html).toContain('<p><img src="/img/y.webp" alt="plain"'); expect(html).not.toContain('javascript:');
    }
  });
  it('can stand in a text, outside of any paragraph, and only if there is one', async () => {
    const { html } = renderDoc('A\n\n![Noospress "x"](/img/demo/noospress-en.webp)\n\n![no](/img/demo/constructor-en.webp)');
    expect(html).toMatch(/<p>A<\/p>\s*<figure class="demo"/); expect(html).toContain('alt="Noospress &quot;x&quot; in use"'); expect(html.match(/<figure/g)).toHaveLength(1);
  });
});
