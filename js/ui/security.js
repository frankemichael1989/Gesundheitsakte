// PIN, Verschlüsselung und Notfallzugriff in den Einstellungen.
import { store } from '../store.js';
import { vault } from '../vault.js';
import { createVault, openVault } from '../core/crypto.js';
import { hasPin, setPin, removePin } from '../pin.js';
import { sync } from '../drive.js';
import { sosOn, refreshSos } from '../sos.js';
import { esc, $ } from './dom.js';

let fresh = null; // neu erzeugter Tresor, noch nicht eingeschaltet

export function card() {
  const locked = vault.meta || hasPin();
  const pin = vault.meta ? '' : `<div class="card"><h3>PIN (freiwillig)</h3><p class="sub">Sichtschutz beim Öffnen. Die Daten werden dadurch nicht verschlüsselt.</p>
    <label>${hasPin() ? 'Neue PIN' : 'PIN'} (mindestens 4 Ziffern)<input type="password" inputmode="numeric" name="pin1" autocomplete="new-password"></label><label>PIN wiederholen<input type="password" inputmode="numeric" name="pin2" autocomplete="new-password"></label>
    <button class="btn g full" data-act="pin-set">PIN ${hasPin() ? 'ändern' : 'einschalten'}</button>${hasPin() ? '<button class="btn g full" data-act="pin-off">PIN ausschalten</button>' : ''}</div>`;
  let crypt;
  if (fresh) crypt = `<div class="card"><h3>Wiederherstellungsschlüssel</h3><p>Schreibe ihn auf und bewahre ihn getrennt vom Handy auf. <b>Sind Passwort und Schlüssel weg, sind die Daten verloren.</b></p><p class="recovery">${esc(fresh.recovery)}</p>
    <label class="check"><input type="checkbox" id="noted">Ich habe den Schlüssel aufgeschrieben</label><button class="btn full" data-act="crypt-apply">Verschlüsselung jetzt einschalten</button><button class="btn g full" data-act="crypt-cancel">Abbrechen</button></div>`;
  else if (vault.meta) crypt = `<div class="card"><h3>Verschlüsselung ist an</h3><p class="sub">Daten, Briefe und Fotos sind am Gerät und in Drive verschlüsselt. Exportierte PDF- und Excel-Dateien sind es nicht.</p>
    <label>Passwort zum Ausschalten<input type="password" name="pwoff" autocomplete="current-password"></label><button class="btn g full" data-act="crypt-off">Verschlüsselung ausschalten</button></div>`;
  else crypt = `<div class="card"><h3>Verschlüsselung (freiwillig)</h3><p class="sub">Verschlüsselt Daten, Briefe und Fotos mit einem eigenen Passwort, auch in Google Drive. Auf anderen Geräten fragt die App danach. Arztbriefe lassen sich dann nur noch in der App öffnen. Ältere unverschlüsselte Fassungen können noch etwa 30 Tage im Papierkorb bzw. Versionsverlauf von Drive liegen.</p>
    <label>Passwort (mindestens 8 Zeichen)<input type="password" name="pw1" autocomplete="new-password"></label><label>Passwort wiederholen<input type="password" name="pw2" autocomplete="new-password"></label><button class="btn g full" data-act="crypt-on">Weiter</button></div>`;
  const sos = locked ? `<div class="card"><h3>Notfall</h3><label class="check"><input type="checkbox" name="sosOn"${sosOn() ? ' checked' : ''}>Notfallinfos ohne ${vault.meta ? 'Passwort' : 'PIN'} zeigen</label>
    <p class="sub">Dann liegt eine Kopie dieser Angaben und der neuesten Arztbriefe unverschlüsselt auf diesem Gerät.</p></div>` : '';
  return pin + crypt + sos;
}

export function wire(main) {
  const box = $('[name=sosOn]', main);
  if (box) box.onchange = () => { store.set('sosOn', box.checked ? '1' : null); refreshSos(); };
}

export const actions = {
  'pin-set': async (el, { main }) => {
    const a = $('[name=pin1]', main).value, b = $('[name=pin2]', main).value;
    if (!/^\d{4,12}$/.test(a)) return alert('Die PIN braucht 4 bis 12 Ziffern.'), false;
    if (a !== b) return alert('Die beiden Eingaben sind verschieden.'), false;
    await setPin(a);
    alert('PIN ist eingeschaltet.');
  },
  'pin-off': () => { if (!confirm('PIN ausschalten?')) return false; removePin(); store.set('sosOn', null); refreshSos(); },
  'crypt-on': async (el, { main }) => {
    const a = $('[name=pw1]', main).value, b = $('[name=pw2]', main).value;
    if (a.length < 8) return alert('Das Passwort braucht mindestens 8 Zeichen.'), false;
    if (a !== b) return alert('Die beiden Eingaben sind verschieden.'), false;
    fresh = await createVault(a);
  },
  'crypt-cancel': () => { fresh = null; },
  'crypt-apply': async (el, { main }) => {
    if (!$('#noted', main).checked) return alert('Bitte den Schlüssel aufschreiben und das Häkchen setzen.'), false;
    await store.rewrite({ meta: fresh.meta, key: fresh.key });
    fresh = null; removePin();
    store.change(db => { db.encryption = { on: true, updatedAt: Date.now() }; });
    sync();
  },
  'crypt-off': async (el, { main }) => {
    if (!await openVault(vault.meta, $('[name=pwoff]', main).value)) return alert('Das Passwort passt nicht.'), false;
    if (!confirm('Verschlüsselung ausschalten? Daten, Briefe und Fotos liegen dann wieder unverschlüsselt am Gerät und in Drive.')) return false;
    const retired = vault.id;
    await store.rewrite(null);
    store.change(db => { db.encryption = { on: false, retired, updatedAt: Date.now() }; });
    sync();
  },
};
