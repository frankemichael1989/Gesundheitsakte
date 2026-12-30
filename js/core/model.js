// Datenmodell und Zusammenführen. Keine Oberfläche, keine Browser-Schnittstellen.
export const COLLS = ['conditions', 'entries', 'days'];
export const SINGLES = ['person', 'settings', 'layoutMobile', 'layoutDesktop'];

export const emptyDb = () => ({ version: 1, conditions: [], entries: [], days: [], person: null, settings: null, layoutMobile: null, layoutDesktop: null });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const alive = list => list.filter(r => !r.deleted);

export function upsert(db, coll, rec, now = Date.now()) {
  const i = db[coll].findIndex(r => r.id === rec.id);
  const next = { ...rec, updatedAt: now };
  if (i < 0) db[coll].push(next); else db[coll][i] = next;
  return next;
}
export function remove(db, coll, id, now = Date.now()) {
  upsert(db, coll, { id, deleted: true }, now);
}

// Stabile Textform, damit gleiche Inhalte unabhängig von der Reihenfolge gleich sind.
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
function newer(a, b) {
  if (!a) return b; if (!b) return a;
  const d = (a.updatedAt || 0) - (b.updatedAt || 0);
  return d > 0 || (d === 0 && canon(a) >= canon(b)) ? a : b;
}
const snapshot = db => canon([...COLLS.map(c => [...db[c]].sort((x, y) => (x.id < y.id ? -1 : 1))), ...SINGLES.map(s => db[s] || null)]);

export function mergeDb(a, b) {
  const db = emptyDb();
  for (const c of COLLS) {
    const byId = new Map();
    for (const r of [...(a[c] || []), ...(b[c] || [])]) byId.set(r.id, newer(byId.get(r.id), r));
    db[c] = [...byId.values()];
  }
  for (const s of SINGLES) db[s] = newer(a[s], b[s]) || null;
  const out = snapshot(db), full = x => snapshot({ ...emptyDb(), ...x });
  return { db, aChanged: full(a) !== out, bChanged: full(b) !== out };
}

export function parseNum(s) {
  const t = String(s ?? '').trim().replace(',', '.');
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null;
}
