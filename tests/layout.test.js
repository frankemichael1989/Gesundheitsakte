import test from 'node:test'; import assert from 'node:assert/strict';
import { reconcile, move } from '../js/core/layout.js';

test('neue hinten, entfernte weg, Reihenfolge und Größe bleiben', () => {
  const r = reconcile([{ id: 'b', size: 'w', hidden: false }, { id: 'gone', size: 's' }, { id: 'a', size: 's', hidden: true }], ['a', 'b', 'c']);
  assert.deepEqual(r.map(i => i.id), ['b', 'a', 'c']);
  assert.equal(r[0].size, 'w'); assert.equal(r[1].hidden, true);
});
test('verschieben', () => {
  const l = reconcile([], ['a', 'b', 'c']);
  assert.deepEqual(move(l, 'c', 'a').map(i => i.id), ['c', 'a', 'b']);
  assert.deepEqual(move(l, 'a', 'c').map(i => i.id), ['b', 'c', 'a']);
  assert.deepEqual(move(l, 'a', 'zzz').map(i => i.id), ['a', 'b', 'c']);
});
