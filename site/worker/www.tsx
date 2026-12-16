/** @jsxImportSource hono/jsx */
import { Hono, type Context } from 'hono';
import { raw } from 'hono/html';
import type { Child } from 'hono/jsx';
import { renderMarkdown } from './lib/markdown';
import { serveMedia } from './lib/media';
import type { Env, Member, Post, Project } from './lib/types';

type E = { Bindings: Env };
type Lang = 'vi' | 'en';
type Settings = Record<string, string>;
const T = {
  vi: {
    home: 'Trang chủ', projects: 'Dự án', posts: 'Bài viết', members: 'Thành viên', join: 'Tham gia', skip: 'Tới nội dung chính', theme: 'Đổi giao diện sáng hoặc tối',
    seeProjects: 'Xem các dự án', joinUs: 'Tham gia cùng chúng tôi', allProjects: 'Tất cả dự án', allPosts: 'Tất cả bài viết', latest: 'Bài viết mới', source: 'Mã nguồn', visit: 'Trang web', priv: 'Mã nguồn chưa công khai',
    noPosts: 'Chưa có bài viết nào. Bài đầu tiên đang được viết.', noMembers: 'Danh sách thành viên sẽ sớm có ở đây.', by: 'Viết bởi', only: 'Bài này hiện chỉ có tiếng Anh.',
    nf: 'Không tìm thấy trang này', nfText: 'Địa chỉ có thể đã đổi hoặc gõ nhầm.', back: 'Về trang chủ', shot: 'Giao diện', github: 'GitHub của Noosforge', profile: 'Trang cá nhân',
    steps: [['Chọn một dự án', 'Đọc README và chạy thử trên máy bạn.'], ['Tìm việc vừa sức', 'Xem mục Issues, hoặc mở một issue để hỏi.'], ['Gửi pull request', 'Chúng tôi đọc, góp ý và cùng bạn hoàn thiện.']],
    projDesc: 'Những dự án thật mà chúng tôi đang làm.', postDesc: 'Điều chúng tôi học được khi làm dự án.', memDesc: 'Những người đang làm nên Noosforge.', guide: 'Đọc hướng dẫn đóng góp', mail: 'Hoặc viết cho chúng tôi:',
    lab: 'Phòng thí nghiệm mở',
    pillars: [['Làm dự án thật', 'Không phải bài tập mô phỏng — phần mềm chạy được, người khác dùng được.'], ['Học bằng cách làm', 'Người mới và người có kinh nghiệm cùng xây trên một dự án.'], ['Mở và công khai', 'Mã nguồn, cách làm và điều học được đều công khai trên GitHub.']],
  },
  en: {
    home: 'Home', projects: 'Projects', posts: 'Posts', members: 'Members', join: 'Join', skip: 'Skip to content', theme: 'Switch between light and dark',
    seeProjects: 'See the projects', joinUs: 'Join us', allProjects: 'All projects', allPosts: 'All posts', latest: 'Latest posts', source: 'Source code', visit: 'Website', priv: 'Source not public yet',
    noPosts: 'No posts yet. The first one is being written.', noMembers: 'The member list will be here soon.', by: 'By', only: 'This post is only available in Vietnamese for now.',
    nf: 'This page was not found', nfText: 'The address may have changed or been mistyped.', back: 'Back to home', shot: 'Screenshot of', github: 'Noosforge on GitHub', profile: 'Profile',
    steps: [['Pick a project', 'Read its README and run it on your computer.'], ['Find a task that fits', 'Look at Issues, or open one to ask.'], ['Send a pull request', 'We read it, comment, and finish it with you.']],
    projDesc: 'The real projects we are working on.', postDesc: 'What we learn while building.', memDesc: 'The people who make Noosforge.', guide: 'Read the contributing guide', mail: 'Or write to us:',
    lab: 'An open lab',
    pillars: [['Build real projects', 'Not simulated exercises — software that runs and that people use.'], ['Learn by building', 'Newcomers and experienced builders work on the same project.'], ['Open and public', 'Code, process and lessons all live in the open on GitHub.']],
  },
} as const;
const other = (l: Lang): Lang => (l === 'vi' ? 'en' : 'vi');
/** The field in this language, or in the other one when it is empty. */
const pick = (o: object, f: string, l: Lang) => { const r = o as Record<string, string>; return r[`${f}_${l}`] || r[`${f}_${other(l)}`] || ''; };
const date = (iso: string, l: Lang) => new Intl.DateTimeFormat(l === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso));
const settings = async (db: D1Database): Promise<Settings> => Object.fromEntries((await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()).results.map((r) => [r.key, r.value]));
const PUBLISHED = "p.status='published'";

