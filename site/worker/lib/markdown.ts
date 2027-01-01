import { demoFigure, hasDemo } from './demos';
import { Marked } from 'marked';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Only http(s), mailto, same-site paths and fragments. Control characters are removed first, as browsers do. */
export function safeUrl(raw: string, image = false): string | null {
  const u = raw.replace(/[\u0000- \u007f]+/g, '');
  if (/^\/(?![\/\\])/.test(u) || (!image && u.startsWith('#'))) return u;
  try {
    const p = new URL(u).protocol;
    return p === 'https:' || (!image && (p === 'http:' || p === 'mailto:')) ? u : null;
  } catch { return null; }
}

export type TocItem = { id: string; text: string; depth: number };
export const slug = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
// Set only while renderDoc runs: headings then get ids and are collected. Parsing is synchronous, so calls cannot interleave.
let toc: TocItem[] | null = null;
/** How a README differs from a text written for this site. Set only while renderReadme runs. */
export type Foreign = { html(text: string): string; link(href: string): string | null; image(src: string, alt: string): string; diagram: string };
let foreign: Foreign | null = null;

// Raw HTML is never passed through: it is shown as text, or in a README written anew from a short list of tags (see readme.ts).
// So the output holds only tags written there, here or by marked.
const md = new Marked({
  gfm: true,
  renderer: {
    html({ text }) { return foreign ? foreign.html(text) : esc(text); },
    heading({ tokens, depth }) {
      // In a README "##" is a section, because its "#" became the title of the page.
      const d = foreign ? Math.max(depth, 2) : Math.min(depth + 1, 6), written = this.parser.parseInline(tokens);
      // Documents number their sections themselves, so a number typed into a section title is dropped.
      const html = toc && d === 2 ? written.replace(/^\d{1,2}[.)]\s+/, '') : written;
      if (!toc || d > 3) return `<h${d}>${html}</h${d}>\n`;
      // The "s-" prefix keeps ids written by authors apart from ids the page's own script looks up.
      const text = plain(html), base = `s-${slug(text) || 'section'}`;
      let id = base;
      for (let n = 2; toc.some((t) => t.id === id); n++) id = `${base}-${n}`;
      toc.push({ id, text, depth: d });
      return `<h${d} id="${id}">${html}</h${d}>\n`;
    },
    code({ text, lang }) {
      const l = (lang ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
      if (foreign && l === 'mermaid') return foreign.diagram;
      return `<figure class="code"${l ? ` data-lang="${l}"` : ''}>${l ? `<figcaption>${l}</figcaption>` : ''}<pre><code>${esc(text)}</code></pre></figure>\n`;
    },
    link({ href, title, tokens }) {
      const u = foreign ? foreign.link(href) : safeUrl(href), t = this.parser.parseInline(tokens);
      return u ? `<a href="${esc(u)}"${title ? ` title="${esc(title)}"` : ''}${/^https?:/.test(u) ? ' rel="noopener nofollow"' : ''}>${t}</a>` : t;
    },
    image({ href, title, text }) {
      if (foreign) return foreign.image(href, text);
      const demo = /^\/img\/demo\/([a-z-]+)-(vi|en)\.webp$/.exec(href);
      if (demo && hasDemo(demo[1]!)) return demoFigure(demo[1]!, demo[2] as 'vi' | 'en', text, true);
      const u = safeUrl(href, true);
      // ![What it shows](/img/x.webp "A caption") is a picture with its caption, which opens large.
      if (u && title) return `<figure class="shot"><a class="zoom" href="${esc(u)}"><img src="${esc(u)}" alt="${esc(text)}" loading="lazy"></a><figcaption>${esc(title)}</figcaption></figure>`;
      return u ? `<img src="${esc(u)}" alt="${esc(text)}" loading="lazy">` : esc(text);
    },
  },
});
// A picture with a caption and a moving picture are figures of their own, not parts of a paragraph.
const parse = (src: string): string => (md.parse(src, { async: false }) as string).replace(/<p>(<figure class="(?:demo|shot)"[\s\S]*?<\/figure>)<\/p>/g, '$1');
export const renderMarkdown = (src: string): string => parse(src);
/** For long pages: the same HTML with ids on section headings, and the list of those headings. */
export function renderDoc(src: string, from: Foreign | null = null): { html: string; toc: TocItem[] } {
  const list: TocItem[] = [];
  toc = list; foreign = from;
  try { return { html: parse(src), toc: list }; } finally { toc = null; foreign = null; }
}
