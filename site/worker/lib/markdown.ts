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

// Raw HTML is never passed through: it is shown as text. So the output holds only tags written here or by marked.
const md = new Marked({
  gfm: true,
  renderer: {
    html({ text }) { return esc(text); },
    heading({ tokens, depth }) { const d = Math.min(depth + 1, 6); return `<h${d}>${this.parser.parseInline(tokens)}</h${d}>\n`; },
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
