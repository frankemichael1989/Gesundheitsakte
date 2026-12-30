// Medikationsplan des Arztes einlesen: Strichcode, sonst Texterkennung, sonst von Hand. Nichts ohne Prüfung.
import { store } from '../store.js';
import { alive, upsert, uid } from '../core/model.js';
import { parseBmp, parseText } from '../core/scan.js';
import { germanDate } from '../core/pdf.js';
import { files } from '../files.js';
import { esc, $, $$, localDay } from './dom.js';
import { option, head } from './akte.js';
import { currentMeds, doseText, GROUPS } from './meds.js';
import { shrink } from './photos.js';

const empty = () => ({ photos: [], meds: [], date: '', message: '', source: '', pages: new Set(), total: 1, info: [] });
let state = empty();
export const reset = () => { state = empty(); };

const DOSE = [['morning', 'morgens'], ['noon', 'mittags'], ['evening', 'abends'], ['night', 'nachts']];
const same = (a, b) => (a.pzn && a.pzn === b.pzn) || [a.name, a.substance].some(x => x && [b.name, b.substance].some(y => y && x.toLowerCase() === y.toLowerCase()));
const knownName = pzn => pzn && store.db.medChanges.filter(c => !c.deleted && c.data?.pzn === pzn && c.data.name).at(-1)?.data.name;

function row(m, i) {
  const field = (k, l, v, extra = '') => `<label>${l}<input data-f="${k}" value="${esc(v)}" ${extra}></label>`;
  const known = currentMeds().find(x => same(m, x));
  return `<div class="card scanrow${m.unsure ? ' unsure' : ''}" data-i="${i}">
    <label class="check"><input type="checkbox" data-take checked>übernehmen</label>
    ${m.unsure ? '<p class="warntext">Bitte genau prüfen.</p>' : ''}<p class="sub">${known ? 'Schon im Plan: ' + esc(`${known.name || known.substance} ${doseText(known)}`) : 'Neu'}${m.pzn ? ' · PZN ' + esc(m.pzn) : ''}</p>
    ${field('name', 'Handelsname', m.name || knownName(m.pzn) || '')}${field('substance', 'Wirkstoff', m.substance)}${field('strength', 'Stärke', m.strength)}
    <div class="dose">${DOSE.map(([k, l]) => field(k, l, m.dose[k], 'inputmode="decimal"')).join('')}</div>
    ${field('schedule', 'Oder freier Text', m.doseText)}${field('reason', 'Grund', m.reason)}${field('note', 'Hinweise', m.hint)}
    <label>Gruppe<select data-f="kind">${GROUPS.map(([v, l]) => option(v, m.kind, l)).join('')}</select></label>
    <div class="only-temp">${field('end', 'Ende (bei befristet)', '', 'type="date"')}</div></div>`;
}

export function render(main) {
  const missingPages = state.source === 'code' && state.pages.size < state.total;
  const missing = state.meds.length && !missingPages ? currentMeds().filter(x => x.kind === 'permanent' && !state.meds.some(m => same(m, x))) : [];
  main.innerHTML = head('Plan einlesen', 'meds', 'Plan') + `<div class="card">
    <p class="sub">Fotografiere den Ausdruck gerade und gut beleuchtet, mit dem quadratischen Strichcode. Bei mehreren Seiten nacheinander.</p>
    <label class="btn full filebtn">Plan fotografieren<input type="file" id="plancam" accept="image/*" capture="environment"></label>
    <label class="btn g full filebtn">Foto auswählen<input type="file" id="planpick" accept="image/*"></label>
    <div class="thumbs">${state.photos.map(p => `<img src="${p.url}" alt="Foto des Plans">`).join('')}</div>
    ${state.message ? `<p><b>${esc(state.message)}</b></p>` : ''}
    ${state.photos.length ? '<button class="btn g full" data-act="ocr">Text aus dem Foto lesen</button>' : ''}</div>
    ${missingPages ? `<div class="card"><p class="warntext">Gelesen: ${state.pages.size} von ${state.total} Seiten. Bitte die übrigen Seiten auch fotografieren.</p></div>` : ''}
    ${state.info.length ? `<div class="card"><h3>Steht außerdem auf dem Plan</h3>${state.info.map(t => `<p>${esc(t)}</p>`).join('')}<p class="sub">Wird nicht automatisch übernommen.</p></div>` : ''}
    ${state.meds.map(row).join('')}
    ${missing.length ? `<div class="card"><h3>Steht nicht auf diesem Plan</h3><p class="sub">Nur ankreuzen, was wirklich abgesetzt wurde.</p>${missing.map(m => `<label class="check"><input type="checkbox" data-stop="${m.medKey}">${esc(`${m.name || m.substance} ${m.strength || ''} absetzen`)}</label>`).join('')}</div>` : ''}
    ${state.meds.length ? `<div class="card"><label>Stand des Plans<input type="date" name="date" value="${state.date || localDay()}" max="${localDay()}"></label><button class="btn full" data-act="save-scan">Geprüft – übernehmen</button></div>` : ''}`;
  for (const box of $$('.scanrow', main)) {
    const select = $('[data-f=kind]', box);
    box.dataset.kind = select.value;
    select.onchange = () => { box.dataset.kind = select.value; };
  }
  for (const id of ['#plancam', '#planpick']) $(id, main).onchange = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { await read(await shrink(file, 2400)); } catch (error) { state.message = 'Das Foto kann nicht gelesen werden: ' + error.message; }
    if (main.querySelector('#plancam')) render(main);
  };
}

