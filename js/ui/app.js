import { store } from '../store.js';
import { sync, syncSoon, status, setStatusListener } from '../drive.js';
import { alive, upsert } from '../core/model.js';
import { $, $$ } from './dom.js';
import { pick } from './fields.js';
import * as today from './today.js';
import * as entry from './entry.js';
import * as conditions from './conditions.js';
import * as settings from './settings.js';

const main = $('#main');
const VIEWS = { today: today.render, entry: entry.render, day: entry.renderDay, conditions: conditions.renderList, condition: conditions.renderOne, settings: settings.render };
const FORMS = ['entry', 'day'];
let view = 'today', params = {}, previous = ['today', {}];

function draw() {
  VIEWS[view](main, params);
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.view === (view === 'condition' ? 'conditions' : FORMS.includes(view) ? previous[0] : view)));
}
function go(next, p = {}) {
  if (FORMS.includes(next)) previous = [view, params];
  if (next !== 'today') today.leave();
  view = next; params = p; draw(); scrollTo(0, 0);
}
const back = () => go(...previous);
function chip() {
  const [text, cls] = status();
  $('#chip').textContent = text; $('#chip').className = cls;
}

const actions = {
  ...today.actions, ...entry.actions, ...conditions.actions, ...settings.actions,
  go: el => { go(el.dataset.view); return false; },
  back: () => { back(); return false; },
  sync: () => { if (status()[0] === 'Nur auf diesem Gerät') go('settings'); else sync(true); return false; },
  pick: el => { pick(el); return false; },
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

document.addEventListener('click', e => {
  const tab = e.target.closest('nav button');
  if (tab) return go(tab.dataset.view);
  const el = e.target.closest('[data-act]');
  if (!el) return;
  // Aktionen zeichnen danach neu, außer sie geben false zurück oder haben die Ansicht gewechselt.
  const at = [view, params];
  if (actions[el.dataset.act](el, { main, params, go, back }) !== false && view === at[0] && params === at[1]) draw();
});

store.onChange = () => { chip(); syncSoon(); };
setStatusListener(changed => { chip(); if (changed && !FORMS.includes(view)) draw(); });
addEventListener('online', () => sync());
addEventListener('offline', chip);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
draw(); chip(); sync();
$('script[src*="gsi/client"]')?.addEventListener('load', () => sync());
