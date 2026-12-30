import { store } from '../store.js';
import { alive } from '../core/model.js';
import { docPdf, germanDate } from '../core/pdf.js';
import { xlsx } from '../core/xlsx.js';
import { esc, $, $$, localDay } from './dom.js';
import { option, needPerson } from './akte.js';
import { RANGES, rangeDays, chartGroups } from './charts.js';
import { facts } from './history.js';
import { medBlocks, allergyBlocks, currentMeds, doseText } from './meds.js';
import { deliver } from './deliver.js';
import { files } from '../files.js';

const PARTS = [['summary', 'Zusammenfassung', true], ['background', 'Hintergrund, Medikamente, Allergien', true], ['chart', 'Verlaufsdiagramm (nur PDF)', true], ['entries', 'Tageseinträge', true], ['appointments', 'Termine', false], ['photos', 'Fotos (nur PDF)', false], ['private', 'Private Notizen', false]];
const BACKGROUND = { diagnosis: 'Diagnose', since: 'Seit', doctor: 'Praxis', therapies: 'Therapien', history: 'Vorgeschichte', questions: 'Fragen' };

export function render(main, params) {
  const all = alive(store.db.conditions), preset = params.conditions?.split(',').filter(Boolean);
  const chosen = preset?.length ? preset : all.filter(c => !c.archived).map(c => c.id);
  main.innerHTML = `<div class="bar"><h2>Arztbericht</h2></div>
  <div class="card"><h3>Welche Erkrankungen?</h3>${all.map(c => `<label class="check"><input type="checkbox" data-cond="${c.id}"${chosen.includes(c.id) ? ' checked' : ''}>${esc(c.name)}</label>`).join('') || '<p class="sub">Noch keine angelegt.</p>'}</div>
  <div class="card"><h3>Zeitraum</h3><select name="range">${RANGES.map(([v, l]) => option(v, '91', l)).join('')}${option('free', '91', 'frei wählen')}</select>
    <label>Von (nur bei „frei wählen“)<input type="date" name="from"></label><label>Bis<input type="date" name="to" value="${localDay()}"></label></div>
  <div class="card"><h3>Darstellung</h3><select name="layout"><option value="compare">im Vergleich (ein Diagramm)</option><option value="single">jede Erkrankung einzeln</option></select></div>
  <div class="card"><h3>Inhalt</h3>${PARTS.map(([k, l, on]) => `<label class="check"><input type="checkbox" data-part="${k}"${on ? ' checked' : ''}>${l}</label>`).join('')}</div>
  <button class="btn full" data-act="report-pdf">PDF erstellen</button><button class="btn g full" data-act="report-xlsx">Excel erstellen</button>`;
}

function read(main, go) {
  if (needPerson(go)) return null;
  const ids = $$('[data-cond]:checked', main).map(e => e.dataset.cond);
  if (!ids.length) return alert('Bitte mindestens eine Erkrankung wählen.'), null;
  const range = $('[name=range]', main).value, from = $('[name=from]', main).value, to = $('[name=to]', main).value;
  if (range === 'free' && !(from && to && from <= to)) return alert('Bitte „Von“ und „Bis“ angeben.'), null;
  const list = range === 'free' ? rangeDays(0, from, to) : rangeDays(range);
  return { conditions: ids.map(id => alive(store.db.conditions).find(c => c.id === id)), list, single: $('[name=layout]', main).value === 'single',
    parts: new Set($$('[data-part]:checked', main).map(e => e.dataset.part)) };
}

const show = (f, v) => f.type === 'photo' ? `${v.length} Foto(s)` : f.type === 'yesno' ? (v ? 'ja' : 'nein') : f.type === 'multi' ? v.join(', ') : f.type === 'quiz'
  ? `${v.reduce((a, n) => a + (n || 0), 0)} Punkte${f.key === 'phq9' && v[8] > 0 ? ' (Frage 9 bejaht)' : ''}` : String(v).replace('.', ',');
const entriesFor = (c, list) => alive(store.db.entries).filter(e => e.conditionId === c.id && e.at.slice(0, 10) >= list[0] && e.at.slice(0, 10) <= list.at(-1)).sort((a, b) => (a.at < b.at ? -1 : 1));
const details = (c, e, withPrivate) => [e.none && 'beschwerdefrei', ...c.fields.filter(f => e.values?.[f.key] != null).map(f => `${f.label}: ${show(f, e.values[f.key])}`),
  e.note && 'Notiz: ' + e.note, withPrivate && e.privateNote && 'Privat: ' + e.privateNote].filter(Boolean).join('; ');
const background = c => Object.entries(BACKGROUND).filter(([k]) => c.background?.[k]).map(([k, l]) => [l, c.background[k]]);
const appointmentsFor = () => alive(store.db.appointments).sort((a, b) => (a.date < b.date ? -1 : 1));

