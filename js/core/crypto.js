// Verschlüsselung (AES-GCM). Ein zufälliger Datenschlüssel, doppelt verpackt: mit Passwort und mit Wiederherstellungsschlüssel.
const enc = new TextEncoder(), dec = new TextDecoder();
const MAGIC = enc.encode('GAENC1');
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const random = n => crypto.getRandomValues(new Uint8Array(n));
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function derive(secret, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256));
}
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const encrypt = async (key, bytes) => { const iv = random(12); return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; };
const decrypt = async (key, iv, ct) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
const tidy = recovery => recovery.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function createVault(password, iter = 310000) {
  const raw = random(32), salt = random(16);
  const recovery = [...random(24)].map(n => ALPHABET[n % 32]).join('').match(/.{4}/g).join('-');
  const wrap = async secret => { const { iv, ct } = await encrypt(await aes(await derive(secret, salt, iter)), raw); return { iv: b64(iv), ct: b64(ct) }; };
  const meta = { v: 1, salt: b64(salt), iter, pw: await wrap(password), rec: await wrap(tidy(recovery)) };
  return { meta, key: await aes(raw), recovery };
}
/** Gibt den Datenschlüssel zurück oder null bei falschem Passwort. */
export async function openVault(meta, secret) {
  for (const [box, value] of [[meta.pw, secret], [meta.rec, tidy(secret)]]) {
    try { return await aes(await decrypt(await aes(await derive(value, unb64(meta.salt), meta.iter)), unb64(box.iv), unb64(box.ct))); }
    catch { /* nächster Weg */ }
  }
  return null;
}
export async function sealText(key, meta, text) {
  const { iv, ct } = await encrypt(key, enc.encode(text));
  return JSON.stringify({ ga: 'enc', meta, iv: b64(iv), data: b64(ct) });
}
export function readEnvelope(text) {
  if (!text?.startsWith('{"ga":"enc"')) return null;
  try { return JSON.parse(text); } catch { return null; }
}
export const openText = async (key, envelope) => dec.decode(await decrypt(key, unb64(envelope.iv), unb64(envelope.data)));

export const isSealed = bytes => MAGIC.every((b, i) => bytes[i] === b);
export async function sealBytes(key, bytes) {
  const { iv, ct } = await encrypt(key, bytes);
  const out = new Uint8Array(MAGIC.length + 12 + ct.length);
  out.set(MAGIC); out.set(iv, MAGIC.length); out.set(ct, MAGIC.length + 12);
  return out;
}
export const openBytes = (key, bytes) => decrypt(key, bytes.subarray(MAGIC.length, MAGIC.length + 12), bytes.subarray(MAGIC.length + 12));
