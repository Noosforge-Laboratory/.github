/** @jsxImportSource hono/jsx */
import { Hono, type Context } from 'hono';
import { raw } from 'hono/html';
import type { Child } from 'hono/jsx';
import { renderMarkdown } from './lib/markdown';
import { serveMedia, videoEmbed } from './lib/media';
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
    about: 'Giới thiệu',
    aboutLede: 'Một phòng thí nghiệm mở, nơi người trẻ học nghề bằng cách làm nghề.',
    aboutBody: [
      ['Noosforge là gì', 'Noosforge Laboratory là một tập thể mở gồm những người trẻ cùng xây phần mềm thật — công cụ, dịch vụ và nghiên cứu — rồi chia sẻ công khai cả mã nguồn lẫn điều học được. Không phải một lớp học, cũng không phải vườn ươm: đây là một xưởng nơi bạn học nghề bằng cách làm nghề.'],
      ['Vì sao chúng tôi tồn tại', 'Người trẻ học nhanh nhất khi được làm việc thật, có người đi cùng, và tạo ra thứ người khác thật sự dùng. Chúng tôi dựng nên chỗ để điều đó xảy ra: những dự án đủ lớn để đáng làm, đủ mở để ai cũng bắt đầu được.'],
      ['Dành cho ai', 'Sinh viên, lập trình viên mới, và bất kỳ ai muốn học bằng cách xây — dù bạn ở đâu. Chỉ cần tò mò, kiên trì, và sẵn sàng làm việc công khai.'],
      ['Chúng tôi ở đâu', 'Noosforge khởi nguồn từ Việt Nam và làm việc hoàn toàn công khai trên GitHub. Mã nguồn, thảo luận và tiến độ đều mở, nên cộng tác viên từ bất cứ đâu cũng tham gia được. Chúng tôi làm việc bằng cả tiếng Anh và tiếng Việt.'],
    ],
    howH: 'Cách chúng tôi làm việc',
    howSteps: [['Chọn một dự án', 'Tìm một dự án bạn thấy cuốn hút và bắt tay vào một việc nhỏ.'], ['Xây cùng nhau', 'Làm chung với người mới và người có kinh nghiệm, góp ý qua lại công khai.'], ['Đưa ra thật', 'Hoàn thiện đến mức người khác dùng được, không dừng ở bản demo.'], ['Chia sẻ điều học được', 'Viết lại cách làm và bài học để người sau đi nhanh hơn.']],
    valuesH: 'Giá trị của chúng tôi',
    valuesList: [['Làm thứ thật', 'Ưu tiên phần mềm chạy được hơn là slide và lời hứa.'], ['Học công khai', 'Sai ở nơi ai cũng thấy, và sửa cũng ở đó.'], ['Giúp nhau đi lên', 'Người biết trước chỉ lại người tới sau.'], ['Làm xong rồi kể lại', 'Đưa sản phẩm ra, rồi chia sẻ cách mình làm.']],
    contact: 'Liên hệ', apply: 'Đăng ký tham gia', based: 'Đặt tại',
    work: 'Dự án nổi bật', journal: 'Nhật ký', ctaH: 'Bắt đầu xây cùng chúng tôi.', demo: 'Video demo', overview: 'Giới thiệu', statement: ['Làm thật.', 'Học công khai.'],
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
    about: 'About',
    aboutLede: 'An open lab where young people learn the craft by practising it.',
    aboutBody: [
      ['What Noosforge is', 'Noosforge Laboratory is an open collective of young people building real software — tools, services and research — and sharing both the code and the lessons in public. It is not a class and not an incubator: it is a workshop where you learn the craft by practising it.'],
      ['Why we exist', 'Young people learn fastest when the work is real, someone builds alongside them, and the result is something others actually use. We create the place for that to happen: projects big enough to be worth doing, open enough for anyone to start.'],
      ['Who it is for', 'Students, new developers, and anyone who wants to learn by building — wherever you are in the world. All it takes is curiosity, persistence, and a willingness to work in the open.'],
      ['Where we are', 'Noosforge started in Vietnam and works fully in the open on GitHub. The code, the discussion and the progress are all public, so collaborators from anywhere can take part. We work in both English and Vietnamese.'],
    ],
    howH: 'How we work',
    howSteps: [['Pick a project', 'Find one that pulls you in and take on a small first task.'], ['Build it together', 'Work with newcomers and experienced builders, reviewing in the open.'], ['Ship it for real', 'Finish to the point where people can use it, not just a demo.'], ['Share what you learned', 'Write down how you did it so the next person moves faster.']],
    valuesH: 'What we value',
    valuesList: [['Build real things', 'Working software over slides and promises.'], ['Learn in the open', 'Make mistakes where others can see them, and fix them there too.'], ['Help each other up', 'Those who know pass it on to those arriving.'], ['Ship, then tell the story', 'Put the work out, then share how it was made.']],
    contact: 'Contact', apply: 'Apply to join', based: 'Based in',
    work: 'Selected work', journal: 'Journal', ctaH: 'Start building with us.', demo: 'Demo video', overview: 'Overview', statement: ['Build real.', 'Learn in the open.'],
  },
} as const;
const other = (l: Lang): Lang => (l === 'vi' ? 'en' : 'vi');
/** The field in this language, or in the other one when it is empty. */
const pick = (o: object, f: string, l: Lang) => { const r = o as Record<string, string>; return r[`${f}_${l}`] || r[`${f}_${other(l)}`] || ''; };
const date = (iso: string, l: Lang) => new Intl.DateTimeFormat(l === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso));
const settings = async (db: D1Database): Promise<Settings> => Object.fromEntries((await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()).results.map((r) => [r.key, r.value]));
const ASCII_LOGO = "█▄  █ ▄▀▀▀▄ ▄▀▀▀▄ ▄▀▀▀▀ █▀▀▀▀ ▄▀▀▀▄ █▀▀▀▄ ▄▀▀▀▄ █▀▀▀▀\n█ ▀▄█ █   █ █   █ ▀▄▄▄  █▄▄▄  █   █ █▄▄▄▀ █ ▄▄▄ █▄▄▄\n█   █ █   █ █   █     █ █     █   █ █ ▀▄  █   █ █\n▀   ▀  ▀▀▀   ▀▀▀  ▀▀▀▀  ▀      ▀▀▀  ▀   ▀  ▀▀▀  ▀▀▀▀▀";
const ASCII_LOOP = " ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐\n │ 01           │    │ 02           │    │ 03           │    │ 04           │\n │ PICK         │───▶│ BUILD        │───▶│ REVIEW       │───▶│ SHIP         │\n │ a small task │    │ in the open  │    │ learn why    │    │ + tell how   │\n └──────────────┘    └──────────────┘    └──────────────┘    └───────┬──────┘\n         ▲                                                           │\n         └───────────────────── repeat, a little harder ─────────────┘";
const SESSION: [string, string][] = [['cmd', 'git clone github.com/Noosforge-Laboratory/noosync'], ['cmd', 'git switch -c fix/first-task'], ['out', 'picked: one small task, a few sessions'], ['cmd', 'cargo test'], ['ok', 'test result: ok'], ['cmd', 'git push origin fix/first-task'], ['ok', 'pull request opened, review requested'], ['out', 'reviewer: here is why this line matters...'], ['ok', 'merged, shipped to users'], ['cmd', 'echo "what I learned" >> journal.md']];
const PUBLISHED = "p.status='published'";