async function pdf(main, go) {
  const r = read(main, go); if (!r) return;
  const period = `${germanDate(r.list[0])} bis ${germanDate(r.list.at(-1))}`;
  const blocks = [{ text: `Zeitraum ${period} · ${r.conditions.map(c => c.name).join(', ')}` }];
  const charts = conditions => chartGroups(conditions, r.list).forEach(g => blocks.push({ heading: g.title }, { chart: g }));
  if (r.parts.has('chart') && !r.single) charts(r.conditions);
  for (const c of r.conditions) {
    blocks.push({ heading: c.name });
    if (r.parts.has('background')) blocks.push(...background(c).map(([l, v]) => ({ row: [l, v], widths: [2, 8] })));
    if (r.parts.has('summary')) blocks.push(...facts(c, r.list).map(([l, v]) => ({ row: [l, String(v)], widths: [5, 5] })));
    if (r.parts.has('chart') && r.single) charts([c]);
    if (r.parts.has('entries')) {
      const rows = entriesFor(c, r.list);
      blocks.push({ row: ['Datum', 'Einträge'], widths: [2, 9], bold: true }, ...rows.map(e => ({ row: [`${germanDate(e.at.slice(0, 10))} ${e.at.slice(11)}`, details(c, e, r.parts.has('private'))], widths: [2, 9] })));
    }
    if (r.parts.has('photos')) for (const e of entriesFor(c, r.list)) for (const f of c.fields.filter(f => f.type === 'photo')) for (const id of e.values?.[f.key] || []) {
      const blob = await files.get(id);
      if (blob) blocks.push({ image: await blob.arrayBuffer(), caption: `${f.label}, ${germanDate(e.at.slice(0, 10))}` });
    }
  }
  if (r.parts.has('background')) blocks.push(...medBlocks(), ...allergyBlocks());
  if (r.parts.has('appointments')) blocks.push({ heading: 'Termine' }, ...appointmentsFor().map(a => ({ row: [germanDate(a.date), a.specialty, [a.doctor, a.result].filter(Boolean).join(' · ')], widths: [2, 3, 6] })));
  deliver(await docPdf(window.PDFLib, store.db.person, 'Verlaufsbericht', blocks), `Verlaufsbericht ${localDay()}.pdf`, { drive: true });
}

function excel(main, go) {
  const r = read(main, go); if (!r) return;
  const p = store.db.person, header = `${p.last}, ${p.first} · geboren am ${germanDate(p.birth)}`;
  const overview = [['Kennzahl', ...r.conditions.map(c => c.name)]];
  const all = r.conditions.map(c => new Map(facts(c, r.list)));
  for (const label of new Set(all.flatMap(m => [...m.keys()]))) overview.push([label, ...all.map(m => m.get(label) ?? '')]);
  const sheets = [{ name: 'Übersicht', rows: [...(r.parts.has('summary') ? overview : [['Erkrankungen', r.conditions.map(c => c.name).join(', ')]]), [], ['Zeitraum', `${germanDate(r.list[0])} bis ${germanDate(r.list.at(-1))}`]] }];
  if (r.parts.has('entries')) for (const c of r.conditions) {
    const fields = c.fields.filter(f => !f.off || entriesFor(c, r.list).some(e => e.values?.[f.key] != null));
    const head = ['Datum', 'Uhrzeit', 'beschwerdefrei', ...fields.map(f => f.label), 'Notiz', ...(r.parts.has('private') ? ['Private Notiz'] : [])];
    sheets.push({ name: c.name, rows: [head, ...entriesFor(c, r.list).map(e => [germanDate(e.at.slice(0, 10)), e.at.slice(11), e.none ? 'ja' : '',
      ...fields.map(f => { const v = e.values?.[f.key]; return v == null ? '' : typeof v === 'number' ? v : show(f, v); }), e.note || '', ...(r.parts.has('private') ? [e.privateNote || ''] : [])])] });
  }
  if (r.parts.has('background')) {
    sheets.push({ name: 'Hintergrund', rows: [['Erkrankung', 'Angabe', 'Inhalt'], ...r.conditions.flatMap(c => background(c).map(([l, v]) => [c.name, l, v]))] });
    sheets.push({ name: 'Medikamente', rows: [['Medikament', 'Wirkstoff', 'Stärke', 'Dosierung', 'Gruppe', 'Grund'], ...currentMeds().map(m => [m.name || '', m.substance || '', m.strength || '', doseText(m), { permanent: 'Dauer', prn: 'Bedarf', temp: 'befristet' }[m.kind], m.reason || ''])] });
    sheets.push({ name: 'Allergien', rows: [['Wogegen', 'Art', 'Bereich', 'Schwere', 'Reaktion'], ...alive(store.db.allergies).map(a => [a.name, a.type, a.kind, a.severity, a.reaction || ''])] });
  }
  if (r.parts.has('appointments')) sheets.push({ name: 'Termine', rows: [['Datum', 'Uhrzeit', 'Fachrichtung', 'Praxis', 'Ergebnis'], ...appointmentsFor().map(a => [germanDate(a.date), a.time || '', a.specialty, a.doctor || '', a.result || ''])] });
  deliver(xlsx(header, sheets), `Verlaufsbericht ${localDay()}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', drive: true });
}

export const actions = {
  'report-pdf': async (el, { main, go }) => { await pdf(main, go); return false; },
  'report-xlsx': (el, { main, go }) => { excel(main, go); return false; },
};
