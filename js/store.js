// Daten auf dem Gerät. Alle Schlüssel beginnen mit "ga.", weil andere Apps unter derselben Adresse laufen.
import { emptyDb } from './core/model.js';
import { files } from './files.js';

const get = k => localStorage.getItem('ga.' + k);
const set = (k, v) => v == null ? localStorage.removeItem('ga.' + k) : localStorage.setItem('ga.' + k, v);

function read() {
  const text = get('db');
  if (!text) return emptyDb();
  try { return { ...emptyDb(), ...JSON.parse(text) }; }
  catch { set('db.defekt', text); return emptyDb(); } // Original aufheben
}

export const store = {
  db: read(), rev: 0, onChange: () => {},
  get dirty() { return get('dirty') === '1'; },
  get,
  set,
  /** Ändert die Daten; wirft, wenn das Gerät nicht speichern kann. */
  change(fn) {
    const before = JSON.stringify(this.db);
    fn(this.db);
    try { set('db', JSON.stringify(this.db)); set('dirty', '1'); }
    catch (e) { this.db = JSON.parse(before); alert('Speichern nicht möglich: Der Speicher des Geräts ist voll.'); throw e; }
    this.rev++;
    this.onChange();
  },
  local: {
    load: () => store.db,
    save: db => { set('db', JSON.stringify(db)); store.db = db; },
    getAccount: () => get('account'),
    setAccount: a => set('account', a),
    setDirty: v => set('dirty', v ? '1' : null),
    getRev: () => store.rev,
  },
  async wipe() {
    await files.clear();
    Object.keys(localStorage).filter(k => k.startsWith('ga.') && k !== 'ga.cid').forEach(k => localStorage.removeItem(k));
    this.db = emptyDb();
  },
};
// Zweites offenes Fenster: dessen Stand übernehmen, statt ihn später zu überschreiben.
addEventListener('storage', e => { if (e.key === 'ga.db') { store.db = read(); store.rev++; } });
