// Liest den Strichcode-Inhalt des bundeseinheitlichen Medikationsplans und erkannten Text.
// Aufbau nach KBV "Spezifikation BMP" 2.8 (Anlage 3). Einheiten- und Formcodes aus den
// Schlüsseltabellen werden nicht übersetzt. Alles wird vor dem Sichern angezeigt.
const decode = s => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(Number(e[1].toLowerCase() === 'x' ? '0x' + e.slice(2) : e.slice(1)))
  : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()]);
const attrs = text => Object.fromEntries([...text.matchAll(/([\w]+)\s*=\s*"([^"]*)"/g)].map(m => [m[1], decode(m[2])]));
const isoDate = s => (/^\d{8}/.test(s || '') ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : /^\d{4}-\d\d-\d\d/.test(s || '') ? s.slice(0, 10) : '');
const dose = (m, n, e, z) => ({ morning: m || '0', noon: n || '0', evening: e || '0', night: z || '0' });
const needed = s => /bedarf/i.test(s || '');

const GROUP = { 411: 'prn', 424: 'temp' }; // Zwischenüberschriften; alle anderen: Dauermedikation
const WEEKDAY = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
const lines = (...parts) => parts.filter(Boolean).join(' ').replace(/~/g, ' ');
const INSIDE = '((?:[^>"]|"[^"]*")*?)'; // Attribute eines Elements, auch mit ">" im Text

function medicine(head, inner, kind) {
  const a = attrs(head), ws = [...inner.matchAll(/<W\b([^>]*)>/g)].map(w => attrs(w[1]));
  const slots = [a.m, a.d, a.v, a.h].some(v => v != null);
  const weekly = WEEKDAY[Number(a.wo) - 1];
  const unit = a.dud || '', unknownUnit = !unit && !!a.du && a.du !== '1';
  const med = {
    pzn: a.p ? a.p.padStart(8, '0') : '', name: a.a || '', substance: ws.map(w => w.w).filter(Boolean).join(' + '), strength: ws.map(w => w.s).filter(Boolean).join(' / '),
    form: a.fd || a.f || '', dose: slots && !weekly ? dose(a.m, a.d, a.v, a.h) : dose(), unit,
    doseText: weekly ? `${weekly} ${Object.values(dose(a.m, a.d, a.v, a.h)).join('–')}` : a.t || '',
    reason: lines(a.r), hint: lines(a.i, a.x, unknownUnit && 'Einheit bitte vom Ausdruck ablesen.'),
    kind: kind || (needed(a.t) || needed(a.i) ? 'prn' : 'permanent'), unsure: false,
  };
  med.unsure = !(med.name || med.substance) || (!slots && !med.doseText) || unknownUnit || Object.values(med).some(v => typeof v === 'string' && v.includes('\uFFFD'));
  return med;
}

export function parseBmp(text) {
  if (!/<MP[\s>]/.test(text || '')) return null;
  // Umlaute, die als UTF-8 gelesen wurden, obwohl der Code anders kodiert war (oder umgekehrt)
  if (/Ã[¤¶¼„–œŸ]/.test(text)) text = new TextDecoder().decode(Uint8Array.from(text, c => c.charCodeAt(0)));
  const first = tag => attrs(text.match(new RegExp(`<${tag}\\b([^>]*)>`))?.[1] || '');
  const meds = [], notes = [];
  // Abschnitte mit ihren Überschriften, darin Medikamente, Rezepturen und Freitextzeilen
  const sections = new RegExp(`<S(?=[\\s>/])${INSIDE}(?:/>|>([\\s\\S]*?)</S>)`, 'g');
  for (const [, head, section = ''] of text.matchAll(sections)) {
    const s = attrs(head), kind = GROUP[s.c] || (needed(s.t) ? 'prn' : '');
    const items = new RegExp(`<([MXR])(?=[\\s/>])${INSIDE}(?:/>|>([\\s\\S]*?)</\\1>)`, 'g');
    for (const [, tag, own, inner = ''] of section.matchAll(items)) {
      const a = attrs(own);
      if (tag === 'M') meds.push(medicine(own, inner, kind));
      else if (tag === 'X') notes.push(lines(a.t));
      else meds.push({ pzn: '', name: lines(a.t), substance: '', strength: '', form: 'Rezeptur', dose: dose(), unit: '', doseText: '', reason: '', hint: lines(a.x), kind: kind || 'permanent', unsure: true });
    }
  }
  const mp = first('MP');
  return { meds, notes, allergies: first('O').ai || '', date: isoDate(first('A').t), birth: isoDate(first('P').b), page: Number(mp.a) || 1, pages: Number(mp.z) || 1 };
}

const SLOT = '([0-9]+(?:[,.\\/][0-9]+)?|[½¼])';
const SCHEMA = new RegExp(`(?:^|\\s)${SLOT}\\s*[-–—]\\s*${SLOT}\\s*[-–—]\\s*${SLOT}(?:\\s*[-–—]\\s*${SLOT})?(?=\\s|$)`);
const STRENGTH = /(\d+(?:[,.]\d+)?)\s*(mg|µg|mcg|g|ml|I\.?E\.?)(?![a-zäöü])/i;

export function parseText(text) {
  return String(text).split('\n').map(line => line.replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim()).flatMap(line => {
    const strength = line.match(STRENGTH), schema = line.match(SCHEMA);
    if (!strength && !schema) return [];
    const cut = Math.min(strength?.index ?? line.length, schema?.index ?? line.length);
    const name = line.slice(0, cut).replace(/[^\p{L}\p{N}]+$/u, '').trim();
    if (name.length < 3) return [];
    return [{ pzn: '', name, substance: '', strength: strength ? `${strength[1]} ${strength[2]}` : '', form: '', dose: schema ? dose(schema[1], schema[2], schema[3], schema[4]) : dose(), unit: '',
      doseText: '', reason: '', hint: '', kind: needed(line) ? 'prn' : 'permanent', unsure: true }];
  });
}