const app = new Hono<E>();
app.use(async (c, next) => {
  await next();
  const h = c.res.headers;
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin'); h.set('Strict-Transport-Security', 'max-age=31536000');
  if (!h.has('Cache-Control')) h.set('Cache-Control', c.res.status === 200 ? 'public, max-age=60' : 'no-store');
});

const Stroke = ({ cls }: { cls: string }) => <svg class={cls} viewBox="0 0 600 24" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 15 C 90 4, 150 20, 238 12 S 400 5, 470 13 S 560 16, 596 8" /></svg>;

type PageProps = { l: Lang; path: string; title?: string; desc: string; image?: string; article?: boolean; wide?: boolean; children?: Child };
function Page(c: Context<E>, { l, path, title, desc, image, article, children }: PageProps) {
  const t = T[l], base = c.env.PUBLIC_URL, full = title ? `${title} · Noosforge` : 'Noosforge Laboratory';
  const nav = [['/projects', t.projects], ['/posts', t.posts], ['/members', t.members], ['/join', t.join]] as const;
  const img = new URL(image || '/img/og.jpg', base).href;
  return c.html(<>{raw('<!doctype html>')}<html lang={l}>
    <head>
      <meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{full}</title><meta name="description" content={desc} />
      <link rel="canonical" href={`${base}/${l}${path}`} />
      <link rel="alternate" hreflang="vi" href={`${base}/vi${path}`} /><link rel="alternate" hreflang="en" href={`${base}/en${path}`} />
      <link rel="alternate" type="application/rss+xml" title="Noosforge" href={`/${l}/rss.xml`} />
      <meta property="og:title" content={title ?? 'Noosforge Laboratory'} /><meta property="og:description" content={desc} /><meta property="og:type" content={article ? 'article' : 'website'} />
      <meta property="og:image" content={img} /><meta property="og:url" content={`${base}/${l}${path}`} /><meta name="twitter:card" content="summary_large_image" />
      <link rel="icon" href="/img/icon.png" /><link rel="stylesheet" href="/assets/fonts.css" /><link rel="stylesheet" href="/assets/site.css" />
      <script src="/assets/site.js"></script>
    </head>
    <body>
      <a class="skip" href="#main">{t.skip}</a>
      <header class="top"><div class="wrap">
        <a class="brand" href={`/${l}`}><span class="logo" aria-hidden="true"></span><span>Noosforge</span></a>
        <nav aria-label={l === 'vi' ? 'Điều hướng chính' : 'Main'}>{nav.map(([h, n]) => <a href={`/${l}${h}`} aria-current={path.startsWith(h) ? 'page' : undefined}>{n}</a>)}</nav>
        <div class="tools">
          <a href={`/${other(l)}${path}`} hreflang={other(l)} lang={other(l)}>{l === 'vi' ? 'English' : 'Tiếng Việt'}</a>
          <button type="button" id="theme" aria-label={t.theme} title={t.theme}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path class="half" d="M12 3.5a8.5 8.5 0 0 1 0 17z" /></svg></button>
        </div>
      </div></header>
      <main id="main">{children}</main>
      <footer><div class="wrap"><span>Noosforge Laboratory</span><a href={`https://github.com/${c.env.GITHUB_ORG}`}>{t.github}</a><a href={`/${l}/rss.xml`}>RSS</a></div></footer>
    </body></html></>);
}

const ProjectItem = ({ p, l, lead }: { p: Project; l: Lang; lead?: boolean }) => <article class={lead ? 'project lead' : 'project'}>
  {p.image && <img src={p.image} alt={`${T[l].shot} ${p.name}`} loading={lead ? 'eager' : 'lazy'} width="1280" height="800" />}
  <div><h3>{p.name}</h3><p>{pick(p, 'summary', l)}</p>
    <p class="links">{p.repo ? <a href={p.repo}>{T[l].source}</a> : <span>{T[l].priv}</span>}{p.site && <a href={p.site}>{T[l].visit}</a>}</p></div>
