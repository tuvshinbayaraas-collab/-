// A look in a student's own two colours: the card, the banner, the frame and the name (components/ColorMaker). Kept where
// the ready ones' ids are (users/{uid}/theme, banner, frame, accent), as the colours themselves:
//   theme, accent   c{hex}-{hex}            the card from the first (top) to the second; the name the same, left to right
//   banner          c{hex}-{hex}-{pattern}  the two colours under a pattern (PATTERNS)
//   frame           c{hex}-{hex}-{ring}     the ring around the picture (RINGS)
// (database.rules.json takes just these forms.) The colours are kept as picked; what is drawn is made from them here, so
// every word on the card reads whatever was picked: deep under light words on the dark look, pale under dark ones on the
// light one. lib/themes, banners, frames and looks ask here for an id that starts with «c».
import {between, fromLch, luminance, toLch, type Lch} from './color';

export interface Own {
  a: string;
  b: string;
  /** The banner's pattern or the frame's ring. */
  style?: string;
}

const FORM = /^c([0-9a-f]{6})-([0-9a-f]{6})(?:-([a-z]{2,8}))?$/;
export function parseOwn(id: string | null | undefined): Own | null {
  const m = id ? FORM.exec(id) : null;
  return m && {a: m[1], b: m[2], style: m[3]};
}
export const ownId = (a: string, b: string, style?: string) => `c${a}-${b}${style ? `-${style}` : ''}`;
export const OWN_NAME = 'Өөрийн';

const css = (...hex: string[]) => hex.map((h) => `#${h}`);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** Dark, a yellow turns to gold and brown, not to olive. */
const warm = (H: number) => (H > 72 && H < 118 ? 72 + (H - 72) * 0.25 : H);

/** The card on the dark look: the same hue, deep enough for the light words (and the greys index.css .profile-theme sets). */
export const deep = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.2, 0.37), Math.min(C, 0.17), warm(H));
};
/** The card on the light look: pale, but its colour still plain to see. */
export const pale = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.9, 0.96), Math.min(C * 0.62, 0.1), H);
};
/** The thin edge around the card: as picked, never so dark or light that it goes out. */
export const edge = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.55, 0.86), C, H);
};
/** The name on the dark look and on the light one: as picked where it reads, else lighter or deeper until it does. */
export const nameOnDark = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(Math.max(L, 0.76), C, H);
};
export const nameOnLight = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(Math.min(L, 0.47), C, L > 0.47 ? warm(H) : H);
};
/** The ring around a picture. */
const ring = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.48, 0.94), C, H);
};

