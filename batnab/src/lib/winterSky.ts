// The pencils of the season's drawings (SVG text, nothing to download), and what is far off in them: the stars, the moon, the
// northern lights, the mountains. Apart from the road's own scene (lib/winterScene), so that the sled's hills
// (games/SledScene) can have a sky without the whole of it.
import {seeded, type Rng} from './rand';

/** The road's layer: every place on it is in these units. */
export const W = 3000;
export const H = 420;

export type P = readonly [number, number];
export const n = (v: number) => +v.toFixed(1);
export const at = ([x, y]: P) => `${n(x)} ${n(y)}`;
export const poly = (pts: P[], fill: string, more = '') => `<path d="M${pts.map(at).join('L')}Z" fill="${fill}" ${more}/>`;
export const grad = (id: string, stops: [number, string, number?][], [x1, y1, x2, y2] = [0, 0, 0, 1]) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
export const glow = (id: string, color: string, a = 0.9) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset=".35" stop-color="${color}" stop-opacity="${a * 0.35}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
export const circle = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${more}/>`;
export const mix = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// ---- trees, peaks, snow ----
interface Pine {
  leaf: string;
  shade: string;
  snow: string;
}
export const PINE: Record<'back' | 'mid' | 'front', Pine> = {
  back: {leaf: '#24407f', shade: '#1d3570', snow: '#a9bfec'},
  mid: {leaf: '#1b3a6e', shade: '#142c5a', snow: '#cfdefa'},
  front: {leaf: '#1c4a63', shade: '#12344d', snow: '#f1f6ff'},
};
/** A spruce with its foot at x, y: four skirts of branches, each with snow on it and its right side in the shade. */
export function spruce(x: number, y: number, h: number, c: Pine, r: Rng) {
  const w = h * (0.2 + r() * 0.035);
  const lean = (r() - 0.5) * h * 0.03;
  let out = `<path d="M${n(x - h * 0.018)} ${n(y)}h${n(h * 0.036)}l${n(-h * 0.008)} ${n(-h * 0.14)}h${n(-h * 0.02)}Z" fill="#3b2a3f"/>`;
  const tiers = [
    [0.42, 0.1, 1],
    [0.62, 0.32, 0.8],
    [0.8, 0.53, 0.58],
    [1, 0.73, 0.36],
  ];
  for (const [top, foot, k] of tiers) {
    const [ty, fy, hw] = [y - h * top, y - h * foot, w * k];
    const tx = x + lean * top;
    const sag = h * 0.035;
    out += `<path d="M${n(tx)} ${n(ty)}L${n(x + hw)} ${n(fy)}Q${n(x + hw * 0.5)} ${n(fy + sag * 1.5)} ${n(x)} ${n(fy + sag)}Q${n(x - hw * 0.5)} ${n(fy + sag * 1.5)} ${n(x - hw)} ${n(fy)}Z" fill="${c.leaf}"/>`;
    out += `<path d="M${n(tx)} ${n(ty)}L${n(x + hw)} ${n(fy)}Q${n(x + hw * 0.5)} ${n(fy + sag * 1.5)} ${n(x + hw * 0.12)} ${n(fy + sag)}Z" fill="${c.shade}"/>`;
    // The snow lies on the left side, and drips at its lower edge.
    const [sx, sy] = [x - hw * 0.94, fy - h * 0.006];
    out += `<path d="M${n(tx)} ${n(ty)}L${n(sx)} ${n(sy)}Q${n(x - hw * 0.62)} ${n(sy + h * 0.008)} ${n(x - hw * 0.56)} ${n(sy - h * 0.05)}Q${n(x - hw * 0.34)} ${n(sy)} ${n(x - hw * 0.22)} ${n(sy - h * 0.07)}Q${n(x - hw * 0.04)} ${n(sy - h * 0.04)} ${n(tx + hw * 0.16)} ${n(ty + (fy - ty) * 0.3)}Z" fill="${c.snow}"/>`;
  }
  return out;
}
interface Rock {
  lit: string;
  shade: string;
  snow: string;
  snowShade: string;
}
/** A peak: its left side in the light, its right in the shade, snow down to `cap` of its height with a torn edge. */
function peak(x: number, y: number, base: number, wl: number, wr: number, c: Rock, cap: number, r: Rng) {
  const h = base - y;
  const spine: P[] = [[x, y], ...[0.22, 0.42, 0.64, 0.84].map((t, i): P => [x + (i % 2 ? -1 : 1) * wr * (0.06 + r() * 0.1) + wr * 0.05, y + h * t]), [x + wr * 0.1, base]];
  const left: P[] = [[x, y], ...[0.3, 0.55, 0.78].map((t): P => [x - wl * t + (r() - 0.5) * wl * 0.1, y + h * t * (0.9 + r() * 0.16)]), [x - wl, base]];
  const right: P[] = [[x, y], ...[0.28, 0.52, 0.76].map((t): P => [x + wr * t + (r() - 0.5) * wr * 0.1, y + h * t * (0.9 + r() * 0.16)]), [x + wr, base]];
  const along = (line: P[], t: number): P => {
    const goal = y + h * t;
    for (let i = 1; i < line.length; i++) if (line[i][1] >= goal) {
      const [a, b] = [line[i - 1], line[i]];
      return mix([...a], [...b], (goal - a[1]) / (b[1] - a[1] || 1)) as unknown as P;
    }
    return line[line.length - 1];
  };
  const torn = (a: P, b: P, k: number): P[] => Array.from({length: k}, (_, i): P => {
    const t = (i + 1) / (k + 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (i % 2 ? -1 : 1) * h * (0.035 + r() * 0.05)];
  });
  const snow = (line: P[]) => {
    const [s, e] = [along(line, cap * (0.85 + r() * 0.3)), along(spine, cap)];
    return [...line.filter(([, py]) => py < s[1]), s, ...torn(s, e, 5), e, ...spine.filter(([, py]) => py < e[1]).reverse()];
  };
  return poly([...left, ...[...spine].reverse()], c.lit) + poly([...right, ...[...spine].reverse()], c.shade) + poly(snow(left), c.snow) + poly(snow(right), c.snowShade);
}
/** A line of far forest: a wavy top with the trees' tips on it. */
export function woods(x0: number, x1: number, y: (x: number) => number, tip: number, fill: string, r: Rng, foot = H) {
  let d = `M${n(x0)} ${foot}L${n(x0)} ${n(y(x0))}`;
  for (let x = x0; x < x1; ) {
    const step = tip * (0.34 + r() * 0.3);
    d += `L${n(x + step / 2)} ${n(y(x) - tip * (0.55 + r() * 0.75))}L${n(x + step)} ${n(y(x + step))}`;
    x += step;
  }
  return `<path d="${d}V${foot}Z" fill="${fill}"/>`;
}
/** Snow rolling from x0 to x1: its top a soft line through the points given. */
export function drift(pts: P[], fill: string, foot = H + 2, more = '') {
  let d = `M${at([pts[0][0], foot])}L${at(pts[0])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const m = (a[0] + b[0]) / 2;
    d += `C${n(m)} ${n(a[1])} ${n(m)} ${n(b[1])} ${at(b)}`;
  }
  return `<path d="${d}V${foot}Z" fill="${fill}" ${more}/>`;
}

