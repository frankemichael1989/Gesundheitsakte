// Fertiges PDF anbieten: speichern/öffnen oder teilen.
import { esc, $ } from './dom.js';
let url;
export function deliver(data, name) {
  const file = new File([data], name, { type: 'application/pdf' });
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  const share = navigator.canShare?.({ files: [file] });
  const el = $('#notice');
  el.innerHTML = `<div role="dialog"><h3>${esc(name)}</h3><a class="btn full" href="${url}" download="${esc(name)}">Speichern / öffnen</a>${share ? '<button class="btn g full" type="button" id="share">Teilen</button>' : ''}<button class="btn g full" data-act="close-notice">Schließen</button></div>`;
  el.hidden = false;
  if (share) $('#share').onclick = () => navigator.share({ files: [file] }).catch(() => {});
}
