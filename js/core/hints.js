// Sicherheitshinweise laut Konzept Abschnitt 6. Startwerte, pro Person änderbar.
import { alive } from './model.js';

export const LIMITS = { glucoseUnit: 'mg/dL', glucoseLow: 70, glucoseHigh: 180, bpSys: 135, bpDia: 85, weightGain: 2, peakBest: null };
const PER_MMOL = 18.016;

export function hints(db, condition, entry) {
  const cfg = { ...LIMITS, ...(db.settings || {}) }, v = entry.values || {}, out = [];
  const warn = text => out.push({ level: 'warn', text }), danger = text => out.push({ level: 'danger', text });
  const others = alive(db.entries).filter(e => e.id !== entry.id);

  if (v.glucose != null) {
    const mg = cfg.glucoseUnit === 'mmol/L' ? v.glucose * PER_MMOL : v.glucose;
    if (mg < cfg.glucoseLow) danger('Unterzucker: jetzt schnelle Kohlenhydrate nehmen, z. B. Traubenzucker, und erneut messen.');
    else if (mg > cfg.glucoseHigh) warn('Blutzucker über deinem Zielbereich.');
  }
  if (v.phq9?.[8] > 0) danger('Du musst damit nicht allein bleiben. Notruf 112, Telefonseelsorge 0800 111 0 111 (kostenlos, Tag und Nacht).');
  if (v.seizureMin > 5) danger('Anfall länger als 5 Minuten: Notruf 112.');
  if (v.weightDaily != null) {
    const from = Date.parse(entry.at) - 3 * 864e5 - 12 * 36e5;
    const before = others.filter(e => e.values?.weightDaily != null && e.at < entry.at && Date.parse(e.at) >= from).map(e => e.values.weightDaily);
    if (before.length && v.weightDaily - Math.min(...before) >= cfg.weightGain) danger(`Gewicht um mindestens ${cfg.weightGain} kg in 3 Tagen gestiegen: bitte die Praxis anrufen.`);
  }
  if (v.sys >= cfg.bpSys || v.dia >= cfg.bpDia) warn(`Blutdruck ab ${cfg.bpSys}/${cfg.bpDia}: beobachten und mit der Praxis besprechen.`);
  if (v.peak != null && cfg.peakBest) {
    if (v.peak < cfg.peakBest * 0.5) danger('Peak-Flow unter 50 % deines Bestwerts: Notfallplan befolgen, bei Atemnot 112.');
    else if (v.peak < cfg.peakBest * 0.8) warn('Peak-Flow unter 80 % deines Bestwerts.');
  }
  for (const [kind, max] of [['Triptan', 10], ['Schmerzmittel', 15]]) {
    if (!v.acute?.includes(kind)) continue;
    const month = entry.at.slice(0, 7);
    const days = new Set(others.filter(e => e.at.startsWith(month) && e.values?.acute?.includes(kind)).map(e => e.at.slice(0, 10))).add(entry.at.slice(0, 10));
    if (days.size >= max) warn(`${kind} an ${days.size} Tagen in diesem Monat: bitte mit dem Arzt besprechen (Kopfschmerz durch Übergebrauch).`);
  }
  return out;
}
