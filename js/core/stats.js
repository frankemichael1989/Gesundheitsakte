// Auswertung für Verlauf und Arztbericht.
import { LIMITS } from './hints.js';

export function days(from, to) {
  const out = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
export const mainField = c => c.fields.find(f => f.main);
const byDay = (c, entries) => {
  const map = new Map();
  for (const e of entries) if (!e.deleted && e.conditionId === c.id) map.set(e.at.slice(0, 10), [...(map.get(e.at.slice(0, 10)) || []), e]);
  return map;
};

/** Höchster Wert je Tag; beschwerdefrei = 0 (nur Skalen), ohne Eintrag = null. */
export function series(c, entries, list) {
  const f = mainField(c), map = byDay(c, entries);
  return list.map(day => {
    const all = map.get(day) || [];
    const values = all.map(e => e.values?.[f?.key]).filter(v => typeof v === 'number');
    if (values.length) return Math.max(...values);
    return f?.type === 'scale' && all.some(e => e.none) ? 0 : null;
  });
}

const round = n => Math.round(n * 10) / 10;
export function summary(c, entries, list, settings) {
  const map = byDay(c, entries), dayList = list.map(d => map.get(d) || []), all = dayList.flat();
  const values = series(c, entries, list).filter(v => v != null);
  const count = test => dayList.filter(d => d.some(test)).length;
  const out = {
    withComplaints: dayList.filter(d => d.some(e => !e.none)).length,
    free: dayList.filter(d => d.length && d.every(e => e.none)).length,
    missing: dayList.filter(d => !d.length).length,
    average: values.length ? round(values.reduce((a, b) => a + b, 0) / values.length) : null,
    max: values.length ? Math.max(...values) : null,
    acuteDays: count(e => e.values?.acute?.length),
    flares: count(e => e.values?.flare === true),
    hba1c: all.filter(e => e.values?.hba1c != null).map(e => [e.at.slice(0, 10), e.values.hba1c]).sort(),
  };
  const sugar = all.map(e => e.values?.glucose).filter(v => v != null);
  if (sugar.length) {
    const cfg = { ...LIMITS, ...settings }, factor = cfg.glucoseUnit === 'mmol/L' ? 18.016 : 1;
    const mg = sugar.map(v => v * factor), share = test => Math.round(mg.filter(test).length / mg.length * 100);
    out.glucose = {
      average: round(sugar.reduce((a, b) => a + b, 0) / sugar.length),
      inRange: share(v => v >= cfg.glucoseLow && v <= cfg.glucoseHigh), low: share(v => v < cfg.glucoseLow), high: share(v => v > cfg.glucoseHigh),
      hypos: mg.filter(v => v < cfg.glucoseLow).length,
    };
  }
  return out;
}

/** Vorsichtige Hinweise, erst ab 5 Tagen je Gruppe und mindestens 1 Punkt Unterschied. */
export function patterns(values, list, dayRecords) {
  const info = new Map(dayRecords.filter(d => !d.deleted).map(d => [d.date, d.values]));
  const out = [];
  for (const [label, test] of [['Nach Nächten unter 6 Stunden Schlaf', v => (v.sleepHours == null ? null : v.sleepHours < 6)], ['An Tagen mit viel Stress', v => (v.stress == null ? null : v.stress === 'viel')]]) {
    const groups = [[], []];
    list.forEach((day, i) => {
      const hit = info.has(day) && values[i] != null ? test(info.get(day)) : null;
      if (hit != null) groups[hit ? 0 : 1].push(values[i]);
    });
    if (groups.some(g => g.length < 5)) continue;
    const [a, b] = groups.map(g => g.reduce((x, y) => x + y, 0) / g.length), d = round(a - b);
    if (Math.abs(d) >= 1) out.push(`${label} war der Wert im Schnitt ${String(Math.abs(d)).replace('.', ',')} Punkte ${d > 0 ? 'höher' : 'niedriger'}.`);
  }
  return out;
}
