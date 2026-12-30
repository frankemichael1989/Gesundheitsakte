import { store } from '../store.js';
import { alive, upsert, remove, uid } from '../core/model.js';
import { SPECIALTIES } from '../core/lists.js';
import { germanDate } from '../core/pdf.js';
import { esc, $, $$ } from './dom.js';

const KINDS = ['Medikament', 'Lebensmittel', 'Sonstiges'];
export const option = (value, current, label = value) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`;
export const input = (name, label, value, extra = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
export const values = main => Object.fromEntries($$('[name]', main).map(e => [e.name, e.value.trim()]));
export const head = (title, back = 'akte', label = 'Akte') => `<div class="bar"><button class="link" data-act="go" data-view="${back}">‹ ${label}</button></div><h2>${title}</h2>`;

/** Ohne Name und Geburtsdatum wird kein Dokument erstellt. */
export function needPerson(go) {
  const p = store.db.person;
  if (p?.first && p.last && p.birth) return false;
  alert('Bitte zuerst Vorname, Name und Geburtsdatum eintragen. Sie stehen auf jedem Blatt.');
  go('person');
  return true;
}

export function render(main) {
  const p = store.db.person;
  const item = (view, title, sub) => `<div class="row"><div><b>${title}</b><div class="sub">${esc(sub)}</div></div><button class="link" data-act="go" data-view="${view}">Öffnen</button></div>`;
  const n = coll => alive(store.db[coll]).length;
  main.innerHTML = `<div class="bar"><h2>Akte</h2></div><div class="card">
    ${item('person', 'Person', p?.first ? `${p.first} ${p.last}, geb. ${germanDate(p.birth)}` : 'Name und Geburtsdatum fehlen')}
    ${item('meds', 'Medikationsplan', 'Dauer, Bedarf, befristet, Verlauf')}
    ${item('letters', 'Arztbriefe', n('letters') + ' gespeichert')}
    ${item('allergies', 'Allergien und Unverträglichkeiten', n('allergies') + ' eingetragen')}
    ${item('illnesses', 'Vorerkrankungen und Operationen', n('history') + ' eingetragen')}</div>`;
}

const PERSON = [['first', 'Vorname', 'autocomplete="given-name"'], ['last', 'Name', 'autocomplete="family-name"'], ['birth', 'Geburtsdatum', 'type="date"'],
  ['contactName', 'Notfallkontakt: Name', ''], ['contactPhone', 'Notfallkontakt: Telefon', 'type="tel"'], ['blood', 'Blutgruppe', ''], ['implants', 'Implantate (z. B. Herzschrittmacher)', ''], ['gp', 'Hausarzt', '']];
export function renderPerson(main) {
  const p = store.db.person || {};
  main.innerHTML = head('Person') + `<div class="card">${PERSON.map(([k, l, e]) => input(k, l, p[k], e)).join('')}<button class="btn full" data-act="save-person">Sichern</button></div>`;
}

export function renderAllergies(main) {
  const list = alive(store.db.allergies);
  main.innerHTML = head('Allergien und Unverträglichkeiten') + `<div class="card">${list.map(a => `<div class="row"><div><b>${esc(a.name)}</b><div class="sub">${esc([a.type, a.kind, a.severity, a.reaction, a.since && 'seit ' + a.since].filter(Boolean).join(' · '))}</div></div><button class="link" data-act="edit-allergy" data-id="${a.id}">Ändern</button></div>`).join('') || '<p class="sub">Nichts eingetragen.</p>'}</div>
    <button class="btn full" data-act="new-allergy">+ Eintragen</button>`;
}
export function renderAllergy(main, { id }) {
  const a = alive(store.db.allergies).find(x => x.id === id) || {};
  main.innerHTML = head('Allergie / Unverträglichkeit', 'allergies', 'Zurück') + `<div class="card">
    <label>Art<select name="type">${['Allergie', 'Unverträglichkeit'].map(v => option(v, a.type)).join('')}</select></label>
    <label>Bereich<select name="kind">${KINDS.map(v => option(v, a.kind)).join('')}</select></label>
    ${input('name', 'Wogegen?', a.name)}${input('reaction', 'Reaktion', a.reaction)}
    <label>Schwere<select name="severity">${['leicht', 'mittel', 'schwer'].map(v => option(v, a.severity || 'mittel')).join('')}</select></label>
    ${input('since', 'Seit wann', a.since)}<button class="btn full" data-act="save-allergy">Sichern</button>${a.id ? '<button class="btn g full" data-act="delete-allergy">Löschen</button>' : ''}</div>`;
}

export function renderIllnesses(main) {
  const list = alive(store.db.history), active = alive(store.db.conditions).filter(c => !c.archived);
  main.innerHTML = head('Vorerkrankungen und Operationen') + `<div class="card">${list.map(h => `<div class="row"><div><b>${esc(h.name)}</b><div class="sub">${esc([h.period, h.specialty, h.status, h.note].filter(Boolean).join(' · '))}</div></div><button class="link" data-act="edit-illness" data-id="${h.id}">Ändern</button></div>`).join('') || '<p class="sub">Nichts eingetragen.</p>'}</div>
    ${active.length ? `<div class="card"><h3>Aktiv geführt</h3>${active.map(c => `<div class="row"><div>${esc(c.name)}</div></div>`).join('')}</div>` : ''}
    <button class="btn full" data-act="new-illness">+ Eintragen</button>`;
}
export function renderIllness(main, { id }) {
  const h = alive(store.db.history).find(x => x.id === id) || {};
  main.innerHTML = head('Vorerkrankung', 'illnesses', 'Zurück') + `<div class="card">${input('name', 'Bezeichnung', h.name)}${input('period', 'Zeitraum', h.period)}
    <label>Fachrichtung<select name="specialty">${option('', h.specialty, '–')}${SPECIALTIES.map(v => option(v, h.specialty)).join('')}</select></label>
    <label>Status<select name="status">${['aktuell', 'abgeheilt'].map(v => option(v, h.status)).join('')}</select></label>
    ${input('note', 'Notiz', h.note)}<button class="btn full" data-act="save-illness">Sichern</button>${h.id ? '<button class="btn g full" data-act="delete-illness">Löschen</button>' : ''}</div>`;
}

function saveItem(coll, back) {
  return (el, { main, params, go }) => {
    const v = values(main);
    if (!v.name) return alert('Bitte eine Bezeichnung eingeben.'), false;
    store.change(db => upsert(db, coll, { id: params.id || uid(), ...v }));
    go(back);
  };
}
function deleteItem(coll, back) {
  return (el, { params, go }) => {
    const item = store.db[coll].find(x => x.id === params.id);
    if (!confirm(`„${item.name}“ wirklich löschen?`)) return false;
    store.change(db => remove(db, coll, params.id));
    go(back);
  };
}

export const actions = {
  'save-person': (el, { main, go }) => {
    store.change(db => { db.person = { ...values(main), updatedAt: Date.now() }; });
    go('akte');
  },
  'new-allergy': (el, { go }) => { go('allergy'); return false; },
  'edit-allergy': (el, { go }) => { go('allergy', { id: el.dataset.id }); return false; },
  'save-allergy': saveItem('allergies', 'allergies'),
  'delete-allergy': deleteItem('allergies', 'allergies'),
  'new-illness': (el, { go }) => { go('illness'); return false; },
  'edit-illness': (el, { go }) => { go('illness', { id: el.dataset.id }); return false; },
  'save-illness': saveItem('history', 'illnesses'),
  'delete-illness': deleteItem('history', 'illnesses'),
};
