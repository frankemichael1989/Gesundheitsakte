// Ein Formular aus Feldbeschreibungen: zeichnen, bedienen, auslesen.
import { esc, $, $$ } from './dom.js';
import { parseNum } from '../core/model.js';
import { thumb } from './photos.js';
import { bodyMap, hasMap } from './bodymap.js';

const chip = (value, label, on) => `<button type="button" class="chip${on ? ' on' : ''}" data-act="pick" data-value="${esc(value)}">${esc(label)}</button>`;
export const unitOf = (f, settings) => f.unit === 'glucose' ? settings?.glucoseUnit || 'mg/dL' : f.unit;

export function fieldHtml(f, v, settings) {
  let body;
  if (f.type === 'scale') body = `<div class="scale">${Array.from({ length: 11 }, (_, i) => chip(i, i, v === i)).join('')}</div>`;
  else if (f.type === 'yesno') body = `<div class="chips">${chip('ja', 'Ja', v === true)}${chip('nein', 'Nein', v === false)}</div>`;
  else if (f.type === 'photo') body = `<div class="thumbs">${(v || []).map(thumb).join('')}</div><label class="btn g full filebtn">Foto aufnehmen<input type="file" class="photoinput" accept="image/*" capture="environment"></label><label class="btn g full filebtn">Foto auswählen<input type="file" class="photoinput" accept="image/*" multiple></label>`;
  else if (f.type === 'multi' && hasMap(f.options)) {
    const extra = f.options.filter(o => !hasMap([o, o, o, o, o]));
    body = `${bodyMap(f.options, v)}<p class="sub picked">${esc(v?.join(', ') || 'Zum Auswählen antippen')}</p><div class="chips">${extra.map(o => chip(o, o, v?.includes(o))).join('')}<button type="button" class="chip add" data-act="add-option">+ eigene</button></div>`;
  } else if (f.type === 'choice' || f.type === 'multi') {
    body = `<div class="chips">${f.options.map(o => chip(o, o, f.type === 'multi' ? v?.includes(o) : v === o)).join('')}<button type="button" class="chip add" data-act="add-option">+ eigene</button></div>`;
  } else if (f.type === 'number') body = `<div class="num"><input inputmode="decimal" value="${esc(v != null ? String(v).replace('.', ',') : '')}" aria-label="${esc(f.label)}"><span class="sub">${esc(unitOf(f, settings))}</span></div>`;
  else if (f.type === 'quiz') {
    body = `<details${v ? ' open' : ''}><summary class="link">Fragebogen ausfüllen</summary>${f.questions.map((q, i) =>
      `<div class="quiz" data-q="${i}"><p style="margin:12px 0 6px">${esc(q)}</p><div class="chips">${f.options.map((o, n) => chip(n, o, v?.[i] === n)).join('')}</div></div>`).join('')}</details>`;
  } else body = `<textarea rows="2" aria-label="${esc(f.label)}">${esc(v)}</textarea>`;
  return `<div class="card field" data-key="${esc(f.key)}" data-type="${f.type}"><h3>${esc(f.label)}</h3>${body}</div>`;
}

export function pick(button) {
  const box = button.closest('.field'), single = box.dataset.type !== 'multi', was = button.classList.contains('on');
  if (single) $$('.chip', button.parentElement).forEach(c => c.classList.remove('on'));
  button.classList.toggle('on', !was);
  const picked = box.querySelector('.picked');
  if (picked) picked.textContent = $$('.chip.on', box).map(c => c.dataset.value).join(', ') || 'Zum Auswählen antippen';
}

/** Liest alle ausgefüllten Felder. Gibt { values, invalid } zurück. */
export function readFields(root) {
  const values = {}, invalid = [];
  for (const box of $$('.field', root)) {
    const { key, type } = box.dataset;
    const on = $$('.chip.on', box).map(c => c.dataset.value);
    if (type === 'photo') { const ids = $$('.thumb', box).map(t => t.dataset.id); if (ids.length) values[key] = ids; }
    else if (type === 'multi') { if (on.length) values[key] = on; }
    else if (type === 'scale') { if (on.length) values[key] = Number(on[0]); }
    else if (type === 'yesno') { if (on.length) values[key] = on[0] === 'ja'; }
    else if (type === 'choice') { if (on.length) values[key] = on[0]; }
    else if (type === 'quiz') {
      const answers = $$('.quiz', box).map(q => { const c = $('.chip.on', q); return c ? Number(c.dataset.value) : null; });
      if (answers.some(a => a != null)) values[key] = answers;
    } else if (type === 'number') {
      const text = $('input', box).value.trim(), n = parseNum(text);
      if (n != null) values[key] = n; else if (text) invalid.push($('h3', box).textContent);
    } else if ($('textarea', box).value.trim()) values[key] = $('textarea', box).value.trim();
  }
  return { values, invalid };
}
