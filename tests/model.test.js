import test from 'node:test'; import assert from 'node:assert/strict';
import { emptyDb, upsert, remove, alive, mergeDb, parseNum } from '../js/core/model.js';

test('jüngere Änderung gewinnt, Einträge beider Seiten bleiben', () => {
  const a = emptyDb(), b = emptyDb();
  upsert(a, 'entries', { id: '1', note: 'alt' }, 100); upsert(b, 'entries', { id: '1', note: 'neu' }, 200);
  upsert(a, 'entries', { id: '2' }, 100); upsert(b, 'entries', { id: '3' }, 100);
  const m = mergeDb(a, b);
  assert.equal(m.db.entries.find(e => e.id === '1').note, 'neu');
  assert.deepEqual(m.db.entries.map(e => e.id).sort(), ['1', '2', '3']);
  assert.ok(m.aChanged && m.bChanged);
});
test('Löschmarke bleibt', () => {
  const a = emptyDb(), b = emptyDb();
  upsert(a, 'entries', { id: '1' }, 100); upsert(b, 'entries', { id: '1' }, 100); remove(a, 'entries', '1', 200);
  assert.equal(alive(mergeDb(b, a).db.entries).length, 0);
});
test('Person und Anordnung: jüngere gewinnt; gleicher Stand ändert nichts', () => {
  const a = emptyDb(), b = emptyDb();
  a.person = { first: 'A', updatedAt: 1 }; b.person = { first: 'B', updatedAt: 2 };
  assert.equal(mergeDb(a, b).db.person.first, 'B');
  const same = mergeDb(a, structuredClone(a));
  assert.ok(!same.aChanged && !same.bChanged);
});
test('Zahlen mit Komma', () => {
  assert.equal(parseNum('6,5'), 6.5); assert.equal(parseNum(' 120 '), 120);
  assert.equal(parseNum('x'), null); assert.equal(parseNum(''), null);
});
