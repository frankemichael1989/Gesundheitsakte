import { store } from '../store.js';
import { alive, upsert, remove, uid } from '../core/model.js';
import { SPECIALTIES } from '../core/lists.js';
import { ics } from '../core/ics.js';
import { germanDate } from '../core/pdf.js';
import { esc, $, $$, localDay } from './dom.js';
import { option, input, values, head } from './akte.js';
import { deliver } from './deliver.js';

let grouped = false;
const key = a => a.date + (a.time || '');
export const upcoming = () => alive(store.db.appointments).filter(a => a.date >= localDay()).sort((a, b) => (key(a) < key(b) ? -1 : 1));
export const appointmentRow = (a, link) => `<div class="row"><div><b>${germanDate(a.date)} ${esc(a.time)}</b><div class="sub">${esc([a.specialty, a.doctor].filter(Boolean).join(' · '))}</div></div>${link ? `<button class="link" data-act="open-appointment" data-id="${a.id}">Öffnen</button>` : ''}</div>`;

export function render(main) {
  const next = upcoming(), past = alive(store.db.appointments).filter(a => a.date < localDay()).sort((a, b) => (key(a) < key(b) ? 1 : -1));
  const card = (title, list) => `<div class="card"><h3>${esc(title)}</h3>${list.map(a => appointmentRow(a, true)).join('') || '<p class="sub">Keine.</p>'}</div>`;
  const all = [...next, ...past];
  main.innerHTML = `<div class="bar"><h2>Termine</h2></div>
    <div class="chips"><button class="chip${grouped ? '' : ' on'}" data-act="group-date">nach Datum</button><button class="chip${grouped ? ' on' : ''}" data-act="group-specialty">nach Fachrichtung</button></div>
    ${grouped ? [...new Set(all.map(a => a.specialty))].sort((a, b) => a.localeCompare(b, 'de')).map(s => card(s, all.filter(a => a.specialty === s))).join('') || card('Termine', [])
      : card('Kommende', next) + (past.length ? card('Vergangene', past) : '')}
    <button class="btn full" data-act="new-appointment">+ Termin eintragen</button>`;
}

export function renderOne(main, { id }) {
  const a = alive(store.db.appointments).find(x => x.id === id) || {};
  const own = a.specialty && !SPECIALTIES.includes(a.specialty);
  main.innerHTML = head('Termin', 'appointments', 'Termine') + `<div class="card">${input('date', 'Datum', a.date, 'type="date"')}${input('time', 'Uhrzeit', a.time, 'type="time"')}
    <label>Fachrichtung<select name="specialty">${SPECIALTIES.map(s => option(s, a.specialty)).join('')}${option('andere', own ? 'andere' : '', 'andere …')}</select></label>
    ${input('specialtyOwn', 'Andere Fachrichtung (nur bei „andere“)', own ? a.specialty : '')}${input('doctor', 'Arzt / Praxis', a.doctor)}${input('place', 'Ort', a.place)}${input('phone', 'Telefon', a.phone, 'type="tel"')}
    <label>Fragen vorher<textarea name="questions" rows="3">${esc(a.questions)}</textarea></label><label>Ergebnis nachher<textarea name="result" rows="3">${esc(a.result)}</textarea></label></div>
    <div class="card"><h3>Zugehörige Erkrankungen</h3>${alive(store.db.conditions).map(c => `<label class="check"><input type="checkbox" data-cond="${c.id}"${a.conditionIds?.includes(c.id) ? ' checked' : ''}>${esc(c.name)}</label>`).join('') || '<p class="sub">Noch keine angelegt.</p>'}</div>
    <button class="btn full" data-act="save-appointment">Sichern</button>
    ${a.id ? `${a.phone ? `<a class="btn g full" href="tel:${esc(a.phone.replace(/[^\d+]/g, ''))}">Anrufen</a>` : ''}<button class="btn g full" data-act="calendar">In Kalender übernehmen</button><button class="btn g full" data-act="report-for">Arztbericht dazu</button><button class="btn g full" data-act="delete-appointment">Löschen</button>` : ''}`;
}

const find = id => alive(store.db.appointments).find(a => a.id === id);
export const actions = {
  'group-date': () => { grouped = false; },
  'group-specialty': () => { grouped = true; },
  'new-appointment': (el, { go }) => { go('appointment'); return false; },
  'open-appointment': (el, { go }) => { go('appointment', { id: el.dataset.id }); return false; },
  'save-appointment': (el, { main, params, go }) => {
    const { specialtyOwn, ...v } = values(main);
    if (v.specialty === 'andere') v.specialty = specialtyOwn;
    if (!v.date || !v.specialty) return alert('Bitte Datum und Fachrichtung angeben.'), false;
    const conditionIds = $$('[data-cond]:checked', main).map(e => e.dataset.cond);
    store.change(db => upsert(db, 'appointments', { id: params.id || uid(), ...v, conditionIds }));
    go('appointments');
  },
  calendar: (el, { params }) => { deliver(ics(find(params.id)), 'Arzttermin.ics', { type: 'text/calendar' }); return false; },
  'report-for': (el, { params, go }) => { go('report', { conditions: (find(params.id).conditionIds || []).join(',') }); return false; },
  'delete-appointment': (el, { params, go }) => {
    if (!confirm(`Termin am ${germanDate(find(params.id).date)} löschen?`)) return false;
    store.change(db => remove(db, 'appointments', params.id));
    go('appointments');
  },
};
