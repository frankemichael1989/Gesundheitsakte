export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
export const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localTime = (d = new Date()) => `${localDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localDay(d); };
export const nice = iso => new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });

export function notice(list) {
  const el = $('#notice');
  el.innerHTML = `<div role="alertdialog">${list.map(h => `<p class="${h.level}">${esc(h.text)}</p>`).join('')}<button class="btn full" data-act="close-notice">Verstanden</button></div>`;
  el.hidden = false;
}