async function read(blob) {
  state.photos.push({ blob, url: URL.createObjectURL(blob) });
  if (!('BarcodeDetector' in window)) { state.message = 'Dieses Gerät kann den Strichcode nicht lesen. Nutze „Text aus dem Foto lesen“.'; return; }
  let codes = [];
  try { codes = await new BarcodeDetector({ formats: ['data_matrix'] }).detect(await createImageBitmap(blob)); } catch {}
  const plan = codes.map(c => parseBmp(c.rawValue)).find(Boolean);
  if (!plan) { state.message = 'Kein Strichcode eines Medikationsplans erkannt. Näher herangehen oder den Text lesen lassen.'; return; }
  if (state.source !== 'code') { state.meds = []; state.pages = new Set(); state.info = []; }
  state.source = 'code';
  state.pages.add(plan.page); state.total = Math.max(state.total, plan.pages);
  for (const t of [plan.allergies && 'Allergien/Unverträglichkeiten: ' + plan.allergies, ...plan.notes]) if (t && !state.info.includes(t)) state.info.push(t);
  state.meds.push(...plan.meds.filter(m => !state.meds.some(x => JSON.stringify(x) === JSON.stringify(m))));
  state.date = plan.date <= localDay() ? plan.date : '';
  const birth = store.db.person?.birth;
  state.message = `${plan.meds.length} Medikamente aus dem Strichcode gelesen.` + (plan.birth && birth && plan.birth !== birth ? ` ACHTUNG: Der Plan ist für ein anderes Geburtsdatum (${germanDate(plan.birth)}).` : '');
}

let tesseract;
const loadScript = src => new Promise((done, fail) => document.head.append(Object.assign(document.createElement('script'), { src, onload: done, onerror: () => fail(new Error('Die Texterkennung konnte nicht geladen werden. Beim ersten Mal wird Internet gebraucht.')) })));
async function recognize(blob) {
  tesseract ||= loadScript('vendor/ocr/tesseract.min.js').catch(e => { tesseract = null; throw e; });
  await tesseract;
  const base = new URL('vendor/ocr/', location.href).href;
  const worker = await Tesseract.createWorker('deu', 1, { workerPath: base + 'worker.min.js', corePath: base + 'tesseract-core-simd-lstm.wasm.js', langPath: base.slice(0, -1), workerBlobURL: false });
  try { return (await worker.recognize(blob)).data.text; } finally { await worker.terminate(); }
}

export const actions = {
  ocr: async (el, { main }) => {
    el.textContent = 'Lese Text … das kann eine Minute dauern';
    const found = [];
    for (const p of state.photos) found.push(...parseText(await recognize(p.blob)));
    state.source = 'text'; state.meds = found;
    state.message = found.length ? `${found.length} Zeilen erkannt. Texterkennung macht Fehler: bitte jede Angabe mit dem Plan vergleichen.` : 'Kein Medikament erkannt. Bitte von Hand eintragen.';
    if (main.querySelector('#plancam')) render(main);
    return false;
  },
  'save-scan': async (el, { main, go }) => {
    const date = $('[name=date]', main).value || localDay();
    const current = currentMeds(), changes = [], stamp = Date.now();
    for (const box of $$('.scanrow', main)) {
      if (!$('[data-take]', box).checked) continue;
      const v = Object.fromEntries($$('[data-f]', box).map(e => [e.dataset.f, e.value.trim()])), read = state.meds[box.dataset.i];
      if (!v.name && !v.substance) return alert('Bei jedem übernommenen Medikament wird ein Name oder Wirkstoff gebraucht.'), false;
      if (v.kind !== 'temp') v.end = '';
      else if (!v.end || v.end < date) return alert('Bei befristeten Medikamenten bitte ein Ende angeben, das nicht vor dem Stand des Plans liegt.'), false;
      const known = current.find(x => same({ ...v, pzn: read.pzn }, x));
      const { medKey, changed, ...old } = known || {};
      const data = { kind: 'permanent', ...old };
      if (v.kind === 'temp' && !data.start) data.start = date;
      for (const [k, value] of Object.entries({ ...v, pzn: read.pzn, form: read.form, unit: read.unit })) if (value) data[k] = value;
      // Dosierung immer als Ganzes übernehmen, damit keine alten Teile stehen bleiben
      if (v.schedule || DOSE.some(([k]) => v[k] && v[k] !== '0')) for (const k of ['schedule', ...DOSE.map(d => d[0])]) data[k] = v[k] || '';
      if (known && JSON.stringify(Object.entries(data).sort()) === JSON.stringify(Object.entries(old).sort())) continue;
      changes.push({ id: uid(), medKey: medKey || uid(), date, created: stamp + changes.length, data });
    }
    for (const box of $$('[data-stop]:checked', main)) changes.push({ id: uid(), medKey: box.dataset.stop, date, created: stamp + changes.length, data: null });
    const photos = state.photos.map(p => ({ id: uid(), blob: p.blob }));
    for (const p of photos) await files.put(p.id, p.blob);
    store.change(db => {
      for (const p of photos) upsert(db, 'photos', { id: p.id, date, kind: 'plan' });
      for (const c of changes) upsert(db, 'medChanges', { ...c, photos: photos.map(p => p.id) });
    });
    alert(changes.length ? `${changes.length} Änderung(en) übernommen.` : 'Keine Änderung gegenüber dem Plan. Das Foto ist gespeichert.');
    go('meds');
  },
};
