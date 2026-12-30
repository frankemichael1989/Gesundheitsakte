// Dateien (Arztbriefe und Fotos). Hochladen nur einmal, nie überschreiben; Löschen nur nach Nutzer-Löschmarke.
export const FILE_COLLS = ['letters', 'photos'];
const records = db => FILE_COLLS.flatMap(coll => (db[coll] || []).map(record => ({ coll, record })));
export const pendingFiles = db => records(db).some(({ record: r }) => (r.deleted ? r.driveId && !r.trashed : !r.driveId));

export async function syncFiles({ api, db, files, change, seal = '' }) {
  const remote = await api.listLetters(); // Datensatz-ID -> Drive-ID
  const patch = (coll, id, values) => change(d => { const r = d[coll].find(x => x.id === id); Object.assign(r, values, { updatedAt: Date.now() }); });
  const missing = [];
  for (const { coll, record } of records(db())) {
    const driveId = record.driveId || remote.get(record.id);
    if (record.deleted) {
      await files.remove(record.id);
      if (driveId && !record.trashed) {
        if (remote.has(record.id)) await api.trash(driveId);
        patch(coll, record.id, { driveId, trashed: true });
      }
      continue;
    }
    const local = await files.get(record.id);
    if (!record.driveId) {
      if (driveId) patch(coll, record.id, { driveId });
      else if (local) patch(coll, record.id, { driveId: await api.upload(record, local, coll), enc: seal });
    } else if ((record.enc || '') !== seal && local && remote.has(record.id)) {
      // Verschlüsselung geändert: neu hochladen, erst danach die alte Datei in den Papierkorb
      const old = record.driveId;
      patch(coll, record.id, { driveId: await api.upload(record, local, coll), enc: seal });
      await api.trash(old);
    } else if (!remote.has(record.id)) missing.push(record.id);
    else if (!local) await files.put(record.id, await api.download(remote.get(record.id)));
  }
  return { missing };
}