// ---- what is far off ----
/** The stars, in a sky of 1200×260. */
export function stars() {
  const r = seeded(5);
  return Array.from({length: 74}, () => circle(r() * 1200, 6 + r() ** 1.4 * 230, 0.6 + r() ** 3 * 1.5, '#fff', `opacity="${n(0.45 + r() * 0.5)}"`)).join('');
}
/** A curtain of northern lights, 720×230: rays of different heights along a wave, soft at the edges. Two of them, moving
 * against each other (winter.css), make it live. */
export function aurora(k: 0 | 1) {
  const [low, high] = k ? ['#34d399', '#22d3ee'] : ['#5eead4', '#a78bfa'];
  let s = `<defs>${grad(`wa${k}`, [[0, low, 0], [0.06, low, 0.95], [0.4, low, 0.42], [1, high, 0]], [0, 1, 0, 0])}<filter id="wb${k}" x="-5%" width="110%"><feGaussianBlur stdDeviation="5 2"/></filter></defs><g filter="url(#wb${k})">`;
  for (let i = 0; i < 52; i++) {
    const x = 20 + i * 13;
    const edge = Math.min(1, Math.min(i, 51 - i) / 9);
    const y = 168 + 24 * Math.sin(i / 6 + k * 2) + 7 * Math.sin(i / 2.3) - k * 46;
    const h = (66 + 34 * Math.sin(i / 4 + k * 3) + 20 * Math.sin(i * 1.7)) * (0.35 + 0.65 * edge);
    s += `<rect x="${n(x)}" y="${n(y - h)}" width="15" height="${n(h)}" fill="url(#wa${k})" opacity="${n(0.25 + 0.75 * edge)}"/>`;
  }
  return `${s}</g>`;
}
/** The moon, in a box of 148: so far off that it stays where it is as the road goes by (winter.css). */
export const moon = () =>
  `<defs>${glow('wfo', '#dbe6ff', 0.75)}</defs>${circle(74, 74, 74, 'url(#wfo)')}${circle(74, 74, 19, '#fdfaf0')}${circle(68, 69, 3.6, '#e3dcc8')}${circle(80, 80, 2.6, '#e3dcc8')}${circle(77, 66, 1.8, '#e3dcc8')}`;
