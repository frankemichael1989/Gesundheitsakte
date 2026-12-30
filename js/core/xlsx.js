// Kleine Excel-Datei (ungepacktes ZIP mit XML). Alle Texte sind Text, nie Formeln.
const enc = new TextEncoder();
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  const bytes = (...fields) => { const out = []; for (const [size, v] of fields) for (let i = 0; i < size; i++) out.push((v >>> (8 * i)) & 255); return new Uint8Array(out); };
  for (const [name, text] of files) {
    const n = enc.encode(name), data = enc.encode(text), c = crc(data);
    const common = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    parts.push(bytes([4, 0x04034b50], ...common), n, data);
    central.push(bytes([4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((a, p) => a + p.length, 0);
  const all = [...parts, ...central, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0])];
  const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

const esc = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const column = i => (i >= 26 ? column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml = body => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body;

function sheetXml(header, rows) {
  const cell = (v, r, i) => {
    const ref = column(i) + (r + 1);
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    return v == null || v === '' ? '' : `<c r="${ref}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const width = Math.max(1, ...rows.map(r => r.length));
  const cols = Array.from({ length: width }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(50, Math.max(10, ...rows.map(r => String(r[i] ?? '').length + 2)))}" customWidth="1"/>`).join('');
  return xml(`<worksheet xmlns="${NS}"><cols>${cols}</cols><sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((v, i) => cell(v, r, i)).join('')}</row>`).join('')}</sheetData>`
    + `<pageMargins left="0.5" right="0.5" top="0.9" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"/>`
    + `<headerFooter><oddHeader>&amp;L${esc(header.replace(/&/g, '&&'))}</oddHeader><oddFooter>&amp;RSeite &amp;P von &amp;N</oddFooter></headerFooter></worksheet>`);
}

export function xlsx(header, sheets) {
  const used = new Set();
  const names = sheets.map(s => {
    const base = s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Blatt';
    let name = base, n = 1;
    while (used.has(name.toLowerCase())) name = `${base} ${++n}`;
    used.add(name.toLowerCase());
    return name;
  });
  const list = fn => names.map((n, i) => fn(n, i + 1)).join('');
  return zip([
    ['[Content_Types].xml', xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${list((n, i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`)],
    ['_rels/.rels', xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)],
    ['xl/workbook.xml', xml(`<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${list((n, i) => `<sheet name="${esc(n)}" sheetId="${i}" r:id="rId${i}"/>`)}</sheets></workbook><!-- ${esc(header).replace(/--/g, '- -')} -->`)],
    ['xl/_rels/workbook.xml.rels', xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list((n, i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`)}<Relationship Id="rId${names.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`)],
    ['xl/styles.xml', xml(`<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`)],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(header, s.rows)]),
  ]);
}
