// Datenmodell und Zusammenführen. Keine Oberfläche, keine Browser-Schnittstellen.
export const COLLS = ['conditions', 'entries', 'days', 'letters', 'allergies', 'history', 'medChanges', 'appointments', 'photos'];
export const SINGLES = ['person', 'settings', 'layoutMobile', 'layoutDesktop', 'encryption'];

export const emptyDb = () => ({ version: 1, ...Object.fromEntries(COLLS.map(c => [c, []])), person: null, settings: null, layoutMobile: null, layoutDesktop: null });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const alive = list => list.filter(r => !r.deleted);

export function upsert(db, coll, rec, now = Date.now()) {
  const i = db[coll].findIndex(r => r.id === rec.id);
  const next = { ...rec, updatedAt: now };
  if (i < 0) db[coll].push(next); else db[coll][i] = next;
  return next;
}
// Die Löschmarke behält keine Inhalte, nur die Kennung der Drive-Datei (für den Papierkorb).
export function remove(db, coll, id, now = Date.now()) {
  const driveId = db[coll].find(r => r.id === id)?.driveId;
  upsert(db, coll, { id, deleted: true, ...(driveId ? { driveId } : {}) }, now);
}

// Stabile Textform, damit gleiche Inhalte unabhängig von der Reihenfolge gleich sind.
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
function newer(a, b) {
  if (!a) return b; if (!b) return a;
  const d = (a.updatedAt || 0) - (b.updatedAt || 0);
  return d > 0 || (d === 0 && canon(a) >= canon(b)) ? a : b;
}
// Löschen gewinnt immer; die Kennung der Drive-Datei geht nie verloren.
function pickRecord(a, b) {
  if (!a) return b;
  const win = !!a.deleted !== !!b.deleted ? (a.deleted ? a : b) : newer(a, b);
  const driveId = win.driveId || a.driveId || b.driveId, trashed = a.trashed || b.trashed;
  return { ...win, ...(driveId ? { driveId } : {}), ...(trashed ? { trashed } : {}) };
}
const byIdSorted = list => [...list].sort((x, y) => (x.id < y.id ? -1 : 1));
// Auch Sammlungen, die erst eine neuere App kennt, werden mitgeführt.
const collections = (...dbs) => [...new Set([...COLLS, ...dbs.flatMap(d => Object.keys(d).filter(k => Array.isArray(d[k])))])].sort();
const snapshot = (db, colls) => canon([...colls.map(c => byIdSorted(db[c] || [])), ...SINGLES.map(s => db[s] || null)]);

export function mergeDb(a, b) {
  const db = emptyDb();
  const colls = collections(a, b);
  for (const c of colls) {
    const byId = new Map();
    for (const r of [...(a[c] || []), ...(b[c] || [])]) byId.set(r.id, pickRecord(byId.get(r.id), r));
    db[c] = [...byId.values()];
  }
  for (const s of SINGLES) db[s] = newer(a[s], b[s]) || null;
  const out = snapshot(db, colls);
  return { db, aChanged: snapshot(a, colls) !== out, bChanged: snapshot(b, colls) !== out };
}

export function parseNum(s) {
  const t = String(s ?? '').trim().replace(',', '.');
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null;
}
