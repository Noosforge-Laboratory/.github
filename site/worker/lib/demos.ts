import { esc } from './markdown';

/** Short moving pictures of the projects, in public/img/demo: <id>-<language>.webp, and <id>-<language>-still.webp for people who do not want movement.
    The line under the picture says what is real in it and what is acted. */
const DEMOS: Record<string, { size: [number, number]; vi: string; en: string }> = {
  noosguard: { size: [680, 383], vi: 'Trích từ video demo của dự án. Thanh toán ở chế độ thử.', en: 'From the demo video of the project. Payments in test mode.' },
  noosbridge: { size: [960, 700], vi: 'Kết quả của lệnh noosbridge trên một dự án mẫu.', en: 'What the noosbridge command prints for a sample project.' },
  noospress: { size: [1080, 736], vi: 'Mô phỏng. Điểm số và câu dịch lấy từ kết quả đo thật, tốc độ theo số đo trên CPU.', en: 'Acted out. The scores and the translation are from the real tests, the speed is the one measured on a CPU.' },
  nooshome: { size: [1080, 736], vi: 'Ảnh chụp thật từ chế độ demo, dùng số liệu giả lập.', en: 'Real screenshots of the demo mode, which uses made-up data.' },
  noosmouse: { size: [1080, 736], vi: 'Mô phỏng thao tác trên ảnh chụp thật của noosmouse.', en: 'Key presses acted out on real screenshots of noosmouse.' },
  'noosforge-ci': { size: [1080, 736], vi: 'Mô phỏng một lượt kiểm tra, sau đó là ảnh chụp thật trang trạng thái.', en: 'One check acted out, then a real screenshot of the status page.' },
  noosync: { size: [1080, 736], vi: 'Mô phỏng, xen với ảnh chụp thật của ứng dụng.', en: 'Acted out, between real screenshots of the app.' },
  nooscompute: { size: [1080, 736], vi: 'Ảnh chụp thật của ứng dụng trên một laptop không có GPU NVIDIA.', en: 'Real screenshots of the app on a laptop without an NVIDIA GPU.' },
  amazoo: { size: [1080, 736], vi: 'Mô phỏng thao tác trên ảnh chụp thật, với dữ liệu mẫu.', en: 'Clicks acted out on real screenshots, with sample data.' },
};
export const hasDemo = (id: string) => Object.hasOwn(DEMOS, id);
export const demoStill = (id: string, l: 'vi' | 'en') => `/img/demo/${id}-${l}-still.webp`;
/** site.js adds the button that stops it. */
export function demoFigure(id: string, l: 'vi' | 'en', name: string, lazy = false): string {
  const d = DEMOS[id]!, moving = `/img/demo/${id}-${l}.webp`, still = demoStill(id, l), [w, h] = d.size;
  return `<figure class="demo" data-moving="${moving}" data-still="${still}"><picture><source media="(prefers-reduced-motion: reduce)" srcset="${still}"><img src="${moving}" alt="${esc(l === 'vi' ? `${name} đang chạy` : `${name} in use`)}" width="${w}" height="${h}"${lazy ? ' loading="lazy"' : ''}></picture><figcaption>${d[l]}</figcaption></figure>`;
}
