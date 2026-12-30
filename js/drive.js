// Google-Anmeldung, Drive-Zugriff und Statusanzeige.
import { CLIENT_ID, FOLDER_NAME, FILE_NAME } from './config.js';
import { store } from './store.js';
import { syncOnce } from './core/sync.js';
import { syncFiles, pendingFiles } from './core/filesync.js';
import { files } from './files.js';
import { vault } from './vault.js';
import { readEnvelope, openVault, openText, isSealed } from './core/crypto.js';

const API = 'https://www.googleapis.com/';
let running = false, again = false, timer = null, problem = null;
// Der Zugang gilt etwa eine Stunde und übersteht so auch ein Neuladen.
let token = store.get('token'), expires = Number(store.get('expires') || 0);
const fresh = () => token && Date.now() < expires - 60000;
function setToken(value, until) { token = value; expires = until; store.set('token', value); store.set('expires', value ? String(until) : null); }
/** Für „PIN vergessen“: neu anmelden und prüfen, dass es dasselbe Konto ist. */
export async function confirmAccount() {
  setToken(null, 0);
  problem = { code: 'account' };
  try { await getToken(); return (await api.account()) === store.get('account'); }
  finally { problem = null; }
}
export function forget() { setToken(null, 0); problem = null; }
export const clientId = () => CLIENT_ID || store.get('cid') || '';
export let onStatus = () => {};
export const setStatusListener = fn => { onStatus = fn; };

export function status() {
  if (!clientId()) return ['Nur auf diesem Gerät', ''];
  if (running) return ['Gleiche ab …', ''];
  if (problem) return [problem.label, 'warn'];
  if (store.get('connected') !== '1') return ['Nicht verbunden', 'warn'];
  const open = store.dirty || pendingFiles(store.db);
  if (!navigator.onLine) return [open ? 'Offline, noch nicht gesichert' : 'Offline', 'warn'];
  return open || !store.get('lastSync') ? ['Noch nicht gesichert', 'warn'] : ['In Drive gesichert', 'ok'];
}
export const lastError = () => problem?.message || '';
/** Briefe, deren Datei in Drive nicht mehr zu finden ist. */
export let missingLetters = [];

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
const FOLDER = 'application/vnd.google-apps.folder';
const quote = s => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
async function folder(name = FOLDER_NAME, parent) {
  const found = await search(`name='${quote(name)}' and mimeType='${FOLDER}'` + (parent ? ` and '${parent}' in parents` : ''));
  if (found.length) return found[0].id;
  const meta = { name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) };
  return (await (await call('drive/v3/files?fields=id', { method: 'POST', headers: json, body: JSON.stringify(meta) })).json()).id;
}
async function multipart(meta, content, type) {
  const b = 'ga' + Date.now();
  const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, content, `\r\n--${b}--`]);
  return (await (await call('upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json()).id;
}
const outgoing = text => (vault.id ? vault.sealText(text) : text);
const api = {
  account: async () => (await (await call('drive/v3/about?fields=user(permissionId)')).json()).user.permissionId,
  list: async () => (await search(`name='${FILE_NAME}'`)).map(f => f.id),
  read: async id => {
    const text = await (await call(`drive/v3/files/${id}?alt=media`)).text(), envelope = readEnvelope(text);
    if (!envelope) return text;
    const key = vault.keyFor(envelope.meta.salt);
    if (key) return openText(key, envelope);
    throw Object.assign(new Error('Die Daten in Google Drive sind verschlüsselt. Bitte Passwort eingeben.'), { code: 'password', envelope });
  },
  write: async (id, text) => { await call(`upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: json, body: await outgoing(text) }); },
  create: async text => { await multipart({ name: FILE_NAME, parents: [await folder()] }, await outgoing(text), 'application/json; charset=UTF-8'); },
  listLetters: async () => {
    const q = encodeURIComponent("(appProperties has { key='ga' and value='letter' } or appProperties has { key='ga' and value='photo' }) and trashed=false"), out = new Map();
    let page = '';
    do {
      const r = await (await call(`drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,appProperties)${page}`)).json();
      for (const f of r.files || []) out.set(f.appProperties.letterId, f.id);
      page = r.nextPageToken ? '&pageToken=' + encodeURIComponent(r.nextPageToken) : '';
    } while (page);
    return out;
  },
  upload: async (letter, plain, coll) => {
    const blob = await vault.sealBlob(plain);
    if (coll === 'photos') {
      const folderId = await folder('Fotos', await folder());
      return multipart({ name: `Foto ${letter.date} ${letter.id}.jpg`, parents: [folderId], appProperties: { ga: 'photo', letterId: letter.id } }, blob, 'image/jpeg');
    }
    const parent = await folder(letter.specialty, await folder('Arztbriefe', await folder()));
    return multipart({ name: `Arztbrief ${letter.date} ${letter.specialty} ${letter.id}.pdf`, parents: [parent], appProperties: { ga: 'letter', letterId: letter.id } }, blob, 'application/pdf');
  },
  download: async id => {
    const blob = await (await call(`drive/v3/files/${id}?alt=media`)).blob();
    const sealed = isSealed(new Uint8Array(await blob.slice(0, 6).arrayBuffer()));
    return sealed ? vault.openBlob(blob) : blob;
  },
  trash: async id => { await call(`drive/v3/files/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ trashed: true }) }); },
};

