// Google-Anmeldung, Drive-Zugriff und Statusanzeige.
import { CLIENT_ID, FOLDER_NAME, FILE_NAME } from './config.js';
import { store } from './store.js';
import { syncOnce } from './core/sync.js';

const API = 'https://www.googleapis.com/';
let running = false, again = false, timer = null, problem = null;
// Der Zugang gilt etwa eine Stunde und übersteht so auch ein Neuladen.
let token = store.get('token'), expires = Number(store.get('expires') || 0);
const fresh = () => token && Date.now() < expires - 60000;
function setToken(value, until) { token = value; expires = until; store.set('token', value); store.set('expires', value ? String(until) : null); }
export function forget() { setToken(null, 0); problem = null; }
export const clientId = () => CLIENT_ID || store.get('cid') || '';
export let onStatus = () => {};
export const setStatusListener = fn => { onStatus = fn; };

export function status() {
  if (!clientId()) return ['Nur auf diesem Gerät', ''];
  if (running) return ['Gleiche ab …', ''];
  if (problem) return [problem.label, 'warn'];
  if (store.get('connected') !== '1') return ['Nicht verbunden', 'warn'];
  if (!navigator.onLine) return [store.dirty ? 'Offline, noch nicht gesichert' : 'Offline', 'warn'];
  return store.dirty || !store.get('lastSync') ? ['Noch nicht gesichert', 'warn'] : ['In Drive gesichert', 'ok'];
}
export const lastError = () => problem?.message || '';

function getToken() {
  return new Promise((resolve, reject) => {
    if (fresh()) return resolve(token);
    const login = message => reject(Object.assign(new Error(message), { code: 'login' }));
    if (!window.google?.accounts?.oauth2) return login('Google-Anmeldung nicht erreichbar.');
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId(), scope: API + 'auth/drive.file',
      callback: r => {
        if (r.error) return login(r.error_description || r.error);
        setToken(r.access_token, Date.now() + (r.expires_in || 3600) * 1000);
        store.set('connected', '1'); resolve(token);
      },
      error_callback: () => login('Anmeldung abgebrochen.'),
    });
    client.requestAccessToken({ prompt: problem?.code === 'account' ? 'select_account' : '' });
  });
}
async function call(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { ...opts.headers, Authorization: 'Bearer ' + token } });
  if (r.status === 401) { setToken(null, 0); throw Object.assign(new Error('Bitte neu anmelden.'), { code: 'login' }); }
  if (!r.ok) throw new Error('Drive-Fehler ' + r.status);
  return r;
}
const json = { 'Content-Type': 'application/json; charset=UTF-8' };
async function search(query) {
  const q = encodeURIComponent(query + ' and trashed=false');
  return (await (await call(`drive/v3/files?q=${q}&fields=files(id)&orderBy=createdTime`)).json()).files || [];
}
async function folder() {
  const found = await search(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder'`);
  if (found.length) return found[0].id;
  return (await (await call('drive/v3/files?fields=id', { method: 'POST', headers: json, body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) })).json()).id;
}
const api = {
  account: async () => (await (await call('drive/v3/about?fields=user(permissionId)')).json()).user.permissionId,
  list: async () => (await search(`name='${FILE_NAME}'`)).map(f => f.id),
  read: async id => (await call(`drive/v3/files/${id}?alt=media`)).text(),
  write: async (id, text) => { await call(`upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: json, body: text }); },
  create: async text => {
    const b = 'ga' + Date.now(), meta = JSON.stringify({ name: FILE_NAME, parents: [await folder()] });
    const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${text}\r\n--${b}--`;
    await call('upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
  },
};

export async function sync(interactive = false) {
  if (!clientId() || (!interactive && store.get('connected') !== '1')) return onStatus();
  if (!navigator.onLine) return onStatus();
  // Von allein: warten, bis Google geladen ist, und nach einem Fehlschlag erst wieder auf Tipp nach Anmeldung fragen.
  if (!interactive && !fresh() && (!window.google?.accounts?.oauth2 || problem?.code === 'login')) return onStatus();
  if (!interactive && problem?.code === 'account') return onStatus();
  if (running) { again = true; return; }
  let changed = false;
  try {
    const signedIn = getToken(); // sofort, damit das Anmeldefenster zum Tipp gehört
    running = true;
    await signedIn;
    problem = null; onStatus();
    const before = JSON.stringify(store.db);
    await syncOnce({ api, local: store.local });
    store.set('lastSync', String(Date.now()));
    changed = before !== JSON.stringify(store.db);
  } catch (e) {
    const label = { login: 'Bitte anmelden', account: 'Anderes Google-Konto', corrupt: 'Drive-Datei nicht lesbar' }[e.code] || 'Abgleich fehlgeschlagen';
    if (e.code === 'account') setToken(null, 0);
    problem = { code: e.code, label, message: e.message };
    if (interactive) alert(e.message);
  } finally {
    running = false; onStatus(changed);
  }
  if (again || (!problem && store.dirty)) { again = false; syncSoon(); }
}
export function syncSoon(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => sync(false), ms); }
