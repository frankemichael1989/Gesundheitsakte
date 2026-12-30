import { store } from '../store.js';
import { LIMITS } from '../core/hints.js';
import { parseNum } from '../core/model.js';
import { CLIENT_ID } from '../config.js';
import { clientId, sync, lastError, forget } from '../drive.js';
import { esc, $ } from './dom.js';

const LIMIT_LABELS = [['glucoseLow', 'Blutzucker Untergrenze (mg/dL)'], ['glucoseHigh', 'Blutzucker Obergrenze (mg/dL)'], ['bpSys', 'Blutdruck oben ab'], ['bpDia', 'Blutdruck unten ab'], ['weightGain', 'Gewichtszunahme in 3 Tagen (kg)'], ['peakBest', 'Bester Peak-Flow (L/min)']];

export function render(main) {
  const p = store.db.person || {}, cfg = { ...LIMITS, ...store.db.settings }, device = store.get('device') || '';
  const opt = (v, l, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${l}</option>`;
  main.innerHTML = `<div class="bar"><h2>Einstellungen</h2></div>
  <div class="card"><h3>Person (Kopfzeile aller Dokumente)</h3>
    <label>Vorname<input name="first" value="${esc(p.first)}" autocomplete="given-name"></label><label>Name<input name="last" value="${esc(p.last)}" autocomplete="family-name"></label>
    <label>Geburtsdatum<input type="date" name="birth" value="${esc(p.birth)}"></label><button class="btn full" data-act="save-person">Sichern</button></div>
  <div class="card"><h3>Google Drive</h3>
    ${CLIENT_ID ? '' : `<label>Client-ID<input name="cid" value="${esc(store.get('cid'))}" placeholder="…apps.googleusercontent.com"></label>`}
    <p class="sub" style="margin-top:8px">${esc(lastError() || (store.get('lastSync') ? 'Zuletzt abgeglichen: ' + new Date(Number(store.get('lastSync'))).toLocaleString('de-DE') : 'Noch nie abgeglichen.'))}</p>
    <button class="btn full" data-act="connect">Mit Google verbinden</button></div>
  <div class="card"><h3>Darstellung</h3><label>Anordnung der Startseite auf diesem Gerät<select name="device">${opt('', 'automatisch', device)}${opt('mobile', 'Handy / Tablet', device)}${opt('desktop', 'Laptop', device)}</select></label></div>
  <div class="card"><h3>Grenzwerte für Hinweise</h3><p class="sub">Startwerte. Bitte mit der Praxis abstimmen.</p>
    <label>Blutzucker-Einheit<select name="glucoseUnit">${opt('mg/dL', 'mg/dL', cfg.glucoseUnit)}${opt('mmol/L', 'mmol/L', cfg.glucoseUnit)}</select></label>
    ${LIMIT_LABELS.map(([k, l]) => `<label>${l}<input inputmode="decimal" name="${k}" value="${esc(cfg[k] ?? '')}"></label>`).join('')}
    <button class="btn full" data-act="save-limits">Sichern</button></div>
  <div class="card"><h3>Dieses Gerät</h3><p class="sub">Entfernt alle Daten von diesem Gerät. Die Datei in Google Drive bleibt.</p><button class="btn g full" data-act="wipe">Daten vom Gerät entfernen</button></div>`;
  $('[name=device]', main).onchange = e => store.set('device', e.target.value || null);
}

export const actions = {
  'save-person': (el, { main }) => {
    const [first, last, birth] = ['first', 'last', 'birth'].map(n => $(`[name=${n}]`, main).value.trim());
    store.change(db => { db.person = { first, last, birth, updatedAt: Date.now() }; });
  },
  connect: (el, { main }) => {
    const input = $('[name=cid]', main);
    if (input) store.set('cid', input.value.trim() || null);
    if (!clientId()) alert('Bitte zuerst die Client-ID eintragen.');
    else sync(true);
  },
  'save-limits': (el, { main }) => {
    const next = { glucoseUnit: $('[name=glucoseUnit]', main).value, updatedAt: Date.now() };
    for (const [k] of LIMIT_LABELS) { const n = parseNum($(`[name=${k}]`, main).value); if (n != null) next[k] = n; }
    store.change(db => { db.settings = next; });
  },
  wipe: () => {
    const warning = store.dirty ? 'ACHTUNG: Es gibt Änderungen, die noch nicht in Drive gesichert sind. Sie gehen verloren.\n\n' : '';
    if (!confirm(warning + 'Alle Daten von diesem Gerät entfernen?')) return false;
    store.wipe();
    forget();
  },
};
