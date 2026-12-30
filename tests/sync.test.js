import test from 'node:test'; import assert from 'node:assert/strict';
import { emptyDb, upsert } from '../js/core/model.js';
import { syncOnce } from '../js/core/sync.js';

function fake(files = {}, account = 'me') {
  const api = { files, writes: 0, onWrite: null,
    account: async () => account, list: async () => Object.keys(files), read: async id => files[id],
    create: async t => { api.writes++; files.new = t; return 'new'; },
    write: async (id, t) => { api.writes++; api.onWrite?.(); files[id] = t; } };
  return api;
}
function local(db = emptyDb()) {
  const s = { db, account: null, dirty: true, rev: 0,
    load: () => s.db, save: d => { s.db = d; }, getAccount: () => s.account, setAccount: a => { s.account = a; },
    setDirty: v => { s.dirty = v; }, getRev: () => s.rev };
  return s;
}
const withEntry = id => { const d = emptyDb(); upsert(d, 'entries', { id }, 1); return d; };

test('erster Abgleich legt die Datei an und merkt das Konto', async () => {
  const api = fake(), l = local(withEntry('a'));
  await syncOnce({ api, local: l });
  assert.match(api.files.new, /"a"/); assert.equal(l.account, 'me'); assert.equal(l.dirty, false);
});
test('mehrere Dateien werden zusammengeführt', async () => {
  const api = fake({ one: JSON.stringify(withEntry('a')), two: JSON.stringify(withEntry('b')) }), l = local(withEntry('c'));
  await syncOnce({ api, local: l });
  assert.deepEqual(l.db.entries.map(e => e.id).sort(), ['a', 'b', 'c']);
  assert.equal(JSON.parse(api.files.one).entries.length, 3);
});
test('fremdes Konto: kein Lesen ins Gerät, kein Schreiben', async () => {
  const api = fake({ one: JSON.stringify(withEntry('fremd')) }, 'other'), l = local(withEntry('a')); l.account = 'me';
  await assert.rejects(syncOnce({ api, local: l }), { code: 'account' });
  assert.equal(api.writes, 0); assert.equal(l.db.entries.length, 1); assert.equal(l.dirty, true);
});
test('kaputte Datei wird nie überschrieben', async () => {
  for (const bad of ['{"entries":', '{"foo":1}', 'null']) {
    const api = fake({ one: bad }), l = local(withEntry('a'));
    await assert.rejects(syncOnce({ api, local: l }), { code: 'corrupt' });
    assert.equal(api.writes, 0);
  }
});
test('Änderung während des Hochladens bleibt ungesichert', async () => {
  const api = fake({ one: JSON.stringify(emptyDb()) }), l = local(withEntry('a'));
  api.onWrite = () => { upsert(l.db, 'entries', { id: 'late' }, 5); l.rev++; };
  await syncOnce({ api, local: l });
  assert.equal(l.dirty, true); assert.ok(l.db.entries.some(e => e.id === 'late'));
});

test('Datei aus Abschnitt 1 ohne neue Sammlungen bleibt lesbar', async () => {
  const old = JSON.stringify({ version: 1, conditions: [], entries: [{ id: 'alt', updatedAt: 1 }], days: [] });
  const api = fake({ one: old }), l = local();
  await syncOnce({ api, local: l });
  assert.equal(l.db.entries[0].id, 'alt'); assert.deepEqual(l.db.letters, []);
});
