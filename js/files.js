// Dateien (Arztbriefe) auf dem Gerät, in IndexedDB.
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
  get: id => run('readonly', s => s.get(id)),
  put: (id, blob) => run('readwrite', s => s.put(blob, id)),
  remove: id => run('readwrite', s => s.delete(id)),
  clear: () => run('readwrite', s => s.clear()),
};
