import { esc } from './markdown';

/** Short moving pictures of the projects, in public/img/demo: <id>-en.webp, and <id>-en-still.webp for people who do not want movement.
    The line under the picture says what is real in it and what is acted. */
const DEMOS: Record<string, { size: [number, number]; note: string }> = {
  noosguard: { size: [680, 383], note: 'From the demo video of the project. Payments in test mode.' },
  noosbridge: { size: [960, 700], note: 'What the noosbridge command prints for a sample project.' },
  noospress: { size: [1080, 736], note: 'Acted out. The scores and the translation are from the real tests, the speed is the one measured on a CPU.' },
  nooshome: { size: [1080, 736], note: 'Real screenshots of the demo mode, which uses made-up data.' },
  noosmouse: { size: [1080, 736], note: 'Key presses acted out on real screenshots of noosmouse.' },
  'noosforge-ci': { size: [1080, 736], note: 'One check acted out, then a real screenshot of the status page.' },
  noosync: { size: [1080, 736], note: 'Acted out, between real screenshots of the app.' },
  nooscompute: { size: [1080, 736], note: 'Real screenshots of the app on a laptop without an NVIDIA GPU.' },
  amazoo: { size: [1080, 736], note: 'Clicks acted out on real screenshots, with sample data.' },
};
export const hasDemo = (id: string) => Object.hasOwn(DEMOS, id);
export const demoStill = (id: string) => `/img/demo/${id}-en-still.webp`;
/** site.js adds the button that stops it. */
export function demoFigure(id: string, name: string, lazy = false): string {
  const d = DEMOS[id]!, moving = `/img/demo/${id}-en.webp`, still = demoStill(id), [w, h] = d.size;
  return `<figure class="demo" data-moving="${moving}" data-still="${still}"><picture><source media="(prefers-reduced-motion: reduce)" srcset="${still}"><img src="${moving}" alt="${esc(`${name} in use`)}" width="${w}" height="${h}"${lazy ? ' loading="lazy"' : ''}></picture><figcaption>${d.note}</figcaption></figure>`;
}
