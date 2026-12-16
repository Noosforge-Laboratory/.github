let csrf = '';
export const setCsrf = (t: string) => { csrf = t; };
const MSG: Record<string, string> = {
  signed_out: 'Phiên đăng nhập đã hết. Hãy tải lại trang và đăng nhập lại.', csrf: 'Phiên không hợp lệ. Hãy tải lại trang.',
  forbidden: 'Bạn không có quyền làm việc này.', admin_only: 'Chỉ quản trị viên làm được việc này.', taken: 'Đường dẫn này đã được dùng. Hãy chọn đường dẫn khác.',
  conflict: 'Nội dung đã được thay đổi ở nơi khác. Hãy sao chép phần bạn vừa viết, tải lại trang rồi thử lại.', not_found: 'Không tìm thấy nội dung này.',
  too_large: 'File quá lớn. Ảnh tối đa 1 MB.', not_image: 'Chỉ nhận ảnh PNG, JPEG hoặc WebP.', quota: 'Bạn đã dùng hết 50 MB dung lượng ảnh.', server: 'Máy chủ gặp lỗi. Hãy thử lại sau ít phút.',
};
const FIELD: Record<string, string> = { photo: 'ảnh', website: 'website cá nhân', facebook: 'link Facebook', linkedin: 'link LinkedIn', gallery: 'ảnh chụp giao diện', stack: 'công nghệ', status: 'trạng thái', process_vi: 'quy trình', process_en: 'quy trình', members: 'người tham gia', slug: 'đường dẫn (chỉ chữ thường không dấu, số và dấu gạch ngang)', title_vi: 'tiêu đề', cover: 'ảnh bìa', tags: 'thẻ', image: 'ảnh', repo: 'link mã nguồn (cần https://)', site: 'link trang web (cần https://)', link: 'link cá nhân (cần https://)', name: 'tên', id: 'mã dự án', email: 'email', form_url: 'link Google Form (cần https://)', facebook_url: 'link Facebook (cần https://)', location_vi: 'địa điểm', location_en: 'địa điểm', focus_vi: 'lĩnh vực', focus_en: 'lĩnh vực' };
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, headers: { ...(method !== 'GET' && { 'X-CSRF': csrf }), ...(body !== undefined && !raw && { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  } catch { throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.'); }
  const d = await r.json().catch(() => ({ error: 'server' })) as T & { error?: string; fields?: string[] };
  if (!r.ok) throw Object.assign(new Error(d.error === 'invalid' ? `Hãy kiểm tra lại: ${[...new Set(d.fields?.map((f) => FIELD[f.split('.')[0]!] ?? f))].join(', ') || 'nội dung gửi lên'}.` : MSG[d.error ?? ''] ?? MSG.server), { status: r.status });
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
