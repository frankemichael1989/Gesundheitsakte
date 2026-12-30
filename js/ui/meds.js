import { store } from '../store.js';
import { alive, upsert, remove, uid } from '../core/model.js';
import { snapshot, changeDates, diff } from '../core/meds.js';
import { docPdf, germanDate } from '../core/pdf.js';
import { esc, $, localDay } from './dom.js';
import { option, input, values, head, needPerson } from './akte.js';
import { deliver } from './deliver.js';
import { hydrate } from './photos.js';

export const GROUPS = [['permanent', 'Dauermedikation'], ['prn', 'Bedarfsmedikation'], ['temp', 'Befristet']];
export const currentMeds = () => snapshot(store.db.medChanges, localDay());

export function doseText(m) {
  if (m.schedule) return m.schedule;
  if (m.morning || m.noon || m.evening || m.night) return [m.morning, m.noon, m.evening, m.night].map(x => x || '0').join('–');
  return m.kind === 'prn' ? 'bei Bedarf' : '';
}
const title = m => [m.name || m.substance, m.strength].filter(Boolean).join(' ');
export const medDetails = m => [m.name && m.substance, m.form, m.unit, m.occasion, m.maxSingle && 'Einzeldosis höchstens ' + m.maxSingle, m.maxDaily && 'am Tag höchstens ' + m.maxDaily,
  m.kind === 'temp' && m.start && 'ab ' + germanDate(m.start), m.kind === 'temp' && m.end && 'bis ' + germanDate(m.end), m.packageExpiry && 'Packung haltbar bis ' + germanDate(m.packageExpiry), m.note].filter(Boolean).join(' · ');

export function render(main) {
  const list = currentMeds(), today = localDay();
  const later = store.db.medChanges.filter(c => !c.deleted && c.date > today);
  main.innerHTML = head('Medikationsplan') + `<p class="sub">Stand ${germanDate(today)} · <button class="link" data-act="go" data-view="medhistory">Verlauf ansehen</button></p>
    ${GROUPS.map(([kind, label]) => {
      const rows = list.filter(m => m.kind === kind);
      return rows.length ? `<div class="card"><h3>${label}</h3>${rows.map(m => `<div class="row"><div><b>${esc(title(m))}</b><div class="sub">${esc([m.reason, medDetails(m)].filter(Boolean).join(' · '))}</div></div><div style="text-align:right"><b>${esc(doseText(m))}</b><br><button class="link" data-act="edit-med" data-id="${m.medKey}">Ändern</button></div></div>`).join('')}</div>` : '';
    }).join('') || '<div class="card"><p class="sub">Noch keine Medikamente.</p></div>'}
    ${later.length ? `<div class="card"><h3>Gilt erst später</h3>${later.map(c => `<div class="row"><div>${esc(germanDate(c.date))}: ${esc(c.data ? title(c.data) : 'Absetzen')}</div></div>`).join('')}</div>` : ''}
    <button class="btn full" data-act="go" data-view="medscan">Arztplan einlesen</button><button class="btn g full" data-act="new-med">+ Medikament</button><button class="btn g full" data-act="med-pdf">PDF für den Arzt</button><button class="btn g full" data-act="med-pdf" data-history="1">PDF mit Verlauf</button>`;
}

const changesOf = key => store.db.medChanges.filter(c => c.medKey === key && !c.deleted).sort((a, b) => (a.date + a.created < b.date + b.created ? -1 : 1));

export function renderForm(main, { id }) {
  const m = id ? changesOf(id).filter(c => c.data).at(-1).data : { kind: 'permanent' };
  const conditions = alive(store.db.conditions).filter(c => !c.archived);
  const dose = [['morning', 'morgens'], ['noon', 'mittags'], ['evening', 'abends'], ['night', 'nachts']];
  main.innerHTML = head(id ? 'Medikament ändern' : 'Neues Medikament', 'meds', 'Plan') + `<div class="card medform" data-kind="${m.kind}">
    <label>Gruppe<select name="kind">${GROUPS.map(([v, l]) => option(v, m.kind, l)).join('')}</select></label>
    ${input('name', 'Handelsname', m.name)}${input('substance', 'Wirkstoff', m.substance)}${input('strength', 'Stärke (z. B. 500 mg)', m.strength)}${input('form', 'Form (Tablette, Tropfen …)', m.form)}
    <div class="dose">${dose.map(([k, l]) => input(k, l, m[k], 'inputmode="decimal"')).join('')}</div>
    ${input('schedule', 'Oder freier Text (z. B. montags)', m.schedule)}${input('unit', 'Einheit', m.unit)}
    <div class="only-prn">${input('occasion', 'Anlass', m.occasion)}${input('maxSingle', 'Höchste Einzeldosis', m.maxSingle)}${input('maxDaily', 'Höchste Tagesdosis', m.maxDaily)}</div>
    <div class="only-temp">${input('start', 'Beginn', m.start || localDay(), 'type="date"')}${input('end', 'Ende', m.end, 'type="date"')}</div>
    ${input('reason', 'Grund', m.reason)}${input('note', 'Hinweise', m.note)}${input('prescriber', 'Verordnet von', m.prescriber)}${input('since', 'Seit', m.since)}
    <label>Gehört zu<select name="conditionId">${option('', m.conditionId, '–')}${conditions.map(c => option(c.id, m.conditionId, c.name)).join('')}</select></label>
    ${input('packageExpiry', 'Packung haltbar bis (freiwillig)', m.packageExpiry, 'type="date"')}
    ${input('date', 'Änderung gilt ab', localDay(), 'type="date"')}
    <button class="btn full" data-act="save-med">Sichern</button>
    ${id ? '<button class="btn g full" data-act="stop-med">Absetzen</button><button class="btn g full" data-act="delete-med">Irrtümlich angelegt – entfernen</button>' : ''}</div>`;
  $('[name=kind]', main).onchange = e => { $('.medform', main).dataset.kind = e.target.value; };
}