const app = new Hono<E>();
app.use(async (c, next) => {
  await next();
  const h = c.res.headers;
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'none'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'");
  h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin'); h.set('Strict-Transport-Security', 'max-age=31536000');
  if (!h.has('Cache-Control')) h.set('Cache-Control', c.res.status === 200 ? 'public, max-age=60' : 'no-store');
});

type PageProps = { l: Lang; path: string; title?: string; desc: string; image?: string; article?: boolean; wide?: boolean; children?: Child };
function Page(c: Context<E>, { l, path, title, desc, image, article, children }: PageProps) {
  const t = T[l], base = c.env.PUBLIC_URL, full = title ? `${title} · Noosforge` : 'Noosforge Laboratory';
  const nav = [['/about', t.about], ['/projects', t.projects], ['/posts', t.posts], ['/members', t.members], ['/join', t.join]] as const;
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
      <footer><div class="wrap"><pre class="ascii logo-art" aria-hidden="true">{ASCII_LOGO}</pre></div><div class="wrap"><span>Noosforge Laboratory</span><a href={`https://github.com/${c.env.GITHUB_ORG}`}>{t.github}</a><a href={`/${l}/rss.xml`}>RSS</a></div></footer>
    </body></html></>);
}

const ProjectItem = ({ p, l, lead }: { p: Project; l: Lang; lead?: boolean }) => {
  const href = `/${l}/projects/${p.id}`;
  return <article class={lead ? 'project lead reveal' : 'project reveal'}>
    {p.image && <span class="shot"><img src={p.image} alt={`${T[l].shot} ${p.name}`} loading={lead ? 'eager' : 'lazy'} width="1280" height="800" /></span>}
    <div><h3><a href={href}>{p.name}</a></h3><p>{pick(p, 'summary', l)}</p>
      <p class="links">{p.repo ? <a href={p.repo}>{T[l].source}</a> : <span>{T[l].priv}</span>}{p.site && <a href={p.site}>{T[l].visit}</a>}</p></div>
  </article>;
};
const PostRow = ({ p, l }: { p: Post; l: Lang }) => <li class="reveal">{p.cover && <span class="shot"><img src={p.cover} alt="" loading="lazy" width="1200" height="600" /></span>}<time datetime={p.published_at!}>{date(p.published_at!, l)}</time><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p></li>;
const projects = async (c: Context<E>) => (await c.env.DB.prepare('SELECT * FROM projects WHERE visible=1 ORDER BY position, name').all<Project>()).results;
const posts = async (c: Context<E>, n: number) => (await c.env.DB.prepare(`SELECT p.*, u.name AS author FROM posts p JOIN users u ON u.id=p.author_id WHERE ${PUBLISHED} ORDER BY p.published_at DESC LIMIT ?`).bind(n).all<Post>()).results;

