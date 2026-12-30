import { store } from '../store.js';
import { sync, syncSoon, status, setStatusListener, adoptPassword } from '../drive.js';
import { needsLock, showLock, autoLock } from './lock.js';
import { refreshSos } from '../sos.js';
import { alive, upsert } from '../core/model.js';
import { $, $$ } from './dom.js';
import { pick } from './fields.js';
import * as today from './today.js';
import * as entry from './entry.js';
import * as conditions from './conditions.js';
import * as settings from './settings.js';
import * as akte from './akte.js';
import * as meds from './meds.js';
import * as letters from './letters.js';
import * as emergency from './emergency.js';
import * as history from './history.js';
import * as report from './report.js';
import * as appointments from './appointments.js';
import * as scan from './scan.js';
import { actions as photoActions } from './photos.js';

const main = $('#main');
const VIEWS = { today: today.render, entry: entry.render, day: entry.renderDay, conditions: conditions.renderList, condition: conditions.renderOne, settings: settings.render,
  akte: akte.render, person: akte.renderPerson, allergies: akte.renderAllergies, allergy: akte.renderAllergy, illnesses: akte.renderIllnesses, illness: akte.renderIllness,
  meds: meds.render, med: meds.renderForm, medhistory: meds.renderHistory, letters: letters.render, 'letter-new': letters.renderNew, letter: letters.renderOne, emergency: emergency.render,
  history: history.render, report: report.render, appointments: appointments.render, appointment: appointments.renderOne, more: renderMore, medscan: scan.render };
function renderMore(el) {
  el.innerHTML = `<div class="bar"><h2>Mehr</h2></div><div class="card">${[['conditions', 'Erkrankungen'], ['report', 'Arztbericht'], ['settings', 'Einstellungen']]
    .map(([v, l]) => `<div class="row"><b>${l}</b><button class="link" data-act="go" data-view="${v}">Öffnen</button></div>`).join('')}</div>`;
}
const FORMS = ['entry', 'day'];
const AKTE = ['person', 'allergies', 'allergy', 'illnesses', 'illness', 'meds', 'med', 'medhistory', 'letters', 'letter-new', 'letter', 'medscan'];
let typed = false; // ungesicherte Eingaben: dann nicht durch einen Abgleich neu zeichnen
let view = 'today', params = {}, previous = ['today', {}];

function draw() {
  typed = false;
  VIEWS[view](main, params);
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.view === (view === 'condition' ? 'conditions' : view === 'appointment' ? 'appointments' : AKTE.includes(view) ? 'akte' : view === 'emergency' ? 'today' : FORMS.includes(view) ? previous[0] : view)
    || (b.dataset.view === 'more' && ['conditions', 'condition', 'report', 'settings'].includes(view))));
}
function go(next, p = {}) {
  if (FORMS.includes(next)) previous = [view, params];
  if (next !== 'today') today.leave();
  if (view === 'letter-new') letters.leave();
  if (view === 'medscan') scan.reset();
  view = next; params = p; draw(); scrollTo(0, 0);
}
const back = () => go(...previous);
function chip() {
  const [text, cls] = status();
  $('#chip').textContent = text; $('#chip').className = cls;
}

const actions = {
  ...today.actions, ...entry.actions, ...conditions.actions, ...settings.actions, ...akte.actions, ...meds.actions, ...letters.actions, ...emergency.actions, ...history.actions, ...report.actions, ...appointments.actions, ...scan.actions, ...photoActions,
  go: el => { go(el.dataset.view, { ...el.dataset }); return false; },
  back: () => { back(); return false; },
  sync: async () => {
    if (status()[0] === 'Nur auf diesem Gerät') go('settings');
    else if (status()[0] === 'Passwort nötig') await adoptPassword();
    else await sync(true);
    return false;
  },
  pick: el => { pick(el); typed = true; return false; },
  day: () => { go('day'); return false; },
  entry: el => { go('entry', { conditionId: el.dataset.id }); return false; },
  'edit-entry': el => { go('entry', { conditionId: params.id, entryId: el.dataset.id }); return false; },
  'open-condition': el => { go('condition', { id: el.dataset.id }); return false; },
  'close-notice': () => { $('#notice').hidden = true; return false; },
  'add-option': el => {
    const value = prompt('Neue Antwort')?.trim();
    if (!value) return false;
    const box = el.closest('.field'), key = box.dataset.key;
    const c = structuredClone(alive(store.db.conditions).find(x => x.id === params.conditionId));
    const f = c?.fields.find(x => x.key === key);
    if (f && !f.options.includes(value)) { f.options.push(value); store.change(db => upsert(db, 'conditions', c)); }
    let button = $$('.chip', box).find(b => b.dataset.value === value);
    if (!button) {
      button = document.createElement('button');
      button.type = 'button'; button.className = 'chip'; button.dataset.act = 'pick'; button.dataset.value = value; button.textContent = value;
      el.before(button);
    }
    if (!button.classList.contains('on')) pick(button);
    return false;
  },
};

main.addEventListener('input', () => { typed = true; });
document.addEventListener('click', async e => {
  const tab = e.target.closest('nav button');
  if (tab) return go(tab.dataset.view);
  const el = e.target.closest('[data-act]');
  if (!el) return;
  // Aktionen zeichnen danach neu, außer sie geben false zurück oder haben die Ansicht gewechselt.
  const at = [view, params];
  let result = actions[el.dataset.act](el, { main, params, go, back });
  if (result instanceof Promise) { // Doppeltipp darf nichts doppelt speichern
    el.disabled = true;
    try { result = await result; } catch (error) { alert('Das hat nicht geklappt: ' + error.message); result = false; } finally { el.disabled = false; }
  }
  if (result !== false && view === at[0] && params === at[1]) draw();
});

store.onChange = () => { chip(); syncSoon(); refreshSos(); };
setStatusListener(changed => { chip(); if (changed) refreshSos(); if (changed && !store.locked && !typed && !FORMS.includes(view) && view !== 'letter-new' && view !== 'medscan') draw(); });
addEventListener('online', () => sync());
addEventListener('offline', chip);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
function start() { draw(); chip(); sync(); refreshSos(); }
if (needsLock()) showLock(start); else start();
autoLock();
$('script[src*="gsi/client"]')?.addEventListener('load', () => sync());
