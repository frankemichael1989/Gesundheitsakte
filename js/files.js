// Dateien (Arztbriefe, Fotos) auf dem Gerät, in IndexedDB; mit Tresor verschlüsselt.
import { vault } from './vault.js';
let opened;
const open = () => (opened ||= new Promise((resolve, reject) => {
  const r = indexedDB.open('ga-files', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
}));
async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('files', mode), request = fn(t.objectStore('files'));
    t.oncomplete = () => resolve(request.result);
    t.onerror = t.onabort = () => reject(t.error || new Error('Speichern auf dem Gerät nicht möglich.'));
  });
}
export const files = {
  get: async id => {
    const blob = await run('readonly', s => s.get(id));
    try { return blob && await vault.openBlob(blob); }
    catch { return undefined; } // nicht lesbar: wird beim Abgleich neu aus Drive geladen
  },
  put: async (id, blob) => { const sealed = await vault.sealBlob(blob); return run('readwrite', s => s.put(sealed, id)); },
  /** Ohne Entschlüsseln bzw. Verschlüsseln (für die Notfallkopie). */
  getRaw: id => run('readonly', s => s.get(id)),
  putRaw: (id, blob) => run('readwrite', s => s.put(blob, id)),
  ids: () => run('readonly', s => s.getAllKeys()),
  remove: id => run('readwrite', s => s.delete(id)),
  clear: () => run('readwrite', s => s.clear()),
};
