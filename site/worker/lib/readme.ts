import { esc, renderDoc, safeUrl, slug, type TocItem } from './markdown';
import type { Env, Readme } from './types';

/* ---------- What a README says about itself ---------- */
const words = (html: string) => html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Without blank lines around it. Spaces before the first line stay, because four of them mean code. */
const tidy = (s: string) => s.replace(/^(?:[ \t]*\n)+/, '').trimEnd();
/** Our READMEs open with a centred block: logo, name, one or two sentences, badges, links. The page shows name and sentences itself, so the block is taken out. */
export function splitReadme(src: string, name: string): { title: string; excerpt: string; body: string } {
  const text = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const head = /^(?:\s|<a (?:id|name)="[^"<>]*">\s*<\/a>|<!--[\s\S]*?-->)*<div align="center">([\s\S]*?)<\/div>/i.exec(text);
  const h1 = head && (/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/i.exec(head[1]!)?.[1] ?? /^# (.+)$/m.exec(head[1]!)?.[1]);
  if (head && h1) {
    const says = [...head[1]!.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map((m) => m[1]!).filter((p) => !/<(img|a)\b/i.test(p)).map(words).filter(Boolean).slice(0, 2);
    return { title: words(h1) || name, excerpt: says.map((x) => (/[.!?…:]$/.test(x) ? x : `${x}.`)).join(' ').slice(0, 400), body: tidy(text.slice(head[0].length).replace(/^\s*(?:---+|\*\*\*+)[ \t]*\n/, '')) };
  }
  const own = /^\s*# (.+)\n/.exec(text), body = tidy(own ? text.slice(own[0].length) : text);
  const first = body.split(/\n\s*\n/).map((x) => x.trim()).find((x) => /^[\p{L}\p{N}*_[]/u.test(x) && !/^\[!\[/.test(x)) ?? '';
  return { title: own ? words(own[1]!.replace(/[*_`]/g, '')) : name, excerpt: words(first.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '')).slice(0, 300), body };
}

/** How much there is to read, for the reading time: no code, tags or addresses. */
export const readable = (body: string) => body.replace(/^```[\s\S]*?^```/gm, '').replace(/<[^>]*>/g, '').replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, '').replace(/[|\s-]{2,}/g, ' ').length;

/* ---------- Showing it ---------- */
/** Tags a README may use, and their attributes. Everything else is shown as text, or dropped when it only lays out. */
const TAGS: Record<string, readonly string[]> = { a: ['href', 'title'], img: ['src', 'alt', 'width'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], ...Object.fromEntries(['b', 'strong', 'i', 'em', 'code', 'kbd', 'sub', 'sup', 'br', 'p', 'table', 'thead', 'tbody', 'tr', 'ul', 'ol', 'li', 'blockquote', 'details', 'summary', 'h2', 'h3', 'h4', 'del', 'hr'].map((t) => [t, []])) };
const LAYOUT = new Set(['div', 'span', 'center', 'picture', 'source', 'font']);
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z][\w:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/gi;
/** Pictures that only carry a number or a state. They are made for the page on GitHub. */
const BADGE = /^https:\/\/(?:img\.shields\.io|badge\.fury\.io|badgen\.net)\/|\/badge\.svg(?:\?|$)/;
const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|[/\\]{2})/i;
const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const IMAGE = /\.(png|jpe?g|gif|webp|svg)$/i;
const text = (s: string) => s.replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z][a-z0-9]*);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescape = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function renderReadme(src: string, { org, repo, branch, lang }: { org: string; repo: string; branch: string; lang: 'vi' | 'en' }): { html: string; toc: TocItem[] } {
  const home = `https://github.com/${org}/${repo}`, anchors = new Map<string, string>();
  const anchor = (raw: string) => {
    let a = raw; try { a = decodeURIComponent(raw); } catch { /* keep it as written */ }
    const id = `s-${slug(a)}`; anchors.set(id, a); return `#${id}`;
  };
  const link = (raw: string): string | null => {
    const u = raw.trim(), base = `${home}/blob/${branch}/`;
    if (u.startsWith('#')) return u === '#top' ? '#main' : anchor(u.slice(1));
    if (ABSOLUTE.test(u)) return /^[/\\]/.test(u) ? null : safeUrl(u);
    // A path inside the repository, or beside it: on GitHub "../../releases" leads to the releases.
    let p: URL; try { p = new URL(u.startsWith('/') ? `.${u}` : u, base); } catch { return null; }
    if (p.origin !== 'https://github.com') return null;
    const own = p.href.startsWith(base) && /^readme(\.vi)?\.md$/i.exec(p.pathname.slice(new URL(base).pathname.length));
    return own ? `/${own[1] ? 'vi' : 'en'}/posts/readme/${repo}` : p.href;
  };
  /** Pictures come from this site (see serveReadmeFile), as its privacy page promises. One that lies elsewhere becomes a link. */
  const file = (raw: string): string | null => {
    const u = raw.trim(), base = `https://raw.githubusercontent.com/${org}/${repo}/${branch}/`;
    let p: URL; try { p = new URL(!ABSOLUTE.test(u) && u.startsWith('/') ? `.${u}` : u, base); } catch { return null; }
    const at = p.origin === 'https://raw.githubusercontent.com' ? new RegExp(`^/${org}/([\\w.-]+)/(?:HEAD|main|${branch.replace(/[^\w-]/g, '\\$&')})/(.+)$`, 'i').exec(p.pathname) : null;
    return at && IMAGE.test(at[2]!) ? `/readme-files/${at[1]}/${at[2]}` : null;
  };
  const picture = (src: string, alt: string, width = '', cls = '') => {
    const u = file(src), far = u ? null : safeUrl(src, true);
    if (u) return `<img${cls && ` class="${cls}"`} src="${esc(u)}" alt="${esc(alt)}"${/^\d{1,4}$/.test(width) ? ` width="${width}"` : ''} loading="lazy">`;
    return far?.startsWith('https:') && !BADGE.test(far) ? `<a href="${esc(far)}" rel="noopener nofollow">${esc(alt || far)}</a>` : '';
  };
  let dark = ''; // the picture for dark pages, until its <img> comes
  const html = (raw: string) => {
    let out = '', at = 0;
    for (const m of raw.matchAll(TAG)) {
      out += text(raw.slice(at, m.index)); at = m.index + m[0].length;
      const name = m[2]?.toLowerCase();
      if (!name) continue; // a comment
      const attrs = Object.fromEntries([...(m[3] ?? '').matchAll(/([a-z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gi)].map((a) => [a[1]!.toLowerCase(), unescape(a[2] ?? a[3] ?? a[4] ?? '')]));
      if (name === 'source' && /dark/.test(attrs.media ?? '')) dark = (attrs.srcset ?? '').split(/[\s,]/)[0]!;
      if (name === 'picture' && m[1]) dark = '';
      if (LAYOUT.has(name)) continue;
      const may = TAGS[name];
      if (!may) { out += esc(m[0]); continue; }
      if (m[1]) { out += `</${name}>`; continue; }
      if (name === 'img') {
        const src = attrs.src ?? '', alt = attrs.alt ?? '', two = dark && file(src) && file(dark);
        out += two ? picture(src, alt, attrs.width, 'on-light') + picture(dark, alt, attrs.width, 'on-dark') : picture(src, alt, attrs.width);
        dark = ''; continue;
      }
      const href = name === 'a' && attrs.href ? link(attrs.href) : null;
      out += `<${name}${may.map((k) => (k === 'href' ? (href ? ` href="${esc(href)}"${/^https?:/.test(href) ? ' rel="noopener nofollow"' : ''}` : '') : attrs[k] && (k === 'title' || /^\d{1,2}$/.test(attrs[k])) ? ` ${k}="${esc(attrs[k])}"` : '')).join('')}>`;
    }
    return out + text(raw.slice(at));
  };
  const doc = renderDoc(src, {
    html, link, image: (s, alt) => picture(s, alt),
    diagram: `<p class="diagram"><a href="${esc(home)}#readme" rel="noopener nofollow">${lang === 'vi' ? 'Xem sơ đồ này trên GitHub' : 'See this diagram on GitHub'}</a></p>\n`,
  });
  const ids = new Set(doc.toc.map((t) => t.id));
  return { toc: doc.toc, html: doc.html
    // GitHub counts the number in "1. Goal" as part of the name of a section, this site does not. A section without a name here is read on GitHub.
    .replace(/ href="#(s-[a-z0-9-]*)"/g, (all, id: string) => { const bare = id.replace(/^s-\d{1,2}-/, 's-'); return ids.has(id) ? all : ids.has(bare) ? ` href="#${bare}"` : ` href="${esc(`${home}#${encodeURIComponent(anchors.get(id) ?? '')}`)}" rel="noopener nofollow"`; })
    .replace(/<a(?: [^<>]*)?>\s*<\/a>/g, '').replace(/<p>(?:\s|<br>)*<\/p>\n?/g, '') };
}

/** Raise this when renderReadme changes what it writes, so that kept pages are written again. */
const EDITION = 1;
/** A long README takes a tenth of a second to turn into HTML. So that is done once after each change, not for each visitor. */
export async function readmePage(db: D1Database, org: string, p: Readme, lang: 'vi' | 'en'): Promise<{ html: string; toc: TocItem[] }> {
  const kept = p[`page_${lang}`] ? JSON.parse(p[`page_${lang}`]) as { edition: number; html: string; toc: TocItem[] } : null;
  if (kept?.edition === EDITION) return kept;
  const doc = renderReadme(p[`body_${lang}`], { org, repo: p.repo, branch: p.branch, lang });
  // Not when the schedule stored a newer README in the meantime.
  await db.prepare(`UPDATE readmes SET page_${lang}=? WHERE repo=? AND pushed_at=?`).bind(JSON.stringify({ edition: EDITION, ...doc }), p.repo, p.pushed_at).run();
  return doc;
}

/** A picture out of a public repository of the organisation, sent on by this site. Nothing is asked with a key, so nothing private can come back. */
export async function serveReadmeFile(org: string, repo: string, path: string): Promise<Response> {
  const kind = IMAGE.exec(path)?.[1]?.toLowerCase(), no = () => new Response('Not found', { status: 404 });
  if (!kind || !/^[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo) || path.length > 400 || path.split('/').some((x) => /^\.*$/.test(x)) || /[\\?#\u0000-\u001f]/.test(path)) return no();
  const r = await fetch(`https://raw.githubusercontent.com/${org}/${repo}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`, { headers: { 'User-Agent': 'noosforge-site' }, redirect: 'manual', cf: { cacheEverything: true, cacheTtl: 3600 } });
  if (r.status !== 200 || !r.body) { await r.body?.cancel(); return no(); }
  return new Response(r.body, { headers: {
    'Content-Type': TYPES[kind]!, 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400', 'X-Content-Type-Options': 'nosniff',
    // An SVG opened by its own address must not run anything.
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  } });
}

/* ---------- Copying it from GitHub ---------- */
type Repo = { name: string; private: boolean; visibility?: string; fork: boolean; default_branch: string; homepage: string | null; pushed_at: string };
const PER_RUN = 4, MAX = 200_000;
/** Settings of the organisation itself, and the address that only leads to this site. */
const aside = (n: string) => n.startsWith('.') || n.toLowerCase().endsWith('.github.io');

/** Reads only repositories that changed since the last run, a few at a time. If GitHub does not answer, what is stored stays. */
export async function syncReadmes(env: Env): Promise<{ saved: string[]; removed: string[] }> {
  const db = env.DB, org = env.GITHUB_ORG, saved: string[] = [], removed: string[] = [];
  const gh = (path: string, accept = 'application/vnd.github+json') => fetch(`https://api.github.com${path}`, { headers: {
    Accept: accept, 'User-Agent': 'noosforge-site', 'X-GitHub-Api-Version': '2022-11-28',
    // The app's own name only raises the hourly limit. It opens nothing that is not public.
    ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET ? { Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}` } : {}),
  } });
  const all: Repo[] = [];
  for (let page = 1; page <= 5; page++) {
    const r = await gh(`/orgs/${org}/repos?type=public&per_page=100&page=${page}`);
    if (!r.ok) return { saved, removed }; // a partial list must not remove anything
    const list = await r.json<Repo[]>(); all.push(...list);
    if (list.length < 100) break;
  }
  if (!all.length) return { saved, removed };
  const repos = all.filter((r) => !r.private && (r.visibility ?? 'public') === 'public' && !r.fork && !aside(r.name) && /^[\w.-]{1,100}$/.test(r.name));
  const have = new Map((await db.prepare('SELECT repo, pushed_at, body_vi, body_en, title_vi, title_en, excerpt_vi, excerpt_en, site, branch FROM readmes').all<Readme>()).results.map((r) => [r.repo, r]));
  const drop = async (repo: string) => { await db.prepare('DELETE FROM readmes WHERE repo=?').bind(repo).run(); removed.push(repo); };
  for (const repo of have.keys()) if (!repos.some((r) => r.name === repo)) await drop(repo);

  for (const r of repos.filter((x) => have.get(x.name)?.pushed_at !== x.pushed_at).slice(0, PER_RUN)) {
    const read = async (file: string) => { const a = await gh(`/repos/${org}/${r.name}/contents/${file}`, 'application/vnd.github.raw+json'); return a.ok ? (await a.text()).slice(0, MAX) : a.status === 404 ? '' : null; };
    const [en, vi] = await Promise.all([read('README.md'), read('README.vi.md')]);
    if (en === null || vi === null) continue; // next run
    const old = have.get(r.name);
    if (!en && !vi) { if (old) await drop(r.name); continue; }
    const none = { title: '', excerpt: '', body: '' }, e = en ? splitReadme(en, r.name) : none, v = vi ? splitReadme(vi, r.name) : none, site = safeUrl(r.homepage ?? '') ?? '';
    const now = [e.title, v.title, e.excerpt, v.excerpt, e.body, v.body, site.startsWith('https:') ? site : '', r.default_branch];
    if (old && JSON.stringify(now) === JSON.stringify([old.title_en, old.title_vi, old.excerpt_en, old.excerpt_vi, old.body_en, old.body_vi, old.site, old.branch])) {
      await db.prepare('UPDATE readmes SET pushed_at=? WHERE repo=?').bind(r.pushed_at, r.name).run(); continue;
    }
    const days = await Promise.all([en && 'README.md', vi && 'README.vi.md'].filter(Boolean).map(async (f) => { const a = await gh(`/repos/${org}/${r.name}/commits?path=${f}&per_page=1`); return a.ok ? (await a.json<{ commit?: { committer?: { date?: string } } }[]>())[0]?.commit?.committer?.date ?? '' : ''; }));
    const day = days.filter((d) => /^\d{4}-\d\d-\d\dT/.test(d)).sort().pop() ?? r.pushed_at;
    await db.prepare(`INSERT INTO readmes (repo, title_en, title_vi, excerpt_en, excerpt_vi, body_en, body_vi, site, branch, pushed_at, updated_at, len_en, len_vi) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(repo) DO UPDATE SET title_en=excluded.title_en, title_vi=excluded.title_vi, excerpt_en=excluded.excerpt_en, excerpt_vi=excluded.excerpt_vi, body_en=excluded.body_en, body_vi=excluded.body_vi, site=excluded.site, branch=excluded.branch, pushed_at=excluded.pushed_at, updated_at=excluded.updated_at, len_en=excluded.len_en, len_vi=excluded.len_vi, page_en='', page_vi=''`)
      .bind(r.name, ...now, r.pushed_at, day, readable(e.body), readable(v.body)).run();
    saved.push(r.name);
  }
  return { saved, removed };
}
