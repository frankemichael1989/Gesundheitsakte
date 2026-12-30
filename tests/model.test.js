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

test('Löschen gewinnt auch gegen eine spätere Änderung', () => {
  const a = emptyDb(), b = emptyDb();
  upsert(a, 'letters', { id: '1', driveId: 'D' }, 1); remove(a, 'letters', '1', 2); upsert(b, 'letters', { id: '1', title: 'spät' }, 9);
  const r = mergeDb(a, b).db.letters[0];
  assert.ok(r.deleted); assert.equal(r.driveId, 'D');
});
test('driveId bleibt, wenn die jüngere Fassung keine hat', () => {
  const a = emptyDb(), b = emptyDb();
  upsert(a, 'letters', { id: '1', driveId: 'D' }, 1); upsert(b, 'letters', { id: '1', title: 'neu' }, 2);
  const m = mergeDb(a, b);
  assert.equal(m.db.letters[0].driveId, 'D'); assert.equal(m.db.letters[0].title, 'neu');
});
test('unbekannte Sammlungen einer neueren App bleiben erhalten', () => {
  const a = emptyDb(), b = { ...emptyDb(), spaeter: [{ id: 'x', updatedAt: 1 }] };
  assert.equal(mergeDb(a, b).db.spaeter.length, 1);
});
