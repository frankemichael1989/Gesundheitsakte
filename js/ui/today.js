import { store } from '../store.js';
import { alive, upsert, uid } from '../core/model.js';
import { reconcile, move } from '../core/layout.js';
import { esc, $$, localDay, localTime, yesterday, nice } from './dom.js';
import { unitOf } from './fields.js';
import { currentMeds, doseText } from './meds.js';
import { upcoming, appointmentRow } from './appointments.js';
import { rangeDays, chartGroups, svg, legend } from './charts.js';

let editing = false;
const MEASURE = { diabetes: ['glucose', 'Blutzucker'], blutdruck: ['sys', 'Blutdruck'], herz: ['weightDaily', 'Gewicht'] };
const SIZES = { s: 'w', w: 'l', l: 's' };

export const layoutKey = () => {
  const mode = store.get('device') || (matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop');
  return mode === 'mobile' ? 'layoutMobile' : 'layoutDesktop';
};
const entriesOf = id => alive(store.db.entries).filter(e => e.conditionId === id).sort((a, b) => (a.at < b.at ? -1 : 1));
export const activeConditions = () => alive(store.db.conditions).filter(c => !c.archived);

function mainValue(c, e) {
  const f = c.fields.find(x => x.main), v = f && e.values?.[f.key];
  return v == null ? '' : ` · ${f.label} ${String(v).replace('.', ',')}`;
}

function tiles() {
  const out = new Map(), today = localDay(), day = store.db.days.find(d => d.date === today && !d.deleted);
  const d = day?.values || {};
  const summary = [d.sleepHours != null && `Schlaf ${String(d.sleepHours).replace('.', ',')} h`, d.stress && `Stress ${d.stress}`, d.mood].filter(Boolean).join(' · ');
  out.set('day', { title: 'Dein Tag', body: `<div class="sub">${esc(summary || 'Schlaf, Stress, Stimmung')}</div><div class="btns"><button class="btn ${day ? 'g' : ''}" data-act="day">${day ? 'Ändern' : 'Eintragen'}</button></div>` });
  for (const c of activeConditions()) {
    const all = entriesOf(c.id), now = all.filter(e => e.at.startsWith(today)), last = now.at(-1);
    const state = !last ? 'noch offen' : last.none ? 'beschwerdefrei' : last.at.slice(11) + ' Uhr' + mainValue(c, last);
    const extra = last ? '' : `<button class="btn g" data-act="symptomfree" data-id="${c.id}">Beschwerdefrei</button>`
      + (all.some(e => e.at.startsWith(yesterday()) && !e.none) ? `<button class="btn g" data-act="like-yesterday" data-id="${c.id}">Wie gestern</button>` : '');
    out.set('cond:' + c.id, {
      title: `<span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}`,
      body: `<div class="sub">${esc(state)}</div><div class="btns"><button class="btn ${last ? 'g' : ''}" data-act="entry" data-id="${c.id}">${last ? '+ Nachtrag' : 'Eintragen'}</button>${extra}</div>`,
    });
    const measure = MEASURE[c.templateId];
    if (measure) {
      const [key, title] = measure, e = all.filter(x => x.values?.[key] != null).at(-1), f = c.fields.find(x => x.key === key);
      const value = e ? String(e.values[key]).replace('.', ',') + (key === 'sys' && e.values.dia != null ? '/' + e.values.dia : '') : '–';
      out.set('value:' + c.id, { title, body: `<div class="big">${esc(value)}</div><div class="sub">${esc(e ? `${unitOf(f || {}, store.db.settings)} · ${nice(e.at)}, ${e.at.slice(11)}` : 'noch kein Wert')}</div>` });
    }
  }
  const meds = currentMeds();
  if (meds.length) out.set('meds', { title: 'Medikamente', body: meds.map(m => `<div class="row"><div>${esc(m.name || m.substance)}</div><b>${esc(doseText(m))}</b></div>`).join('') });
  const [chart] = chartGroups(activeConditions(), rangeDays('30'));
  if (chart) out.set('trend', { title: 'Verlauf · 30 Tage', body: legend(chart.series) + svg(chart) + '<button class="link" data-act="go" data-view="history">Ansehen</button>' });
  const next = upcoming().slice(0, 3);
  if (next.length) out.set('appointments', { title: 'Nächste Termine', body: next.map(a => appointmentRow(a)).join('') });
  if (activeConditions().length) out.set('report', { title: 'Arztbericht', body: '<div class="btns"><button class="btn g" data-act="go" data-view="report">PDF / Excel erstellen</button></div>' });
  const questions = activeConditions().filter(c => c.background?.questions);
  if (questions.length) out.set('questions', { title: 'Fragen für den Arzt', body: questions.map(c => `<p class="sub" style="white-space:pre-wrap"><b>${esc(c.name)}:</b> ${esc(c.background.questions)}</p>`).join('') });
  return out;
}

const items = available => reconcile(store.db[layoutKey()]?.items, [...available.keys()]);
function saveItems(next) {
  const key = layoutKey();
  store.change(db => { db[key] = { items: next, updatedAt: Date.now() }; });
}

export function render(main) {
  const available = tiles(), list = items(available), hidden = list.filter(i => i.hidden);
  main.innerHTML = `<div class="bar"><div><div class="sub">${esc(new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h2>Heute</h2></div>
    <button class="link" data-act="arrange">${editing ? 'Fertig' : 'Anordnen'}</button></div>
    <button class="btn sos full" data-act="go" data-view="emergency" style="margin:0 0 11px">✚ Notfall</button>
    <div class="grid${editing ? ' editing' : ''}">${list.filter(i => !i.hidden).map(i => {
      const t = available.get(i.id);
      return `<section class="card tile ${i.size}" data-id="${esc(i.id)}"><h3>${t.title}</h3>${t.body}${editing
        ? `<div class="tools"><button class="chip" data-act="resize" data-id="${esc(i.id)}">Größe</button><button class="chip" data-act="hide" data-id="${esc(i.id)}">Ausblenden</button></div>` : ''}</section>`;
    }).join('')}</div>
    ${editing && hidden.length ? `<div class="card"><h3>Ausgeblendet – zum Hinzufügen antippen</h3><div class="chips">${hidden.map(i => `<button class="chip add" data-act="show" data-id="${esc(i.id)}">+ ${available.get(i.id).title}</button>`).join('')}</div></div>` : ''}
    ${activeConditions().length ? '' : '<div class="card"><p>Lege zuerst eine Erkrankung an.</p><button class="btn full" data-act="go" data-view="conditions">Erkrankung anlegen</button></div>'}`;
  if (editing) $$('.tile', main).forEach(t => t.addEventListener('pointerdown', e => drag(e, main)));
}

function drag(start, main) {
  if (start.target.closest('button')) return;
  const tile = start.currentTarget;
  tile.setPointerCapture(start.pointerId);
  tile.classList.add('dragging');
  const end = e => {
    tile.removeEventListener('pointerup', end); tile.removeEventListener('pointercancel', end);
    tile.classList.remove('dragging');
    const target = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.tile');
    if (target && target !== tile) { saveItems(move(items(tiles()), tile.dataset.id, target.dataset.id)); render(main); }
  };
  tile.addEventListener('pointerup', end); tile.addEventListener('pointercancel', end);
}

const addEntry = entry => store.change(db => upsert(db, 'entries', { id: uid(), at: localTime(), ...entry }));
const patch = (id, fn) => saveItems(items(tiles()).map(i => (i.id === id ? fn(i) : i)));

export const actions = {
  arrange: () => { editing = !editing; },
  resize: el => patch(el.dataset.id, i => ({ ...i, size: SIZES[i.size] })),
  hide: el => patch(el.dataset.id, i => ({ ...i, hidden: true })),
  show: el => patch(el.dataset.id, i => ({ ...i, hidden: false })),
  symptomfree: el => addEntry({ conditionId: el.dataset.id, none: true, values: {} }),
  'like-yesterday': el => {
    const src = entriesOf(el.dataset.id).filter(e => e.at.startsWith(yesterday()) && !e.none).at(-1);
    const fields = alive(store.db.conditions).find(c => c.id === el.dataset.id).fields;
    const quiz = new Set(fields.filter(f => f.type === 'quiz').map(f => f.key));
    addEntry({ conditionId: el.dataset.id, values: Object.fromEntries(Object.entries(src.values).filter(([k]) => !quiz.has(k))) });
  },
};
export const leave = () => { editing = false; };
