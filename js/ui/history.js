import { store } from '../store.js';
import { alive } from '../core/model.js';
import { summary, patterns, series } from '../core/stats.js';
import { germanDate } from '../core/pdf.js';
import { esc } from './dom.js';
import { activeConditions } from './today.js';
import { RANGES, rangeDays, chartGroups, svg, legend } from './charts.js';

let range = '30', hidden = new Set();
const de = n => String(n).replace('.', ',');

/** Kennzahlen einer Erkrankung als [Beschriftung, Wert]. */
export function facts(c, list) {
  const s = summary(c, alive(store.db.entries), list, store.db.settings);
  return [
    ['Tage mit Beschwerden oder Messung', s.withComplaints], ['Tage beschwerdefrei', s.free], ['Tage ohne Eintrag', s.missing],
    ...(s.average != null ? [['Durchschnitt / höchster Wert', `${de(s.average)} / ${de(s.max)}`]] : []),
    ...(s.acuteDays ? [['Tage mit Akutmedikament', s.acuteDays]] : []), ...(s.flares ? [['Tage mit Schub', s.flares]] : []),
    ...(s.glucose ? [['Messungen im Zielbereich', s.glucose.inRange + ' %'], ['zu niedrig / zu hoch', `${s.glucose.low} % / ${s.glucose.high} %`], ['Unterzuckerungen', s.glucose.hypos]] : []),
    ...s.hba1c.map(([d, v]) => ['HbA1c ' + germanDate(d), de(v) + ' %']),
  ];
}

export function render(main) {
  const all = activeConditions(), chosen = all.filter(c => !hidden.has(c.id)), list = rangeDays(range);
  const entries = alive(store.db.entries);
  const hints = chosen.flatMap(c => patterns(series(c, entries, list), list, store.db.days).map(t => `${c.name}: ${t}`));
  main.innerHTML = `<div class="bar"><h2>Verlauf</h2></div>
    <div class="chips">${RANGES.map(([v, l]) => `<button class="chip${v === range ? ' on' : ''}" data-act="range" data-value="${v}">${l}</button>`).join('')}</div>
    <div class="chips" style="margin-top:8px">${all.map(c => `<button class="chip${hidden.has(c.id) ? '' : ' on'}" data-act="toggle-line" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
    ${chartGroups(chosen, list).map(g => `<div class="card"><h3>${esc(g.title)}</h3>${legend(g.series)}${svg(g)}</div>`).join('') || '<div class="card"><p class="sub">Für diesen Zeitraum gibt es noch keine Werte.</p></div>'}
    ${chosen.map(c => `<div class="card"><h3>${esc(c.name)}</h3><div class="stats">${facts(c, list).map(([l, v]) => `<div><div class="big">${esc(v)}</div><div class="sub">${esc(l)}</div></div>`).join('')}</div></div>`).join('')}
    ${hints.length ? `<div class="card"><h3>Auffällig</h3>${hints.map(h => `<p>${esc(h)}</p>`).join('')}<p class="sub">Ein Zusammenhang ist noch keine Ursache.</p></div>` : ''}`;
}

export const actions = {
  range: el => { range = el.dataset.value; },
  'toggle-line': el => { hidden.has(el.dataset.id) ? hidden.delete(el.dataset.id) : hidden.add(el.dataset.id); },
};
