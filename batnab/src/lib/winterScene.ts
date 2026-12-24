// The season's picture (components/WinterRoad): a winter journey across Mongolia in one wide scene, drawn here as SVG text,
// nothing to download: from a ger through the taiga, over the ice of Lake Khövsgöl, up the Altai to the top at sunrise.
// Layers of different lengths over the same journey, so the far ones pass slower than the road does. The animals and a
// few things (ANIMALS) are Microsoft's Fluent Emoji, flat (github.com/microsoft/fluentui-emoji, MIT), some recoloured.
import {seeded, type Rng} from './rand';
import {ANIMALS} from './winterArt';
import {at, circle, drift, glow, grad, H, mix, n, PINE, poly, spruce, woods, type P} from './winterSky';

/** The other layers' lengths: the farther, the shorter. */
export const FAR = 1500;
export const MID = 2100;
export const FRONT = 3700;

// ---- the road ----
/** The levels' places, in order: eight in the taiga, eight on the lake, eight up the mountain. */
export const NODES: P[] = [
  ...([322, 304, 318, 298, 314, 296, 312, 322] as const).map((y, i): P => [212 + i * 112, y]),
  ...([324, 310, 328, 312, 330, 314, 328, 312] as const).map((y, i): P => [1108 + i * 112, y]),
  ...([312, 300, 276, 262, 234, 216, 184, 148] as const).map((y, i): P => [2004 + i * 110 + (i === 7 ? 26 : 0), y]),
];
/** The ger's door, where it begins. */
const START: P = [104, 330];
const way: P[] = [START, ...NODES];
/** A stretch of the road, from the place before level `i` (0: the first) to it: a curve's two pulls and its end. */
export const stretch = (i: number): number[] => {
  const [p0, p1, p2, p3] = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[Math.min(way.length - 1, i + 2)]];
  const k = 0.17;
  return [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]].map(n);
};
/** The first `t` of a stretch, as a curve of its own (its end: the last two). */
export function cut(i: number, t: number) {
  const c = stretch(i);
  const [a, b, d, e] = [[...way[i]], c.slice(0, 2), c.slice(2, 4), c.slice(4)];
  const [ab, bd, de] = [mix(a, b, t), mix(b, d, t), mix(d, e, t)];
  const [abd, bde] = [mix(ab, bd, t), mix(bd, de, t)];
  return [...ab, ...abd, ...mix(abd, bde, t)].map(n);
}
/** The road's curve through the first `k` stretches, and `t` of the next. */
export function roadTo(k: number, t = 0) {
  const parts = Array.from({length: k}, (_, i) => `C${stretch(i).join(' ')}`);
  if (t > 0 && k < NODES.length) parts.push(`C${cut(k, t).join(' ')}`);
  return `M${at(START)}${parts.join('')}`;
}
/** Where a student stands: `k` levels reached and `t` of the way to the next. */
export const placeOf = (k: number, t: number): P => (k >= NODES.length ? NODES[NODES.length - 1] : (cut(k, t).slice(4) as unknown as P));