const WHITE = '#ffffff';
const svg = (body: string, w: number, h: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
/** A scene stretched over the banner, its foot kept (the top is what a flatter banner cuts off). */
const scene = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 140' preserveAspectRatio='xMidYMax slice'>${body}</svg>`)}") bottom / 100% 100% no-repeat`;
const list = (n: number, f: (i: number) => string) => Array.from({length: n}, (_, i) => f(i)).join('');
const poly = (points: string, a: number) => `<path d='M${points}Z' opacity='${a}'/>`;

/** What is drawn over a banner's colours, in one ink: white on them, or a deep shade of theirs on pale ones (`shade`: the
 * other way round, for what is drawn on the ink itself). */
export const PATTERNS: readonly {id: string; name: string; draw: (ink: string, shade: string) => string}[] = [
  {
    id: 'glow',
    name: 'Туяа',
    draw: (ink) => `radial-gradient(ellipse at 12% -10%, rgba(255,255,255,0.42), transparent 55%), radial-gradient(ellipse at 92% 120%, ${ink === WHITE ? 'rgba(0,0,0,0.3)' : `${ink}40`}, transparent 60%)`,
  },
  {
    id: 'waves',
    name: 'Долгион',
    draw: (ink) =>
      scene(
        `<g fill='${ink}'>${[
          [70, 0.12, 26],
          [90, 0.15, 20],
          [110, 0.2, 14],
        ]
          .map(([y, a, k]) => `<path opacity='${a}' d='M0 ${y} C50 ${y - k} 90 ${y - k} 134 ${y} S220 ${y + k} 268 ${y} S360 ${y - k} 400 ${y} V140 H0Z'/>`)
          .join('')}</g>`,
      ),
  },
  {
    id: 'peaks',
    name: 'Уул',
    draw: (ink) =>
      scene(
        `<g fill='${ink}'><circle cx='300' cy='38' r='15' opacity='.85'/><path opacity='.2' d='M0 104 L62 58 L98 84 L160 40 L214 86 L262 62 L318 96 L364 70 L400 92 V140 H0Z'/><path opacity='.3' d='M0 124 L70 88 L128 116 L196 78 L258 118 L322 92 L400 122 V140 H0Z'/><path opacity='.75' d='M160 40 L176 54 L168 57 L160 52 L151 58 L144 52Z M62 58 L75 67 L67 70 L61 66 L53 70 L48 68Z M262 62 L274 70 L266 73 L258 70 L250 73Z'/></g>`,
      ),
  },
  {
    id: 'steppe',
    name: 'Тал',
    // Gers on the steppe under a flying bird, smoke going up.
    draw: (ink, shade) => {
      const ger = (x: number, y: number, k: number) =>
        `<g transform='translate(${x} ${y}) scale(${k})'><path d='M-20 0 V-11 Q-16 -19 -4 -23 H4 Q16 -19 20 -11 V0Z' opacity='.92'/><path d='M-20.6 -11 H20.6 M-20.6 -6.4 H-4.6 M4.6 -6.4 H20.6' stroke='${shade}' stroke-opacity='.3' stroke-width='1.3' fill='none'/><path d='M-4.4 0 V-9.6 H4.4 V0Z' fill='${shade}' fill-opacity='.45'/><path d='M7 -21 q3 -8 -1 -14 q-3 -6 2 -12' fill='none' stroke='${ink}' stroke-width='2' stroke-linecap='round' opacity='.45'/></g>`;
      return scene(
        `<g fill='${ink}'><circle cx='92' cy='44' r='17' opacity='.8'/><path opacity='.18' d='M0 98 Q70 72 150 92 T300 86 T400 84 V140 H0Z'/><path opacity='.26' d='M0 116 Q100 96 210 110 T400 104 V140 H0Z'/>${ger(236, 114, 1)}${ger(284, 118, 0.72)}<path d='M150 40 q7 -7 13 0 q7 -7 13 0' fill='none' stroke='${ink}' stroke-width='2.2' stroke-linecap='round' opacity='.7'/><path d='M178 54 q5 -5 9 0 q5 -5 9 0' fill='none' stroke='${ink}' stroke-width='1.8' stroke-linecap='round' opacity='.5'/></g>`,
      );
    },
  },
  {
    id: 'trees',
    name: 'Ой',
    draw: (ink) => {
      const tree = (x: number, h: number, a: number) =>
        `<path opacity='${a}' d='M${x} ${140 - h} l${h * 0.17} ${h * 0.34} h${-h * 0.08} l${h * 0.15} ${h * 0.32} h${-h * 0.09} l${h * 0.14} ${h * 0.34} h${-h * 0.58} l${h * 0.14} ${-h * 0.34} h${-h * 0.09} l${h * 0.15} ${-h * 0.32} h${-h * 0.08}Z'/>`;
      return scene(`<g fill='${ink}'>${list(11, (i) => tree(8 + i * 39, 52 + ((i * 23) % 34), 0.16))}${list(9, (i) => tree(26 + i * 45, 36 + ((i * 19) % 26), 0.28))}</g>`);
    },
  },
  {
    id: 'khee',
    name: 'Алхан хээ',
    // The walking pattern of a ger's band, door and deel, in two rows.
    draw: (ink) => svg(`<path fill='none' stroke='${ink}' stroke-opacity='.3' stroke-width='3.4' stroke-linejoin='miter' d='M0 38 H6 V6 H38 V28 H18 V18 H28 M44 38 H6 M38 6 M44 38 H50'/>`, 44, 44),
  },
  {
    id: 'stars',
    name: 'Од',
    draw: (ink) => {
      const star = (x: number, y: number, r: number, a: number) => `<path opacity='${a}' d='M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z'/>`;
      return svg(
        `<g fill='${ink}'>${star(30, 28, 11, 0.8)}${star(112, 66, 8, 0.65)}${star(152, 20, 6, 0.55)}${star(74, 88, 6, 0.5)}<g opacity='.6'><circle cx='66' cy='18' r='1.6'/><circle cx='92' cy='42' r='1.2'/><circle cx='18' cy='72' r='1.5'/><circle cx='140' cy='94' r='1.7'/><circle cx='48' cy='58' r='1.1'/><circle cx='126' cy='34' r='1.3'/></g></g>`,
        172,
        108,
      );
    },
  },
  {
    id: 'poly',
    name: 'Гурвалжин',
    draw: (ink) =>
      scene(
        `<g fill='${ink}'>${[
          poly('0 0 L90 0 L40 62', 0.16),
          poly('90 0 L150 70 L40 62', 0.07),
          poly('90 0 L210 0 L150 70', 0.2),
          poly('210 0 L262 58 L150 70', 0.1),
          poly('210 0 L330 0 L262 58', 0.05),
          poly('330 0 L400 0 L400 48 L262 58', 0.17),
          poly('0 0 L40 62 L0 96', 0.08),
          poly('40 62 L104 140 L0 140 L0 96', 0.18),
          poly('40 62 L150 70 L104 140', 0.12),
          poly('150 70 L262 58 L212 140', 0.22),
          poly('150 70 L212 140 L104 140', 0.05),
          poly('262 58 L330 118 L212 140', 0.1),
          poly('262 58 L400 48 L330 118', 0.24),
          poly('400 48 L400 140 L330 118', 0.09),
          poly('330 118 L400 140 L212 140', 0.17),
        ].join('')}</g>`,
      ),
  },
  {
    id: 'rays',
    name: 'Цацраг',
    draw: (ink) => {
      const ray = (i: number) => {
        const at = (deg: number) => `${(200 + 420 * Math.cos((deg * Math.PI) / 180)).toFixed(0)} ${(150 + 420 * Math.sin((deg * Math.PI) / 180)).toFixed(0)}`;
        return `<path d='M200 150 L${at(180 + i * 18)} L${at(189 + i * 18)}Z'/>`;
      };
      return scene(`<g fill='${ink}' opacity='.16'>${list(10, ray)}</g><circle cx='200' cy='150' r='46' fill='${ink}' opacity='.5'/><circle cx='200' cy='150' r='60' fill='${ink}' opacity='.18'/>`);
    },
  },
  {
    id: 'math',
    name: 'Томьёо',
    draw: (ink) =>
      svg(
        `<g fill='${ink}' fill-opacity='.42' font-family='Georgia, serif' font-size='21'><text x='8' y='28'>π</text><text x='54' y='22' font-size='17'>√x</text><text x='100' y='38'>∑</text><text x='20' y='70' font-size='17'>x²</text><text x='70' y='68'>∞</text><text x='110' y='80' font-size='20'>∫</text><text x='138' y='30' font-size='17'>Δ</text><text x='138' y='66' font-size='15'>sin</text></g>`,
        170,
        90,
      ),
  },
  {
    id: 'grid',
    name: 'Дэвтэр',
    draw: (ink) => `repeating-linear-gradient(0deg, ${ink}33 0 1px, transparent 1px 16px), repeating-linear-gradient(90deg, ${ink}33 0 1px, transparent 1px 16px)`,
  },
  {
    id: 'lines',
    name: 'Судал',
    draw: (ink) => `repeating-linear-gradient(135deg, ${ink}29 0 12px, transparent 12px 24px)`,
  },
  {id: 'dots', name: 'Цэг', draw: (ink) => svg(`<g fill='${ink}' fill-opacity='.34'><circle cx='6' cy='6' r='2.6'/><circle cx='18' cy='18' r='2.6'/></g>`, 24, 24)},
  {
    id: 'rings',
    name: 'Бөмбөлөг',
    draw: (ink) =>
      scene(
        `<g fill='${ink}'>${(
          [
            [46, 104, 34],
            [122, 44, 18],
            [178, 116, 24],
            [246, 58, 40],
            [330, 112, 28],
            [366, 34, 16],
            [90, 128, 9],
            [296, 20, 8],
          ] as const
        )
          .map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' opacity='.14'/><circle cx='${x}' cy='${y}' r='${r}' fill='none' stroke='${ink}' stroke-width='1.6' opacity='.5'/>`)
          .join('')}</g>`,
      ),
  },
  {
    id: 'hearts',
    name: 'Зүрх',
    draw: (ink) => {
      const heart = (x: number, y: number, k: number, a: number, r: number) => `<path opacity='${a}' transform='translate(${x} ${y}) rotate(${r}) scale(${k})' d='M0 7.5 C-10 1 -9 -7.5 -4 -7.5 C-1.6 -7.5 -.4 -6 0 -4.6 C.4 -6 1.6 -7.5 4 -7.5 C9 -7.5 10 1 0 7.5Z'/>`;
      return svg(`<g fill='${ink}'>${heart(22, 24, 1.4, 0.4, -14)}${heart(78, 50, 1.9, 0.3, 10)}${heart(124, 20, 1.1, 0.42, 16)}${heart(42, 78, 1, 0.36, 8)}${heart(116, 84, 1.3, 0.32, -10)}</g>`, 150, 104);
    },
  },
  {
    id: 'clouds',
    name: 'Үүл',
    draw: (ink) => {
      const cloud = (x: number, y: number, k: number, a: number) => `<path opacity='${a}' transform='translate(${x} ${y}) scale(${k})' d='M-30 10 a11 11 0 0 1 3 -21 a17 17 0 0 1 32 -5 a13 13 0 0 1 18 12 a8 8 0 0 1 2 14Z'/>`;
      return scene(`<g fill='${ink}'>${cloud(70, 52, 1.1, 0.5)}${cloud(212, 34, 0.7, 0.34)}${cloud(318, 62, 1.35, 0.55)}${cloud(160, 104, 1.6, 0.3)}${cloud(20, 122, 1.4, 0.24)}${cloud(380, 128, 1.5, 0.26)}</g>`);
    },
  },
];
export const DEFAULT_PATTERN = 'glow';

/** How the two colours go round a picture. (Never by colour alone at a list's size: they are only looks.) */
export const RINGS: readonly {id: string; name: string; bg: (a: string, b: string) => string; glow?: true; double?: true}[] = [
  {id: 'flow', name: 'Урсгал', bg: (a, b) => `conic-gradient(from 210deg, #${a}, #${between(a, b)}, #${b}, #${between(a, b)}, #${a})`},
  {id: 'half', name: 'Хагас', bg: (a, b) => `linear-gradient(135deg, #${a} 50%, #${b} 50%)`},
  {id: 'quarter', name: 'Дөрөв', bg: (a, b) => `conic-gradient(#${a} 90deg, #${b} 90deg 180deg, #${a} 180deg 270deg, #${b} 270deg)`},
  {id: 'stripes', name: 'Судал', bg: (a, b) => `repeating-conic-gradient(#${a} 0 15deg, #${b} 15deg 30deg)`},
  {id: 'double', name: 'Давхар', bg: (_, b) => `#${b}`, double: true},
  {id: 'neon', name: 'Гэрэл', bg: (a, b) => `linear-gradient(135deg, #${a}, #${between(a, b)}, #${b})`, glow: true},
];
export const DEFAULT_RING = 'flow';

const patternOf = (id?: string) => PATTERNS.find((p) => p.id === id) ?? PATTERNS[0];
const ringOf = (id?: string) => RINGS.find((r) => r.id === id) ?? RINGS[0];

/** A profile's card (index.css .profile-theme): its colours from top to bottom, on the dark look and on the light one, and
 * its thin edge. */
export interface Card {
  dark: [string, string, string];
  light: [string, string, string];
  edge: [string, string, string];
}
export function cardOf(a: string, b: string): Card {
  const down = (x: string, y: string) => css(x, between(x, y), y) as [string, string, string];
  return {dark: down(deep(a), deep(b)), light: down(pale(a), pale(b)), edge: down(edge(a), edge(b))};
}

/** Each is worked out once: a list shows the same looks many times over. */
function kept<T>(make: (o: Own, id: string) => T) {
  const had = new Map<string, T>();
  return (id: string | null | undefined): T | null => {
    const o = parseOwn(id);
    if (!o) return null;
    if (!had.has(id!)) {
      if (had.size > 400) had.clear();
      had.set(id!, make(o, id!));
    }
    return had.get(id!)!;
  };
}
export const pairTheme = kept(({a, b}, id) => ({id, name: OWN_NAME, ...cardOf(a, b)}));

export const pairAccent = kept(({a, b}, id) => {
  const stops = (on: (hex: string) => string) => {
    const [x, y] = [on(a), on(b)];
    return css(x, between(x, y), y) as [string, string, string];
  };
  const [dark, light] = [stops(nameOnDark), stops(nameOnLight)];
  return {id, name: OWN_NAME, color: dark[0], light: light[0], ...(a !== b ? {stops: dark, lightStops: light} : {})};
});

export const pairFrame = kept(({a, b, style}, id) => {
  const r = ringOf(style);
  const [x, y] = [ring(a), ring(b)];
  const two = [`#${x}`, `#${y}`] as [string, string];
  return {id, name: OWN_NAME, bg: r.bg(x, y), ...(r.glow ? {glow: two} : {}), ...(r.double ? {double: two} : {})};
});

export const pairBanner = kept(({a, b, style}, id) => {
  // Over pale colours white can't be seen: the pattern is drawn there in a deep shade of theirs.
  const m = between(a, b);
  const pale = (luminance(a) + luminance(b)) / 2 > 0.55;
  const [, C, H] = toLch(m);
  const ink = pale ? `#${fromLch(0.42, Math.max(C * 1.6, 0.08), warm(H))}` : WHITE;
  return {id, name: OWN_NAME, bg: `${patternOf(style).draw(ink, pale ? WHITE : '#000000')}, linear-gradient(120deg, #${a}, #${m}, #${b})`};
});

/** Pairs that go together, to start from. */
export const PAIRS: readonly [string, string][] = [
  ['38bdf8', '6366f1'],
  ['f472b6', 'fb923c'],
  ['a78bfa', 'ec4899'],
  ['34d399', '0ea5e9'],
  ['facc15', 'f97316'],
  ['ef4444', '7c3aed'],
  ['22d3ee', 'a3e635'],
  ['e11d2e', '1e5bd6'],
  ['0f172a', '22d3ee'],
  ['171717', 'f59e0b'],
  ['f43f5e', 'fda4af'],
  ['c4b5fd', 'fbcfe8'],
  ['fde68a', 'a7f3d0'],
  ['7c2d12', 'fbbf24'],
  ['475569', 'e2e8f0'],
];

const RECENT = (uid: string) => `batnab.colors.${uid}`;
/** The last pairs saved, on this device. */
export function recentPairs(uid: string): [string, string][] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT(uid)) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && p.every((h) => typeof h === 'string' && /^[0-9a-f]{6}$/.test(h))).slice(0, 8) : [];
  } catch {
    return [];
  }
}
export function keepPair(uid: string, a: string, b: string) {
  try {
    localStorage.setItem(RECENT(uid), JSON.stringify([[a, b], ...recentPairs(uid).filter(([x, y]) => x !== a || y !== b)].slice(0, 8)));
  } catch {
    // (Storage off: nothing is kept.)
  }
}

