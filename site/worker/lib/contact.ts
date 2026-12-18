/** Spam control for the public contact form. Nothing here identifies a visitor: the sender value is a keyed hash that changes daily. */
const enc = new TextEncoder();
export async function hmac(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** A random key kept beside the settings; keys that start with "_" are never shown in the admin. */
export async function salt(db: D1Database): Promise<string> {
  const q = db.prepare("SELECT value FROM settings WHERE key='_salt'");
  const have = await q.first<string>('value');
  if (have) return have;
  await db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('_salt', ?)").bind(crypto.randomUUID() + crypto.randomUUID()).run();
  return (await q.first<string>('value'))!;
}
export const MIN_FILL_MS = 2500, MAX_FILL_MS = 864e5;
/** Proves the form was served by us and when, so a script cannot post without loading it or the instant it loads. */
export const formToken = async (key: string, at = Date.now()) => `${at}.${await hmac(key, `form|${at}`)}`;
export async function tokenOk(key: string, token: string, now = Date.now()): Promise<boolean> {
  const [ts = '', mac = ''] = token.split('.'), age = now - Number(ts);
  return /^\d{10,16}$/.test(ts) && age >= MIN_FILL_MS && age <= MAX_FILL_MS && mac === await hmac(key, `form|${ts}`);
}
export const senderOf = (key: string, ip: string, now = Date.now()) => hmac(key, `sender|${new Date(now).toISOString().slice(0, 10)}|${ip}`);
export const PER_SENDER_HOUR = 5, PER_DAY = 300;
