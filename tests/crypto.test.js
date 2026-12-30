import test from 'node:test'; import assert from 'node:assert/strict';
import { createVault, openVault, sealText, openText, readEnvelope, sealBytes, openBytes, isSealed } from '../js/core/crypto.js';

test('Passwort und Wiederherstellungsschlüssel öffnen, falsches nicht', async () => {
  const { meta, key, recovery } = await createVault('geheim 123', 1000);
  const env = await sealText(key, meta, '{"a":"Ärger"}');
  assert.ok(!env.includes('Ärger'));
  const back = readEnvelope(env);
  for (const secret of ['geheim 123', recovery, recovery.toLowerCase().replace(/-/g, ' ')]) {
    const k = await openVault(back.meta, secret);
    assert.equal(await openText(k, back), '{"a":"Ärger"}');
  }
  assert.equal(await openVault(back.meta, 'falsch'), null);
  assert.equal(readEnvelope('{"version":1}'), null);
});
test('Dateien: verschlüsselt und zurück, veränderte Datei fällt auf', async () => {
  const { key } = await createVault('x', 1000);
  const sealed = await sealBytes(key, new TextEncoder().encode('%PDF-1'));
  assert.ok(isSealed(sealed));
  assert.equal(new TextDecoder().decode(await openBytes(key, sealed)), '%PDF-1');
  sealed[sealed.length - 1] ^= 1;
  await assert.rejects(openBytes(key, sealed));
});
