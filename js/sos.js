// Freiwillige, unverschlüsselte Kopie der Notfallangaben für die Anzeige ohne PIN.
import { store } from './store.js';
import { files } from './files.js';
import { sosData } from './ui/emergency.js';

export const sosOn = () => store.get('sosOn') === '1';
let queue = Promise.resolve();
export function refreshSos() {
  queue = queue.then(async () => {
    if (store.locked) return;
    const data = sosOn() ? sosData() : null, keep = new Set(data?.letters.map(l => 'sos:' + l.id));
    for (const id of await files.ids()) if (String(id).startsWith('sos:') && !keep.has(id)) await files.remove(id);
    for (const letter of data?.letters || []) {
      const blob = await files.get(letter.id);
      if (blob) await files.putRaw('sos:' + letter.id, blob);
    }
    store.set('sos', data && JSON.stringify(data));
  }).catch(e => console.warn('Notfallkopie nicht aktualisiert:', e.message));
  return queue;
}
