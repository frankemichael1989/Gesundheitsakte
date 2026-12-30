import test from 'node:test'; import assert from 'node:assert/strict';
import { days, series, summary, patterns } from '../js/core/stats.js';

const cond = { id: 'c', fields: [{ key: 'pain', type: 'scale', main: true }, { key: 'flare', type: 'yesno' }, { key: 'acute', type: 'multi' }] };
const e = (day, values, none = false) => ({ id: day + JSON.stringify(values), conditionId: 'c', at: day + 'T10:00', values, none });

test('Tagesliste', () => assert.deepEqual(days('2026-02-27', '2026-03-02'), ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']));
test('je Tag der höchste Wert; beschwerdefrei ist 0, fehlend bleibt leer', () => {
  const s = series(cond, [e('2026-01-01', { pain: 3 }), e('2026-01-01', { pain: 7 }), e('2026-01-02', {}, true)], days('2026-01-01', '2026-01-03'));
  assert.deepEqual(s, [7, 0, null]);
});
test('Zusammenfassung', () => {
  const s = summary(cond, [e('2026-01-01', { pain: 6, flare: true, acute: ['Triptan'] }), e('2026-01-02', {}, true), e('2026-01-03', { pain: 4 })], days('2026-01-01', '2026-01-05'));
  assert.equal(s.withComplaints, 2); assert.equal(s.free, 1); assert.equal(s.missing, 2);
  assert.equal(s.average, 3.3); assert.equal(s.max, 6); assert.equal(s.acuteDays, 1); assert.equal(s.flares, 1);
});
test('Blutzucker: Anteil im Zielbereich und Unterzucker, auch in mmol/L', () => {
  const c = { id: 'c', fields: [{ key: 'glucose', type: 'number', unit: 'glucose', main: true }] };
  const list = [e('2026-01-01', { glucose: 100 }), e('2026-01-02', { glucose: 60 }), e('2026-01-03', { glucose: 200 }), e('2026-01-04', { glucose: 120 })];
  const s = summary(c, list, days('2026-01-01', '2026-01-04'), { glucoseUnit: 'mg/dL' });
  assert.deepEqual(s.glucose, { average: 120, inRange: 50, low: 25, high: 25, hypos: 1 });
  assert.equal(summary(c, [e('2026-01-01', { glucose: 3 })], ['2026-01-01'], { glucoseUnit: 'mmol/L' }).glucose.hypos, 1);
});
test('Muster nur bei genug Daten', () => {
  const list = days('2026-01-01', '2026-01-12'), night = i => ({ date: list[i], values: { sleepHours: i % 2 ? 8 : 5 } });
  const dayRecords = list.map((_, i) => night(i)), values = list.map((_, i) => (i % 2 ? 3 : 6));
  assert.match(patterns(values, list, dayRecords)[0], /3 Punkte/);
  assert.equal(patterns(values.slice(0, 6), list.slice(0, 6), dayRecords).length, 0);
});
