import test from 'node:test'; import assert from 'node:assert/strict';
import { emptyDb, upsert } from '../js/core/model.js';
import { hints } from '../js/core/hints.js';

const run = (values, db = emptyDb(), at = '2026-05-20T10:00') => hints(db, {}, { id: 'x', at, values });
const text = h => h.map(x => x.text).join(' ');

test('Blutzucker in mg/dL und mmol/L', () => {
  assert.match(text(run({ glucose: 65 })), /Unterzucker/);
  assert.equal(run({ glucose: 100 }).length, 0);
  const db = emptyDb(); db.settings = { glucoseUnit: 'mmol/L', updatedAt: 1 };
  assert.match(text(run({ glucose: 3.5 }, db)), /Unterzucker/);
  assert.equal(run({ glucose: 6 }, db).length, 0);
});
test('Selbstverletzungsgedanken nennen Hilfe', () => {
  assert.match(text(run({ phq9: [0, 0, 0, 0, 0, 0, 0, 0, 1] })), /112.*0800 111 0 111/);
  assert.equal(run({ phq9: [3, 3, 0, 0, 0, 0, 0, 0, 0] }).length, 0);
});
test('Gewicht +2 kg in 3 Tagen', () => {
  const db = emptyDb();
  upsert(db, 'entries', { id: 'a', at: '2026-05-18T08:00', values: { weightDaily: 80 } }, 1);
  assert.match(text(run({ weightDaily: 82 }, db)), /Praxis/);
  assert.equal(run({ weightDaily: 81 }, db).length, 0);
});
test('Triptane am 10. Tag im Monat', () => {
  const db = emptyDb();
  for (let d = 1; d <= 9; d++) upsert(db, 'entries', { id: 'd' + d, at: `2026-05-0${d}T08:00`, values: { acute: ['Triptan'] } }, 1);
  assert.match(text(run({ acute: ['Triptan'] }, db)), /10 Tagen/);
  assert.equal(run({ acute: ['Triptan'] }, db, '2026-06-01T08:00').length, 0);
});
test('Blutdruck, Peak-Flow, langer Anfall', () => {
  assert.equal(run({ sys: 135, dia: 70 }).length, 1);
  const db = emptyDb(); db.settings = { peakBest: 500, updatedAt: 1 };
  assert.equal(run({ peak: 390 }, db)[0].level, 'warn');
  assert.equal(run({ peak: 240 }, db)[0].level, 'danger');
  assert.match(text(run({ seizureMin: 6 })), /112/);
});
