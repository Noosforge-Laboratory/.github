import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { audit, devLogin, endSession, githubCallback, githubLogin, now, requireAdmin, requireUser, type AppEnv, type Ctx } from './lib/auth';
import { renderMarkdown, safeUrl } from './lib/markdown';
import { imageType, MAX_MEDIA, serveMedia, videoEmbed } from './lib/media';
import { syncReadmes } from './lib/readme';
import { POST_KINDS, PROJECT_STATUS, type Env, type Member, type Message, type Post, type Project } from './lib/types';

const app = new Hono<AppEnv>();
app.use('/api/*', async (c, next) => { await next(); c.header('Cache-Control', 'no-store'); c.header('X-Content-Type-Options', 'nosniff'); });
app.onError((e, c) => {
  if (e instanceof z.ZodError) return c.json({ error: 'invalid', fields: e.issues.map((i) => i.path.join('.')) }, 400);
  if (e instanceof SyntaxError) return c.json({ error: 'invalid', fields: [] }, 400);
  if (/UNIQUE constraint failed: (posts\.slug|projects\.id)/.test(e.message)) return c.json({ error: 'taken' }, 409);
  console.error(e);
  return c.json({ error: 'server' }, 500);
});

app.get('/api/auth/login', githubLogin);
app.get('/api/auth/callback', githubCallback);
app.get('/api/auth/dev', devLogin);
app.get('/media/:id', serveMedia);
app.use('/api/*', requireUser);
app.use('/api/media', bodyLimit({ maxSize: MAX_MEDIA, onError: (c) => c.json({ error: 'too_large' }, 413) }));
app.use('/api/*', bodyLimit({ maxSize: 1_200_000, onError: (c) => c.json({ error: 'too_large' }, 413) }));

app.post('/api/auth/logout', async (c) => { await endSession(c); return c.json({ ok: true }); });
app.get('/api/me', (c) => c.json({ user: c.get('user'), csrf: c.get('csrf'), publicUrl: c.env.PUBLIC_URL, org: c.env.GITHUB_ORG }));

/* ---------- Posts ---------- */
const text = (n: number) => z.string().max(n);
const url = text(500).refine((s) => s === '' || safeUrl(s, true) === s);
const PostIn = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(100),
  title_vi: text(200), title_en: text(200), excerpt_vi: text(400), excerpt_en: text(400),
  body_vi: text(100_000), body_en: text(100_000), cover: url, tags: z.array(z.string().trim().min(1).max(30)).max(8),
  kind: z.enum(POST_KINDS).default('article'), project_id: z.string().regex(/^[a-z0-9-]{0,60}$/).default(''), pinned: z.boolean().default(false),
}).refine((p) => p.title_en.trim(), { path: ['title_en'] });

const getPost = (c: Ctx) => c.env.DB.prepare('SELECT p.*, u.name AS author FROM posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?').bind(c.req.param('id') ?? '').first<Post>();
/** Members work on their own posts until publication; after that only admins change them, so nothing skips review. */
const canEdit = (c: Ctx, p: Post) => c.get('user').role === 'admin' || (p.author_id === c.get('user').id && p.status !== 'published');
/** Only admins decide what is pinned to the home page. */
const pin = (c: Ctx, wanted: boolean) => (c.get('user').role === 'admin' && wanted ? 1 : 0);
const canSee = (c: Ctx, p: Post) => c.get('user').role === 'admin' || p.author_id === c.get('user').id || p.status === 'published';

