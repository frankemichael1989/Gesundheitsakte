// Fertiges PDF anbieten: speichern/öffnen oder teilen.
import { esc, $ } from './dom.js';
import { saveToDrive } from '../drive.js';
let url;
export function deliver(data, name, { type = 'application/pdf', drive = false } = {}) {
  const file = new File([data], name, { type });
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  const share = navigator.canShare?.({ files: [file] });
  const el = $('#notice');
  el.innerHTML = `<div role="dialog"><h3>${esc(name)}</h3><a class="btn full" href="${url}" download="${esc(name)}">Speichern / öffnen</a>${share ? '<button class="btn g full" type="button" id="share">Teilen</button>' : ''}${drive ? '<button class="btn g full" type="button" id="todrive">Zusätzlich in Google Drive ablegen</button><p class="sub">Die Datei ist nicht verschlüsselt.</p>' : ''}<button class="btn g full" data-act="close-notice">Schließen</button></div>`;
  el.hidden = false;
  if (drive) $('#todrive').onclick = async e => {
    e.target.disabled = true;
    try { await saveToDrive(file); e.target.textContent = 'In Drive abgelegt (Ordner Berichte)'; }
    catch (error) { e.target.disabled = false; alert('Nicht abgelegt: ' + error.message); }
  };
  if (share) $('#share').onclick = () => navigator.share({ files: [file] }).catch(() => {});
}