/** The mountains behind everything: the taiga's ridges, the ranges over the lake, the Altai with the sun
 * coming up behind it. */
export function far() {
  const r = seeded(11);
  let s = `<defs>${glow('wfs', '#fff0c2')}${grad('wf1', [[0, '#5f78c4'], [1, '#3d549f']])}${grad('wf2', [[0, '#3f5cae'], [1, '#2a4287']])}${grad('wfm', [[0, '#c4d6fb', 0], [1, '#c4d6fb', 0.5]])}${grad('wfd', [[0, '#ffd9c4', 0], [1, '#ffd9c4', 0.75]])}</defs>`;
  s += circle(1452, 122, 260, 'url(#wfs)') + circle(1452, 114, 30, '#fff8e1');
  s += drift([[-20, 236], [90, 196], [210, 226], [330, 186], [470, 226], [600, 262], [700, 330]], 'url(#wf1)');
  s += woods(-20, 640, (x) => 262 - 18 * Math.sin(x / 74) - 8 * Math.sin(x / 31) + (x > 520 ? (x - 520) * 0.5 : 0), 13, 'url(#wf2)', r);
  // The lake's mountains.
  const lake: Rock = {lit: '#23518a', shade: '#173a6c', snow: '#a5cdea', snowShade: '#5f8fc0'};
  for (const [x, y, wl, wr, cap] of [[545, 196, 92, 90, 0.5], [975, 190, 90, 96, 0.5], [640, 158, 110, 106, 0.55], [890, 164, 108, 96, 0.52], [765, 128, 128, 122, 0.55], [700, 214, 84, 90, 0.4], [835, 208, 92, 96, 0.42]]) s += peak(x, y, 300, wl, wr, lake, cap, r);
  s += '<rect x="-20" y="232" width="1160" height="190" fill="url(#wfm)"/>';
  // The Altai.
  const altai: Rock = {lit: '#a26f98', shade: '#5b4a8b', snow: '#ffd9c6', snowShade: '#9c86c0'};
  for (const [x, y, wl, wr, cap] of [[1060, 176, 96, 104, 0.55], [1165, 142, 118, 112, 0.6], [1470, 150, 130, 110, 0.6], [1290, 104, 146, 140, 0.62], [1395, 172, 98, 96, 0.55], [1215, 196, 90, 92, 0.5]]) s += peak(x, y, 320, wl, wr, altai, cap, r);
  // (Its own warmer haze, from its first slope on.)
  s += '<path d="M1026 230L962 326V420H1520V230Z" fill="url(#wfd)"/>';
  return s;
}
