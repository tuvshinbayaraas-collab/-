// A banner across the top of the student's profile (users/{uid}/banner; people/{uid}/banner for others, lib/people),
// behind their picture. Like the frames (lib/frames): the plain ones anyone may take, the special ones open with a badge
// (lib/stats), a medal (a test's or a game's) or being a class leader; the rules check the medal and the class leader.
// An id that starts with «c» is the student's own: two colours under a pattern (lib/own).
import {pairBanner} from './own';

export interface Banner {
  id: string;
  name: string;
  /** The CSS background (gradients and drawn patterns only: nothing to download). */
  bg: string;
  /** How it moves, where motion is welcome (index.css): its first layer drifts or shines, or the whole glows. */
  fx?: 'drift' | 'shine' | 'glow';
  /** What opens it: a badge's id (lib/stats), a step of a season (lib/ayan; `season`: only then), or being a class leader. */
  earn?: {badge?: string; lead?: true; season?: true; hint: string};
}

/** A small SVG as a CSS image. */
const svg = (body: string, w: number, h: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;

const SYMBOLS = svg(
  `<g fill='rgba(255,255,255,0.16)' font-family='serif' font-size='20'><text x='6' y='26'>π</text><text x='52' y='18' font-size='16'>√x</text><text x='96' y='34'>∑</text><text x='20' y='66' font-size='15'>x²</text><text x='70' y='62'>∞</text><text x='108' y='72' font-size='15'>∫</text><text x='136' y='30' font-size='15'>Δ</text></g>`,
  160,
  84,
);
const STARS = svg(
  `<g fill='white'><circle cx='12' cy='14' r='1.1' opacity='.9'/><circle cx='58' cy='32' r='.8' opacity='.6'/><circle cx='96' cy='10' r='1.3' opacity='.85'/><circle cx='130' cy='44' r='.9' opacity='.7'/><circle cx='34' cy='58' r='.7' opacity='.5'/><circle cx='80' cy='70' r='1.2' opacity='.8'/><circle cx='150' cy='18' r='.7' opacity='.55'/></g>`,
  160,
  80,
);
/** A drawn scene along the bottom, stretched to the banner's width. */
const scene = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 100' preserveAspectRatio='xMidYMax slice'>${body}</svg>`)}") bottom / 100% 100% no-repeat`;
const MOUNTAINS = scene(`<path d='M0 100 L0 70 L60 38 L110 66 L170 22 L240 68 L290 44 L350 72 L400 50 L400 100Z' fill='rgba(15,23,42,0.45)'/><path d='M0 100 L0 84 L80 60 L150 82 L230 56 L320 84 L400 66 L400 100Z' fill='rgba(15,23,42,0.5)'/><circle cx='320' cy='22' r='9' fill='rgba(255,255,255,0.75)'/>`);
const WAVES = scene(`<path d='M0 62 Q25 50 50 62 T100 62 T150 62 T200 62 T250 62 T300 62 T350 62 T400 62 V100 H0Z' fill='rgba(255,255,255,0.14)'/><path d='M0 76 Q25 66 50 76 T100 76 T150 76 T200 76 T250 76 T300 76 T350 76 T400 76 V100 H0Z' fill='rgba(255,255,255,0.16)'/><path d='M0 90 Q25 82 50 90 T100 90 T150 90 T200 90 T250 90 T300 90 T350 90 T400 90 V100 H0Z' fill='rgba(255,255,255,0.18)'/>`);
const tree = (x: number, h: number) => `<path d='M${x} ${100 - h} L${x + h * 0.32} 100 L${x - h * 0.32} 100Z'/>`;
const TREES = scene(`<g fill='rgba(6,40,30,0.55)'>${[20, 55, 95, 140, 180, 225, 262, 300, 345, 385].map((x, i) => tree(x, 34 + ((i * 17) % 26))).join('')}</g><g fill='rgba(6,40,30,0.75)'>${[38, 118, 205, 280, 365].map((x, i) => tree(x, 22 + ((i * 11) % 14))).join('')}</g>`);
const SUN = scene(`<circle cx='200' cy='78' r='34' fill='rgba(255,236,170,0.85)'/><path d='M0 100 L0 80 Q100 62 200 80 T400 78 L400 100Z' fill='rgba(80,20,50,0.55)'/>`);
const MOON = scene(`<circle cx='318' cy='30' r='15' fill='rgba(254,249,195,0.9)'/><circle cx='311' cy='26' r='13' fill='rgb(22,24,60)'/><g fill='white'><circle cx='40' cy='20' r='1.6' opacity='.8'/><circle cx='110' cy='44' r='1.2' opacity='.6'/><circle cx='180' cy='16' r='1.5' opacity='.7'/><circle cx='250' cy='52' r='1.1' opacity='.5'/><circle cx='372' cy='62' r='1.3' opacity='.6'/></g>`);
const EMBERS = svg(`<g fill='rgba(253,224,71,0.8)'><circle cx='14' cy='60' r='1.6'/><circle cx='52' cy='24' r='1.1'/><circle cx='88' cy='70' r='1.3'/><circle cx='126' cy='36' r='1'/><circle cx='150' cy='66' r='1.5'/></g>`, 160, 80);

const SNOW = svg(`<g fill='white'><circle cx='16' cy='12' r='1.6' opacity='.9'/><circle cx='54' cy='40' r='1.1' opacity='.7'/><circle cx='92' cy='18' r='1.4' opacity='.8'/><circle cx='128' cy='54' r='1.7' opacity='.85'/><circle cx='36' cy='66' r='1' opacity='.6'/><circle cx='150' cy='26' r='1' opacity='.6'/><circle cx='78' cy='72' r='1.3' opacity='.75'/></g>`, 160, 80);
// A moonlit winter night: far peaks, snowy hills, spruces and a ger with its light on.
const spruce = (x: number, y: number, h: number) =>
  `<path d='M${x} ${y - h} l${h * 0.3} ${h} h${-h * 0.6}Z' fill='#17306b'/><path d='M${x} ${y - h} l${h * 0.14} ${h * 0.46} l${-h * 0.09} ${-h * 0.08} l${-h * 0.05} ${h * 0.12} l${-h * 0.05} ${-h * 0.12} l${-h * 0.09} ${h * 0.08}Z' fill='#e0ecff'/>`;
const WINTER = scene(
  `<circle cx='316' cy='22' r='11' fill='#f8fafc' opacity='.95'/><circle cx='316' cy='22' r='19' fill='#f8fafc' opacity='.12'/>` +
    `<path d='M0 78 L46 40 L78 62 L128 24 L176 60 L214 38 L262 66 L306 42 L352 70 L400 48 V100 H0Z' fill='#2f4c91'/><path d='M46 40 l11 8 l-7 2 l-6 -3 l-9 3Z M128 24 l15 11 l-8 2 l-7 -4 l-8 5 l-6 -3Z M214 38 l11 7 l-8 2 l-9 -1Z M306 42 l10 8 l-8 1 l-10 0Z' fill='#e8f1ff'/>` +
    `<path d='M0 88 Q70 66 150 82 T300 80 T400 74 V100 H0Z' fill='#9db9e6'/><path d='M0 96 Q110 80 220 92 T400 86 V100 H0Z' fill='#e6effc'/>` +
    spruce(26, 90, 26) + spruce(44, 92, 18) + spruce(352, 88, 28) + spruce(374, 90, 20) + spruce(336, 90, 15) +
    `<path d='M250 90 q0 -5 3 -6 q9 -6 18 0 q3 1 3 6Z' fill='#f8fafc'/><path d='M250.6 86.4 H273.4' stroke='#f59e0b' stroke-width='1.1'/><rect x='259.6' y='85' width='5' height='5' fill='#fbbf24'/>`,
);

const GRID = 'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0 1px, transparent 1px 18px), repeating-linear-gradient(90deg, rgba(255,255,255,0.08) 0 1px, transparent 1px 18px)';
const STRIPES = 'repeating-linear-gradient(135deg, rgba(255,255,255,0.07) 0 10px, transparent 10px 20px)';

export const BANNERS: Banner[] = [
  {id: 'dusk', name: 'Dusk', bg: `${MOUNTAINS}, linear-gradient(135deg, #1e3a8a, #7c3aed)`},
  {id: 'sea', name: 'Ocean', bg: `${WAVES}, linear-gradient(135deg, #0e7490, #1d4ed8)`},
  {id: 'forest', name: 'Forest', bg: `${TREES}, linear-gradient(135deg, #065f46, #65a30d)`},
  {id: 'sunset', name: 'Sunset', bg: `${SUN}, linear-gradient(180deg, #be185d, #f59e0b)`},
  {id: 'night', name: 'Night', bg: `${MOON}, linear-gradient(135deg, #0b1023, #312e81)`},
  {id: 'notebook', name: 'Notebook', bg: `${GRID}, linear-gradient(135deg, #1e293b, #334155)`},
  {id: 'flame', name: 'Flame', fx: 'drift', bg: `${EMBERS}, radial-gradient(circle at 80% 120%, #facc15 0, transparent 45%), linear-gradient(135deg, #7f1d1d, #ea580c)`, earn: {badge: 'streak7', hint: '7 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'formulas', name: 'Formula', fx: 'drift', bg: `${SYMBOLS}, linear-gradient(135deg, #312e81, #0f766e)`, earn: {badge: 'perfect', hint: 'Тестэд бүх бодлогыг зөв бодох'}},
  {id: 'aurora', name: 'Aurora', fx: 'glow', bg: 'radial-gradient(ellipse at 20% 0%, #22d3ee 0, transparent 55%), radial-gradient(ellipse at 80% 100%, #a855f7 0, transparent 60%), linear-gradient(135deg, #064e3b, #1e1b4b)', earn: {badge: 'topics5', hint: '5 сэдвийг бүрэн бодох'}},
  {id: 'gold', name: 'Gold', fx: 'shine', bg: 'linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.4) 50%, transparent 60%) 160% 0 / 220% 100% no-repeat, linear-gradient(135deg, #92400e, #f59e0b, #fde68a)', earn: {badge: 'medal', hint: 'Тест эсвэл тоглоомоос медаль авах'}},
  {id: 'stars', name: 'Starlight', fx: 'drift', bg: `${STARS}, radial-gradient(ellipse at 70% 30%, #4c1d95 0, transparent 60%), linear-gradient(135deg, #020617, #1e1b4b)`, earn: {badge: 'streak30', hint: '30 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'winter', name: 'Winter Night', fx: 'drift', bg: `${SNOW}, ${WINTER}, linear-gradient(180deg, #0a1330, #1d3a7c 62%, #5b7fc0)`, earn: {badge: 'w26s3', season: true, hint: 'Winter Pass-д 75 оноо цуглуулах'}},
  {id: 'lead', name: 'Ангийн дарга', bg: `${STRIPES}, linear-gradient(135deg, #134e4a, #0d9488)`, earn: {lead: true, hint: 'Ангийн дарга болоход'}},
];

/** A CSS background's layers, split at the commas between them (not those inside a gradient or a picture). */
function layersOf(bg: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let i = 0; i < bg.length; i++) {
    const c = bg[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      out.push(bg.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(bg.slice(from).trim());
  return out;
}

/**
 * A moving banner as two parts: what stays (`base`) and the first layer, which moves on a layer of its own (`moving`,
 * the picture alone): sliding it costs the phone nothing, where moving it inside the background repaints the banner
 * every frame (index.css).
 */
export function bannerParts(b: Banner): {base: string; moving?: string} {
  if (b.fx !== 'drift' && b.fx !== 'shine') return {base: b.bg};
  const [first, ...rest] = layersOf(b.bg);
  // The picture without its place and size («linear-gradient(…) 160% 0 / 220% 100% no-repeat»).
  let depth = 0;
  let end = first.length;
  for (let i = 0; i < first.length; i++) {
    if (first[i] === '(') depth++;
    else if (first[i] === ')' && --depth === 0) {
      end = i + 1;
      break;
    }
  }
  return {base: rest.join(', '), moving: first.slice(0, end)};
}

export const bannerOf = (id: string | null | undefined): Banner | null => (id ? (BANNERS.find((b) => b.id === id) ?? pairBanner(id)) : null);

/** The banner without one picked: a quiet one (its colours from the look, index.css). */
export const NO_BANNER = 'var(--banner-none)';

/** A soft banner for a profile with none picked: two hues from the name, with faint squared paper over it. */
export function ownBanner(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return `${GRID}, linear-gradient(135deg, hsl(${hue} 55% 34%), hsl(${(hue + 50) % 360} 60% 24%))`;
}
