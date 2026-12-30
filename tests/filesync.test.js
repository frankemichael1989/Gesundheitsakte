import test from 'node:test'; import assert from 'node:assert/strict';
import { emptyDb, upsert } from '../js/core/model.js';
import { syncFiles, pendingFiles } from '../js/core/filesync.js';

function setup() {
  const db = emptyDb(), local = new Map(), drive = new Map(), log = [];
  let n = 0;
  const api = {
    listLetters: async () => new Map([...drive].filter(([, f]) => !f.trashed).map(([id, f]) => [f.letterId, id])),
    upload: async (letter, blob) => { log.push('upload'); drive.set('D' + ++n, { letterId: letter.id, blob }); return 'D' + n; },
    download: async id => drive.get(id).blob,
    trash: async id => { log.push('trash'); drive.get(id).trashed = true; },
  };
  const files = { get: async id => local.get(id), put: async (id, b) => void local.set(id, b), remove: async id => void local.delete(id) };
  const run = () => syncFiles({ api, db: () => db, files, change: fn => fn(db) });
  return { db, local, drive, log, run };
}

test('neuer Brief wird genau einmal hochgeladen', async () => {
  const s = setup(); upsert(s.db, 'letters', { id: 'a' }, 1); s.local.set('a', 'PDF');
  assert.ok(pendingFiles(s.db));
  await s.run(); await s.run();
  assert.deepEqual(s.log, ['upload']); assert.equal(s.db.letters[0].driveId, 'D1'); assert.ok(!pendingFiles(s.db));
});
test('Abbruch nach dem Hochladen erzeugt keine Kopie', async () => {
  const s = setup(); upsert(s.db, 'letters', { id: 'a' }, 1); s.local.set('a', 'PDF'); s.drive.set('X', { letterId: 'a', blob: 'PDF' });
  await s.run();
  assert.deepEqual(s.log, []); assert.equal(s.db.letters[0].driveId, 'X');
});
test('zweites Gerät lädt den Brief herunter', async () => {
  const s = setup(); upsert(s.db, 'letters', { id: 'a', driveId: 'X' }, 1); s.drive.set('X', { letterId: 'a', blob: 'PDF' });
  await s.run();
  assert.equal(s.local.get('a'), 'PDF'); assert.deepEqual(s.log, []);
});
test('gelöscht: in den Papierkorb, einmal', async () => {
  const s = setup(); upsert(s.db, 'letters', { id: 'a', driveId: 'X', deleted: true }, 1); s.drive.set('X', { letterId: 'a' }); s.local.set('a', 'PDF');
  assert.ok(pendingFiles(s.db));
  await s.run(); await s.run();
  assert.deepEqual(s.log, ['trash']); assert.ok(!s.local.has('a')); assert.ok(!pendingFiles(s.db));
});
test('in Drive von Hand gelöscht: melden, nichts am Gerät entfernen, nicht neu hochladen', async () => {
  const s = setup(); upsert(s.db, 'letters', { id: 'a', driveId: 'weg' }, 1); s.local.set('a', 'PDF');
  const { missing } = await s.run();
  assert.deepEqual(missing, ['a']); assert.ok(s.local.has('a')); assert.deepEqual(s.log, []);
});

test('Wechsel der Verschlüsselung lädt neu hoch und legt die alte Datei in den Papierkorb', async () => {
  const log = [], db = { letters: [{ id: 'a', driveId: 'alt' }] };
  const api = { listLetters: async () => new Map([['a', 'alt']]), upload: async () => (log.push('hoch'), 'neu'), trash: async id => log.push('weg ' + id), download: async () => null };
  const files = { get: async () => 'blob', put: async () => {}, remove: async () => {} };
  await syncFiles({ api, db: () => db, files, change: fn => fn(db), seal: 'tresor1' });
  assert.deepEqual(log, ['hoch', 'weg alt']);
  assert.equal(db.letters[0].driveId, 'neu'); assert.equal(db.letters[0].enc, 'tresor1');
  log.length = 0;
  await syncFiles({ api: { ...api, listLetters: async () => new Map([['a', 'neu']]) }, db: () => db, files, change: fn => fn(db), seal: 'tresor1' });
  assert.deepEqual(log, []);
});