// ---- trees, peaks and the like ----
/** A bare larch: a thin trunk with drooping branches, snow along them. */
function larch(x: number, y: number, h: number, color: string, r: Rng) {
  let d = `M${n(x)} ${n(y)}L${n(x + h * 0.01)} ${n(y - h)}`;
  for (let i = 0; i < 9; i++) {
    const [t, side] = [0.24 + i * 0.082, i % 2 ? 1 : -1];
    const len = h * (0.24 - t * 0.17) * (0.8 + r() * 0.4);
    const by = y - h * t;
    d += `M${n(x)} ${n(by)}q${n(side * len * 0.5)} ${n(-h * 0.02)} ${n(side * len)} ${n(h * 0.05)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(Math.max(1.2, h * 0.016))}" stroke-linecap="round"/>`;
}
// ---- the animals (Fluent Emoji, flat, 32×32) ----
/** One of them with its feet at x, y, `s` tall, turned to go right if asked. */
const animal = (id: keyof typeof ANIMALS, x: number, y: number, s: number, flip = false, more = '') =>
  `<g transform="translate(${n(x + (flip ? s / 2 : -s / 2))} ${n(y - s * 0.94)}) scale(${flip ? '-' : ''}${n(s / 32 * 100) / 100} ${n(s / 32 * 100) / 100})" ${more}>${ANIMALS[id]}</g>`;

// ---- the layers ----
/** What stands between: the taiga's rows of spruces, the lake's far shore, the foothills. */
export function mid() {
  const r = seeded(23);
  let s = `<defs>${grad('wm1', [[0, '#8ea6de'], [1, '#6f8bd0']])}${grad('wm2', [[0, '#8fb6d8'], [1, '#6e9fc9']])}${grad('wm3', [[0, '#f3cfd0'], [0.4, '#c7b2dd'], [1, '#9f9ad6']])}${grad('wmi', [[0, '#2d7fa3'], [1, '#1b5480']])}</defs>`;
  // The far shore, and the ice before it.
  s += `<rect x="640" y="284" width="820" height="140" fill="url(#wmi)"/>`;
  s += woods(640, 1470, (x) => 286 - 7 * Math.sin((x - 700) / 96), 9, '#1b3b6a', r, 292);
  s += drift([[640, 290], [860, 287], [1000, 291], [1130, 287], [1290, 291], [1470, 286]], '#cfe3f6', 296);
  s += drift([[-20, 262], [120, 244], [260, 262], [400, 240], [560, 258], [680, 262], [760, 284], [820, 320]], 'url(#wm1)');
  for (let x = -6; x < 742; x += 15 + r() * 17) s += spruce(x, 268 - 14 * Math.sin(x / 88) + r() * 12 + (x > 690 ? 8 : 0), (x > 690 ? 40 : 58) + r() * 44, PINE.back, r);
  s += drift([[1385, 300], [1470, 268], [1590, 282], [1710, 246], [1850, 262], [1980, 226], [2120, 240]], 'url(#wm3)');
  s += drift([[1440, 330], [1560, 306], [1700, 318], [1830, 290], [1960, 300], [2120, 280]], '#b9abdc', H + 2, 'opacity=".75"');
  return s;
}

const MOUNT = 'M1930 340L1972 300L2028 276L2082 282L2140 244L2196 252L2262 206L2318 216L2386 168L2442 176L2516 130L2570 138L2640 108L2682 114L2800 80L2866 118L2916 114L3020 176';
const SHADE = ['M2140 244L2196 252L2214 300L2176 286L2160 268Z', 'M2262 206L2318 216L2330 262L2296 250L2278 232Z', 'M2386 168L2442 176L2462 224L2424 214L2404 196Z', 'M2516 130L2570 138L2596 188L2552 180L2534 158Z', 'M2640 108L2682 114L2712 154L2672 154L2656 134Z', 'M2800 80L2866 118L2916 114L3020 176V310L2934 252L2888 208L2844 174L2822 138Z', 'M2028 276L2082 282L2094 312L2058 306Z'];
/** A rock out of the snow, snow on its left side. */
const rock = (x: number, y: number, w: number) =>
  `<path d="M${x} ${y}l${n(w * 0.22)} ${n(-w * 0.44)}l${n(w * 0.2)} ${n(-w * 0.22)}l${n(w * 0.36)} ${n(w * 0.1)}l${n(w * 0.32)} ${n(w * 0.3)}l${n(w * 0.2)} ${n(w * 0.26)}Z" fill="#6f6aa8"/><path d="M${n(x + w * 0.78)} ${n(y - w * 0.56)}l${n(w * 0.32)} ${n(w * 0.3)}l${n(w * 0.2)} ${n(w * 0.26)}h${n(-w * 0.42)}Z" fill="#544f8c"/><path d="M${x} ${y}l${n(w * 0.22)} ${n(-w * 0.44)}l${n(w * 0.2)} ${n(-w * 0.22)}l${n(w * 0.36)} ${n(w * 0.1)}l${n(-w * 0.1)} ${n(w * 0.12)}l${n(-w * 0.16)} ${n(-w * 0.02)}l${n(-w * 0.08)} ${n(w * 0.16)}l${n(-w * 0.16)} ${n(w * 0.02)}Z" fill="#fff1ea"/>`;

/** The ground the road is on. */
export function ground() {
  const r = seeded(7);
  let s = `<defs>${grad('wg1', [[0, '#e3ecff'], [0.45, '#b9ccf4'], [1, '#7f9bdc']])}${grad('wg1b', [[0, '#f1f6ff'], [1, '#93add9']])}${grad('wgi', [[0, '#7fd0dd'], [0.3, '#3f93b8'], [1, '#173f77']])}${grad('wg3', [[0, '#ffe9dc'], [0.35, '#e7cfe6'], [0.75, '#a9a3dc'], [1, '#7f86cc']])}${grad('wg3s', [[0, '#a99ad6'], [1, '#6a6cb9']])}${grad('wgv', [[0, '#8379c4', 0.75], [0.55, '#8f88cf', 0.42], [1, '#9a96d8', 0]])}${grad('wga', [[0, '#5eead4', 0], [0.5, '#5eead4', 0.5], [1, '#5eead4', 0]], [0, 0, 1, 0])}${grad('wgf', [[0, '#ffffff'], [1, '#dfe9fb']])}${glow('wgl', '#ffc861')}${glow('wgw', '#ffb347', 1)}</defs>`;
  // --- The taiga.
  s += drift([[-20, 292], [140, 276], [330, 290], [540, 268], [760, 284], [930, 276], [1060, 300], [1090, 330]], 'url(#wg1)');
  for (const [x, y, h] of [[8, 300, 104], [38, 292, 82], [158, 286, 92], [184, 292, 66], [292, 292, 112], [318, 296, 78], [408, 286, 96], [512, 282, 118], [540, 286, 84], [632, 284, 100], [744, 290, 122], [772, 294, 86], [862, 290, 96], [962, 296, 104], [990, 300, 74]]) s += spruce(x + r() * 6, y, h, PINE.mid, r);
  s += larch(232, 288, 96, '#4a4468', r) + larch(586, 280, 104, '#4a4468', r) + larch(908, 288, 88, '#4a4468', r);
  // The herders' urts, lit from inside, and their reindeer.
  s += urts(676, 300, 62);
  s += animal('deer', 452, 300, 44, true) + animal('deer', 612, 296, 34);
  s += ger(78, 336, 86);
  s += drift([[-20, 366], [120, 372], [300, 356], [500, 370], [700, 354], [900, 366], [1010, 356], [1078, 344], [1104, 356], [1122, 390], [1150, 424]], 'url(#wg1b)');
  for (const [x, y, h] of [[262, 432, 104], [574, 436, 96], [846, 434, 104], [884, 438, 78]]) s += spruce(x, y, h, PINE.front, r);
  s += animal('fox', 404, 384, 30) + animal('deer', 722, 390, 58, true) + animal('deer', 664, 386, 42);
  // --- The ice.
  s += `<path d="M1040 318Q1070 300 1120 300H1900Q1950 302 1980 330L2010 ${H + 2}H1070Q1060 360 1040 318Z" fill="url(#wgi)"/>`;
  s += [[1160, 90], [1330, 130], [1540, 110], [1720, 140]].map(([x, w]) => `<path d="M${x} 300h${w}l34 ${H - 298}h${-w - 90}Z" fill="url(#wga)" opacity=".55"/>`).join('');
  s += cracks(r);
  s += sleigh(1386, 308);
  s += animal('rabbit', 1054, 382, 27, true) + hole(1652, 382) + shards(1236, 412, 1) + shards(1508, 416, 0.8) + shards(1800, 408, 1.15);
  s += drift([[1880, 424], [1912, 380], [1950, 334], [1990, 300], [2050, 282]], 'url(#wg3)');
  // --- The mountain.
  s += `<path d="${MOUNT}V${H + 2}H1900Z" fill="url(#wg3)"/>`;
  // Its sides in the shade, under each shoulder, and the big one behind the top.
  for (const f of SHADE) s += `<path d="${f}" fill="url(#wg3s)" opacity=".62"/>`;
  // Its folds: from each shoulder a side in the shade going down and out of sight, its edge broken.
  for (const [x, y, dx, w, h] of [[2028, 276, 20, 56, 92], [2140, 244, 34, 74, 128], [2262, 206, 40, 84, 156], [2386, 168, 44, 92, 176], [2516, 130, 46, 96, 210], [2640, 108, 44, 96, 226]]) {
    s += `<path d="M${x} ${y}L${n(x + dx * 0.5)} ${n(y + h * 0.26)}L${n(x + dx * 0.36)} ${n(y + h * 0.4)}L${n(x + dx * 1.15)} ${n(y + h * 0.62)}L${n(x + dx * 1.05)} ${n(y + h * 0.78)}L${n(x + dx * 2)} ${n(y + h)}L${n(x + dx * 2 + w)} ${n(y + h * 0.86)}L${n(x + dx + w)} ${n(y + h * 0.5)}L${n(x + w * 0.62)} ${n(y + h * 0.12)}Z" fill="url(#wgv)"/>`;
    s += `<path d="M${n(x - 6)} ${n(y + h * 0.34)}L${n(x - 30)} ${n(y + h * 0.7)}L${n(x - 18)} ${n(y + h * 0.74)}L${n(x - 44)} ${n(y + h * 1.06)}L${n(x + 4)} ${n(y + h * 0.8)}L${n(x + 2)} ${n(y + h * 0.58)}Z" fill="#fff8f2" opacity=".38"/>`;
  }
  s += [[2064, 366, 26], [2246, 352, 34], [2396, 396, 44], [2512, 306, 30], [2646, 286, 26], [2722, 380, 46], [2794, 300, 34], [2902, 340, 38], [2950, 262, 26]].map(([x, y, w]) => rock(x, y, w)).join('');
  for (const [x, y, h] of [[2008, 392, 62], [2036, 398, 44], [2216, 414, 54]]) s += spruce(x, y, h, {leaf: '#3c4a86', shade: '#2f3a73', snow: '#ffe9e2'}, r);
  s += ovoo(2070, 292) + animal('ram', 2258, 212, 30, true) + animal('goat', 2310, 218, 26, true);
  s += animal('camel', 2116, 400, 46, true) + animal('camel', 2164, 404, 38, true);
  s += animal('leopard', 2478, 352, 66) + tent(2602, 236, 0.92);
  s += `<g class="wr-eagle">${animal('eagle', 2392, 128, 54)}</g>`;
  s += flag(2856, 114);
  s += drift([[1890, 424], [2010, 404], [2160, 414], [2330, 398], [2520, 412], [2720, 400], [2880, 414], [3020, 398]], '#c9bfe6', H + 2, 'opacity=".8"');
  return s;
}

/** The nearest things, passing faster than the road: branches heavy with snow, drifts, and the clouds under the mountain. */
export function front() {
  const r = seeded(31);
  let s = `<defs>${grad('wn1', [[0, '#c5d5f5'], [1, '#6f8bcb']])}${grad('wn2', [[0, '#fff3ec', 0.95], [1, '#e6c9de', 0.55]])}</defs>`;
  s += drift([[-20, 404], [180, 396], [420, 412], [700, 398], [980, 410], [1240, 424]], 'url(#wn1)');
  for (const [x, h] of [[486, 128], [1096, 138]]) s += spruce(x, 452, h, PINE.front, r);
  // Clouds: rows of soft puffs along the bottom.
  for (const [y, k, a] of [[414, 1, 0.55], [426, 1.25, 0.85]])
    for (let x = 2560; x < 3740; ) {
      const w = (46 + r() * 60) * k;
      s += `<ellipse cx="${n(x)}" cy="${n(y + r() * 6)}" rx="${n(w)}" ry="${n(w * 0.4)}" fill="url(#wn2)" opacity="${a}"/>`;
      x += w * 0.95;
    }
  return s;
}

// ---- the things along the way ----
function ger(x: number, y: number, w: number) {
  const [h, k] = [w * 0.3, w / 2];
  const wall = y - h;
  let s = `<ellipse cx="${n(x)}" cy="${n(y + 1)}" rx="${n(w * 0.62)}" ry="5" fill="#8aa4dc" opacity=".55"/>`;
  s += `<g class="wr-smoke" fill="none" stroke="#dbe6ff" stroke-width="5" stroke-linecap="round" opacity=".5"><path d="M${n(x + 7)} ${n(wall - w * 0.34)}q-8 -12 2 -22t0 -24"/></g>`;
  s += `<path d="M${n(x + 4.5)} ${n(wall - w * 0.2)}v-14h5v16Z" fill="#40466b"/>`;
  s += `<path d="M${n(x - k)} ${n(y)}V${n(wall + 3)}Q${n(x - k)} ${n(wall)} ${n(x - k + 3)} ${n(wall - 1)}L${n(x - w * 0.11)} ${n(wall - w * 0.24)}h${n(w * 0.22)}L${n(x + k - 3)} ${n(wall - 1)}Q${n(x + k)} ${n(wall)} ${n(x + k)} ${n(wall + 3)}V${n(y)}Z" fill="url(#wgf)"/>`;
  s += `<path d="M${n(x + w * 0.11)} ${n(wall - w * 0.24)}L${n(x + k - 3)} ${n(wall - 1)}Q${n(x + k)} ${n(wall)} ${n(x + k)} ${n(wall + 3)}V${n(y)}h${n(-w * 0.2)}V${n(wall)}Z" fill="#b7c9ee" opacity=".7"/>`;
  // The bands, the crown and the door, lit from inside.
  s += `<path d="M${n(x - k)} ${n(wall + 4)}H${n(x + k)}" stroke="#d97706" stroke-width="3.4"/><path d="M${n(x - k)} ${n(wall + 4)}H${n(x + k)}" stroke="#fde68a" stroke-width="1" stroke-dasharray="3 3"/><path d="M${n(x - k)} ${n(y - 5)}H${n(x + k)}" stroke="#d97706" stroke-width="1.6" opacity=".7"/>`;
  s += `<path d="M${n(x - w * 0.12)} ${n(wall - w * 0.235)}q${n(w * 0.12)} ${n(-w * 0.07)} ${n(w * 0.24)} 0Z" fill="#c2410c"/>`;
  s += `<path d="M${n(x - 9)} ${n(y)}v${n(-h * 0.86)}h18v${n(h * 0.86)}Z" fill="#c2410c"/><path d="M${n(x - 6.5)} ${n(y)}v${n(-h * 0.76)}h13v${n(h * 0.76)}Z" fill="#fbbf24"/><path d="M${n(x)} ${n(y)}v${n(-h * 0.76)}" stroke="#c2410c" stroke-width="1.4"/>`;
  return s + circle(x, y - 6, 44, 'url(#wgl)', 'opacity=".55"');
}
function urts(x: number, y: number, h: number) {
  const w = h * 0.44;
  let s = `<ellipse cx="${x}" cy="${y + 1}" rx="${n(w * 1.2)}" ry="4" fill="#8aa4dc" opacity=".5"/>`;
  s += `<path d="M${n(x - 9)} ${n(y - h - 11)}L${n(x + 4)} ${n(y - h + 8)}M${n(x + 9)} ${n(y - h - 11)}L${n(x - 4)} ${n(y - h + 8)}M${x} ${n(y - h - 14)}V${n(y - h + 8)}" stroke="#4a3a50" stroke-width="2" stroke-linecap="round"/>`;
  s += `<path d="M${x} ${n(y - h)}L${n(x + w)} ${y}H${n(x - w)}Z" fill="#f2dcb8"/><path d="M${x} ${n(y - h)}L${n(x + w)} ${y}H${n(x + w * 0.34)}Z" fill="#c9a987"/>`;
  s += `<path d="M${x} ${n(y - h * 0.62)}L${n(x + w * 0.3)} ${y}H${n(x - w * 0.3)}Z" fill="#7c2d12"/><path d="M${x} ${n(y - h * 0.5)}L${n(x + w * 0.2)} ${y}H${n(x - w * 0.2)}Z" fill="#fbbf24"/>`;
  s += `<path d="M${n(x - w * 0.98)} ${y}L${n(x - 3)} ${n(y - h * 0.93)}L${n(x - w * 0.42)} ${n(y - h * 0.4)}L${n(x - w * 0.5)} ${n(y - h * 0.42)}L${n(x - w * 0.7)} ${n(y - h * 0.16)}Z" fill="#ffffff" opacity=".75"/>`;
  return s + circle(x, y - 8, 46, 'url(#wgl)', 'opacity=".6"');
}
function cracks(r: Rng) {
  let d = '';
  for (const [x, y] of [[1190, 306], [1300, 372], [1450, 304], [1560, 398], [1700, 304], [1830, 376], [1240, 402]] as P[]) {
    let [px, py] = [x, y];
    d += `M${at([px, py])}`;
    for (let i = 0; i < 6; i++) {
      const nx = px + 14 + r() * 26;
      const ny = py + (r() - (y > 350 ? 0.75 : 0.25)) * 26;
      d += `L${at([nx, ny])}`;
      if (i % 2) d += `l${n(8 + r() * 12)} ${n((r() - 0.5) * 26)}M${at([nx, ny])}`;
      [px, py] = [nx, ny];
    }
  }
  return `<path d="${d}" fill="none" stroke="#e6fbff" stroke-width="1.3" stroke-linejoin="round" opacity=".6"/>`;
}
/** A horse drawing a sleigh over the ice, as at the lake's winter feast. */
const sleigh = (x: number, y: number) =>
  `<g><ellipse cx="${x - 14}" cy="${y + 1}" rx="58" ry="4" fill="#0f3a66" opacity=".35"/>${animal('horse', x + 28, y, 46, true)}<path d="M${x + 12} ${y - 20}L${x - 30} ${y - 12}" stroke="#7c2d12" stroke-width="2"/><path d="M${x - 66} ${y - 2}H${x - 22}q8 0 8 -8" fill="none" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/><path d="M${x - 64} ${y - 6}L${x - 68} ${y - 26}q2 -6 8 -3l6 12h26q6 0 6 5t-6 6Z" fill="#dc2626"/><path d="M${x - 64} ${y - 6}l-1 -6h42q0 6 -5 6Z" fill="#991b1b"/><path d="M${x - 58} ${y - 22}q14 -8 24 5" fill="none" stroke="#fde68a" stroke-width="2"/></g>`;
/** A hole in the ice with a rod by it. */
const hole = (x: number, y: number) =>
  `<g><ellipse cx="${x}" cy="${y}" rx="17" ry="5.4" fill="#e6fbff"/><ellipse cx="${x}" cy="${y}" rx="13.5" ry="3.9" fill="#0b2a55"/><path d="M${x + 30} ${y + 2}Q${x + 26} ${y - 26} ${x + 2} ${y - 28}" fill="none" stroke="#7c2d12" stroke-width="2.4" stroke-linecap="round"/><path d="M${x + 2} ${y - 28}V${y}" stroke="#ffffff" stroke-width=".9"/>${animal('fish', x + 50, y + 5, 19)}</g>`;
/** Blocks of clear ice pushed up out of it. */
function shards(x: number, y: number, k: number) {
  const one = (dx: number, w: number, h: number, lean: number) => {
    const [l, rr, top] = [x + dx * k, x + (dx + w) * k, y - h * k];
    const t = l + (w * 0.42 + lean) * k;
    return `<path d="M${n(l)} ${n(y)}L${n(l + lean * 0.7 * k)} ${n(top + h * 0.3 * k)}L${n(t)} ${n(top)}L${n(t + w * 0.16 * k)} ${n(y)}Z" fill="#dffaff" opacity=".92"/><path d="M${n(t)} ${n(top)}L${n(rr + lean * 0.5 * k)} ${n(top + h * 0.38 * k)}L${n(rr)} ${n(y)}H${n(t + w * 0.16 * k)}Z" fill="#6fd3e6" opacity=".9"/><path d="M${n(t)} ${n(top)}L${n(t + w * 0.16 * k)} ${n(y)}" stroke="#ffffff" stroke-width="1"/>`;
  };
  return `<ellipse cx="${n(x + 26 * k)}" cy="${n(y + 1)}" rx="${n(48 * k)}" ry="${n(5 * k)}" fill="#0b2a55" opacity=".35"/>${one(-14, 24, 34, -5)}${one(34, 26, 28, 6)}${one(8, 30, 54, 2)}`;
}
/** A climbers' tent with its lamp on. */
const tent = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="1" rx="34" ry="4" fill="#6a6cb9" opacity=".5"/><path d="M-28 0Q-20 -30 2 -32Q24 -28 30 0Z" fill="#f97316"/><path d="M2 -32Q24 -28 30 0H12Q12 -18 2 -32Z" fill="#c2410c"/><path d="M-10 0Q-6 -20 2 -32Q8 -18 10 0Z" fill="#ffe08a"/><path d="M0 0V-26" stroke="#c2410c" stroke-width="1.4"/><path d="M-28 0l-9 3M30 0l9 3" stroke="#fff1ea" stroke-width="1"/></g>${circle(x, y - 12 * k, 46 * k, 'url(#wgl)', 'opacity=".5"')}`;
/** A cairn on the pass with blue silk on its poles. */
const ovoo = (x: number, y: number) =>
  `<g><path d="M${x} ${y - 20}V${y - 54}M${x - 5} ${y - 18}L${x - 15} ${y - 46}M${x + 5} ${y - 18}L${x + 15} ${y - 46}" stroke="#5b3a2e" stroke-width="2.2" stroke-linecap="round"/><g class="wr-silk" fill="none" stroke-linecap="round" stroke-width="4.6"><path d="M${x} ${y - 50}q10 -4 18 2t18 0" stroke="#38bdf8"/><path d="M${x + 14} ${y - 43}q8 -3 15 3t14 0" stroke="#0ea5e9"/><path d="M${x - 14} ${y - 43}q10 6 18 2t16 4" stroke="#7dd3fc"/></g><path d="M${x - 30} ${y}Q${x - 18} ${y - 14} ${x - 10} ${y - 22}Q${x} ${y - 28} ${x + 10} ${y - 21}Q${x + 20} ${y - 12} ${x + 30} ${y}Z" fill="#7b74ad"/><path d="M${x - 22} ${y - 10}Q${x - 10} ${y - 24} ${x} ${y - 25}Q${x + 8} ${y - 25} ${x + 14} ${y - 17}Q${x + 2} ${y - 20} ${x - 4} ${y - 14}T${x - 22} ${y - 10}Z" fill="#ffffff"/>${[[-18, -5, 6], [-6, -6, 7], [8, -6, 7], [19, -4, 5]].map(([dx, dy, q]) => `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${q}" ry="${q * 0.62}" fill="#a29bcb"/>`).join('')}</g>`;
/** The flag at the top, with the site's sign. */
const flag = (x: number, y: number) =>
  `<g><path d="M${x} ${y + 4}V${y - 48}" stroke="#4a3a50" stroke-width="2.6" stroke-linecap="round"/><g class="wr-silk"><path d="M${x + 1} ${y - 47}q12 -6 22 0t18 0v24q-8 6 -18 0t-22 0Z" fill="#4f6bff"/><path d="M${x + 11} ${y - 33}l3 -1.4l3.6 6l5 -12h9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x + 33}" cy="${y - 33}" r="2.2" fill="#ffbf2e"/></g></g>`;

/** A lantern on the road between two levels: lit once the student has come by. */
export function lantern(i: number, lit: boolean) {
  const [, , , , x, y] = cut(i, 0.5);
  const top = y - 22;
  return `<g>${lit ? circle(x, top + 1, 30, 'url(#wgw)', 'opacity=".75"') + `<ellipse cx="${x}" cy="${n(y + 3)}" rx="20" ry="6" fill="#ffc861" opacity=".4"/>` : ''}<path d="M${x} ${n(y + 2)}V${n(top + 6)}" stroke="${i > 15 ? '#4c4478' : '#33406f'}" stroke-width="2" stroke-linecap="round"/><path d="M${n(x - 4)} ${n(top - 3)}h8l1.4 8h-10.8Z" fill="${lit ? '#ffd873' : '#6b7fb8'}" stroke="${lit ? '#b45309' : '#33406f'}" stroke-width="1"/><path d="M${n(x - 5)} ${n(top - 3)}L${x} ${n(top - 8)}L${n(x + 5)} ${n(top - 3)}Z" fill="${lit ? '#fff7e0' : '#dbe6ff'}"/></g>`;
}
