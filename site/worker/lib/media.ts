import type { Context } from 'hono';
import type { Env } from './types';

export const MAX_MEDIA = 1024 * 1024;
/** The type comes from the file's first bytes, never from what the client says. SVG is refused: it can hold scripts. */
export function imageType(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  return null;
}
export async function serveMedia<E extends { Bindings: Env }>(c: Context<E>) {
  const row = await c.env.DB.prepare('SELECT type, data FROM media WHERE id = ?').bind(c.req.param('id') ?? '').first<{ type: string; data: number[] }>();
  if (!row) return c.text('Not found', 404);
  return new Response(new Uint8Array(row.data), { headers: {
    'Content-Type': row.type, 'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
  } });
}