app.get('/api/posts', async (c) => {
  const u = c.get('user');
  const { results } = await c.env.DB.prepare(`SELECT p.id, p.slug, p.title_vi, p.title_en, p.status, p.kind, p.pinned, p.author_id, p.updated_at, p.published_at, u.name AS author
    FROM posts p JOIN users u ON u.id = p.author_id WHERE ? = 'admin' OR p.author_id = ? OR p.status = 'published' ORDER BY p.updated_at DESC LIMIT 500`).bind(u.role, u.id).all();
  return c.json(results);
});
app.get('/api/posts/:id', async (c) => {
  const p = await getPost(c);
  return p && canSee(c, p) ? c.json({ ...p, pinned: !!p.pinned, tags: JSON.parse(p.tags), can_edit: canEdit(c, p) }) : c.json({ error: 'not_found' }, 404);
});
app.post('/api/posts', async (c) => {
  const p = PostIn.parse(await c.req.json()), id = crypto.randomUUID(), t = now();
  await c.env.DB.prepare(`INSERT INTO posts (id, slug, title_vi, title_en, excerpt_vi, excerpt_en, body_vi, body_en, cover, tags, kind, project_id, pinned, author_id, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, p.slug, p.title_vi, p.title_en, p.excerpt_vi, p.excerpt_en, p.body_vi, p.body_en, p.cover, JSON.stringify(p.tags), p.kind, p.project_id, pin(c, p.pinned), c.get('user').id, t, t).run();
  await audit(c, 'post.create', p.slug);
  return c.json({ id }, 201);
});
app.put('/api/posts/:id', async (c) => {
  const cur = await getPost(c);
  if (!cur || !canSee(c, cur)) return c.json({ error: 'not_found' }, 404);
  if (!canEdit(c, cur)) return c.json({ error: 'forbidden' }, 403);
  const body = await c.req.json<Record<string, unknown>>(), p = PostIn.parse(body), version = z.number().int().parse(body.version);
  if (cur.status === 'published' && !p.body_en.trim()) return c.json({ error: 'invalid', fields: ['body_en'] }, 400); // it would vanish from the website
  // The status is checked again in the statement, so a post published meanwhile is not changed by its author.
  const r = await c.env.DB.prepare(`UPDATE posts SET slug=?, title_vi=?, title_en=?, excerpt_vi=?, excerpt_en=?, body_vi=?, body_en=?, cover=?, tags=?, kind=?, project_id=?, pinned=?, updated_at=?, version=version+1
    WHERE id=? AND version=? AND status=?`).bind(p.slug, p.title_vi, p.title_en, p.excerpt_vi, p.excerpt_en, p.body_vi, p.body_en, p.cover, JSON.stringify(p.tags), p.kind, p.project_id, c.get('user').role === 'admin' ? +p.pinned : cur.pinned, now(), cur.id, version, cur.status).run();
  if (!r.meta.changes) return c.json({ error: 'conflict' }, 409);
  await audit(c, 'post.update', p.slug);
  return c.json({ version: version + 1 });
});
app.post('/api/posts/:id/status', async (c) => {
  const cur = await getPost(c);
  if (!cur || !canSee(c, cur)) return c.json({ error: 'not_found' }, 404);
  const { status, version } = z.object({ status: z.enum(['draft', 'review', 'published']), version: z.number().int() }).parse(await c.req.json());
  if (!canEdit(c, cur) || (status === 'published' && c.get('user').role !== 'admin')) return c.json({ error: 'forbidden' }, 403);
  // The website is in English and does not show a post without an English text.
  if (status === 'published' && !(cur.title_en.trim() && cur.body_en.trim())) return c.json({ error: 'invalid', fields: ['body_en'] }, 400);
  // The version check means an admin publishes exactly the text they were shown.
  const r = await c.env.DB.prepare(`UPDATE posts SET status=?, published_at=CASE WHEN ?='published' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at=?, version=version+1
    WHERE id=? AND version=? AND status=?`).bind(status, status, now(), now(), cur.id, version, cur.status).run();
  if (!r.meta.changes) return c.json({ error: 'conflict' }, 409);
  await audit(c, `post.${status}`, cur.slug);
  return c.json({ version: version + 1 });
});
app.delete('/api/posts/:id', async (c) => {
  const cur = await getPost(c);
  if (!cur || !canSee(c, cur)) return c.json({ error: 'not_found' }, 404);
  if (!canEdit(c, cur)) return c.json({ error: 'forbidden' }, 403);
  await c.env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(cur.id).run();
  await audit(c, 'post.delete', cur.slug);
  return c.json({ ok: true });
});
app.post('/api/preview', async (c) => c.json({ html: renderMarkdown(z.object({ text: text(100_000) }).parse(await c.req.json()).text) }));

app.post('/api/media', async (c) => {
  const data = new Uint8Array(await c.req.arrayBuffer());
  if (data.length > MAX_MEDIA) return c.json({ error: 'too_large' }, 413);
  const type = imageType(data);
  if (!type) return c.json({ error: 'not_image' }, 415);
  const used = await c.env.DB.prepare('SELECT COALESCE(SUM(size),0) AS n FROM media WHERE user_id = ?').bind(c.get('user').id).first<number>('n');
  if ((used ?? 0) + data.length > 50 * MAX_MEDIA) return c.json({ error: 'quota' }, 413);
  const id = crypto.randomUUID();
  await c.env.DB.prepare('INSERT INTO media (id, type, size, data, user_id, created_at) VALUES (?,?,?,?,?,?)').bind(id, type, data.length, data, c.get('user').id, now()).run();
  return c.json({ url: `/media/${id}` }, 201);
});

/* ---------- Admins only ---------- */
// Every signed-in member may read the project names, to say which project a post is about.
app.get('/api/project-names', async (c) => c.json((await c.env.DB.prepare('SELECT id, name FROM projects ORDER BY position, name').all()).results));
for (const p of ['members', 'projects', 'settings', 'audit', 'messages', 'overview']) { app.use(`/api/${p}`, requireAdmin); app.use(`/api/${p}/*`, requireAdmin); }

app.get('/api/overview', async (c) => c.json(await c.env.DB.prepare(`SELECT
  (SELECT COUNT(*) FROM messages WHERE status='new') AS messages, (SELECT COUNT(*) FROM posts WHERE status='review') AS review,
  (SELECT COUNT(*) FROM posts WHERE status='draft') AS drafts, (SELECT COUNT(*) FROM members WHERE in_org=1 AND visible=0) AS hidden`).first()));

/* Members: synced from GitHub (positive id) or added by hand (negative id, no sign-in). */
const MemberIn = z.object({ name: text(100), role_vi: text(100), role_en: text(100), focus_vi: text(160), focus_en: text(160), bio_vi: text(600), bio_en: text(600), link: url, photo: url, email: z.union([z.literal(''), z.email().max(200)]), website: url, facebook: url, linkedin: url,
  // A GitHub user name, typed by hand for people who are not synced from the organisation.
  github: z.string().trim().regex(/^(?:[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38})?$/).default(''),
  major_vi: text(120).default(''), major_en: text(120).default(''), school_vi: text(160).default(''), school_en: text(160).default(''), class_of: text(20).default(''),
  visible: z.boolean(), position: z.number().int().min(0).max(9999) });
app.get('/api/members', async (c) => c.json((await c.env.DB.prepare('SELECT * FROM members ORDER BY in_org DESC, position, name, login').all<Member>()).results));
app.post('/api/members', async (c) => {
  const { name } = z.object({ name: text(100).trim().min(1) }).parse(await c.req.json());
  const low = await c.env.DB.prepare('SELECT COALESCE(MIN(github_id), 0) AS n FROM members WHERE github_id < 0').first<number>('n');
  const id = (low ?? 0) - 1;
  await c.env.DB.prepare("INSERT INTO members (github_id, login, name) VALUES (?, '', ?)").bind(id, name).run();
  await audit(c, 'member.create', name);
  return c.json({ id }, 201);
});
app.put('/api/members/:id', async (c) => {
  const m = MemberIn.parse(await c.req.json());
  const r = await c.env.DB.prepare('UPDATE members SET name=?, role_vi=?, role_en=?, focus_vi=?, focus_en=?, bio_vi=?, bio_en=?, link=?, photo=?, email=?, website=?, facebook=?, linkedin=?, github=CASE WHEN github_id < 0 THEN ? ELSE \'\' END, major_vi=?, major_en=?, school_vi=?, school_en=?, class_of=?, visible=?, position=? WHERE github_id=? AND (in_org=1 OR ?=0)')
    .bind(m.name, m.role_vi, m.role_en, m.focus_vi, m.focus_en, m.bio_vi, m.bio_en, m.link, m.photo, m.email, m.website, m.facebook, m.linkedin, m.github, m.major_vi, m.major_en, m.school_vi, m.school_en, m.class_of, +m.visible, m.position, Number(c.req.param('id')), +m.visible).run();
  if (!r.meta.changes) return c.json({ error: 'not_found' }, 404);
  await audit(c, 'member.update', m.name);
  return c.json({ ok: true });
});
app.delete('/api/members/:id', async (c) => {
  // Only people added by hand can be deleted here; GitHub members leave through GitHub.
  const r = await c.env.DB.prepare('DELETE FROM members WHERE github_id=? AND github_id < 0').bind(Number(c.req.param('id'))).run();
  if (!r.meta.changes) return c.json({ error: 'not_found' }, 404);
  await audit(c, 'member.delete', c.req.param('id'));
  return c.json({ ok: true });
});

const ProjectIn = z.object({
  name: text(80).min(1), summary_vi: text(400), summary_en: text(400), image: url, repo: url, site: url, body_vi: text(8000), body_en: text(8000),
  video: text(300).refine((v) => v === '' || videoEmbed(v) !== null, 'Only YouTube or Vimeo links'),
  // The newer fields have defaults, so a client that does not know them still saves.
  gallery: z.array(url.min(1)).max(12).default([]), process_vi: text(8000).default(''), process_en: text(8000).default(''), status: z.enum(PROJECT_STATUS).default(''), stack: text(300).default(''),
  members: z.array(z.object({ member_id: z.number().int(), role_vi: text(100).default(''), role_en: text(100).default('') })).max(30).default([]),
  visible: z.boolean(), position: z.number().int().min(0).max(9999),
});
type ProjectIn = z.infer<typeof ProjectIn>;
/** Replaces the project's contributor list. Ids that are not members are skipped by the SELECT. */
const setMembers = (db: D1Database, id: string, p: ProjectIn) => [
  db.prepare('DELETE FROM project_members WHERE project_id=?').bind(id),
  ...p.members.map((m, i) => db.prepare('INSERT OR IGNORE INTO project_members (project_id, member_id, role_vi, role_en, position) SELECT ?, github_id, ?, ?, ? FROM members WHERE github_id=?').bind(id, m.role_vi, m.role_en, i, m.member_id)),
];
const COLS = ['name', 'summary_vi', 'summary_en', 'image', 'repo', 'site', 'body_vi', 'body_en', 'video', 'gallery', 'process_vi', 'process_en', 'status', 'stack', 'visible', 'position'] as const;
const values = (p: ProjectIn) => COLS.map((k) => (k === 'gallery' ? JSON.stringify(p.gallery) : k === 'visible' ? +p.visible : p[k]));
app.get('/api/projects', async (c) => {
  const [pr, pm] = await c.env.DB.batch([c.env.DB.prepare('SELECT * FROM projects ORDER BY position, name'), c.env.DB.prepare('SELECT project_id, member_id, role_vi, role_en FROM project_members ORDER BY position')]);
  const links = (pm?.results ?? []) as { project_id: string; member_id: number; role_vi: string; role_en: string }[];
  return c.json(((pr?.results ?? []) as Project[]).map((p) => ({ ...p, gallery: JSON.parse(p.gallery) as string[], members: links.filter((x) => x.project_id === p.id).map(({ member_id, role_vi, role_en }) => ({ member_id, role_vi, role_en })) })));
});
app.post('/api/projects', async (c) => {
  const body = await c.req.json<Record<string, unknown>>(), p = ProjectIn.parse(body), id = z.string().regex(/^[a-z0-9-]{1,60}$/).parse(body.id);
  await c.env.DB.batch([c.env.DB.prepare(`INSERT INTO projects (id, ${COLS.join(', ')}) VALUES (?${', ?'.repeat(COLS.length)})`).bind(id, ...values(p)), ...setMembers(c.env.DB, id, p)]);
  await audit(c, 'project.create', id);
  return c.json({ id }, 201);
});
app.put('/api/projects/:id', async (c) => {
  const p = ProjectIn.parse(await c.req.json()), id = c.req.param('id');
  const [r] = await c.env.DB.batch([c.env.DB.prepare(`UPDATE projects SET ${COLS.map((k) => `${k}=?`).join(', ')} WHERE id=?`).bind(...values(p), id), ...setMembers(c.env.DB, id, p)]);
  if (!r?.meta.changes) return c.json({ error: 'not_found' }, 404);
  await audit(c, 'project.update', id);
  return c.json({ ok: true });
});
app.delete('/api/projects/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(c.req.param('id')).run();
  await audit(c, 'project.delete', c.req.param('id'));
  return c.json({ ok: true });
});

/* Inbox: what visitors sent through the contact page. */
app.get('/api/messages', async (c) => c.json((await c.env.DB.prepare("SELECT id, kind, name, email, org, body, lang, created_at, status FROM messages ORDER BY status='handled', created_at DESC LIMIT 300").all<Message>()).results));
app.put('/api/messages/:id', async (c) => {
  const { status } = z.object({ status: z.enum(['new', 'handled']) }).parse(await c.req.json());
  const r = await c.env.DB.prepare('UPDATE messages SET status=? WHERE id=?').bind(status, c.req.param('id')).run();
  if (!r.meta.changes) return c.json({ error: 'not_found' }, 404);
  await audit(c, `message.${status}`, c.req.param('id').slice(0, 8));
  return c.json({ ok: true });
});
app.delete('/api/messages/:id', async (c) => {
  const r = await c.env.DB.prepare('DELETE FROM messages WHERE id=?').bind(c.req.param('id')).run();
  if (!r.meta.changes) return c.json({ error: 'not_found' }, 404);
  await audit(c, 'message.delete', c.req.param('id').slice(0, 8));
  return c.json({ ok: true });
});
const KEYS = ['motto_vi', 'motto_en', 'intro_vi', 'intro_en', 'join_vi', 'join_en', 'email', 'form_url', 'facebook_url', 'location_vi', 'location_en'] as const;
app.get('/api/settings', async (c) => c.json(Object.fromEntries((await c.env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()).results.filter((r) => !r.key.startsWith('_')).map((r) => [r.key, r.value]))));
app.put('/api/settings', async (c) => {
  const s = z.object({ motto_vi: text(120).min(1), motto_en: text(120).min(1), intro_vi: text(800), intro_en: text(800), join_vi: text(800), join_en: text(800), email: z.union([z.literal(''), z.email()]), form_url: url, facebook_url: url, location_vi: text(120), location_en: text(120) }).parse(await c.req.json());
  await c.env.DB.batch(KEYS.map((k) => c.env.DB.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, s[k])));
  await audit(c, 'settings.update');
  return c.json({ ok: true });
});
app.get('/api/audit', async (c) => c.json((await c.env.DB.prepare('SELECT at, login, action, target FROM audit_log ORDER BY id DESC LIMIT 200').all()).results));
app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

/** Every quarter of an hour: READMEs of public repositories become posts on the website. */
export default Object.assign(app, { scheduled: async (_: ScheduledController, env: Env) => { await syncReadmes(env); } });