export async function saveToDrive(file) {
  if (!clientId()) throw new Error('Google Drive ist nicht eingerichtet.');
  await getToken();
  await multipart({ name: file.name, parents: [await folder('Berichte', await folder())] }, file, file.type);
}

/** Die Datei in Drive ist mit einem anderen Passwort verschlüsselt: übernehmen. */
export async function adoptPassword() {
  if (problem?.code !== 'password') return false;
  const { envelope } = problem, secret = prompt('Passwort oder Wiederherstellungsschlüssel für die Daten in Google Drive:');
  if (!secret) return false;
  const key = await openVault(envelope.meta, secret);
  if (!key) { alert('Das Passwort passt nicht.'); return false; }
  const off = store.db.encryption;
  if (off?.on === false && off.retired === envelope.meta.salt) vault.remember(envelope.meta.salt, key); // hier ausgeschaltet: nur lesen
  else {
    await store.rewrite({ meta: envelope.meta, key });
    store.change(db => { db.encryption = { on: true, updatedAt: Date.now() }; });
  }
  problem = null;
  await sync(true);
  return true;
}

export async function sync(interactive = false) {
  if (!clientId() || (!interactive && store.get('connected') !== '1')) return onStatus();
  if (!navigator.onLine) return onStatus();
  // Von allein: warten, bis Google geladen ist, und nach einem Fehlschlag erst wieder auf Tipp nach Anmeldung fragen.
  if (!interactive && !fresh() && (!window.google?.accounts?.oauth2 || problem?.code === 'login')) return onStatus();
  if (!interactive && (problem?.code === 'account' || problem?.code === 'password')) return onStatus();
  if (store.locked) return onStatus();
  if (running) { again = true; return; }
  let changed = false;
  try {
    const signedIn = getToken(); // sofort, damit das Anmeldefenster zum Tipp gehört
    running = true;
    await signedIn;
    problem = null; onStatus();
    const before = JSON.stringify(store.db);
    await syncOnce({ api, local: store.local });
    // Auf einem anderen Gerät ausgeschaltet: hier auch entschlüsseln
    if (vault.id && store.db.encryption?.on === false) await store.rewrite(null);
    ({ missing: missingLetters } = await syncFiles({ api, db: () => store.db, files, change: fn => store.change(fn), seal: vault.id }));
    store.set('lastSync', String(Date.now()));
    changed = before !== JSON.stringify(store.db);
  } catch (e) {
    const label = { login: 'Bitte anmelden', account: 'Anderes Google-Konto', corrupt: 'Drive-Datei nicht lesbar', password: 'Passwort nötig' }[e.code] || 'Abgleich fehlgeschlagen';
    if (e.code === 'account') setToken(null, 0);
    problem = { code: e.code, label, message: e.message, envelope: e.envelope };
    if (interactive) alert(e.message);
  } finally {
    running = false; onStatus(changed);
  }
  if (again || (!problem && store.dirty)) { again = false; syncSoon(); }
}
export function syncSoon(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => sync(false), ms); }
