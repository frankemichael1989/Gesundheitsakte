// Daten auf dem Gerät. Alle Schlüssel beginnen mit "ga.", weil andere Apps unter derselben Adresse laufen.
import { emptyDb } from './core/model.js';
import { files } from './files.js';
import { vault } from './vault.js';
import { readEnvelope } from './core/crypto.js';

const get = k => localStorage.getItem('ga.' + k);
const set = (k, v) => v == null ? localStorage.removeItem('ga.' + k) : localStorage.setItem('ga.' + k, v);

function parse(text) {
  if (!text) return emptyDb();
  try { return { ...emptyDb(), ...JSON.parse(text) }; }
  catch { set('db.defekt', text); return emptyDb(); } // Original aufheben
}
// Verschlüsselte Daten bleiben zu, bis das Passwort eingegeben ist.
const read = () => (readEnvelope(get('db')) ? emptyDb() : parse(get('db')));

let writing = Promise.resolve();
/** Schreibt die Daten; verschlüsselt der Reihe nach im Hintergrund. */
function save(text) {
  if (!vault.meta) return set('db', text);
  if (!vault.open) throw new Error('Die App ist gesperrt.');
  writing = writing.then(async () => set('db', await vault.sealText(text)))
    .catch(e => alert('Speichern nicht möglich: ' + e.message));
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
    try { save(JSON.stringify(this.db)); set('dirty', '1'); }
    catch (e) { this.db = JSON.parse(before); alert('Speichern nicht möglich: ' + (e.name === 'QuotaExceededError' ? 'Der Speicher des Geräts ist voll.' : e.message)); throw e; }
    this.rev++;
    this.onChange();
  },
  local: {
    load: () => store.db,
    save: db => { save(JSON.stringify(db)); store.db = db; },
    getAccount: () => get('account'),
    setAccount: a => set('account', a),
    setDirty: v => set('dirty', v ? '1' : null),
    getRev: () => store.rev,
  },
  get locked() { return !!readEnvelope(get('db')) && !vault.open; },
  /** Nach richtigem Passwort: Daten entschlüsseln. */
  async load() {
    const envelope = readEnvelope(get('db'));
    if (envelope) this.db = parse(await vault.openText(envelope));
  },
  /** Alles neu schreiben. next = { meta, key } schaltet die Verschlüsselung ein, null schaltet sie aus. */
  async rewrite(next) {
    await writing;
    const all = [];
    for (const id of await files.ids()) {
      if (String(id).startsWith('sos:')) continue;
      const blob = await files.get(id);
      if (blob) all.push([id, blob]);
    }
    // Reihenfolge so, dass ein Abbruch nichts unlesbar macht: beim Ausschalten fällt der Schlüssel zuletzt weg.
    if (next) {
      vault.use(next.meta, next.key);
      save(JSON.stringify(this.db));
      await writing;
      for (const [id, blob] of all) await files.put(id, blob);
    } else {
      set('db', JSON.stringify(this.db));
      for (const [id, blob] of all) await files.putRaw(id, blob);
      vault.clear();
    }
  },
  flush: () => writing,
  async wipe() {
    await writing;
    await files.clear();
    Object.keys(localStorage).filter(k => k.startsWith('ga.') && k !== 'ga.cid').forEach(k => localStorage.removeItem(k));
    vault.clear();
    this.db = emptyDb();
  },
};
// Zweites offenes Fenster: dessen Stand übernehmen, statt ihn später zu überschreiben.
addEventListener('storage', async e => {
  if (e.key !== 'ga.db') return;
  const envelope = readEnvelope(e.newValue);
  try {
    if (envelope) { if (!vault.open) return location.reload(); store.db = parse(await vault.openText(envelope)); }
    else store.db = parse(e.newValue);
    store.rev++;
  } catch { location.reload(); } // anderes Passwort im zweiten Fenster
});
