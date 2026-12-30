import test from 'node:test'; import assert from 'node:assert/strict';
import { parseBmp, parseText } from '../js/core/scan.js';

const xml = `<?xml version="1.0" encoding="ISO-8859-1"?><MP v="027" U="ABC" l="de-DE"><P g="Max" f="Muster" b="19800101"/><A n="Praxis" t="20261201"/>
<S t="x"><M p="01234567" a="Glucophage &amp; Co" fd="Tablette" m="1" v="1" dud="Stück" r="Diabetes" i="zum Essen"><W w="Metformin" s="1000 mg"/></M>
<M p="07654321" t="bei Bedarf 1 Tablette"/><X t="Freitext"/></S></MP>`;

test('Strichcode: Medikamente, Dosen, Stand und Person', () => {
  const r = parseBmp(xml);
  assert.equal(r.date, '2026-12-01'); assert.equal(r.birth, '1980-01-01'); assert.equal(r.meds.length, 2);
  assert.deepEqual(r.meds[0], { pzn: '01234567', name: 'Glucophage & Co', substance: 'Metformin', strength: '1000 mg', form: 'Tablette', dose: { morning: '1', noon: '0', evening: '1', night: '0' }, unit: 'Stück', doseText: '', reason: 'Diabetes', hint: 'zum Essen', kind: 'permanent', unsure: false });
  assert.equal(r.meds[1].pzn, '07654321'); assert.equal(r.meds[1].name, ''); assert.equal(r.meds[1].kind, 'prn'); assert.equal(r.meds[1].unsure, true);
});
test('Anderer Code wird abgelehnt', () => { assert.equal(parseBmp('https://example.org'), null); });
test('Texterkennung: Stärke und Schema', () => {
  const r = parseText('Medikationsplan\nMetformin 1000 mg Tbl 1 - 0 - 1 - 0 Diabetes\nRamipril 5mg 1-0-0\nIbuprofen 400 mg bei Bedarf\nSeite 1 von 1');
  assert.deepEqual(r.map(m => [m.name, m.strength, m.kind]), [['Metformin', '1000 mg', 'permanent'], ['Ramipril', '5 mg', 'permanent'], ['Ibuprofen', '400 mg', 'prn']]);
  assert.deepEqual(r[0].dose, { morning: '1', noon: '0', evening: '1', night: '0' });
  assert.ok(r.every(m => m.unsure));
});
