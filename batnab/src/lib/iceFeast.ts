// The ice feast on the season's road (components/IceFeast), as on Lake Khövsgöl each winter: for its two days sculptures of
// ice stand by the road, lit from inside (a palace, the year, animals, signs from mathematics), and bulbs hang over all of
// it. Drawn as the road itself is (lib/winterScene), in its units.
import {ANIMALS} from './winterArt';
import {cut, NODES} from './winterScene';

const n = (v: number) => +v.toFixed(1);
/** The lamps' colours. */
export const LAMPS = ['#f472b6', '#a78bfa', '#38bdf8', '#fbbf24'];

/** From the deepest ice to the brightest. */
const ICE = [
  [18, 92, 143],
  [58, 158, 205],
  [138, 218, 240],
  [206, 245, 254],
  [250, 255, 255],
];
/** A colour as ice has it: only how light it is stays. */
function iceOf(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const at = Math.min(3.999, ((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 4.2);
  const lo = Math.floor(at);
  return `#${ICE[lo].map((v, i) => Math.round(v + (ICE[lo + 1][i] - v) * (at - lo)).toString(16).padStart(2, '0')).join('')}`;
}

/** The light of a lamp (its number in LAMPS) behind the ice, and on the ground before it. */
const lamp = (x: number, y: number, r: number, i: number, foot: number) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#wi${i})"/><ellipse cx="${n(x)}" cy="${n(foot + 10)}" rx="${n(r * 0.95)}" ry="8" fill="url(#wi${i})"/>`;
/** The block of ice a sculpture stands on, its top at y. */
const block = (x: number, y: number, w: number) =>
  `<path d="M${n(x - w / 2)} ${y}h${n(w)}l5 11h${n(-w - 10)}Z" fill="#8edcf1"/><path d="M${n(x + w * 0.16)} ${y}h${n(w * 0.34)}l5 11h${n(-w * 0.34 - 3)}Z" fill="#4fb3d9"/><path d="M${n(x - w / 2)} ${y}h${n(w)}l1.5 3.4h${n(-w - 3)}Z" fill="#effdff"/>`;

/** One of the road's animals, carved. (`i`: its lamp, -1 for none; `down`: how much lower it is put to stand on its block.) */
export const carved = (id: keyof typeof ANIMALS, x: number, y: number, s: number, i: number, down = 0) =>
  `${i < 0 ? '' : lamp(x, y - s * 0.42, s * 0.86, i, y)}${block(x, y, s * 0.92)}<g transform="translate(${n(x + s / 2)} ${n(y - s * 0.93 + down)}) scale(${n((-s / 32) * 100) / 100} ${n((s / 32) * 100) / 100})">${ANIMALS[id].replace(/#[0-9a-f]{6}/gi, iceOf)}</g>`;

/** What is cut as a sign: its box's width (the height is 44) and the middle line of its strokes. */
const SIGNS = {
  pi: [44, 'M3 9H41M14 9Q14 30 8 41M30 9V34Q30 41 38 40'],
  root: [44, 'M2 25L9 21L18 40L27 5H43'],
  inf: [44, 'M22 28C15 16 4 17 4 28S15 40 22 28S40 17 40 28S29 40 22 28Z'],
  sum: [44, 'M38 6H7L24 23L7 40H39'],
  // (The year the feast is in.)
  year: [112, 'M5 14Q5 5 14 5T23 14Q23 22 5 40H24M42 5Q33 5 33 22.5T42 40T51 22.5T42 5ZM61 14Q61 5 70 5T79 14Q79 22 61 40H80M89 5H107L95 40'],
} as const;
/** A sign cut out of ice: its thickness behind it, the lit face, and a line of light along the face. */
function sign(id: keyof typeof SIGNS, x: number, y: number, k: number, i: number) {
  const [w, d] = SIGNS[id];
  const line = (size: number, color: string, dx: number, more = '') => `<path d="${d}" transform="translate(${dx} ${Math.min(0, dx)})" stroke="${color}" stroke-width="${size}"${more}/>`;
  return `${lamp(x, y - 24 * k, (w / 2 + 16) * k, i, y)}${block(x, y, w * k + 4)}<g transform="translate(${n(x - (w / 2) * k)} ${n(y - 44 * k)}) scale(${k})" fill="none" stroke-linejoin="round">${line(9, '#1f7fb0', 3)}${line(9, '#3f9fcb', 1.5)}${line(9, '#a9e8f7', 0)}${line(5, '#d9f8ff', -0.6)}${line(1.6, '#ffffff', -2.2, ' stroke-linecap="round"')}</g>`;
}

/** A palace of ice: a wall with a gate between two towers, a high one in the middle, its rooms lit. */
function palace(x: number, y: number) {
  const tower = (dx: number, w: number, h: number, roof: number, light: string) => {
    const [m, top] = [x + dx, y - h];
    const [l, r] = [m - w / 2, m + w / 2];
    let s = `<path d="M${n(l)} ${y}V${top}H${n(r)}V${y}Z" fill="#a5e6f6"/><path d="M${n(m + w * 0.14)} ${y}V${top}H${n(r)}V${y}Z" fill="#4fb0d6"/><path d="M${n(l)} ${y}V${top}h2.4V${y}Z" fill="#f4feff"/>`;
    // Its courses of blocks, the roof's two sides, and a ball of ice on it.
    for (let yy = top + 9; yy < y - 4; yy += 9) s += `<path d="M${n(l)} ${yy}H${n(r)}" stroke="#ffffff" stroke-width=".8" opacity=".55"/>`;
    s += `<path d="M${n(l - 3)} ${top}L${m} ${top - roof}L${n(r + 3)} ${top}Z" fill="#e2faff"/><path d="M${m} ${top - roof}L${n(r + 3)} ${top}H${n(m + w * 0.1)}Z" fill="#6cc6e4"/><circle cx="${m}" cy="${top - roof - 2}" r="2.6" fill="#ffffff"/>`;
    return `${s}<path d="M${m - 3} ${top + 16}v-6q3 -4.5 6 0v6Z" fill="${light}"/>`;
  };
  let s = lamp(x, y - 30, 74, 1, y);
  // The wall, toothed.
  s += `<path d="M${x - 44} ${y}V${y - 19}h7v-4h7v4h7v-4h7v4h7v-4h7v4h7v-4h7v4h7v-4h7v4h7v-4h7v4h4V${y}Z" fill="#8bdaf0"/><path d="M${x + 13} ${y}V${y - 19}h10v-4h7v4h14V${y}Z" fill="#5bbadc" opacity=".8"/>`;
  s += tower(-37, 18, 26, 13, '#f9a8d4') + tower(37, 18, 26, 13, '#fcd34d') + tower(0, 27, 47, 20, '#c4b5fd');
  s += `<path d="M${x - 8} ${y}v-13q8 -12 16 0v13Z" fill="#1d6f9f"/><path d="M${x - 5.5} ${y}v-12q5.5 -8 11 0v12Z" fill="#fde68a"/>`;
  return `${s}<path d="M${x - 51} ${y}h102l6 9H${x - 57}Z" fill="#d9f7ff"/><path d="M${x + 12} ${y}h39l6 9h-43Z" fill="#7fd2ea"/>`;
}

/** The sculptures, between and under the levels' places. */
export const sculptures = () =>
  `<defs>${LAMPS.map((c, i) => `<radialGradient id="wi${i}"><stop offset="0" stop-color="${c}" stop-opacity=".8"/><stop offset=".45" stop-color="${c}" stop-opacity=".34"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>` +
  sign('year', 339, 390, 0.8, 2) +
  sign('pi', 493, 390, 1.05, 0) +
  carved('deer', 936, 390, 52, 1) +
  carved('horse', 1168, 390, 57, 0) +
  palace(1389, 394) +
  sign('root', 1606, 390, 1.05, 3) +
  carved('leopard', 1728, 390, 50, 1) +
  sign('inf', 2334, 363, 1.05, 2) +
  carved('eagle', 2578, 328, 56, 0, 6) +
  sign('sum', 2756, 292, 1.05, 3);
/** The week before it: the palace half up on the lake, blocks of ice about it, and the day it opens. */
export function building() {
  const cube = (x: number, y: number, s: number) =>
    `<path d="M${x} ${y}v${n(-s * 0.8)}h${s}v${n(s * 0.8)}Z" fill="#a5e6f6"/><path d="M${x} ${n(y - s * 0.8)}l${n(s * 0.3)} ${n(-s * 0.24)}h${s}l${n(-s * 0.3)} ${n(s * 0.24)}Z" fill="#effdff"/><path d="M${x + s} ${y}v${n(-s * 0.8)}l${n(s * 0.3)} ${n(-s * 0.24)}v${n(s * 0.8)}Z" fill="#4fb0d6"/>`;
  const [x, y] = [1389, 394];
  let s = `<ellipse cx="${x}" cy="${y + 8}" rx="82" ry="7" fill="#0b2a55" opacity=".35"/>`;
  // The wall and the towers, as far as they have come.
  s += `<path d="M${x - 46} ${y}v-15h16v-5h14v5h32v-9h15v9h15v15Z" fill="#8bdaf0"/><path d="M${x + 14} ${y}v-24h3v9h15v-9h14v24Z" fill="#5bbadc" opacity=".75"/>`;
  s += `<path d="M${x - 49} ${y}v-27h19v27Z" fill="#a5e6f6"/><path d="M${x - 37} ${y}v-27h7v27Z" fill="#4fb0d6"/><path d="M${x - 13} ${y}v-36h9v-6h18v42Z" fill="#a5e6f6"/><path d="M${x + 4} ${y}v-42h10v42Z" fill="#4fb0d6"/>`;
  s += [9, 18, 27, 36].map((d) => `<path d="M${d < 27 ? x - 49 : x - 13} ${y - d}H${d < 27 ? x + 46 : x + 14}" stroke="#ffffff" stroke-width=".8" opacity=".5"/>`).join('');
  s += `<path d="M${x - 8} ${y}v-13q8 -12 16 0v13Z" fill="#1d6f9f"/><path d="M${x - 54} ${y}h108l6 9H${x - 60}Z" fill="#d9f7ff"/><path d="M${x + 12} ${y}h42l6 9h-46Z" fill="#7fd2ea"/>`;
  s += cube(x - 80, y + 8, 14) + cube(x - 97, y + 9, 12) + cube(x - 90, y - 3, 12) + cube(x + 58, y + 9, 13);
  // A ladder against the tower, and a board with the date.
  s += `<path d="M${x + 24} ${y + 2}L${x + 12} ${y - 40}M${x + 31} ${y}L${x + 19} ${y - 42}" stroke="#7c4a2d" stroke-width="2" stroke-linecap="round"/><path d="M${x + 21.4} ${y - 7}l6.8 -1.8M${x + 19} ${y - 15.4}l6.8 -1.8M${x + 16.6} ${y - 23.8}l6.8 -1.8M${x + 14.2} ${y - 32.2}l6.8 -1.8" stroke="#a16207" stroke-width="1.8"/>`;
  return `${s}<path d="M${x + 85} ${y + 9}v-36" stroke="#5b3a2e" stroke-width="3" stroke-linecap="round"/><rect x="${x + 61}" y="${y - 32}" width="48" height="24" rx="4" fill="#7c4a2d"/><rect x="${x + 63}" y="${y - 30}" width="44" height="20" rx="3" fill="#fef3c7"/><text x="${x + 85}" y="${y - 15}" text-anchor="middle" font-size="14" font-weight="800" fill="#7c2d12">01.09</text>`;
}
/** Where the ice glitters. */
export const GLINTS = [[302, 363], [366, 359], [478, 348], [506, 374], [922, 350], [944, 370], [1150, 346], [1180, 366], [1352, 372], [1389, 324], [1430, 380], [1590, 374], [1624, 347], [1714, 354], [1740, 372], [2316, 328], [2350, 345], [2566, 288], [2592, 306], [2738, 252], [2770, 284]] as const;

/** The bulbs over the road: from the post between two levels to the next one, up the whole way. */
export function bulbs() {
  const posts = NODES.map((_, i) => cut(i, 0.5).slice(4));
  const sag = 26;
  let [poles, wires, tops] = ['', '', ''];
  const lit = LAMPS.map(() => '');
  posts.forEach(([x, y], i) => {
    const top = y - 66;
    poles += `M${n(x)} ${n(y)}V${n(top)}`;
    tops += `<circle cx="${n(x)}" cy="${n(top - 1)}" r="3.4" fill="#fff7d6"/>`;
    if (!i) return;
    const [px, py] = [posts[i - 1][0], posts[i - 1][1] - 66];
    wires += `M${n(px)} ${n(py)}Q${n((px + x) / 2)} ${n((py + top) / 2 + sag)} ${n(x)} ${n(top)}`;
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      lit[(k + i) % LAMPS.length] += `<circle cx="${n(px + (x - px) * t)}" cy="${n(py + (top - py) * t + sag * 2 * t * (1 - t) + 3)}" r="3"/>`;
    }
  });
  return `<path d="${poles}" stroke="#3a477c" stroke-width="2" stroke-linecap="round"/><path d="${wires}" stroke="#28335f" stroke-width="1.3" fill="none"/>${lit.map((s, i) => `<g fill="${LAMPS[i]}">${s}</g>`).join('')}${tops}`;
}
