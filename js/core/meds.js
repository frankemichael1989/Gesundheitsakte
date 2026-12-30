// Medikationsplan als Änderungsliste: nichts wird überschrieben, jeder Stand lässt sich berechnen.
const nextDay = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
const order = (a, b) => (a.date + String(a.created).padStart(16, '0') + a.id < b.date + String(b.created).padStart(16, '0') + b.id ? -1 : 1);

export function snapshot(changes, date) {
  const last = new Map();
  for (const c of changes.filter(c => !c.deleted && c.date <= date).sort(order)) last.set(c.medKey, c);
  return [...last.values()]
    .filter(c => c.data && !(c.data.kind === 'temp' && c.data.end && c.data.end < date))
    .map(c => ({ ...c.data, medKey: c.medKey, changed: c.date }));
}

/** Alle Tage bis heute, an denen sich der Plan geändert hat (auch durch Ablauf). */
export function changeDates(changes, today) {
  const dates = new Set();
  for (const c of changes.filter(c => !c.deleted)) {
    dates.add(c.date);
    if (c.data?.kind === 'temp' && c.data.end) dates.add(nextDay(c.data.end));
  }
  return [...dates].filter(d => d <= today).sort();
}

const content = ({ changed, ...m }) => JSON.stringify(Object.entries(m).sort());
export function diff(before, after) {
  const old = new Map(before.map(m => [m.medKey, m])), now = new Set(after.map(m => m.medKey));
  return {
    added: after.filter(m => !old.has(m.medKey)),
    changed: after.filter(m => old.has(m.medKey) && content(old.get(m.medKey)) !== content(m)).map(m => ({ before: old.get(m.medKey), after: m })),
    stopped: before.filter(m => !now.has(m.medKey)),
  };
}
