// PDF-Erzeugung. "lib" ist pdf-lib (im Browser window.PDFLib).
const A4 = [595.28, 841.89], M = 40, HEAD = 46;
const WINANSI = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const PLAIN = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd' };

/** Ersetzt Zeichen, die die PDF-Standardschrift nicht kennt. */
export function clean(text) {
  const ok = ch => { const n = ch.codePointAt(0); return (n >= 32 && n < 127) || (n >= 160 && n <= 255) || WINANSI.includes(ch) || ch === '\n'; };
  return [...String(text ?? '').normalize('NFC')].map(ch => {
    if (ok(ch)) return ch;
    const base = PLAIN[ch] || ch.normalize('NFD').replace(/\p{M}/gu, '');
    return base && [...base].every(ok) ? base : '?';
  }).join('');
}
export const germanDate = iso => (iso ? iso.split('-').reverse().join('.') : '');
const personLine = p => clean(`${p?.last || ''}, ${p?.first || ''} · geboren am ${germanDate(p?.birth)}`);

async function setup(lib) {
  const doc = await lib.PDFDocument.create();
  return { doc, font: await doc.embedFont(lib.StandardFonts.Helvetica), bold: await doc.embedFont(lib.StandardFonts.HelveticaBold) };
}
function header({ bold }, page, person) {
  const { width, height } = page.getSize();
  page.drawText(personLine(person), { x: M, y: height - 28, size: 11, font: bold });
  page.drawLine({ start: { x: M, y: height - 36 }, end: { x: width - M, y: height - 36 }, thickness: 1 });
}
// Bild oder Seite unter die Kopfzeile einpassen, ohne etwas zu verdecken
function fit(width, height) {
  const scale = Math.min((A4[0] - 2 * 16) / width, (A4[1] - HEAD - 16) / height);
  const w = width * scale, h = height * scale;
  return { x: (A4[0] - w) / 2, y: A4[1] - HEAD - h, width: w, height: h };
}

export async function imagesPdf(lib, person, images) {
  const s = await setup(lib);
  for (const bytes of images) {
    const image = await s.doc.embedJpg(new Uint8Array(bytes)), page = s.doc.addPage(A4);
    header(s, page, person);
    page.drawImage(image, fit(image.width, image.height));
  }
  return s.doc.save();
}

export async function stampPdf(lib, person, bytes) {
  const s = await setup(lib), source = await lib.PDFDocument.load(bytes);
  for (const original of source.getPages()) {
    const embedded = await s.doc.embedPage(original), page = s.doc.addPage(A4);
    header(s, page, person);
    page.drawPage(embedded, fit(embedded.width, embedded.height));
  }
  return s.doc.save();
}