const planPhotos = date => [...new Set(changes(date).flatMap(c => c.photos || []))];
const changes = date => store.db.medChanges.filter(c => !c.deleted && c.date === date);

export function renderHistory(main) {
  const changes = store.db.medChanges, dates = changeDates(changes, localDay());
  const line = m => `${title(m)}: ${doseText(m)}`;
  const blocks = dates.map((date, i) => ({ date, ...diff(i ? snapshot(changes, dates[i - 1]) : [], snapshot(changes, date)) }))
    .filter(b => b.added.length || b.changed.length || b.stopped.length).reverse();
  main.innerHTML = head('Verlauf der Medikation', 'meds', 'Plan') + (blocks.map(b => `<div class="card"><h3>${germanDate(b.date)}</h3>
    ${b.added.map(m => `<p><b>Neu:</b> ${esc(line(m))}</p>`).join('')}
    ${b.changed.map(c => `<p><b>Geändert:</b> ${esc(line(c.before))} → ${esc(line(c.after))}</p>`).join('')}
    ${b.stopped.map(m => `<p><b>Beendet:</b> ${esc(title(m))}</p>`).join('')}${planPhotos(b.date).map(id => `<img class="planphoto" data-photo="${id}" alt="Foto des Arztplans">`).join('')}</div>`).join('') || '<div class="card"><p class="sub">Noch kein Verlauf.</p></div>');
  hydrate(main);
}

export function allergyBlocks() {
  const list = alive(store.db.allergies);
  return [{ heading: 'Allergien und Unverträglichkeiten' }, ...(list.length
    ? list.map(a => ({ row: [a.name, `${a.type}, ${a.kind}`, a.severity, a.reaction || ''], widths: [4, 3, 2, 4] }))
    : [{ text: 'Keine eingetragen.' }])];
}
export function medBlocks() {
  const list = currentMeds();
  return GROUPS.flatMap(([kind, label]) => {
    const rows = list.filter(m => m.kind === kind);
    return rows.length ? [{ heading: label }, { row: ['Medikament', 'Dosierung', 'Grund', 'Hinweise'], widths: [4, 2, 3, 4], bold: true },
      ...rows.map(m => ({ row: [title(m), doseText(m), m.reason || '', medDetails(m)], widths: [4, 2, 3, 4] }))] : [];
  });
}

async function pdf(el, { go }) {
  if (needPerson(go)) return false;
  const blocks = [...medBlocks(), ...allergyBlocks()];
  if (el.dataset.history) {
    const changes = store.db.medChanges, dates = changeDates(changes, localDay());
    blocks.push({ heading: 'Verlauf' });
    dates.forEach((date, i) => {
      const d = diff(i ? snapshot(changes, dates[i - 1]) : [], snapshot(changes, date));
      const text = [...d.added.map(m => `neu: ${title(m)} ${doseText(m)}`), ...d.changed.map(c => `geändert: ${title(c.after)} von ${doseText(c.before)} auf ${doseText(c.after)}`), ...d.stopped.map(m => `beendet: ${title(m)}`)];
      if (text.length) blocks.push({ row: [germanDate(date), text.join('\n')], widths: [2, 9] });
    });
  }
  deliver(await docPdf(window.PDFLib, store.db.person, 'Medikationsplan', blocks), `Medikationsplan ${localDay()}.pdf`);
  return false;
}

export const actions = {
  'new-med': (el, { go }) => { go('med'); return false; },
  'edit-med': (el, { go }) => { go('med', { id: el.dataset.id }); return false; },
  'med-pdf': pdf,
  'save-med': (el, { main, params, go }) => {
    const { date, ...data } = values(main);
    if (!data.name && !data.substance) return alert('Bitte Handelsname oder Wirkstoff eingeben.'), false;
    if (!date) return alert('Bitte angeben, ab wann das gilt.'), false;
    if (data.kind === 'temp' && (!data.end || data.end < data.start)) return alert('Bitte ein Ende eingeben, das nicht vor dem Beginn liegt.'), false;
    const later = params.id && changesOf(params.id).find(c => c.date > date);
    if (later && !confirm(`Am ${germanDate(later.date)} gibt es schon eine spätere Änderung. Diese Änderung gilt dann nur bis dahin. Trotzdem sichern?`)) return false;
    store.change(db => upsert(db, 'medChanges', { id: uid(), medKey: params.id || uid(), date, created: Date.now(), data }));
    go('meds');
  },
  'stop-med': (el, { main, params, go }) => {
    const date = $('[name=date]', main).value || localDay();
    if (!confirm(`Ab ${germanDate(date)} absetzen? Der bisherige Verlauf bleibt erhalten.`)) return false;
    store.change(db => upsert(db, 'medChanges', { id: uid(), medKey: params.id, date, created: Date.now(), data: null }));
    go('meds');
  },
  'delete-med': (el, { params, go }) => {
    if (!confirm('Dieses Medikament samt seinem Verlauf endgültig entfernen? Nur bei irrtümlich angelegten Einträgen. Zum Beenden bitte „Absetzen“ nehmen.')) return false;
    store.change(db => { for (const c of changesOf(params.id)) remove(db, 'medChanges', c.id); });
    go('meds');
  },
};
