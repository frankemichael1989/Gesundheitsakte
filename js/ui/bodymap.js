// Körperbild zum Antippen. „links“ ist die linke Seite der Person, im Bild von vorn also rechts.
import { esc } from './dom.js';

// [x, y, Radius] in einem 200×320-Feld; Rücken separat daneben.
const AT = { Kopf: [100, 24, 17], Nacken: [100, 49, 9], Brust: [100, 85, 20], Bauch: [100, 128, 19], 'oberer Rücken': [290, 85, 22], 'unterer Rücken': [290, 135, 20] };
const PAIRS = { Schulter: [34, 66, 12], Arm: [46, 105, 11], Ellenbogen: [47, 118, 11], Handgelenk: [55, 160, 9], Hand: [60, 177, 11], Finger: [63, 195, 9], Hüfte: [22, 165, 13], Knie: [22, 232, 13], Sprunggelenk: [22, 285, 10], Fuß: [23, 298, 11], Zehen: [26, 310, 8] };
function position(name) {
  if (AT[name]) return AT[name];
  const [part, side] = name.split(' '), p = PAIRS[part];
  return p && (side === 'links' || side === 'rechts') ? [100 + (side === 'links' ? p[0] : -p[0]), p[1], p[2]] : null;
}
export const hasMap = options => options.filter(position).length >= 5;

const figure = x => `<path transform="translate(${x} 0)" d="M100 6a19 19 0 0 1 8 36v10l34 8q12 4 14 18l12 98-13 4-24-88-4 46 4 40-6 62v52h-16l-7-108-4-2-4 2-7 108H71v-52l-6-62 4-40-4-46-24 88-13-4 12-98q2-14 14-18l34-8V42a19 19 0 0 1 8-36z"/>`;

export function bodyMap(options, value) {
  const on = o => value?.includes(o) ? ' on' : '';
  const back = options.some(o => position(o)?.[0] > 200);
  const regions = options.filter(position).map(o => {
    const [x, y, r] = position(o);
    return `<circle class="chip region${on(o)}" cx="${x}" cy="${y}" r="${r}" data-act="pick" data-value="${esc(o)}" role="button" tabindex="0" aria-label="${esc(o)}"><title>${esc(o)}</title></circle>`;
  }).join('');
  return `<svg class="body" viewBox="0 0 ${back ? 390 : 200} 335"><g class="shape">${figure(0)}${back ? figure(190) : ''}</g>${regions}
    <text x="12" y="332">rechts</text><text x="188" y="332" text-anchor="end">links</text>${back ? '<text x="290" y="332" text-anchor="middle">Rücken</text>' : ''}</svg>`;
}
