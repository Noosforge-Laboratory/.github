import { Marked } from 'marked';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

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
const slug = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
// Set only while renderDoc runs: headings then get ids and are collected. Parsing is synchronous, so calls cannot interleave.
let toc: TocItem[] | null = null;

// Raw HTML is never passed through: it is shown as text. So the output holds only tags written here or by marked.
const md = new Marked({
  gfm: true,
  renderer: {
    html({ text }) { return esc(text); },
    heading({ tokens, depth }) {
      const d = Math.min(depth + 1, 6), written = this.parser.parseInline(tokens);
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
      return `<figure class="code"${l ? ` data-lang="${l}"` : ''}>${l ? `<figcaption>${l}</figcaption>` : ''}<pre><code>${esc(text)}</code></pre></figure>\n`;
    },
    link({ href, title, tokens }) {
      const u = safeUrl(href), t = this.parser.parseInline(tokens);
      return u ? `<a href="${esc(u)}"${title ? ` title="${esc(title)}"` : ''}${/^https?:/.test(u) ? ' rel="noopener nofollow"' : ''}>${t}</a>` : t;
    },
    image({ href, text }) {
      const u = safeUrl(href, true);
      return u ? `<img src="${esc(u)}" alt="${esc(text)}" loading="lazy">` : esc(text);
    },
  },
});
export const renderMarkdown = (src: string): string => md.parse(src, { async: false }) as string;
/** For long pages: the same HTML with ids on section headings, and the list of those headings. */
export function renderDoc(src: string): { html: string; toc: TocItem[] } {
  const list: TocItem[] = [];
  toc = list;
  try { return { html: md.parse(src, { async: false }) as string, toc: list }; } finally { toc = null; }
}