const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
/** Two colours by chance, always ones that go together: neighbours on the circle or across it, both strong. */
export function randomPair(): [string, string] {
  const at = (H: number) => {
    const h = (H + 360) % 360;
    // (A dark yellow-green is nobody's favourite.)
    const L = h > 85 && h < 135 ? 0.84 + Math.random() * 0.06 : 0.56 + Math.random() * 0.24;
    return fromLch(L, 0.13 + Math.random() * 0.1, h);
  };
  const h = Math.random() * 360;
  return [at(h), at(h + pick([40, -40, 70, -70, 120, -120, 180]))];
}

/**
 * The strong colours of a picture (their own photo), as pairs: its hues weighed by how much of it they take and how strong
 * they are, the middle more than the edges; the two or three that stand furthest out.
 */
export async function pairsFrom(src: string): Promise<[string, string][]> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const n = 48;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const c = canvas.getContext('2d', {willReadFrequently: true})!;
  c.drawImage(img, 0, 0, n, n);
  const {data} = c.getImageData(0, 0, n, n);
  const bins = Array.from({length: 24}, () => ({w: 0, L: 0, x: 0, y: 0}));
  for (let i = 0; i < n * n; i++) {
    const [L, C, H] = toLch([0, 1, 2].map((k) => data[i * 4 + k].toString(16).padStart(2, '0')).join(''));
    if (C < 0.035 || L < 0.15) continue;
    const far = Math.hypot((i % n) / n - 0.5, Math.floor(i / n) / n - 0.5);
    const w = C ** 1.3 * (1.3 - far);
    const b = bins[Math.floor(H / 15) % 24];
    b.w += w;
    b.L += L * w;
    b.x += C * Math.cos((H * Math.PI) / 180) * w;
    b.y += C * Math.sin((H * Math.PI) / 180) * w;
  }
  const found: Lch[] = [];
  for (const b of [...bins].sort((p, q) => q.w - p.w)) {
    if (found.length === 3 || !b.w || b.w < 0.04 * bins.reduce((s, p) => s + p.w, 0)) break;
    const H = ((Math.atan2(b.y, b.x) * 180) / Math.PI + 360) % 360;
    if (found.every(([, , h]) => Math.abs(((H - h + 540) % 360) - 180) >= 32)) found.push([clamp(b.L / b.w, 0.55, 0.82), clamp((Math.hypot(b.x, b.y) / b.w) * 1.35, 0.09, 0.2), H]);
  }
  const hex = found.map((x) => fromLch(...x));
  if (!hex.length) return [];
  // One colour alone: with a lighter one of its own.
  if (hex.length === 1) return [[hex[0], fromLch(0.88, found[0][1] * 0.6, found[0][2])]];
  return hex.length === 2 ? [[hex[0], hex[1]]] : [[hex[0], hex[1]], [hex[0], hex[2]], [hex[1], hex[2]]];
}
