// How the banners (lib/banners) are drawn: CSS backgrounds of gradients and small drawings, nothing to download.
import {BANNERS, type Banner} from './banners';
import {pairBanner} from './ownBanner';

/** A banner with its CSS background. */
export interface DrawnBanner extends Banner {
  bg: string;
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
// The winter season's (lib/ayan), drawn to the banner's own shape (17:6).
const wide = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 340 120' preserveAspectRatio='xMidYMax slice'>${body}</svg>`)}") bottom / 100% 100% no-repeat`;
/** A spruce with snow on three skirts of branches. */
const fir = (x: number, y: number, h: number, leaf: string, snow: string) =>
  [[0.4, 0.08, 1], [0.7, 0.34, 0.74], [1, 0.6, 0.46]].map(([t, f, k]) => {
    const [a, b, w] = [y - h * t, y - h * f, h * 0.27 * k];
    return `<path d='M${x} ${a.toFixed(1)}l${w.toFixed(1)} ${(b - a).toFixed(1)}h${(-2 * w).toFixed(1)}Z' fill='${leaf}'/><path d='M${x} ${a.toFixed(1)}l${(-w * 0.95).toFixed(1)} ${((b - a) * 0.95).toFixed(1)}l${(w * 0.5).toFixed(1)} ${(-(b - a) * 0.2).toFixed(1)}l${(w * 0.3).toFixed(1)} ${((b - a) * 0.14).toFixed(1)}l${(w * 0.3).toFixed(1)} ${(-(b - a) * 0.5).toFixed(1)}Z' fill='${snow}'/>`;
  }).join('');
const glow = (id: string, c: string) => `<radialGradient id='${id}'><stop offset='0' stop-color='${c}' stop-opacity='.9'/><stop offset='.4' stop-color='${c}' stop-opacity='.35'/><stop offset='1' stop-color='${c}' stop-opacity='0'/></radialGradient>`;
/** A moonlit night: a ger with its light on under the mountains, smoke going straight up. */
const WINTER = wide(
  `<defs>${glow('g', '#ffc861')}${glow('m', '#dbeafe')}<linearGradient id='s' x2='0' y2='1'><stop offset='0' stop-color='#dbe7ff'/><stop offset='1' stop-color='#86a5e4'/></linearGradient><linearGradient id='h' x2='0' y2='1'><stop offset='0' stop-color='#4c6bb8'/><stop offset='1' stop-color='#2b4488'/></linearGradient></defs>` +
    `<circle cx='92' cy='30' r='46' fill='url(#m)' opacity='.6'/><circle cx='92' cy='30' r='12' fill='#f8fafc'/><circle cx='88' cy='27' r='2.4' fill='#d7e0f0'/><circle cx='96' cy='34' r='1.7' fill='#d7e0f0'/>` +
    `<path d='M0 86L28 62L52 74L98 42L134 74L172 50L214 80L252 54L292 80L340 56V120H0Z' fill='url(#h)'/>` +
    `<path d='M98 42L134 74L172 90H108L100 70L108 58Z M172 50L214 80V92H180L172 74L178 62Z M252 54L292 80V92H262L250 76L258 66Z M28 62L52 74L60 90H34L26 76Z' fill='#223a7a' opacity='.8'/>` +
    `<path d='M98 42l-20 14l8 -1l5 6l7 -5l7 6l4 -4l9 -1Z M172 50l-14 9l7 0l5 5l6 -4l6 2l5 -3Z M252 54l-13 9l6 0l5 4l6 -4l7 1l3 -2Z M28 62l-10 8l6 0l4 3l5 -3l6 -2Z' fill='#eaf2ff'/>` +
    `<path d='M0 92Q54 76 122 88T244 84T340 82V120H0Z' fill='url(#s)'/>` +
    [[12, 98, 46], [36, 96, 32], [310, 96, 52], [330, 98, 36], [288, 94, 28], [66, 95, 22]].map(([x, y, h]) => fir(x, y, h, '#17386b', '#eef4ff')).join('') +
    `<circle cx='226' cy='94' r='40' fill='url(#g)'/><path d='M236 62q-5 -7 1 -13t0 -14t2 -12' fill='none' stroke='#dbeafe' stroke-width='3' stroke-linecap='round' opacity='.55'/><path d='M234.5 72v-9h3.2v11Z' fill='#40466b'/>` +
    `<path d='M202 100V85.5q0 -2 2 -2.6L221.5 73h9L248 82.9q2 .6 2 2.6V100Z' fill='#fbfdff'/><path d='M230.5 73L248 82.9q2 .6 2 2.6V100h-10V85Z' fill='#b9caee'/><path d='M202 86.2h48' stroke='#f59e0b' stroke-width='2.2'/><path d='M202 97h48' stroke='#f59e0b' stroke-width='1' opacity='.7'/><path d='M220.5 73.4q5.5 -3.4 11 0Z' fill='#c2410c'/><path d='M221 100V88.5h10V100Z' fill='#c2410c'/><path d='M222.8 100V90h6.4v10Z' fill='#ffd166'/>` +
    `<path d='M0 110Q84 98 178 106T340 102V120H0Z' fill='#f4f8ff'/><path d='M226 101q-4 8 -18 19h26q2 -9 -1 -19Z' fill='#c4d5f6' opacity='.8'/>`,
);
/** Dusk in the taiga: rows of snowy spruces, a herders' tent lit from inside, and two reindeer. */
const TAIGA = wide(
  `<defs>${glow('g', '#ffc861')}<linearGradient id='s' x2='0' y2='1'><stop offset='0' stop-color='#dfe8ff'/><stop offset='1' stop-color='#8ea8e6'/></linearGradient></defs>` +
    `<circle cx='262' cy='26' r='9' fill='#fff7e0'/><circle cx='262' cy='26' r='22' fill='#fff7e0' opacity='.14'/>` +
    `<path d='M0 74Q40 52 88 66T180 58T270 64T340 52V120H0Z' fill='#6a76c4'/>` +
    [6, 22, 36, 54, 70, 84, 102, 117, 133, 150, 166, 181, 198, 213, 230, 246, 262, 279, 295, 312, 328].map((x, i) => fir(x, 84 + ((i * 7) % 5), 24 + ((i * 11) % 16), '#33408e', '#a9b8f0')).join('') +
    `<path d='M0 90Q60 76 130 86T250 82T340 84V120H0Z' fill='url(#s)'/>` +
    [[14, 100, 52], [40, 96, 36], [104, 94, 44], [128, 96, 30], [318, 98, 54], [294, 94, 36]].map(([x, y, h]) => fir(x, y, h, '#1c4468', '#f1f6ff')).join('') +
    `<circle cx='212' cy='92' r='34' fill='url(#g)'/><path d='M205 58l5 8M219 58l-5 8M212 55v10' stroke='#4a3a50' stroke-width='1.4'/><path d='M212 64l15 32h-30Z' fill='#f2dcb8'/><path d='M212 64l15 32h-9Z' fill='#c9a987'/><path d='M212 78l6 18h-12Z' fill='#b45309'/><path d='M212 82l3.6 14h-7.2Z' fill='#ffd166'/>` +
    [[252, 103, 1], [272, 101, 0.78]].map(([x, y, k]) => `<g transform='translate(${x} ${y}) scale(${k})' fill='none' stroke='#6b4a3a' stroke-linecap='round'><path d='M-7 -9.5h12' stroke-width='6'/><path d='M-9 -8v8M-5 -8v8M4 -8v8M7.5 -8v8' stroke-width='1.7'/><path d='M6 -10l4 -7' stroke-width='3.4'/><path d='M10 -17.5l4 1.6' stroke-width='3'/><path d='M10 -19q-4 -4 -2 -10M8.2 -24l-4 -2.5M11.5 -19q0 -5 4 -8M13.5 -24l-1 -4' stroke-width='1.2'/><path d='M-10 -10l-1.5 2' stroke='#f3dcb8' stroke-width='2'/></g>`).join('') +
    `<path d='M0 108Q80 98 170 106T340 102V120H0Z' fill='#f1f5ff' opacity='.85'/>`,
);
/** The lake by night: the northern lights over the mountains and in the clear ice, a horse and sleigh on it. */
const LAKE = wide(
  `<defs>${[['a', '#5eead4', '#a78bfa'], ['b', '#34d399', '#22d3ee']].map(([id, c, d]) => `<linearGradient id='${id}' x2='0' y1='1' y2='0'><stop offset='0' stop-color='${c}' stop-opacity='.95'/><stop offset='.45' stop-color='${c}' stop-opacity='.4'/><stop offset='1' stop-color='${d}' stop-opacity='0'/></linearGradient>`).join('')}<linearGradient id='i' x2='0' y2='1'><stop offset='0' stop-color='#8fe3ea'/><stop offset='.3' stop-color='#2f86ad'/><stop offset='1' stop-color='#123a70'/></linearGradient><filter id='f' x='-10%' width='120%'><feGaussianBlur stdDeviation='2.2 .8'/></filter></defs>` +
    `<g filter='url(#f)'>${Array.from({length: 46}, (_, i) => {
      const x = i * 7.6 - 6;
      const y = 50 + 9 * Math.sin(i / 5.2) + 3 * Math.sin(i / 2.1);
      const h = 26 + 12 * Math.sin(i / 3.3) + 7 * Math.sin(i * 1.7);
      return `<rect x='${x.toFixed(1)}' y='${(y - h).toFixed(1)}' width='9' height='${h.toFixed(1)}' fill='url(#a)'/>${i > 15 ? `<rect x='${x.toFixed(1)}' y='${(y - h * 0.7 - 17).toFixed(1)}' width='8' height='${(h * 0.7).toFixed(1)}' fill='url(#b)' opacity='.7'/>` : ''}`;
    }).join('')}</g>` +
    `<path d='M0 82L30 60L52 72L92 40L128 70L160 52L196 78L236 46L272 72L304 56L340 76V90H0Z' fill='#1d4a86'/>` +
    `<path d='M92 40l21 17l-10 -1l-7 6l-9 -7l-10 3Z M236 46l20 14l-11 0l-7 5l-8 -6l-9 3Z M30 60l13 7l-9 1l-6 2l-8 -2Z M160 52l14 10l-9 0l-6 3l-9 -4Z M304 56l13 7l-9 1l-7 -1l-7 1Z' fill='#d5ebfb'/>` +
    `<path d='M0 84h340v36H0Z' fill='url(#i)'/><path d='M0 84h340v2.6H0Z' fill='#eafcff'/>` +
    `<path d='M40 86l-14 34h44l-8 -34Z M150 86l-10 34h60l-20 -34Z M270 86l4 34h46l-26 -34Z' fill='#5eead4' opacity='.24'/>` +
    `<path d='M18 98l26 6l20 -5l30 9M44 104l8 12M120 94l22 8l30 -4l18 12M172 98l8 -8M232 108l24 -6l26 7l30 -8M282 109l6 9' fill='none' stroke='#e6fbff' stroke-width='.9' opacity='.75'/>` +
    `<g transform='translate(222 98)'><path d='M-34 -2h24q5 0 5 -4' fill='none' stroke='#2b1a2e' stroke-width='1.7' stroke-linecap='round'/><path d='M-33 -4l-2 -11q1 -3 4 -2l4 6h13q3 0 3 3t-3 4Z' fill='#e11d48'/><path d='M-7 -7L6 -11' stroke='#2b1a2e' stroke-width='1.1'/><path d='M4 -8L0 -4.5L-3.5 0M8 -8L6.5 -3.5L9.5 0' fill='none' stroke='#6b3627' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><path d='M17 -8L21.5 -5.5L20 -1M15 -8L18.5 -3L23 -1.5' fill='none' stroke='#7a4230' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><path d='M2.5 -12.5Q8 -15.5 15 -13.5L20 -21.5Q21.5 -24 24.5 -22.5L29.5 -18.8Q29.5 -16.5 27 -16.8L23.5 -17.5L21 -10.5Q19 -6.5 15 -6.5H6Q1 -7 2.5 -12.5Z' fill='#9a5a40'/><path d='M21.4 -22.3l.9 -3l2.1 2.4Z' fill='#9a5a40'/><path d='M22 -23.5Q17.5 -23 13.5 -14.5Q15 -14.5 16.5 -13.5Q18 -19 22.5 -22ZM3 -13Q-3.5 -13.5 -5 -5.5Q-2 -8 1.5 -9.5Z' fill='#1c1217'/></g>`,
);
/** Sunrise in the Altai: the peaks catching the first light, an eagle, a cairn with blue silk. */
const ALTAI = wide(
  `<defs>${glow('g', '#ffe9b0')}<linearGradient id='l' x2='0' y2='1'><stop offset='0' stop-color='#fff0e2'/><stop offset='.5' stop-color='#f3b7a8'/><stop offset='1' stop-color='#a97fb0'/></linearGradient><linearGradient id='d' x2='0' y2='1'><stop offset='0' stop-color='#9a7fc0'/><stop offset='1' stop-color='#5b4f98'/></linearGradient></defs>` +
    `<circle cx='206' cy='52' r='66' fill='url(#g)'/><circle cx='206' cy='56' r='13' fill='#fff6da'/>` +
    `<path d='M0 88L36 62L62 76L104 48L140 78L170 66L206 84L250 60L290 80L340 58V120H0Z' fill='#a779ae' opacity='.75'/>` +
    `<path d='M34 104L78 58L96 70L132 22L152 44L164 40L212 104Z' fill='url(#l)'/><path d='M132 22L152 44L164 40L212 104H150L138 84L146 66L134 50Z' fill='url(#d)'/><path d='M78 58L96 70L104 60L98 84L110 104H88L82 80Z' fill='url(#d)' opacity='.75'/>` +
    `<path d='M206 104L254 62L276 40L296 62L340 88V104Z' fill='url(#l)'/><path d='M276 40L296 62L340 88V104H284L272 82L280 64Z' fill='url(#d)'/>` +
    `<path d='M0 100Q60 86 130 97T260 94T340 92V120H0Z' fill='#d9c8ea'/><path d='M0 110Q90 98 190 107T340 104V120H0Z' fill='#f6ecf6'/>` +
    `<path d='M232 26q9 -8 17 -1q3 2.5 4.5 0q7 -7 17 0q-10 -1.5 -15 4.5q-3 3.5 -6 0q-6 -6 -17.5 -3.5Z' fill='#4a2f4a'/>` +
    `<g transform='translate(296 102)'><path d='M0 -12v-22M-3 -11l-7 -17M3 -11l7 -17' stroke='#5b3a2e' stroke-width='1.5' stroke-linecap='round'/><path d='M0 -32q7 -3 12 1t11 0M8 -26q6 -2 10 2t9 0M-9 -26q7 4 12 1t10 2' fill='none' stroke='#0ea5e9' stroke-width='3' stroke-linecap='round'/><path d='M-19 0Q-10 -13 0 -15Q10 -13 19 0Z' fill='#7b74ad'/><path d='M-13 -7Q-6 -14 0 -15Q6 -14 9 -10Q0 -11 -3 -7T-13 -7Z' fill='#fff'/></g>`,
);

const GRID = 'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0 1px, transparent 1px 18px), repeating-linear-gradient(90deg, rgba(255,255,255,0.08) 0 1px, transparent 1px 18px)';
const STRIPES = 'repeating-linear-gradient(135deg, rgba(255,255,255,0.07) 0 10px, transparent 10px 20px)';

const BG: Record<string, string> = {
  dusk: `${MOUNTAINS}, linear-gradient(135deg, #1e3a8a, #7c3aed)`,
  sea: `${WAVES}, linear-gradient(135deg, #0e7490, #1d4ed8)`,
  forest: `${TREES}, linear-gradient(135deg, #065f46, #65a30d)`,
  sunset: `${SUN}, linear-gradient(180deg, #be185d, #f59e0b)`,
  night: `${MOON}, linear-gradient(135deg, #0b1023, #312e81)`,
  notebook: `${GRID}, linear-gradient(135deg, #1e293b, #334155)`,
  flame: `${EMBERS}, radial-gradient(circle at 80% 120%, #facc15 0, transparent 45%), linear-gradient(135deg, #7f1d1d, #ea580c)`,
  formulas: `${SYMBOLS}, linear-gradient(135deg, #312e81, #0f766e)`,
  aurora: 'radial-gradient(ellipse at 20% 0%, #22d3ee 0, transparent 55%), radial-gradient(ellipse at 80% 100%, #a855f7 0, transparent 60%), linear-gradient(135deg, #064e3b, #1e1b4b)',
  gold: 'linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.4) 50%, transparent 60%) 160% 0 / 220% 100% no-repeat, linear-gradient(135deg, #92400e, #f59e0b, #fde68a)',
  stars: `${STARS}, radial-gradient(ellipse at 70% 30%, #4c1d95 0, transparent 60%), linear-gradient(135deg, #020617, #1e1b4b)`,
  winter: `${SNOW}, ${WINTER}, linear-gradient(180deg, #0a1330, #1d3a7c 62%, #5b7fc0)`,
  taiga: `${SNOW}, ${TAIGA}, linear-gradient(180deg, #16205c, #4b4fa6 48%, #f0a48c 78%)`,
  lake: `${STARS}, ${LAKE}, linear-gradient(180deg, #050a1f, #0b2150 55%, #12486b)`,
  altai: `${SNOW}, ${ALTAI}, linear-gradient(180deg, #2b3a86, #8a62ad 45%, #f4a088 80%)`,
  lead: `${STRIPES}, linear-gradient(135deg, #134e4a, #0d9488)`,
};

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
export function bannerParts(b: DrawnBanner): {base: string; moving?: string} {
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

/** A banner by its id, as it is drawn: a ready one, or the student's own. */
export const bannerOf = (id: string | null | undefined): DrawnBanner | null => {
  if (!id) return null;
  const b = BANNERS.find((x) => x.id === id);
  return b ? {...b, bg: BG[b.id]} : pairBanner(id);
};

/** The banner without one picked: a quiet one (its colours from the look, index.css). */
export const NO_BANNER = 'var(--banner-none)';

/** A soft banner for a profile with none picked: two hues from the name, with faint squared paper over it. */
export function ownBanner(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return `${GRID}, linear-gradient(135deg, hsl(${hue} 55% 34%), hsl(${(hue + 50) % 360} 60% 24%))`;
}
