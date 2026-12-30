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
// Aufbau nach KBV-Spezifikation 2.8 (erfundene Daten)
const official = `<MP v="028" U="B556E9F99632438786B100B8D96C0122" a="1" z="2" l="de-DE"><P g="Erika" f="Muster" b="19361213"/><A n="Praxis" t="2026-07-01T12:00:00"/><O ai="Penicillin" w="85"/>
<S><M f="Tabl" m="1" du="1" i="zum~Essen" r="Blutdruck"><W w="Ramipril" s="5 mg"/></M><M p="544786" m="20" v="10" du="p" r="Diabetes"></M></S>
<S c="425"><M p="3159468" wo="1" m="1" du="1" r="Rheuma"></M></S>
<S c="411"><M p="16357856" t="max. 3" du="1" r="Herz"></M></S>
<S c="424"><M p="8693497" m="1/2" d="1" du="1" x="10 Tage"></M></S>
<S t="Salben"><R t="Zinksalbe 100 g" x="abends"/><X t="Nüchtern zur Kontrolle"/></S></MP>`;

test('Strichcode nach Spezifikation: Gruppen, Woche, Rezeptur, Hinweise, Seiten', () => {
  const r = parseBmp(official);
  assert.deepEqual(r.meds.map(m => m.kind), ['permanent', 'permanent', 'permanent', 'prn', 'temp', 'permanent']);
  assert.equal(r.meds[0].hint, 'zum Essen'); assert.equal(r.meds[0].form, 'Tabl');
  assert.equal(r.meds[1].pzn, '00544786'); assert.match(r.meds[1].hint, /Einheit/); assert.equal(r.meds[1].unsure, true);
  assert.equal(r.meds[2].doseText, 'montags 1–0–0–0');
  assert.equal(r.meds[3].doseText, 'max. 3');
  assert.equal(r.meds[4].dose.morning, '1/2'); assert.match(r.meds[4].hint, /10 Tage/);
  assert.equal(r.meds[5].name, 'Zinksalbe 100 g'); assert.equal(r.meds[5].unsure, true);
  assert.equal(r.allergies, 'Penicillin'); assert.deepEqual(r.notes, ['Nüchtern zur Kontrolle']);
  assert.equal(r.page, 1); assert.equal(r.pages, 2); assert.equal(r.date, '2026-07-01');
});
test('Anderer Code wird abgelehnt', () => { assert.equal(parseBmp('https://example.org'), null); });
test('Texterkennung: Stärke und Schema', () => {
  const r = parseText('Medikationsplan\nMetformin 1000 mg Tbl 1 - 0 - 1 - 0 Diabetes\nRamipril 5mg 1-0-0\nIbuprofen 400 mg bei Bedarf\nSeite 1 von 1');
  assert.deepEqual(r.map(m => [m.name, m.strength, m.kind]), [['Metformin', '1000 mg', 'permanent'], ['Ramipril', '5 mg', 'permanent'], ['Ibuprofen', '400 mg', 'prn']]);
  assert.deepEqual(r[0].dose, { morning: '1', noon: '0', evening: '1', night: '0' });
  assert.ok(r.every(m => m.unsure));
});
