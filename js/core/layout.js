export function reconcile(items, ids) {
  const kept = (items || []).filter(i => ids.includes(i.id));
  const known = new Set(kept.map(i => i.id));
  return [...kept, ...ids.filter(id => !known.has(id)).map(id => ({ id, size: id === 'day' ? 'w' : 's', hidden: false }))];
}
export function move(items, fromId, toId) {
  const from = items.findIndex(i => i.id === fromId), to = items.findIndex(i => i.id === toId);
  if (from < 0 || to < 0) return items;
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
