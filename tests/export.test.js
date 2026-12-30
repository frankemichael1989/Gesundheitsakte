import test from 'node:test'; import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process'; import { writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { xlsx } from '../js/core/xlsx.js';
import { ics } from '../js/core/ics.js';

test('Excel-Datei ist gültig, mit Kopfzeile und Zahlen', () => {
  const bytes = xlsx('Muster, Max · geb. 01.01.1980', [{ name: 'Über/sicht: 1', rows: [['a', 'b'], ['<x> & "y"', 6.5]] }, { name: 'Über/sicht: 1', rows: [['=1+1']] }]);
  const file = join(mkdtempSync(join(tmpdir(), 'ga-')), 't.xlsx'); writeFileSync(file, bytes);
  const out = execFileSync('python3', ['-I', '-c', `
import sys,zipfile,xml.dom.minidom as m
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
for n in z.namelist(): m.parseString(z.read(n))
print(z.read('xl/workbook.xml').decode()); print(z.read('xl/worksheets/sheet1.xml').decode()); print(z.read('xl/worksheets/sheet2.xml').decode())`, file]).toString();
  assert.match(out, /Muster, Max/); assert.match(out, /<v>6\.5<\/v>/); assert.match(out, /&lt;x&gt; &amp;/);
  assert.match(out, /name="Über sicht  1"/); assert.match(out, /name="Über sicht  1 2"/);
  assert.match(out, /<t xml:space="preserve">=1\+1<\/t>/); // Text, keine Formel
});
test('Kalendereintrag ohne Erkrankung', () => {
  const t = ics({ id: 'a1', date: '2026-01-12', time: '09:30', specialty: 'Rheumatologie', doctor: 'Dr. A', place: 'Hauptstr. 1, Ort', questions: 'geheim' });
  assert.match(t, /DTSTART:20260112T093000/); assert.match(t, /SUMMARY:Arzttermin/); assert.match(t, /Hauptstr\. 1\\, Ort/);
  assert.ok(!/Rheuma|geheim|Dr\. A/.test(t));
});