</article>;
const PostRow = ({ p, l }: { p: Post; l: Lang }) => <li><time datetime={p.published_at!}>{date(p.published_at!, l)}</time><div><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p></div></li>;
const projects = async (c: Context<E>) => (await c.env.DB.prepare('SELECT * FROM projects WHERE visible=1 ORDER BY position, name').all<Project>()).results;
const posts = async (c: Context<E>, n: number) => (await c.env.DB.prepare(`SELECT p.*, u.name AS author FROM posts p JOIN users u ON u.id=p.author_id WHERE ${PUBLISHED} ORDER BY p.published_at DESC LIMIT ?`).bind(n).all<Post>()).results;

app.get('/', (c) => {
  c.header('Vary', 'Accept-Language'); c.header('Cache-Control', 'private, max-age=0');
  const want = (c.req.header('Accept-Language') ?? 'vi').toLowerCase(), vi = want.indexOf('vi'), en = want.indexOf('en');
  return c.redirect(en >= 0 && (vi < 0 || en < vi) ? '/en' : '/vi');
});
app.get('/media/:id', serveMedia);
app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nSitemap: ${c.env.PUBLIC_URL}/sitemap.xml\n`));
app.get('/sitemap.xml', async (c) => {
  const ps = await posts(c, 1000), paths = ['', '/projects', '/posts', '/members', '/join', ...ps.map((p) => `/posts/${p.slug}`)];
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.flatMap((p) => ['vi', 'en'].map((l) => `<url><loc>${c.env.PUBLIC_URL}/${l}${p}</loc></url>`)).join('')}</urlset>`, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
});

