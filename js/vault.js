// Der geöffnete Tresor dieses Geräts. Der Schlüssel liegt nur im Arbeitsspeicher.
import { sealText, openText, sealBytes, openBytes, isSealed } from './core/crypto.js';

let key = null, previous = null; // previous: gerade abgeschalteter Tresor, um alte Dateien noch zu lesen
export const vault = {
  get meta() { const t = localStorage.getItem('ga.vault'); return t ? JSON.parse(t) : null; },
  /** Kennung des aktiven Tresors, '' ohne Verschlüsselung. */
  get id() { return this.meta?.salt || ''; },
  get open() { return !!key; },
  use(meta, k) { localStorage.setItem('ga.vault', JSON.stringify(meta)); key = k; },
  unlock(k) { key = k; },
  clear() { if (key) previous = { salt: vault.id, key }; localStorage.removeItem('ga.vault'); key = null; },
  remember(salt, k) { previous = { salt, key: k }; },
  /** Schlüssel für eine verschlüsselte Datei mit diesem Salz, sonst null. */
  keyFor: salt => (key && salt === vault.id ? key : previous?.salt === salt ? previous.key : null),
  sealText: text => sealText(key, vault.meta, text),
  openText: envelope => openText(key, envelope),
  async sealBlob(blob) { return key ? new Blob([await sealBytes(key, new Uint8Array(await blob.arrayBuffer()))], { type: blob.type }) : blob; },
  async openBlob(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (!isSealed(bytes)) return blob;
    for (const k of [key, previous?.key]) {
      if (k) try { return new Blob([await openBytes(k, bytes)], { type: blob.type }); } catch { /* anderer Schlüssel */ }
    }
    throw new Error('Die Datei ist verschlüsselt.');
  },
};
