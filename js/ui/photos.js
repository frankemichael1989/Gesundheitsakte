// Fotos: verkleinern, anzeigen, sichern.
import { store } from '../store.js';
import { upsert, remove, uid, alive } from '../core/model.js';
import { files } from '../files.js';
import { $$, localDay } from './dom.js';

const pending = new Map(); // aufgenommen, aber noch nicht gesichert

export async function shrink(file, max = 1600) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const f = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * f), height: Math.round(bitmap.height * f) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.85));
}

export const thumb = id => `<figure class="thumb" data-id="${id}"><img data-photo="${id}" alt="Foto"><button type="button" class="chip" data-act="remove-photo">Entfernen</button></figure>`;

export async function hydrate(root) {
  for (const img of $$('img[data-photo]:not([src])', root)) {
    const blob = pending.get(img.dataset.photo) || await files.get(img.dataset.photo);
    if (blob) img.src = URL.createObjectURL(blob); else img.alt = 'Foto noch nicht auf diesem Gerät';
  }
}

export async function addPhotos(input) {
  const box = input.closest('.field').querySelector('.thumbs');
  for (const file of input.files) {
    try {
      const id = uid();
      pending.set(id, await shrink(file));
      box.insertAdjacentHTML('beforeend', thumb(id));
    } catch { alert(`„${file.name}“ kann nicht gelesen werden.`); }
  }
  input.value = '';
  await hydrate(box);
}

/** Sichert neue Fotos und markiert entfernte. Erst beim Sichern des Eintrags aufrufen. */
export async function commitPhotos(before, after) {
  const fresh = after.filter(id => pending.has(id));
  for (const id of fresh) await files.put(id, pending.get(id));
  const gone = before.filter(id => !after.includes(id) && alive(store.db.photos).some(p => p.id === id));
  if (fresh.length || gone.length) store.change(db => {
    for (const id of fresh) upsert(db, 'photos', { id, date: localDay() });
    for (const id of gone) remove(db, 'photos', id);
  });
  for (const id of gone) await files.remove(id);
  pending.clear();
}

export const actions = { 'remove-photo': el => { el.closest('.thumb').remove(); return false; } };