const site = new Hono<E>();
const lang = (c: Context<E>) => c.req.param('lang') as Lang;
site.get('/', async (c) => {
  const l = lang(c), t = T[l], [s, pr, po] = await Promise.all([settings(c.env.DB), projects(c), posts(c, 3)]);
  return Page(c, { l, path: '', desc: pick(s, 'intro', l), children: <>
    <section class="hero"><div class="wrap">
      <div><p class="eyebrow">{t.lab}</p><h1>{pick(s, 'motto', l)}</h1><Stroke cls="underline" /><p>{pick(s, 'intro', l)}</p>
        <p class="actions"><a class="button" href={`/${l}/projects`}>{t.seeProjects}</a><a href={`/${l}/join`}>{t.joinUs}</a></p></div>
      <div class="mark" aria-hidden="true"></div>
    </div></section>
    <section class="wrap"><ul class="pillars">{t.pillars.map(([h, p]) => <li><h2>{h}</h2><p>{p}</p></li>)}</ul></section>
    <section class="wrap"><h2>{t.projects}</h2><div class="projects">{pr.slice(0, 3).map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}</div><p class="more"><a href={`/${l}/projects`}>{t.allProjects}</a></p></section>
    <section class="wrap"><h2>{t.latest}</h2>{po.length ? <><ol class="posts">{po.map((p) => <PostRow p={p} l={l} />)}</ol><p class="more"><a href={`/${l}/posts`}>{t.allPosts}</a></p></> : <p class="empty">{t.noPosts}</p>}</section>
  </> });
});
const Head = ({ h, p }: { h: string; p: string }) => <div class="head"><div class="wrap"><h1>{h}</h1><p>{p}</p></div></div>;
site.get('/projects', async (c) => { const l = lang(c), t = T[l], pr = await projects(c); return Page(c, { l, path: '/projects', title: t.projects, desc: t.projDesc, children: <><Head h={t.projects} p={t.projDesc} /><section class="wrap"><div class="projects">{pr.map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}</div></section></> }); });
site.get('/posts', async (c) => { const l = lang(c), t = T[l], po = await posts(c, 200); return Page(c, { l, path: '/posts', title: t.posts, desc: t.postDesc, children: <><Head h={t.posts} p={t.postDesc} /><section class="wrap">{po.length ? <ol class="posts">{po.map((p) => <PostRow p={p} l={l} />)}</ol> : <p class="empty">{t.noPosts}</p>}</section></> }); });
site.get('/posts/:slug', async (c) => {
  const l = lang(c), t = T[l], p = await c.env.DB.prepare(`SELECT p.*, u.name AS author FROM posts p JOIN users u ON u.id=p.author_id WHERE p.slug=? AND ${PUBLISHED}`).bind(c.req.param('slug')).first<Post>();
  if (!p) return c.notFound();
  const own = l === 'vi' ? p.body_vi : p.body_en, tags = JSON.parse(p.tags) as string[];
  return Page(c, { l, path: `/posts/${p.slug}`, title: pick(p, 'title', l), desc: pick(p, 'excerpt', l), image: p.cover, article: true, children: <article class="wrap post">
    <h1>{pick(p, 'title', l)}</h1><p class="meta">{t.by} {p.author}, <time datetime={p.published_at!}>{date(p.published_at!, l)}</time>{tags.length > 0 && <span>{tags.join(', ')}</span>}</p>
    {p.cover && <img class="cover" src={p.cover} alt="" />}{!own && <p class="note">{t.only}</p>}
    <div class="prose" lang={own ? l : other(l)}>{raw(renderMarkdown(pick(p, 'body', l)))}</div></article> });
});
site.get('/members', async (c) => {
  const l = lang(c), t = T[l], m = (await c.env.DB.prepare('SELECT * FROM members WHERE visible=1 AND in_org=1 ORDER BY position, name').all<Member>()).results;
  return Page(c, { l, path: '/members', title: t.members, desc: t.memDesc, children: <><Head h={t.members} p={t.memDesc} /><section class="wrap">{m.length ? <ul class="people">{m.map((x) => <li>
    {x.avatar && <img src={x.avatar} alt="" width="96" height="96" loading="lazy" />}<div><h2>{x.name || x.login}</h2>{pick(x, 'role', l) && <p class="role">{pick(x, 'role', l)}</p>}<p>{pick(x, 'bio', l)}</p>
      <p class="links"><a href={`https://github.com/${x.login}`}>@{x.login}</a>{x.link && <a href={x.link}>{t.profile}</a>}</p></div></li>)}</ul> : <p class="empty">{t.noMembers}</p>}</section></> });
});
site.get('/join', async (c) => {
  const l = lang(c), t = T[l], s = await settings(c.env.DB), org = `https://github.com/${c.env.GITHUB_ORG}`;
  return Page(c, { l, path: '/join', title: t.join, desc: pick(s, 'join', l), children: <><Head h={t.joinUs} p={pick(s, 'join', l)} /><section class="wrap">
    <ol class="steps">{t.steps.map(([h, p]) => <li><h2>{h}</h2><p>{p}</p></li>)}</ol>
    <p class="actions"><a class="button" href={org}>{t.github}</a><a href={`${org}/.github/blob/main/CONTRIBUTING${l === 'vi' ? '.vi' : ''}.md`}>{t.guide}</a></p>
    {s.email && <p>{t.mail} <a href={`mailto:${s.email}`}>{s.email}</a></p>}</section></> });
});
const x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
site.get('/rss.xml', async (c) => {
  const l = lang(c), b = `${c.env.PUBLIC_URL}/${l}`, ps = await posts(c, 30);
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Noosforge</title><link>${b}</link><description>${x(T[l].postDesc)}</description><language>${l}</language>${ps.map((p) =>
    `<item><title>${x(pick(p, 'title', l))}</title><link>${b}/posts/${p.slug}</link><guid>${b}/posts/${p.slug}</guid><pubDate>${new Date(p.published_at!).toUTCString()}</pubDate><description>${x(pick(p, 'excerpt', l))}</description></item>`).join('')}</channel></rss>`, 200, { 'Content-Type': 'application/rss+xml; charset=utf-8' });
});
app.route('/:lang{vi|en}', site);
app.notFound((c) => {
  const l: Lang = c.req.path.startsWith('/en') ? 'en' : 'vi', t = T[l];
  c.status(404);
  return Page(c, { l, path: '', title: t.nf, desc: t.nfText, children: <><Head h={t.nf} p={t.nfText} /><section class="wrap"><p><a class="button" href={`/${l}`}>{t.back}</a></p></section></> });
});
export default app;
