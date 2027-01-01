let csrf = '';
export const setCsrf = (t: string) => { csrf = t; };
const MSG: Record<string, string> = {
  signed_out: 'Your session has ended. Reload the page and sign in again.', csrf: 'The session is not valid. Reload the page.',
  forbidden: 'You are not allowed to do this.', admin_only: 'Only an admin can do this.', taken: 'This address is already used. Pick another one.',
  conflict: 'This was changed somewhere else. Copy what you just wrote, reload the page and try again.', not_found: 'This was not found.',
  too_large: 'The file is too large. Pictures may have up to 1 MB.', not_image: 'Only PNG, JPEG or WebP pictures.', quota: 'You have used all 50 MB for pictures.', server: 'The server had a problem. Try again in a few minutes.',
};
const FIELD: Record<string, string> = { photo: 'picture', website: 'personal website', facebook: 'Facebook link', linkedin: 'LinkedIn link', gallery: 'screenshots', stack: 'technology', status: 'status', process_en: 'how it is built', members: 'contributors', slug: 'address (lower case letters, numbers and hyphens)', title_en: 'title', body_en: 'text in English', cover: 'cover picture', tags: 'tags', image: 'picture', repo: 'link to the source code (needs https://)', site: 'link to the website (needs https://)', link: 'personal link (needs https://)', name: 'name', id: 'project id', email: 'email', form_url: 'Google Form link (needs https://)', facebook_url: 'Facebook link (needs https://)', location_en: 'location', focus_en: 'field' };
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, headers: { ...(method !== 'GET' && { 'X-CSRF': csrf }), ...(body !== undefined && !raw && { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  } catch { throw new Error('The server cannot be reached. Check your connection and try again.'); }
  const d = await r.json().catch(() => ({ error: 'server' })) as T & { error?: string; fields?: string[] };
  if (!r.ok) throw Object.assign(new Error(d.error === 'invalid' ? `Please check: ${[...new Set(d.fields?.map((f) => FIELD[f.split('.')[0]!] ?? f))].join(', ') || 'what was sent'}.` : MSG[d.error ?? ''] ?? MSG.server), { status: r.status });
  return d;
}
/** Shrinks the picture in the browser until it fits in 1 MB, then uploads it. */
export async function upload(file: File): Promise<string> {
  let img: ImageBitmap;
  try { img = await createImageBitmap(file); } catch { throw new Error(MSG.not_image); }
  for (const [max, q] of [[1600, .85], [1600, .7], [1200, .7], [900, .6]] as const) {
    const k = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
    const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/webp', q));
    if (b && b.size <= 1024 * 1024) return (await api<{ url: string }>('/media', 'POST', b)).url;
  }
  throw new Error(MSG.too_large);
}
