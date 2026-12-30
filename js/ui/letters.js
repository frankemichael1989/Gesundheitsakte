import { store } from '../store.js';
import { alive, upsert, remove, uid } from '../core/model.js';
import { SPECIALTIES } from '../core/lists.js';
import { imagesPdf, stampPdf, germanDate } from '../core/pdf.js';
import { files } from '../files.js';
import { missingLetters } from '../drive.js';
import { esc, $, localDay } from './dom.js';
import { option, input, values, head, needPerson } from './akte.js';
import { deliver } from './deliver.js';

let pages = [], imported = null; // Seiten des Briefs, der gerade aufgenommen wird

const byDate = (a, b) => (b.date + b.id < a.date + a.id ? -1 : 1);
export const letterList = () => alive(store.db.letters).sort(byDate);
export async function openLetter(id) {
  const letter = alive(store.db.letters).find(l => l.id === id), blob = await files.get(id);
  if (!blob) return alert('Die Datei ist noch nicht auf diesem Gerät. Sie wird beim nächsten Abgleich mit Internet geladen.');
  deliver(blob, `Arztbrief ${letter.specialty} ${letter.date}.pdf`.replace(/[\\/:*?"<>|]/g, '-'));
}

export function render(main) {
  const list = letterList(), groups = [...new Set(list.map(l => l.specialty))].sort((a, b) => a.localeCompare(b, 'de'));
  main.innerHTML = head('Arztbriefe') + '<button class="btn full" data-act="go" data-view="letter-new">+ Brief aufnehmen</button>'
    + (groups.map(g => `<div class="card"><h3>${esc(g)}</h3>${list.filter(l => l.specialty === g).map(l => `<div class="row"><div><b>${esc(l.title)}</b><div class="sub">${germanDate(l.date)} · ${l.pages} ${l.pages === 1 ? 'Seite' : 'Seiten'}${missingLetters.includes(l.id) ? ' · in Drive nicht gefunden' : ''}</div></div><button class="link" data-act="open-letter" data-id="${l.id}">Öffnen</button></div>`).join('')}</div>`).join('')
      || '<div class="card"><p class="sub">Noch keine Briefe gespeichert.</p></div>');
}

function metaFields(l = {}) {
  const own = l.specialty && !SPECIALTIES.includes(l.specialty);
  return `<label>Fachrichtung<select name="specialty">${SPECIALTIES.map(s => option(s, l.specialty)).join('')}${option('andere', own ? 'andere' : l.specialty, 'andere …')}</select></label>
    ${input('specialtyOwn', 'Andere Fachrichtung (nur bei „andere“)', own ? l.specialty : '', 'maxlength="60"')}
    ${input('date', 'Datum des Briefs', l.date || localDay(), 'type="date"')}${input('title', 'Titel', l.title, 'maxlength="100"')}${input('doctor', 'Arzt / Praxis', l.doctor)}
    <label>Gehört zu<select name="conditionId">${option('', l.conditionId, '–')}${alive(store.db.conditions).map(c => option(c.id, l.conditionId, c.name)).join('')}</select></label>`;
}
function readMeta(main) {
  const { specialtyOwn, ...v } = values(main);
  if (v.specialty === 'andere') v.specialty = specialtyOwn;
  if (!v.specialty) return alert('Bitte eine Fachrichtung angeben.'), null;
  return { ...v, date: v.date || localDay(), title: v.title || 'Arztbrief' };
}

export function renderNew(main) {
  main.innerHTML = head('Neuer Arztbrief', 'letters', 'Zurück') + `<div class="card">
    <label class="btn full filebtn">Seite fotografieren<input type="file" id="camera" accept="image/*" capture="environment"></label>
    <label class="btn g full filebtn">Fotos oder PDF auswählen<input type="file" id="pick" accept="image/*,application/pdf" multiple></label>
    <div id="pages"></div></div><div class="card">${metaFields()}<button class="btn full" data-act="save-letter">Brief sichern</button></div>`;
  for (const id of ['#camera', '#pick']) $(id, main).onchange = async e => { await add([...e.target.files]); e.target.value = ''; showPages(); };
  showPages();
}

async function add(list) {
  const pdf = list.find(f => f.type === 'application/pdf');
  if (pdf) {
    if (pages.length || list.length > 1) return alert('Ein PDF bitte einzeln importieren, ohne Fotos.');
    imported = pdf; return;
  }
  if (imported) return alert('Erst das PDF entfernen, dann Fotos hinzufügen.');
  for (const file of list) {
    const page = { file, rot: 0, crop: { top: 0, bottom: 0, left: 0, right: 0 } };
    try { await develop(page); pages.push(page); }
    catch { alert(`„${file.name}“ lässt sich nicht als Bild lesen.`); }
  }
}
// Foto drehen, zuschneiden und auf eine lesbare, sparsame Größe bringen
async function develop(page) {
  const image = await createImageBitmap(page.file, { imageOrientation: 'from-image' });
  const { top, bottom, left, right } = page.crop;
  const sx = image.width * left / 100, sy = image.height * top / 100;
  const sw = image.width * (100 - left - right) / 100, sh = image.height * (100 - top - bottom) / 100;
  const scale = Math.min(1, 2200 / Math.max(sw, sh)), w = Math.round(sw * scale), h = Math.round(sh * scale);
  const turned = page.rot % 180 !== 0, canvas = document.createElement('canvas');
  canvas.width = turned ? h : w; canvas.height = turned ? w : h;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(page.rot * Math.PI / 180);
  ctx.drawImage(image, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  image.close();
  page.out = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (page.url) URL.revokeObjectURL(page.url);
  page.url = URL.createObjectURL(page.out);
}
const SIDES = [['top', 'oben'], ['bottom', 'unten'], ['left', 'links'], ['right', 'rechts']];
function showPages() {
  const box = $('#pages');
  if (!box) return;
  box.innerHTML = imported ? `<div class="row"><div>${esc(imported.name)}</div><button class="chip" data-act="drop-page" data-i="0">Entfernen</button></div>`
    : pages.map((p, i) => `<div class="page"><img src="${p.url}" alt="Seite ${i + 1}"><div class="chips"><b>Seite ${i + 1}</b><button class="chip" data-act="rotate" data-i="${i}">Drehen</button>${i ? `<button class="chip" data-act="page-up" data-i="${i}">↑</button>` : ''}<button class="chip" data-act="drop-page" data-i="${i}">Entfernen</button></div>
      <details><summary class="link">Zuschneiden</summary>${SIDES.map(([k, l]) => `<label>${l}<input type="range" min="0" max="40" value="${p.crop[k]}" data-crop="${k}" data-i="${i}"></label>`).join('')}</details></div>`).join('');
  box.querySelectorAll('[data-crop]').forEach(r => r.onchange = async () => {
    const page = pages[r.dataset.i];
    page.crop[r.dataset.crop] = Number(r.value);
    await develop(page);
    r.closest('.page').querySelector('img').src = page.url;
  });
}
export function leave() { pages.forEach(p => URL.revokeObjectURL(p.url)); pages = []; imported = null; }

async function save(el, { main, go }) {
  if (!imported && !pages.length) return alert('Bitte zuerst mindestens eine Seite aufnehmen.'), false;
  if (needPerson(go)) return false;
  const meta = readMeta(main);
  if (!meta) return false;
  let data, count = pages.length;
  if (imported) {
    const original = new Uint8Array(await imported.arrayBuffer());
    try {
      data = await stampPdf(window.PDFLib, store.db.person, original);
      count = (await window.PDFLib.PDFDocument.load(data)).getPageCount();
    } catch {
      if (!confirm('Dieses PDF ist geschützt oder beschädigt. Es lässt sich nur unverändert speichern, ohne Kopfzeile. So speichern?')) return false;
      data = original; count = 1;
    }
  } else data = await imagesPdf(window.PDFLib, store.db.person, await Promise.all(pages.map(async p => new Uint8Array(await p.out.arrayBuffer()))));
  const id = uid();
  await files.put(id, new Blob([data], { type: 'application/pdf' })); // erst die Datei, dann der Eintrag
  store.change(db => upsert(db, 'letters', { id, ...meta, pages: count }));
  go('letters');
}

export function renderOne(main, { id }) {
  const l = alive(store.db.letters).find(x => x.id === id);
  if (!l) return render(main);
  main.innerHTML = head(esc(l.title), 'letters', 'Zurück')
    + (missingLetters.includes(id) ? '<div class="card"><p>Diese Datei wurde in Google Drive nicht gefunden. Vielleicht wurde sie dort gelöscht; dann liegt sie noch etwa 30 Tage im Drive-Papierkorb.</p></div>' : '')
    + `<button class="btn full" data-act="show-letter">PDF öffnen / teilen</button><div class="card">${metaFields(l)}<p class="sub" style="margin-top:8px">Die PDF-Datei selbst wird nie verändert.</p><button class="btn full" data-act="save-meta">Angaben sichern</button></div>
    <button class="btn g full" data-act="delete-letter">Brief löschen</button>`;
}

export const actions = {
  'open-letter': (el, { go }) => { go('letter', { id: el.dataset.id }); return false; },
  'show-letter': async (el, { params }) => { await openLetter(el.dataset.id || params.id); return false; },
  'save-letter': save,
  'save-meta': (el, { main, params, go }) => {
    const meta = readMeta(main);
    if (!meta) return false;
    const old = store.db.letters.find(l => l.id === params.id);
    store.change(db => upsert(db, 'letters', { ...old, ...meta }));
    go('letters');
  },
  'delete-letter': async (el, { params, go }) => {
    const l = store.db.letters.find(x => x.id === params.id);
    if (!confirm(`Arztbrief „${l.title}“ vom ${germanDate(l.date)} wirklich löschen?\n\nIn Google Drive landet er im Papierkorb (etwa 30 Tage wiederherstellbar).`)) return false;
    store.change(db => remove(db, 'letters', params.id));
    await files.remove(params.id);
    go('letters');
  },
  rotate: async el => { const p = pages[el.dataset.i]; p.rot = (p.rot + 90) % 360; await develop(p); showPages(); return false; },
  'page-up': el => { const i = Number(el.dataset.i); [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; showPages(); return false; },
  'drop-page': el => { if (imported) imported = null; else pages.splice(Number(el.dataset.i), 1); showPages(); return false; },
};
