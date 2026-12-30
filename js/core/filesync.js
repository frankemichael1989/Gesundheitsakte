// Dateien der Arztbriefe. Hochladen nur einmal, nie überschreiben; Löschen nur nach Nutzer-Löschmarke.
export const pendingFiles = db => (db.letters || []).some(l => (l.deleted ? l.driveId && !l.trashed : !l.driveId));

export async function syncFiles({ api, db, files, change }) {
  const remote = await api.listLetters(); // Brief-ID -> Drive-ID
  const patch = (id, values) => change(d => { const l = d.letters.find(x => x.id === id); Object.assign(l, values, { updatedAt: Date.now() }); });
  const missing = [];
  for (const letter of [...db().letters]) {
    const driveId = letter.driveId || remote.get(letter.id);
    if (letter.deleted) {
      await files.remove(letter.id);
      if (driveId && !letter.trashed) {
        if (remote.has(letter.id)) await api.trash(driveId);
        patch(letter.id, { driveId, trashed: true });
      }
      continue;
    }
    const local = await files.get(letter.id);
    if (!letter.driveId) {
      if (driveId) patch(letter.id, { driveId });
      else if (local) patch(letter.id, { driveId: await api.upload(letter, local) });
    } else if (!remote.has(letter.id)) missing.push(letter.id);
    else if (!local) await files.put(letter.id, await api.download(remote.get(letter.id)));
  }
  return { missing };
}
