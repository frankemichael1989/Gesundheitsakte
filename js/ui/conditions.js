import { store } from '../store.js';
import { alive, upsert, uid } from '../core/model.js';
import { TEMPLATES, newCondition, BODY } from '../core/templates.js';
import { esc, $, nice } from './dom.js';
import { currentMeds, doseText } from './meds.js';

const BACKGROUND = [['diagnosis', 'Diagnose'], ['since', 'Seit wann'], ['doctor', 'Behandelnde Praxis'], ['therapies', 'Therapien'], ['history', 'Vorgeschichte'], ['questions', 'Fragen für den Arzt']];
const TYPES = [['scale', 'Skala 0–10'], ['choice', 'Auswahl (eine)'], ['multi', 'Auswahl (mehrere)'], ['yesno', 'Ja / Nein'], ['number', 'Zahl mit Einheit'], ['text', 'Text'], ['bodymap', 'Körperbild'], ['photo', 'Foto']];
const find = id => alive(store.db.conditions).find(c => c.id === id);
const update = (id, fn) => store.change(db => { const c = structuredClone(find(id)); fn(c); upsert(db, 'conditions', c); });

export function renderList(main) {
  const all = alive(store.db.conditions);
  const row = c => `<div class="row"><div><span class="dot" style="background:${esc(c.color)}"></span><b>${esc(c.name)}</b></div><button class="link" data-act="open-condition" data-id="${c.id}">Öffnen</button></div>`;
  const groups = [...new Set(TEMPLATES.map(t => t.group))];
  main.innerHTML = `<div class="bar"><h2>Erkrankungen</h2></div>
    <div class="card">${all.filter(c => !c.archived).map(row).join('') || '<p class="sub">Noch keine angelegt.</p>'}</div>
    ${all.some(c => c.archived) ? `<div class="card"><h3>Archiv</h3>${all.filter(c => c.archived).map(row).join('')}</div>` : ''}
    <button class="btn full" data-act="new-condition">+ Erkrankung anlegen</button>
    <div class="card" id="newform" hidden><label>Vorlage<select name="template">${groups.map(g => `<optgroup label="${esc(g)}">${TEMPLATES.filter(t => t.group === g).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label>Eigener Name (freiwillig)<input name="name" maxlength="60"></label><button class="btn full" data-act="create-condition">Anlegen</button></div>`;
}

export function renderOne(main, { id }) {
  const c = find(id);
  const entries = alive(store.db.entries).filter(e => e.conditionId === id).sort((a, b) => (a.at < b.at ? 1 : -1));
  main.innerHTML = `<div class="bar"><button class="link" data-act="go" data-view="conditions">‹ Erkrankungen</button></div><h2><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</h2>
    <div class="card"><h3>Hintergrund</h3>${BACKGROUND.map(([k, l]) => `<label>${l}<textarea rows="${k === 'history' || k === 'questions' ? 3 : 1}" data-bg="${k}">${esc(c.background?.[k])}</textarea></label>`).join('')}<button class="btn full" data-act="save-background">Hintergrund sichern</button></div>
    <div class="card"><h3>Medikamente aus dem Plan</h3>${currentMeds().filter(m => m.conditionId === c.id).map(m => `<div class="row"><div>${esc(m.name || m.substance)} ${esc(m.strength)}</div><b>${esc(doseText(m))}</b></div>`).join('') || '<p class="sub">Keine zugeordnet (Akte → Medikationsplan).</p>'}</div>
    <div class="card"><h3>Was wird abgefragt?</h3>${c.fields.map((f, i) => `<div class="row"><div>${f.off ? `<s>${esc(f.label)}</s>` : esc(f.label)}</div><div style="white-space:nowrap">${i ? `<button class="chip" data-act="field-up" data-key="${esc(f.key)}" aria-label="nach oben">↑</button> ` : ''}<button class="chip${f.off ? '' : ' on'}" data-act="field-toggle" data-key="${esc(f.key)}">${f.off ? 'aus' : 'an'}</button></div></div>`).join('') || '<p class="sub">Noch keine Abfragen.</p>'}</div>
    <div class="card"><h3>Eigene Abfrage</h3><label>Bezeichnung<input name="flabel" maxlength="60"></label><label>Art<select name="ftype">${TYPES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
    <label>Antworten (nur bei Auswahl, mit Komma getrennt) oder Einheit (bei Zahl)<input name="foptions"></label><button class="btn full" data-act="add-field">Abfrage hinzufügen</button></div>
    <div class="card"><h3>Letzte Einträge</h3>${entries.slice(0, 30).map(e => `<div class="row"><div>${esc(nice(e.at))}, ${esc(e.at.slice(11))}${e.none ? ' · beschwerdefrei' : ''}</div><button class="link" data-act="edit-entry" data-id="${e.id}">Ändern</button></div>`).join('') || '<p class="sub">Noch keine.</p>'}</div>
    <button class="btn g full" data-act="archive">${c.archived ? 'Wieder aktivieren' : 'Archivieren (Einträge bleiben erhalten)'}</button>`;
}

export const actions = {
  'new-condition': (el, { main }) => { $('#newform', main).hidden = false; el.hidden = true; return false; },
  'create-condition': (el, { main, go }) => {
    const c = newCondition($('[name=template]', main).value, $('[name=name]', main).value.trim(), alive(store.db.conditions).length);
    store.change(db => upsert(db, 'conditions', c));
    go('condition', { id: c.id });
  },
  'save-background': (el, { main, params }) => update(params.id, c => {
    c.background = Object.fromEntries([...main.querySelectorAll('[data-bg]')].map(t => [t.dataset.bg, t.value.trim()]));
  }),
  'field-toggle': (el, { params }) => update(params.id, c => { const f = c.fields.find(x => x.key === el.dataset.key); f.off = !f.off; }),
  'field-up': (el, { params }) => update(params.id, c => {
    const i = c.fields.findIndex(x => x.key === el.dataset.key);
    [c.fields[i - 1], c.fields[i]] = [c.fields[i], c.fields[i - 1]];
  }),
  'add-field': (el, { main, params }) => {
    const label = $('[name=flabel]', main).value.trim(), type = $('[name=ftype]', main).value, extra = $('[name=foptions]', main).value.trim();
    const options = [...new Set(extra.split(',').map(s => s.trim()).filter(Boolean))];
    if (!label) return alert('Bitte eine Bezeichnung eingeben.'), false;
    if ((type === 'choice' || type === 'multi') && options.length < 2) return alert('Bitte mindestens zwei Antworten eingeben.'), false;
    const map = type === 'bodymap';
    update(params.id, c => c.fields.push({ key: 'own_' + uid(), label, type: map ? 'multi' : type, ...(type === 'choice' || type === 'multi' ? { options } : map ? { options: BODY.split('|') } : {}), ...(type === 'number' ? { unit: extra } : {}) }));
  },
  archive: (el, { params }) => update(params.id, c => { c.archived = !c.archived; }),
};