app.get('/', (c) => c.redirect('/en'));
app.get('/media/:id', serveMedia);
app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nSitemap: ${c.env.PUBLIC_URL}/sitemap.xml\n`));
app.get('/sitemap.xml', async (c) => {
  const ps = await posts(c, 1000), pr = await projects(c), paths = ['', '/about', '/projects', '/posts', '/members', '/join', ...pr.map((p) => `/projects/${p.id}`), ...ps.map((p) => `/posts/${p.slug}`)];
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.flatMap((p) => ['vi', 'en'].map((l) => `<url><loc>${c.env.PUBLIC_URL}/${l}${p}</loc></url>`)).join('')}</urlset>`, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
});

const site = new Hono<E>();
const lang = (c: Context<E>) => c.req.param('lang') as Lang;
site.get('/', async (c) => {
  const l = lang(c), t = T[l], [s, pr, all] = await Promise.all([settings(c.env.DB), projects(c), posts(c, 200)]), po = all.slice(0, 3);
  return Page(c, { l, path: '', desc: pick(s, 'intro', l), children: <>
    <section class="hero"><canvas class="rain" aria-hidden="true"></canvas><div class="grid" aria-hidden="true"></div><div class="glow" aria-hidden="true"></div><div class="scan" aria-hidden="true"></div><div class="mark" aria-hidden="true"></div><div class="wrap">
      <p class="tabs"><a href="#main">index.page</a><a href="#principles">principles.section</a><a href="#work">work.section</a>{po.length > 0 && <a href="#journal">journal.section</a>}<a href="#loop">loop.section</a><a href="#join">join.section</a><span id="clock" aria-hidden="true"></span></p>
      <div class="inner">
        <h1>{pick(s, 'motto', l)}</h1><p class="lead">{pick(s, 'intro', l)}</p>
        <p class="actions"><a class="button" href={`/${l}/projects`}>{t.seeProjects}</a><a class="button ghost" href={`/${l}/about`}>{t.about}</a></p>
      </div>
      <div class="console"><p class="bar"><span>noosforge.status</span><span>{t.lab}</span></p><dl>
        <div><dt>{t.projects}</dt><dd><b>{String(pr.length).padStart(2, '0')}</b></dd></div>
        <div><dt>{t.posts}</dt><dd><b>{String(all.length).padStart(2, '0')}</b></dd></div>
        <div><dt>{l === 'vi' ? 'Mã nguồn' : 'Source'}</dt><dd>{l === 'vi' ? 'Mở' : 'Open'}</dd></div>
        <div><dt>{l === 'vi' ? 'Ngôn ngữ' : 'Languages'}</dt><dd>VI / EN</dd></div>
      </dl>
      <div class="term" aria-hidden="true"><p class="bar"><span>session.demo</span><span>{l === 'vi' ? 'minh hoạ' : 'illustration'}</span></p><pre id="term">{SESSION.map(([k, v]) => <span class={k}>{v}{'\n'}</span>)}</pre></div>
      </div>
    </div></section>
    <section class="band" id="principles"><div class="wrap"><p class="statement reveal">{t.statement[0]} <em>{t.statement[1]}</em></p><ul class="pillars">{t.pillars.map(([h, p]) => <li class="reveal"><h3>{h}</h3><p>{p}</p></li>)}</ul></div></section>
    <section class="band" id="loop"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.howH}</p><h2>{l === 'vi' ? 'Một vòng làm việc' : 'One working loop'}</h2></div><a class="more" href={`/${l}/about`}>{t.about}</a></div>
      <pre class="ascii reveal" role="img" aria-label={t.howSteps.map(([h]) => h).join(' → ')}>{ASCII_LOOP.split('\n').map((x) => x.padEnd(80)).join('\n')}</pre>
    </div></section>
    <section class="band" id="work"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.work}</p><h2>{t.projects}</h2></div><a class="more" href={`/${l}/projects`}>{t.allProjects}</a></div>
      <div class="projects">{pr.slice(0, 3).map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}</div>
    </div></section>
    {po.length > 0 && <section class="band" id="journal"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.journal}</p><h2>{t.latest}</h2></div><a class="more" href={`/${l}/posts`}>{t.allPosts}</a></div>
      <ol class="posts">{po.map((p) => <PostRow p={p} l={l} />)}</ol>
    </div></section>}
    <section class="band cta" id="join"><div class="wrap reveal">
      <pre aria-hidden="true">{'def join(self):\n    pick("a small task")\n    build(in_the_open=True)'}</pre><pre aria-hidden="true">{'while learning:\n    ship()\n    share("what you learned")'}</pre>
      <p class="eyebrow">{t.join}</p><h2>{t.ctaH}</h2>
      <p class="actions"><a class="button" href={`/${l}/join`}>{t.joinUs}</a></p>
    </div></section>
  </> });
});
const Head = ({ h, p }: { h: string; p: string }) => <div class="head"><div class="wrap"><h1>{h}</h1><p>{p}</p></div></div>;
site.get('/about', (c) => {
  const l = lang(c), t = T[l];
  return Page(c, { l, path: '/about', title: t.about, desc: t.aboutLede, children: <>
    <Head h={t.about} p={t.aboutLede} />
    <section class="wrap"><div class="blocks">{t.aboutBody.map(([h, p]) => <div><h2>{h}</h2><p>{p}</p></div>)}</div></section>
    <section class="wrap"><h2>{t.howH}</h2><ol class="steps">{t.howSteps.map(([h, p]) => <li><h3>{h}</h3><p>{p}</p></li>)}</ol></section>
    <section class="wrap"><h2>{t.valuesH}</h2><ul class="pillars">{t.valuesList.map(([h, p]) => <li><h3>{h}</h3><p>{p}</p></li>)}</ul></section>
  </> });
});
site.get('/projects', async (c) => { const l = lang(c), t = T[l], pr = await projects(c); return Page(c, { l, path: '/projects', title: t.projects, desc: t.projDesc, children: <><Head h={t.projects} p={t.projDesc} /><section class="wrap"><div class="projects">{pr.map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}</div></section></> }); });
site.get('/projects/:id', async (c) => {
  const l = lang(c), t = T[l];
  const p = await c.env.DB.prepare('SELECT * FROM projects WHERE id=? AND visible=1').bind(c.req.param('id')).first<Project>();
  if (!p) return c.notFound();
  const embed = p.video ? videoEmbed(p.video) : null, body = pick(p, 'body', l);
  return Page(c, { l, path: `/projects/${p.id}`, title: p.name, desc: pick(p, 'summary', l), image: p.image || undefined, children: <>
    <Head h={p.name} p={pick(p, 'summary', l)} />
    <section class="wrap project-detail">
      <p class="actions"><a class="back" href={`/${l}/projects`}>{t.allProjects}</a>{p.repo && <a class="button ghost" href={p.repo}>{t.source}</a>}{p.site && <a class="button" href={p.site}>{t.visit}</a>}</p>
      {embed
        ? <div class="embed reveal"><iframe src={embed} title={`${t.demo} — ${p.name}`} loading="lazy" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
        : p.image && <span class="cover reveal"><img src={p.image} alt={`${t.shot} ${p.name}`} width="1280" height="800" /></span>}
      {body && <div class="prose reveal" lang={l}>{raw(renderMarkdown(body))}</div>}
    </section>
  </> });
});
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
    {x.avatar && <img src={x.avatar} alt="" width="96" height="96" loading="lazy" />}<div><h2>{x.name || x.login}</h2>{pick(x, 'role', l) && <p class="role">{pick(x, 'role', l)}</p>}{pick(x, 'focus', l) && <p class="focus">{pick(x, 'focus', l)}</p>}<p>{pick(x, 'bio', l)}</p>
      <p class="links"><a href={`https://github.com/${x.login}`}>@{x.login}</a>{x.link && <a href={x.link}>{t.profile}</a>}</p></div></li>)}</ul> : <p class="empty">{t.noMembers}</p>}</section></> });
});
site.get('/join', async (c) => {
  const l = lang(c), t = T[l], s = await settings(c.env.DB), org = `https://github.com/${c.env.GITHUB_ORG}`;
  const guideUrl = `${org}/.github/blob/main/CONTRIBUTING${l === 'vi' ? '.vi' : ''}.md`, loc = pick(s, 'location', l);
  return Page(c, { l, path: '/join', title: t.join, desc: pick(s, 'join', l), children: <><Head h={t.joinUs} p={pick(s, 'join', l)} />
    <section class="wrap">
      <ol class="steps">{t.steps.map(([h, p]) => <li><h2>{h}</h2><p>{p}</p></li>)}</ol>
      <p class="actions">{s.form_url ? <><a class="button" href={s.form_url}>{t.apply}</a><a href={org}>{t.github}</a></> : <a class="button" href={org}>{t.github}</a>}<a href={guideUrl}>{t.guide}</a></p>
    </section>
    <section class="wrap"><h2>{t.contact}</h2>
      <ul class="contact">
        {s.email && <li><a href={`mailto:${s.email}`}>{s.email}</a></li>}
        <li><a href={org}>{t.github}</a></li>
        {s.facebook_url && <li><a href={s.facebook_url}>Facebook</a></li>}
      </ul>
      {loc && <p class="based">{t.based} {loc}</p>}
    </section></> });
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
