// Verlaufsdiagramm als SVG und die Auswahl von Zeiträumen.
import { store } from '../store.js';
import { alive } from '../core/model.js';
import { days, series, mainField } from '../core/stats.js';
import { germanDate } from '../core/pdf.js';
import { esc, localDay } from './dom.js';
import { unitOf } from './fields.js';

export const RANGES = [['7', '7 Tage'], ['30', '30 Tage'], ['91', '3 Monate'], ['365', '1 Jahr']];
export function rangeDays(count, from, to) {
  if (from && to) return days(from, to);
  const start = new Date(); start.setDate(start.getDate() - (Number(count) - 1));
  return days(localDay(start), localDay());
}
export const short = d => germanDate(d).slice(0, 6);
const DASH = [null, [6, 4], [2, 3], [9, 3, 2, 3]];

/** Skalen 0–10 gemeinsam; Messwerte je eigenes Diagramm. */
export function chartGroups(conditions, list) {
  const entries = alive(store.db.entries), scale = [], numbers = [];
  conditions.forEach((c, i) => {
    const f = mainField(c);
    if (!f) return;
    const line = { name: c.name, color: c.color, dash: DASH[i % DASH.length], values: series(c, entries, list) };
    if (!line.values.some(v => v != null)) return;
    if (f.type === 'scale') scale.push(line);
    else numbers.push({ title: `${c.name}: ${f.label}${f.unit ? ' (' + unitOf(f, store.db.settings) + ')' : ''}`, labels: list.map(short), series: [{ ...line, dash: null }], max: niceMax(Math.max(...line.values.filter(v => v != null))) });
  });
  return [...(scale.length ? [{ title: 'Stärke 0–10', labels: list.map(short), max: 10, series: scale }] : []), ...numbers];
}
const niceMax = v => { const step = 10 ** Math.floor(Math.log10(v || 1)); return Math.ceil(v / step / 0.5) * step * 0.5 || 1; };

export function svg({ labels, max, series: lines }) {
  const W = 360, H = 220, L = 32, T = 8, B = 22;
  const X = i => L + (labels.length > 1 ? i * (W - L - 8) / (labels.length - 1) : (W - L) / 2), Y = v => T + (1 - v / max) * (H - T - B);
  let out = '';
  for (let i = 0; i <= 5; i++) { const v = max * i / 5; out += `<line x1="${L}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v * 10) / 10}</text>`; }
  [[0, 'start'], [Math.floor((labels.length - 1) / 2), 'middle'], [labels.length - 1, 'end']].forEach(([i, anchor]) => out += `<text x="${X(i)}" y="${H - 5}" text-anchor="${anchor}">${labels[i]}</text>`);
  for (const l of lines) {
    let path = '', pen = false;
    l.values.forEach((v, i) => { if (v == null) { pen = false; return; } path += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; if (lines.length < 3 || labels.length < 40) out += `<circle cx="${X(i)}" cy="${Y(v)}" r="2.2" fill="${esc(l.color)}"/>`; });
    out += `<path d="${path}" fill="none" stroke="${esc(l.color)}" stroke-width="2"${l.dash ? ` stroke-dasharray="${l.dash.join(' ')}"` : ''}/>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf">${out}</svg>`;
}
export const legend = lines => `<div class="legend">${lines.map(l => `<span><svg width="26" height="8"><line x1="0" x2="26" y1="4" y2="4" stroke="${esc(l.color)}" stroke-width="3"${l.dash ? ` stroke-dasharray="${l.dash.join(' ')}"` : ''}/></svg> ${esc(l.name)}</span>`).join('')}</div>`;
