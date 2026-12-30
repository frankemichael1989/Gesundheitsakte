// Sperrbildschirm. PIN = Sichtschutz; Passwort = öffnet die verschlüsselten Daten.
import { store } from '../store.js';
import { vault } from '../vault.js';
import { files } from '../files.js';
import { openVault } from '../core/crypto.js';
import { hasPin, checkPin, removePin } from '../pin.js';
import { confirmAccount, forget } from '../drive.js';
import { sosOn } from '../sos.js';
import { esc, $, $$ } from './dom.js';

const AFTER = 5 * 60000;
let hiddenAt = 0, wrong = 0;
export const needsLock = () => !!vault.meta || hasPin();
const background = on => $$('header, nav, main, #notice').forEach(e => { e.inert = on; if (on && e.id === 'notice') e.hidden = true; });

export function showLock(done) {
  if (!$('#lock').hidden) return;
  const el = $('#lock'), password = !!vault.meta;
  background(true); el.hidden = false;
  el.innerHTML = `<form class="card"><h2>Gesperrt</h2>
    <label>${password ? 'Passwort oder Wiederherstellungsschlüssel' : 'PIN'}<input type="password" name="secret" autocomplete="current-password" ${password ? '' : 'inputmode="numeric"'} required></label>
    <p class="bad" id="lockerror"></p><button class="btn full">Entsperren</button>
    ${password ? '<p class="sub">Passwort vergessen? Gib hier den Wiederherstellungsschlüssel ein.</p>' : '<button type="button" class="link" id="forgot">PIN vergessen?</button>'}</form>
    ${sosOn() && store.get('sos') ? '<button class="btn sos full" type="button" id="locksos">✚ Notfallinfos</button>' : ''}<div id="locksosview"></div>`;
  const open = () => { wrong = 0; el.hidden = true; el.innerHTML = ''; background(false); done?.(); };
  $('form', el).onsubmit = async e => {
    e.preventDefault();
    const button = $('button.btn', e.target), secret = $('[name=secret]', el).value;
    button.disabled = true;
    try {
      let ok = false;
      if (password) {
        const key = await openVault(vault.meta, secret);
        if (key) { vault.unlock(key); if (store.locked || !done.started) await store.load(); ok = true; }
      } else ok = await checkPin(secret);
      if (ok) return open();
      await new Promise(r => setTimeout(r, Math.min(++wrong * 500, 5000))); // bremst das Durchprobieren
      $('#lockerror', el).textContent = password ? 'Das passt nicht.' : 'Falsche PIN.';
      button.disabled = false;
    } catch (error) { $('#lockerror', el).textContent = error.message; button.disabled = false; }
  };
  const forgot = $('#forgot', el);
  if (forgot) forgot.onclick = async () => {
    if (store.get('account')) {
      try {
        if (!await confirmAccount()) return alert('Das ist ein anderes Google-Konto als das dieser App.');
        removePin(); open();
      } catch (error) { alert('Anmeldung nicht möglich: ' + error.message); }
    } else if (confirm('Ohne Google Drive lässt sich die PIN nur zurücksetzen, indem ALLE Daten auf diesem Gerät gelöscht werden. Wirklich alles löschen?')) {
      await store.wipe(); forget(); location.reload();
    }
  };
  const sos = $('#locksos', el);
  if (sos) sos.onclick = () => {
    const d = JSON.parse(store.get('sos'));
    const block = (title, rows) => `<div class="card"><h3>${title}</h3>${rows.join('') || '<p class="sub">Nichts eingetragen.</p>'}</div>`;
    $('#locksosview', el).innerHTML = `<div class="soshead"><b class="big">✚ NOTFALL</b><p><b>${esc(d.name)}</b></p>${d.facts.map(f => `<p>${esc(f)}</p>`).join('')}</div>`
      + block('Allergien und Unverträglichkeiten', d.allergies.map(a => `<p class="${a.bad ? 'bad' : ''}">${esc(a.text)}</p>`))
      + block('Medikamente', d.meds.map(t => `<p>${esc(t)}</p>`)) + block('Erkrankungen', d.illnesses.map(t => `<p>${esc(t)}</p>`))
      + block('Neuester Arztbrief je Fachrichtung', d.letters.map(l => `<div class="row"><div>${esc(l.label)}</div><button class="link" type="button" data-letter="${esc(l.id)}">Öffnen</button></div>`));
    for (const b of $$('[data-letter]', el)) b.onclick = async () => {
      const blob = await files.getRaw('sos:' + b.dataset.letter);
      if (!blob) return alert('Diese Datei ist nicht auf dem Gerät.');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'Arztbrief.pdf' });
      a.click();
    };
  };
}

/** Nach 5 Minuten im Hintergrund wieder sperren. Eingaben bleiben erhalten. */
export function autoLock() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > AFTER && needsLock()) showLock(Object.assign(() => {}, { started: true }));
  });
}
