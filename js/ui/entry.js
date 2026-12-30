import { store } from '../store.js';
import { alive, upsert, remove, uid } from '../core/model.js';
import { hints } from '../core/hints.js';
import { esc, $, localDay, localTime, notice } from './dom.js';
import { fieldHtml, readFields } from './fields.js';
import { hydrate, addPhotos, commitPhotos } from './photos.js';

export const DAY_FIELDS = [
  { key: 'sleepHours', label: 'Schlafdauer', type: 'number', unit: 'Stunden' },
  { key: 'sleepQuality', label: 'Schlafqualität', type: 'scale' },
  { key: 'stress', label: 'Stress', type: 'choice', options: ['wenig', 'mittel', 'viel'] },
  { key: 'mood', label: 'Stimmung', type: 'choice', options: ['😖', '🙁', '😐', '🙂', '😄'] },
  { key: 'moved', label: 'Bewegt', type: 'yesno' },
  { key: 'weather', label: 'Wetter', type: 'choice', options: ['sonnig', 'bewölkt', 'Regen', 'Wetterwechsel', 'heiß', 'kalt'] },
  { key: 'note', label: 'Notiz', type: 'text' },
];

const head = (title, sub) => `<div class="bar"><button class="link" data-act="back">Abbrechen</button><div style="text-align:center"><b>${title}</b><div class="sub">${sub}</div></div><button class="link" data-act="${sub === 'Dein Tag' ? 'save-day' : 'save-entry'}">Sichern</button></div>`;

export function render(main, { conditionId, entryId }) {
  const c = alive(store.db.conditions).find(x => x.id === conditionId);
  const e = alive(store.db.entries).find(x => x.id === entryId);
  const values = e?.values || {};
  main.innerHTML = head(esc(c.name), e ? 'Eintrag ändern' : 'Neuer Eintrag')
    + `<div class="card"><label>Datum und Uhrzeit<input type="datetime-local" name="at" value="${e?.at || localTime()}" max="${localDay()}T23:59"></label></div>`
    + c.fields.filter(f => !f.off).map(f => fieldHtml(f, values[f.key], store.db.settings)).join('')
    + `<div class="card"><label>Notiz<textarea name="note" rows="2">${esc(e?.note)}</textarea></label><label>Private Notiz (kommt in keinen Bericht)<textarea name="private" rows="2">${esc(e?.privateNote)}</textarea></label></div>
    <button class="btn full" data-act="save-entry">Sichern</button>${e ? '<button class="btn g full" data-act="delete-entry">Eintrag löschen</button>' : ''}`;
  hydrate(main);
  for (const input of main.querySelectorAll('.photoinput')) input.onchange = () => addPhotos(input);
}

const photoIds = (fields, values) => fields.filter(f => f.type === 'photo').flatMap(f => values?.[f.key] || []);

export function renderDay(main) {
  const values = store.db.days.find(d => d.date === localDay() && !d.deleted)?.values || {};
  main.innerHTML = head('Dein Tag', 'Dein Tag') + DAY_FIELDS.map(f => fieldHtml(f, values[f.key])).join('') + '<button class="btn full" data-act="save-day">Sichern</button>';
}

function collect(main) {
  const { values, invalid } = readFields(main);
  if (invalid.length) { alert('Bitte nur Zahlen eingeben bei: ' + invalid.join(', ')); return null; }
  return values;
}

export const actions = {
  'save-entry': async (el, { main, params, back }) => {
    const values = collect(main); if (!values) return;
    const condition = alive(store.db.conditions).find(c => c.id === params.conditionId);
    const old = alive(store.db.entries).find(x => x.id === params.entryId);
    // Werte abgeschalteter Abfragen bleiben beim Ändern erhalten
    for (const f of condition.fields) if (f.off && old?.values?.[f.key] != null) values[f.key] = old.values[f.key];
    const entry = { id: old?.id || uid(), conditionId: condition.id, at: $('[name=at]', main).value || localTime(), values, none: false, note: $('[name=note]', main).value.trim(), privateNote: $('[name=private]', main).value.trim() };
    const found = hints(store.db, condition, entry);
    await commitPhotos(photoIds(condition.fields, old?.values), photoIds(condition.fields, values));
    store.change(db => upsert(db, 'entries', entry));
    back();
    if (found.length) notice(found);
  },
  'delete-entry': async (el, { params, back }) => {
    const entry = alive(store.db.entries).find(x => x.id === params.entryId);
    const condition = alive(store.db.conditions).find(c => c.id === params.conditionId);
    const photos = photoIds(condition.fields, entry?.values);
    if (!confirm(photos.length ? 'Diesen Eintrag samt Fotos löschen?' : 'Diesen Eintrag endgültig löschen?')) return false;
    await commitPhotos(photos, []);
    store.change(db => remove(db, 'entries', params.entryId));
    back();
  },
  'save-day': (el, { main, back }) => {
    const values = collect(main); if (!values) return;
    const date = localDay();
    store.change(db => upsert(db, 'days', { id: 'day-' + date, date, values }));
    back();
  },
};
