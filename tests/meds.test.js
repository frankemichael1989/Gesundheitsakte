import test from 'node:test'; import assert from 'node:assert/strict';
import { snapshot, changeDates, diff } from '../js/core/meds.js';

const ch = (medKey, date, data, created = 1) => ({ id: medKey + date + created, medKey, date, created, data });
const names = list => list.map(m => m.name).sort();

test('jüngste Änderung je Medikament gilt, null setzt ab', () => {
  const c = [ch('a', '2026-01-01', { name: 'A', morning: '1' }), ch('b', '2026-01-01', { name: 'B' }),
    ch('a', '2026-03-01', { name: 'A', morning: '2' }), ch('b', '2026-04-01', null)];
  assert.equal(snapshot(c, '2026-02-01').find(m => m.name === 'A').morning, '1');
  assert.deepEqual(names(snapshot(c, '2026-05-01')), ['A']);
  assert.equal(snapshot(c, '2026-05-01')[0].morning, '2');
});
test('gleiches Datum: später erfasst gewinnt', () => {
  assert.equal(snapshot([ch('a', '2026-01-01', { name: 'neu' }, 5), ch('a', '2026-01-01', { name: 'alt' }, 2)], '2026-01-01')[0].name, 'neu');
});
test('befristet: bis einschließlich Enddatum, danach nicht mehr', () => {
  const c = [ch('t', '2026-01-01', { name: 'T', kind: 'temp', end: '2026-01-05' })];
  assert.equal(snapshot(c, '2026-01-05').length, 1);
  assert.equal(snapshot(c, '2026-01-06').length, 0);
  assert.deepEqual(changeDates(c, '2026-02-01'), ['2026-01-01', '2026-01-06']);
  assert.deepEqual(changeDates(c, '2026-01-03'), ['2026-01-01']);
});
test('Unterschied zwischen zwei Ständen', () => {
  const d = diff([{ medKey: 'a', name: 'A', morning: '1' }, { medKey: 'b', name: 'B' }], [{ medKey: 'a', name: 'A', morning: '2' }, { medKey: 'c', name: 'C' }]);
  assert.deepEqual(names(d.added), ['C']); assert.deepEqual(names(d.stopped), ['B']);
  assert.equal(d.changed[0].before.morning, '1'); assert.equal(d.changed[0].after.morning, '2');
});
