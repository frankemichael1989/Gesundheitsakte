// Ein Abgleich-Durchlauf. api spricht mit Drive, local mit dem Gerät (im Test nachgebaut).
import { mergeDb } from './model.js';

const fail = (code, message) => Object.assign(new Error(message), { code });

function parse(text) {
  let d; try { d = JSON.parse(text); } catch { d = null; }
  if (!d || d.version !== 1 || !['conditions', 'entries', 'days'].every(c => Array.isArray(d[c]))) throw fail('corrupt', 'Die Datei in Google Drive ist nicht lesbar. Sie wurde nicht verändert.');
  return d;
}

export async function syncOnce({ api, local }) {
  const account = await api.account();
  if (local.getAccount() && local.getAccount() !== account) throw fail('account', 'Dieses Gerät enthält Daten eines anderen Google-Kontos.');
  const ids = await api.list();
  const remotes = [];
  for (const id of ids) remotes.push(parse(await api.read(id)));
  local.setAccount(account);

  const rev = local.getRev();
  let db = local.load(), remoteStale = !ids.length;
  remotes.forEach((r, i) => {
    const m = mergeDb(db, r);
    db = m.db;
    if (i === 0 && m.bChanged) remoteStale = true;
    if (i > 0 && m.aChanged) remoteStale = true;
  });
  local.save(db);
  // Vor dem Schreiben festhalten; Änderungen währenddessen kommen beim nächsten Durchlauf mit.
  const text = JSON.stringify(db);
  if (!ids.length) await api.create(text);
  else if (remoteStale) await api.write(ids[0], text);
  if (local.getRev() === rev) local.setDirty(false);
  return { db };
}
