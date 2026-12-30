import { store } from '../store.js';
import { alive } from '../core/model.js';
import { docPdf, cardPdf, germanDate } from '../core/pdf.js';
import { esc, localDay } from './dom.js';
import { head, needPerson } from './akte.js';
import { currentMeds, doseText, medBlocks, allergyBlocks, GROUPS } from './meds.js';
import { letterList } from './letters.js';
import { deliver } from './deliver.js';

const allergies = () => alive(store.db.allergies).sort((a, b) => (b.severity === 'schwer') - (a.severity === 'schwer'));
const illnesses = () => [
  ...alive(store.db.conditions).filter(c => !c.archived).map(c => c.background?.diagnosis ? `${c.name} (${c.background.diagnosis})` : c.name),
  ...alive(store.db.history).map(h => [h.name, h.period, h.status === 'abgeheilt' && 'abgeheilt'].filter(Boolean).join(', ')),
];
/** Neuester Brief je Fachrichtung, nach Briefdatum. */
const latestLetters = () => [...new Map(letterList().reverse().map(l => [l.specialty, l])).values()].sort((a, b) => (a.date < b.date ? 1 : -1));
const medLine = m => [m.name || m.substance, m.name && m.substance && `(${m.substance})`, m.strength, doseText(m)].filter(Boolean).join(' ');
const facts = p => [p.contactName && `Kontakt: ${p.contactName} ${p.contactPhone || ''}`, p.blood && `Blutgruppe: ${p.blood}`, p.implants && `Implantate: ${p.implants}`, p.gp && `Hausarzt: ${p.gp}`].filter(Boolean);

/** Angaben für die Anzeige ohne PIN. */
export function sosData() {
  const p = store.db.person || {};
  return {
    name: `${p.last || '?'}, ${p.first || '?'} · geb. ${germanDate(p.birth) || '?'}`,
    facts: facts(p),
    allergies: allergies().map(a => ({ text: `${a.name} (${a.type}, ${a.severity}) ${a.reaction || ''}`, bad: a.severity === 'schwer' })),
    meds: GROUPS.flatMap(([kind, label]) => currentMeds().filter(m => m.kind === kind).map(m => medLine(m) + (kind === 'permanent' ? '' : ` (${label})`))),
    illnesses: illnesses(),
    letters: latestLetters().map(l => ({ id: l.id, label: `${l.specialty} · ${germanDate(l.date)} · ${l.title}` })),
  };
}

export function render(main) {
  const p = store.db.person || {}, meds = currentMeds();
  const block = (title, rows) => `<div class="card"><h3>${title}</h3>${rows.join('') || '<p class="sub">Nichts eingetragen.</p>'}</div>`;
  main.innerHTML = head('', 'today', 'Heute') + `<div class="soshead"><b class="big">✚ NOTFALL</b><p><b>${esc(p.last || '?')}, ${esc(p.first || '?')} · geb. ${germanDate(p.birth) || '?'}</b></p>${facts(p).map(f => `<p>${esc(f)}</p>`).join('')}</div>`
    + block('Allergien und Unverträglichkeiten', allergies().map(a => `<p class="${a.severity === 'schwer' ? 'bad' : ''}"><b>${esc(a.name)}</b> (${esc(a.type)}, ${esc(a.severity)}) ${esc(a.reaction)}</p>`))
    + block('Medikamente', GROUPS.flatMap(([kind, label]) => meds.filter(m => m.kind === kind).map(m => `<p>${esc(medLine(m))}${kind === 'permanent' ? '' : ` <span class="sub">(${esc(label)})</span>`}</p>`)))
    + block('Erkrankungen und Vorerkrankungen', illnesses().map(t => `<p>${esc(t)}</p>`))
    + block('Neuester Arztbrief je Fachrichtung', latestLetters().map(l => `<div class="row"><div><b>${esc(l.specialty)}</b><div class="sub">${germanDate(l.date)} · ${esc(l.title)}</div></div><button class="link" data-act="show-letter" data-id="${l.id}">Öffnen</button></div>`))
    + `<button class="btn full" data-act="sos-pdf">Als PDF</button><button class="btn g full" data-act="sos-card">Notfallkarte fürs Portemonnaie</button>
    <div class="card"><p class="sub">Ist das Handy gesperrt, kommt niemand in diese App. Trage die wichtigsten Angaben auch in Android unter <b>Einstellungen → Sicherheit &amp; Notfall</b> ein und drucke die Notfallkarte.</p></div>`;
}

export const actions = {
  'sos-pdf': async (el, { go }) => {
    if (needPerson(go)) return false;
    const blocks = [...facts(store.db.person).map(text => ({ text })), ...allergyBlocks(), ...medBlocks(),
      { heading: 'Erkrankungen und Vorerkrankungen' }, ...illnesses().map(text => ({ text })),
      { heading: 'Neuester Arztbrief je Fachrichtung' }, ...latestLetters().map(l => ({ row: [l.specialty, germanDate(l.date), l.title], widths: [3, 2, 5] }))];
    deliver(await docPdf(window.PDFLib, store.db.person, 'Notfallblatt', blocks), `Notfallblatt ${localDay()}.pdf`);
    return false;
  },
  'sos-card': async (el, { go }) => {
    if (needPerson(go)) return false;
    const p = store.db.person;
    deliver(await cardPdf(window.PDFLib, p, [
      { title: 'Allergien', items: allergies().map(a => `${a.name} (${a.severity})`) },
      { title: 'Kontakt', items: facts(p) },
      { title: 'Medikamente', items: currentMeds().map(medLine) },
      { title: 'Erkrankungen', items: illnesses() },
    ]), 'Notfallkarte.pdf');
    return false;
  },
};