function wrap(text, font, size, width) {
  const lines = [];
  for (const paragraph of clean(text).split('\n')) {
    let line = '';
    for (let word of paragraph.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (font.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
      if (line) lines.push(line);
      while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

/** blocks: {heading} | {text} | {row: string[], widths: number[], bold?} | {chart: {labels, max, series: {name, color, dash, values}[]}} | {image: jpegBytes, caption} */
export async function docPdf(lib, person, title, blocks) {
  const s = await setup(lib);
  let page, y;
  const newPage = () => { page = s.doc.addPage(A4); header(s, page, person); y = A4[1] - HEAD - 8; };
  const room = h => { if (y - h < M) newPage(); };
  const lines = (list, x, size, font, top) => list.forEach((t, i) => page.drawText(t, { x, y: top - (i + 1) * size * 1.35, size, font }));
  const paragraph = (text, size, font, gap) => {
    for (const line of wrap(text, font, size, A4[0] - 2 * M)) { room(size * 1.35); lines([line], M, size, font, y); y -= size * 1.35; }
    y -= gap;
  };
  newPage();
  paragraph(title, 17, s.bold, 8);
  for (const b of blocks) {
    if (b.heading) { room(60); y -= 8; paragraph(b.heading, 12, s.bold, 2); }
    else if (b.chart) {
      const h = 150, x0 = M + 24, w = A4[0] - M - x0, { labels, max, series } = b.chart;
      room(h + 18 + series.length * 12);
      const top = y - 6, base = top - h, X = i => x0 + (labels.length > 1 ? i * w / (labels.length - 1) : w / 2), Y = v => base + v / max * h;
      for (let i = 0; i <= 5; i++) {
        const v = max * i / 5;
        page.drawLine({ start: { x: x0, y: Y(v) }, end: { x: x0 + w, y: Y(v) }, thickness: 0.3, color: lib.rgb(0.8, 0.8, 0.8) });
        page.drawText(String(Math.round(v * 10) / 10), { x: M, y: Y(v) - 3, size: 8, font: s.font });
      }
      [0, Math.floor((labels.length - 1) / 2), labels.length - 1].forEach((i, n) => page.drawText(clean(labels[i]), { x: X(i) - n * 20, y: base - 12, size: 8, font: s.font }));
      series.forEach((line, n) => {
        const color = lib.rgb(...[1, 3, 5].map(i => parseInt(line.color.slice(i, i + 2), 16) / 255));
        const style = { thickness: 1.4, color, ...(line.dash ? { dashArray: line.dash } : {}) };
        line.values.forEach((v, i) => {
          if (v == null) return;
          page.drawCircle({ x: X(i), y: Y(v), size: 1.3, color });
          if (line.values[i + 1] != null) page.drawLine({ start: { x: X(i), y: Y(v) }, end: { x: X(i + 1), y: Y(line.values[i + 1]) }, ...style });
        });
        const ly = base - 26 - n * 12;
        page.drawLine({ start: { x: x0, y: ly + 3 }, end: { x: x0 + 26, y: ly + 3 }, ...style });
        page.drawText(clean(line.name), { x: x0 + 32, y: ly, size: 9, font: s.font });
      });
      y = base - 26 - series.length * 12;
    }
    else if (b.image) {
      const img = await s.doc.embedJpg(new Uint8Array(b.image)), f = Math.min(1, 240 / img.width, 240 / img.height);
      room(img.height * f + 22);
      page.drawText(clean(b.caption || ''), { x: M, y: y - 8, size: 9, font: s.font });
      page.drawImage(img, { x: M, y: y - 14 - img.height * f, width: img.width * f, height: img.height * f });
      y -= img.height * f + 24;
    }
    else if (b.row) {
      const total = b.widths.reduce((a, n) => a + n, 0), font = b.bold ? s.bold : s.font;
      const cols = b.widths.map(n => n / total * (A4[0] - 2 * M));
      const cells = b.row.map((t, i) => wrap(t, font, 9, cols[i] - 6));
      const h = Math.max(...cells.map(c => c.length)) * 9 * 1.35 + 6;
      room(h);
      cells.forEach((c, i) => lines(c, M + cols.slice(0, i).reduce((a, n) => a + n, 0), 9, font, y));
      y -= h;
      page.drawLine({ start: { x: M, y: y + 2 }, end: { x: A4[0] - M, y: y + 2 }, thickness: 0.4 });
    } else paragraph(b.text, 10, s.font, 3);
  }
  const all = s.doc.getPages();
  all.forEach((p, i) => p.drawText(`Seite ${i + 1} von ${all.length} · Stand ${new Date().toLocaleDateString('de-DE')} · Selbstauskunft`, { x: M, y: 20, size: 8, font: s.font }));
  return s.doc.save();
}

/** Notfallkarte zum Ausschneiden (85 × 55 mm). sections: {title, items: string[]}, wichtigste zuerst. */
export async function cardPdf(lib, person, sections) {
  const s = await setup(lib), page = s.doc.addPage(A4), w = 241, h = 156, size = 7, step = 8.6;
  const boxes = [[M, A4[1] - M - h], [M + w + 8, A4[1] - M - h]];
  for (const [x, y] of boxes) page.drawRectangle({ x, y, width: w, height: h, borderWidth: 0.6, borderDashArray: [3, 3], borderColor: lib.rgb(0, 0, 0) });
  const lines = [{ text: 'NOTFALLKARTE', bold: true }, ...wrap(personLine(person), s.bold, size, w - 12).map(text => ({ text, bold: true }))];
  for (const sec of sections.filter(x => x.items.length)) {
    lines.push({ text: clean(sec.title), bold: true });
    for (const item of sec.items) lines.push(...wrap(item, s.font, size, w - 12).map(text => ({ text })));
  }
  const perBox = Math.floor((h - 10) / step), room = perBox * boxes.length;
  if (lines.length > room) lines.splice(room - 1, lines.length, { text: 'UNVOLLSTÄNDIG – weitere Angaben in der App', bold: true });
  lines.forEach((l, i) => {
    const [x, y] = boxes[Math.floor(i / perBox)];
    page.drawText(l.text, { x: x + 6, y: y + h - 6 - ((i % perBox) + 1) * step, size, font: l.bold ? s.bold : s.font });
  });
  return s.doc.save();
}
