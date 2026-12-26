// «Чарга»: 24 hills, each the graph of a function. The student sets its numbers, and the sled goes down the graph: it has
// to pass three flags. Here is what a hill is (its function, its flags, the numbers that can be turned), how the sled goes on
// it, and what to say when it misses. Nothing is drawn here (games/SledScene, pages/Sled).
import {pick, rnd, seeded, seedOf, withRng} from '../lib/rand';

export type Kind = 'line' | 'abs' | 'square' | 'roots' | 'general' | 'cos' | 'sin' | 'half' | 'two' | 'joint';
export type Nums = Record<string, number>;

/** A number that can be turned: its letter in the function, through its list. */
export interface Dial {
  id: string;
  list: number[];
}
export interface Hill {
  kind: Kind;
  /** The numbers the flags stand on, and those it begins with. */
  right: Nums;
  first: Nums;
  dials: Dial[];
  /** What of the plane the picture shows. */
  x: [number, number];
  y: [number, number];
  flags: [number, number][];
}

/** The parts of the way, as on the season's road (lib/ayan CHAPTERS), eight hills each, and what their hills are. */
export const PARTS = [
  {name: 'Тайга', what: 'Шулуун, |x|'},
  {name: 'Хөвсгөл', what: 'Парабол'},
  {name: 'Алтай', what: 'cos, sin, илтгэгч функц'},
];
export const partOf = (hill: number) => Math.floor(hill / 8);
/** The first hill of each new kind: its road moves as the numbers are turned. On the others it comes with «Явах», so they are worked out from the flags. */
export const isLive = (hill: number) => [0, 1, 5, 8, 11, 16, 20, 22].includes(hill);

const near = (a: number, b: number, by = 1e-9) => Math.abs(a - b) < by;

/** The height of the road at `x`. */
export function height(kind: Kind, n: Nums, x: number): number {
  switch (kind) {
    case 'line':
      return n.k * x + n.b;
    case 'abs':
      return n.a * Math.abs(x - n.h) + n.k;
    case 'square':
      return n.a * (x - n.h) ** 2 + n.k;
    case 'roots':
      return n.a * (x - n.p) * (x - n.q);
    case 'general':
      return n.a * x * x + n.b * x + n.c;
    case 'cos':
      return n.a * Math.cos(n.n * x) + n.d;
    case 'sin':
      return n.a * Math.sin(x + (n.f * Math.PI) / 4) + n.d;
    case 'half':
      return n.a * 0.5 ** x + n.c;
    case 'two':
      return n.c - 2 ** (x - n.h);
    case 'joint':
      return x < n.j ? n.m * x + n.b : n.a * (x - n.h) ** 2 + n.k;
  }
}

// ---- the hills ----
const range = (from: number, to: number, step = 1) => Array.from({length: Math.round((to - from) / step) + 1}, (_, i) => from + i * step);
const WIDE: Hill['x'] = [-1, 9];
const MIDDLE: Hill['x'] = [-5, 5];
const TALL: Hill['y'] = [-2, 6];
const LOW: Hill['y'] = [-3, 5];
const PI: Hill['x'] = [-0.25, 10.25];
const B = range(-1, 6);
const H = range(-1, 8);
const K = range(-2, 4);
const A = [0.25, 0.5, 1, 2];

type Spec = Omit<Hill, 'flags' | 'dials'> & {turn: Record<string, number[]>; at: number[]};
/** Each hill, its numbers drawn anew each time it is met: `turn` the numbers to turn, `at` where its flags stand. */
const SPECS: (() => Spec)[] = [
  // Тайга: lines, then |x|.
  () => {
    const b = pick([3, 4, 5]);
    return {kind: 'line', right: {k: -1, b}, first: {k: -1, b: 1}, turn: {b: B}, x: WIDE, y: TALL, at: [0, 2, b]};
  },
  () => {
    const [k, at] = pick([[-0.5, [2, 6, 8]], [-1, [1, 3, 6]]] as const);
    return {kind: 'line', right: {k, b: 5}, first: {k: 0, b: 5}, turn: {k: range(-2, 1, 0.5)}, x: WIDE, y: TALL, at: [...at]};
  },
  () => {
    const [k, b, at] = pick([[-1, 5, [1, 4, 6]], [-1, 4, [1, 3, 5]], [-2, 5, [1, 2, 3]], [-2, 6, [1, 2, 3]]] as const);
    return {kind: 'line', right: {k, b}, first: {k: 0, b: 2}, turn: {k: range(-3, 1), b: B}, x: WIDE, y: TALL, at: [...at]};
  },
  () => {
    const [k, b, at] = pick([[-0.5, 4, [2, 4, 8]], [-0.5, 3, [2, 6, 8]], [-0.5, 5, [2, 4, 8]], [-1.5, 5, [0, 2, 4]]] as const);
    return {kind: 'line', right: {k, b}, first: {k: 0, b: 2}, turn: {k: range(-2, 1, 0.5), b: B}, x: WIDE, y: TALL, at: [...at]};
  },
  () => {
    const [k, b] = pick([[-1 / 3, 4], [-1 / 3, 3], [-2 / 3, 5], [-2 / 3, 4]] as const);
    return {kind: 'line', right: {k, b}, first: {k: 0, b: 1}, turn: {k: range(-4, 2).map((i) => i / 3), b: B}, x: WIDE, y: TALL, at: [0, 3, 6]};
  },
  () => {
    const [h, k] = [pick([3, 4, 5]), pick([-1, 0, 1])];
    return {kind: 'abs', right: {a: 1, h, k}, first: {a: 1, h: 0, k: 2}, turn: {h: H, k: K}, x: WIDE, y: TALL, at: [h - 2, h, h + 2]};
  },
  () => {
    const [a, h, far] = pick([[0.5, 4, 4], [0.5, 5, 2], [2, 4, 2], [2, 3, 2]] as const);
    return {kind: 'abs', right: {a, h, k: 0}, first: {a: 1, h: 0, k: 0}, turn: {a: A, h: H}, x: WIDE, y: TALL, at: [h - 2, h, h + far]};
  },
  () => {
    const [a, h, k] = [pick([0.5, 2]), pick([-2, -1]), pick([-1, 1])];
    return {kind: 'abs', right: {a, h, k}, first: {a: 1, h: 1, k: 0}, turn: {a: A, h: range(-4, 4), k: K}, x: MIDDLE, y: TALL, at: a === 2 ? [h - 1, h, h + 2 - (k > 0 ? 1 : 0)] : [h - 2, h, h + 2]};
  },
  // Хөвсгөл: parabolas.
  () => {
    const h = pick([3, 4, 5]);
    return {kind: 'square', right: {a: 1, h, k: 0}, first: {a: 1, h: 1, k: 0}, turn: {h: H}, x: WIDE, y: TALL, at: [h - 2, h, h + 2]};
  },
  () => {
    const [h, k] = [pick([3, 4, 5]), pick([-1, 1])];
    return {kind: 'square', right: {a: 1, h, k}, first: {a: 1, h: 1, k: 0}, turn: {h: H, k: K}, x: WIDE, y: TALL, at: [h - 2, h, h + 2]};
  },
  () => {
    const [h, k] = [pick([-2, -1]), pick([-1, 1])];
    return {kind: 'square', right: {a: 1, h, k}, first: {a: 1, h: 1, k: 0}, turn: {h: range(-4, 4), k: K}, x: MIDDLE, y: TALL, at: [h - 2, h, h + 2]};
  },
  () => {
    const [a, h, at] = pick([[0.25, 4, [0, 4, 6]], [0.5, 3, [1, 3, 5]], [0.5, 4, [2, 4, 6]], [0.25, 5, [1, 5, 7]]] as const);
    return {kind: 'square', right: {a, h, k: 0}, first: {a: 1, h: 2, k: 0}, turn: {a: A, h: H}, x: WIDE, y: TALL, at: [...at]};
  },
  () => {
    const [a, h, k] = [pick([0.25, 0.5]), pick([4, 5]), pick([-1, 1])];
    return {kind: 'square', right: {a, h, k}, first: {a: 1, h: 2, k: 0}, turn: {a: A, h: H, k: K}, x: WIDE, y: TALL, at: a === 0.25 ? [h - 4, h, h + 2] : [h - 2, h, h + 2]};
  },
  () => {
    const [a, h] = [pick([-0.25, -1]), pick([-2, -1, 0])];
    return {kind: 'square', right: {a, h, k: 5}, first: {a: 0.25, h: h + 2, k: 5}, turn: {a: [-1, -0.5, -0.25, 0.25, 0.5, 1], h: range(-4, 4)}, x: [h - 0.5, h + 9.5], y: TALL, at: a === -1 ? [h, h + 1, h + 2] : [h, h + 2, h + 4]};
  },
  () => {
    const [a, p] = [pick([0.25, 0.5]), pick([1, 2, 3])];
    return {kind: 'roots', right: {a, p, q: p + 4}, first: {a, p: 0, q: 2}, turn: {p: H, q: H}, x: WIDE, y: LOW, at: [p, p + 2, p + 4]};
  },
  () => {
    const [h, c, at] = pick([[4, 3, [0, 4, 6]], [4, 4, [0, 4, 6]], [4, 5, [2, 4, 8]], [2, 2, [0, 2, 4]], [2, 1, [0, 2, 4]]] as const);
    return {kind: 'general', right: {a: 0.25, b: -h / 2, c}, first: {a: 0.25, b: 0, c: 1}, turn: {b: range(-4, 2), c: B}, x: WIDE, y: TALL, at: [...at]};
  },
  // Алтай: cos, sin, powers, and two functions joined.
  () => ({kind: 'cos', right: {a: 2, n: 1, d: pick([1, 2, 3])}, first: {a: 2, n: 1, d: 0}, turn: {d: K}, x: PI, y: TALL, at: [0.5, 1, 2].map((i) => i * Math.PI)}),
  () => {
    const [a, d] = [pick([1, 2]), pick([2, 3])];
    return {kind: 'cos', right: {a, n: 1, d}, first: {a: 3, n: 1, d: 0}, turn: {a: [-2, -1, 1, 2, 3], d: K}, x: PI, y: TALL, at: [1, 1.5, 2].map((i) => i * Math.PI)};
  },
  () => {
    const [n, a] = [pick([0.5, 2]), pick([1, 2])];
    return {kind: 'cos', right: {a, n, d: 2}, first: {a: 3, n: 1, d: 2}, turn: {a: [-2, -1, 1, 2, 3], n: [0.5, 1, 2, 3]}, x: PI, y: TALL, at: (n === 2 ? [0.5, 1, 2] : [1, 2, 3]).map((i) => i * Math.PI)};
  },
  () => {
    const [a, d] = [pick([1, 2]), pick([1, 2, 3])];
    return {kind: 'sin', right: {a, f: 2, d}, first: {a, f: 0, d: 0}, turn: {f: range(0, 4), d: K}, x: PI, y: TALL, at: [0.5, 1, 2].map((i) => i * Math.PI)};
  },
  () => {
    const [a, c] = [pick([4, 8]), pick([-1, 0, 1])];
    return {kind: 'half', right: {a, c}, first: {a: 1, c: c === 0 ? 1 : 0}, turn: {a: [1, 2, 4, 8, 16], c: K}, x: WIDE, y: TALL, at: a === 4 ? [0, 1, 2] : [1, 2, 3]};
  },
  () => {
    const [h, c] = [pick([1, 2, 3]), pick([4, 5])];
    return {kind: 'two', right: {h, c}, first: {h: 0, c: 2}, turn: {h: range(-1, 5), c: B}, x: WIDE, y: TALL, at: [h, h + 1, h + 2]};
  },
  () => {
    const k = pick([-1, 0, 1]);
    return {kind: 'joint', right: {j: 3, m: -1, b: 5 + k, a: 0.5, h: 5, k}, first: {j: 3, m: -1, b: 3, a: 0.5, h: 5, k: k === 0 ? 1 : 0}, turn: {b: range(-1, 7), k: K}, x: WIDE, y: TALL, at: [3, 5, 7]};
  },
  () => {
    const k = pick([-1, -2]);
    return {kind: 'joint', right: {j: 4, m: -0.5, b: 6 + k, a: 1, h: 6, k}, first: {j: 4, m: -0.5, b: 2, a: 1, h: 5, k: 0}, turn: {b: B, h: range(3, 8), k: range(-3, 3)}, x: WIDE, y: LOW, at: [2, 6, 7]};
  },
];

/** Hill `i` (0: the first), its numbers drawn from `seed`. */
export function hillAt(i: number, seed: string | number = rnd()): Hill {
  const {turn, at, ...s} = withRng(seeded(seedOf('batnab', 'sled', i, seed)), SPECS[i]);
  const tidy = (v: number) => (near(v, Math.round(v * 4) / 4, 1e-6) ? Math.round(v * 4) / 4 : v);
  return {...s, dials: Object.entries(turn).map(([id, list]) => ({id, list})), flags: at.map((x) => [x, tidy(height(s.kind, s.right, x))])};
}

// ---- the way down ----
const G = 5;
/** The push it starts with. */
const PUSH = 1.8;
export interface Ride {
  /** Where the sled is (its x) each 1/60 s. */
  xs: number[];
  /** The step it passes each flag at (-1: it doesn't). */
  at: number[];
  /** Over to the other side, turned back on a rise, at a break in the road, or no road in the picture at all. */
  end: 'over' | 'back' | 'gap' | 'none';
}
/** Where the sled stands before it goes: the first place on the road, from the left, with room for it in the picture (null: no road there). */
export function startOf({kind, x: [x0, x1], y: [y0, y1]}: Hill, n: Nums) {
  let x = x0 + 0.45;
  while (x < x1 && !(height(kind, n, x) >= y0 && height(kind, n, x) <= y1 - 0.9)) x += 0.01;
  return x > x1 - 0.5 ? null : x;
}
/** The sled on the road made with these numbers: it keeps to the road, faster the lower it is, and can't rise above where it began. */
export function ride(hill: Hill, n: Nums): Ride {
  const {kind, x: [x0, x1], y: [y0, y1], flags} = hill;
  const f = (x: number) => height(kind, n, x);
  const start = startOf(hill, n);
  if (start === null) return {xs: [], at: flags.map(() => -1), end: 'none'};
  let x = start;
  const top = f(x);
  const xs = [x];
  const at: number[] = flags.map(([fx]) => (near(fx, x, 0.01) ? 0 : -1));
  const ends = (end: Ride['end']): Ride => ({xs, at: flags.map(([fx, fy], i) => (at[i] >= 0 && near(f(fx), fy, 0.05) ? at[i] : -1)), end});
  const DT = 1 / 480;
  let back = 0;
  for (let i = 1; i < 480 * 14; i++) {
    const slope = (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
    const v2 = PUSH * PUSH + 2 * G * (top - f(x));
    if (v2 <= 0.004 && !back) back = i;
    const next = x + ((back ? -1 : 1) * Math.sqrt(Math.max(v2, 0.004)) * DT) / Math.sqrt(1 + slope * slope);
    if (kind === 'joint' && !back && x < n.j && next >= n.j) {
      const drop = f(n.j) - (n.m * n.j + n.b);
      if (!near(drop, 0, 0.01)) return xs.push(n.j - 1e-6), ends('gap');
    }
    if (!back) flags.forEach(([fx], k) => at[k] < 0 && x <= fx && next >= fx && (at[k] = xs.length));
    x = next;
    if (i % 8 === 0) xs.push(x);
    const y = f(x);
    if (x >= x1 || x <= x0 || y < y0 - 0.5 || y > y1 + 0.5) return ends(back ? 'back' : 'over');
    if (back && i - back > 480 * 0.7) return ends('back');
  }
  return ends('over');
}
/** Whether the sled passed all of its flags. */
export const passedAll = (r: Ride) => r.at.every((i) => i >= 0);

// ---- the function, written ----
/** A number in TeX: whole, or a fraction of 2, 3, 4. */
export function num(v: number, bare = false): string {
  const a = Math.abs(v);
  const s = v < 0 && !bare && !near(v, 0) ? '-' : '';
  for (const d of [1, 2, 3, 4]) {
    const n = Math.round(a * d);
    if (near(n / d, a)) return d === 1 ? `${s}${n}` : `${s}\\tfrac{${n}}{${d}}`;
  }
  return `${s}${String(Math.round(a * 10) / 10).replace('.', '{,}')}`;
}
/** The shift inside sin, in quarters of π. */
const quarter = (f: number) => (f === 0 ? '0' : f === 1 ? '\\tfrac{\\pi}{4}' : f === 2 ? '\\tfrac{\\pi}{2}' : f === 3 ? '\\tfrac{3\\pi}{4}' : '\\pi');
/** A dial's number, as it stands on it. */
export const onDial = (kind: Kind, id: string, v: number) => (kind === 'sin' && id === 'f' ? quarter(v) : num(v));
/** The letter of a dial. */
export const letter = (id: string) => (id === 'f' ? '\\varphi' : id);

/** The function in TeX, the numbers that can be turned in blue; without `n`, in letters. */
export function tex(h: Hill, n?: Nums): string {
  const turned = new Set(h.dials.map((d) => d.id));
  const blue = (id: string, s: string) => (turned.has(id) ? `{\\textcolor{blue}{${s}}}` : s);
  // In letters only where it is turned.
  const spelt = !n;
  const v = n ?? h.right;
  /** In front of something: 1 and −1 as one writes them. */
  const lead = (id: string) => (spelt && turned.has(id) ? blue(id, letter(id)) : blue(id, near(Math.abs(v[id]), 1) ? (v[id] < 0 ? '-' : '') : num(v[id])));
  /** Added at the end; a 0 is written only where it can be turned. */
  const tail = (id: string) => (spelt && turned.has(id) ? ` + ${blue(id, letter(id))}` : near(v[id], 0) ? (turned.has(id) ? blue(id, '\\,+\\,0') : '') : blue(id, `\\,${v[id] < 0 ? '-' : '+'}\\,${num(v[id], true)}`));
  /** x − h, as one writes it. */
  const from = (id: string) => (spelt && turned.has(id) ? `x - ${blue(id, letter(id))}` : near(v[id], 0) ? (turned.has(id) ? `x${blue(id, '-0')}` : 'x') : `x${blue(id, `${v[id] < 0 ? '+' : '-'}${num(v[id], true)}`)}`);
  switch (h.kind) {
    case 'line':
      return `y = ${near(v.k, 0) && !spelt ? blue('k', '0') : lead('k')}x${tail('b')}`;
    case 'abs':
      return `y = ${lead('a')}\\lvert ${from('h')}\\rvert${tail('k')}`;
    case 'square':
      return `y = ${lead('a')}(${from('h')})^2${tail('k')}`;
    case 'roots':
      return `y = ${lead('a')}(${from('p')})(${from('q')})`;
    case 'general': {
      const b = spelt ? ` + ${blue('b', 'b')}x` : near(v.b, 0) ? blue('b', '\\,+\\,0x') : blue('b', `\\,${v.b < 0 ? '-' : '+'}\\,${near(Math.abs(v.b), 1) ? '' : num(v.b, true)}x`);
      return `y = ${lead('a')}x^2${b}${tail('c')}`;
    }
    case 'cos':
      return `y = ${lead('a')}\\cos ${spelt && turned.has('n') ? blue('n', 'n') : blue('n', near(v.n, 1) ? '' : num(v.n))}x${tail('d')}`;
    case 'sin':
      return `y = ${lead('a')}\\sin (x + ${blue('f', spelt ? letter('f') : quarter(v.f))})${tail('d')}`;
    case 'half':
      return `y = ${spelt ? blue('a', 'a') : blue('a', num(v.a))}\\cdot\\left(\\tfrac12\\right)^x${tail('c')}`;
    case 'two':
      return `y = -2^{${from('h')}}${tail('c')}`;
    case 'joint':
      return `y = \\begin{cases} ${lead('m')}x${tail('b')}, & x < ${v.j} \\\\ ${lead('a')}(${from('h')})^2${tail('k')}, & x \\ge ${v.j} \\end{cases}`;
  }
}

/** A flag's x, as written on the axis (in π's on the hills of cos and sin). */
export function place(h: Hill, x: number) {
  if (h.x !== PI && !near(h.x[0], PI[0])) return num(x);
  const n = Math.round((x / Math.PI) * 2);
  return n === 0 ? '0' : `${n === 1 || n === 2 ? '' : n % 2 ? n : n / 2}\\pi${n % 2 ? '/2' : ''}`;
}
export const isPi = (h: Hill) => near(h.x[0], PI[0]);
const spot = (h: Hill, i: number) => `$(${place(h, h.flags[i][0])};\\ ${num(h.flags[i][1])})$`;

/** «2-оор», «4-өөр»: the number with its ending, as it is read. */
function by(v: number) {
  const a = Math.abs(v);
  const t = num(a);
  const read = t.includes('tfrac') ? (t.endsWith('{2}') ? 3 : Number(/\{(\d+)\}/.exec(t)![1])) : Number(t.at(-1));
  return `$${t}$-${read === 1 ? 'ээр' : read === 2 || read === 7 ? 'оор' : read === 4 || read === 9 ? 'өөр' : 'аар'}`;
}

/** The first flag the sled missed, and how far over it (or, below 0, under it) the road goes. */
export function missOf(h: Hill, n: Nums, r: Ride) {
  const i = r.at.findIndex((k) => k < 0);
  return {i, off: height(h.kind, n, h.flags[i][0]) - h.flags[i][1]};
}
/** What went wrong on the way down: the first flag it missed and by how much, or why the sled stopped. */
export function missed(h: Hill, n: Nums, r: Ride): string {
  if (r.end === 'none') return 'Зам зурагт багтсангүй.';
  const {i, off} = missOf(h, n, r);
  const [x] = h.flags[i];
  const far = Math.max(...r.xs);
  if (r.end === 'gap' && x > n.j - 1e-6) return `Зам $x = ${n.j}$ дээр тасарсан байна.`;
  if (x < r.xs[0]) return `Зам ${spot(h, i)} тугийн ${off > 0 ? 'дээгүүр' : 'доогуур'} гарч байна.`;
  if (far < x) return r.end === 'back' ? 'Чарга буцаад гулслаа. Зам эхэлсэн газраасаа өндөр болж байна.' : `Чарга ${spot(h, i)} тугт хүрэлгүй зургаас гарлаа.`;
  return `${spot(h, i)} тугийн ${off > 0 ? 'дээгүүр' : 'доогуур'} $${num(off, true)}$ нэгжээр өнгөрлөө.`;
}

/** Where to look for the first number that isn't right yet: how it is found, not what it is. */
export function hint(h: Hill, n: Nums): string {
  const f = h.flags;
  const wrong = (id: string) => h.dials.some((d) => d.id === id) && !near(n[id], h.right[id]);
  const rise = (i: number, j: number) => f[j][1] - f[i][1];
  const run = (i: number, j: number) => f[j][0] - f[i][0];
  const middle = '$d$ нь дундаж шугам: хамгийн дээд, доод цэгийн яг дунд.';
  switch (h.kind) {
    case 'line':
      if (wrong('k')) return `${spot(h, 0)}, ${spot(h, 1)} хоёр тугийн хооронд x ${by(run(0, 1))} өсөж, y ${by(rise(0, 1))} буурч байна. $k$ нь y-ийн өөрчлөлтийг x-ийнхэд хуваасан тоо, буурвал сөрөг.`;
      return near(f[0][0], 0) ? '$x = 0$ үед $y = b$. y тэнхлэг дээрх тугийг хар.' : `${spot(h, 0)} тугийн x, y-ийг томьёонд орлуулбал $b$ гарна.`;
    case 'abs':
      if (wrong('h')) return 'Замын орой хамгийн доод туг дээр байна. $h$ нь оройн x, томьёонд эсрэг тэмдэгтэй бичигдэнэ.';
      if (wrong('k')) return '$k$ нь оройн y.';
      return `Оройгоос баруун тийш x ${by(run(1, 2))} өсөхөд y ${by(rise(1, 2))} өсөж байна. $a$ нь y-ийн өсөлтийг x-ийнхэд хуваасан тоо.`;
    case 'square': {
      const down = h.right.a < 0;
      const [i, j] = down ? [0, 1] : [1, 2];
      if (wrong('h')) return `Параболын орой хамгийн ${down ? 'дээд' : 'доод'} туг дээр байна. $h$ нь оройн x, томьёонд эсрэг тэмдэгтэй бичигдэнэ.`;
      if (wrong('k')) return '$k$ нь оройн y.';
      return `Оройгоос x ${by(run(i, j))} холдоход y ${by(rise(i, j))} ${down ? 'буурч' : 'өсөж'} байна. $a \\cdot ${num(run(i, j))}^2$ нь энэ өөрчлөлттэй тэнцэнэ${down ? ', буурвал $a$ сөрөг' : ''}.`;
    }
    case 'roots':
      return '$x = p$, $x = q$ үед $y = 0$. x тэнхлэг дээрх хоёр тугийг хар.';
    case 'general':
      if (wrong('b')) return 'Хамгийн доод туг нь параболын орой. Оройн x нь $-\\dfrac{b}{2a}$, энд $2a = \\tfrac12$.';
      return near(f[0][0], 0) ? '$x = 0$ үед $y = c$. y тэнхлэг дээрх тугийг хар.' : `${spot(h, 0)} тугийн x, y-ийг томьёонд орлуулбал $c$ гарна.`;
    case 'cos':
      if (wrong('n')) return `Зам хамгийн доод цэгтээ $x = ${place(h, f[h.right.n === 2 ? 0 : 1][0])}$ дээр хүрч байна. $\\cos$ хамгийн бага утгаа $\\pi$ дээр авдаг тул энд $nx = \\pi$.`;
      if (wrong('a')) return n.a < 0 ? '$x = 0$ дээр зам хамгийн дээд цэгтээ байна, тэгэхээр $a$ эерэг.' : '$a$ нь далайц: хамгийн дээд, доод цэгийн зөрүүний хагас.';
      return middle;
    case 'sin':
      if (wrong('f')) return 'Замын хамгийн дээд цэг $x = 0$ дээр байна. $\\sin$ хамгийн их утгаа хаана авдаг вэ?';
      return middle;
    case 'half':
      if (wrong('a')) return `$x = ${num(f[0][0])}$-ээс $x = ${num(f[1][0])}$ хүртэл зам $\\tfrac{a}{${2 ** f[1][0]}}$ хэмжээгээр доошилно. Энэ хоёр тугийн өндрийн зөрүүг хар.`;
      return '$x$ ихсэх тусам зам $y = c$ шулуун руу ойртоно. Нэг тугийн x, y-ийг орлуулбал $c$ гарна.';
    case 'two':
      if (wrong('h')) return `$x = h$ үед $2^0 = 1$. Дараа нь x нэгээр өсөх бүрд 2, 4 болж, зам улам хурдан доошилно. Эхний тугаас ${by(rise(0, 1))}, дараа нь ${by(rise(1, 2))} доошилж байна.`;
      return 'Эхний туг дээр $2^{x-h} = 1$ тул $y$ нь $c$-ээс 1-ээр бага.';
    case 'joint':
      if (wrong('h')) return 'Хоёр дахь хэсэг нь парабол, орой нь хамгийн доод туг дээр байна. $h$ нь оройн x.';
      if (wrong('k')) return '$k$ нь параболын оройн y.';
      return `$x = ${h.right.j}$ дээр хоёр хэсэг ижил утгатай байвал зам тасрахгүй. Параболын утгыг олоод $b$-г гарга.`;
  }
}

/** What the hill has shown, once it is done: one line. */
export function fact(h: Hill): string {
  const n = h.right;
  const turned = (id: string) => h.dials.some((d) => d.id === id);
  switch (h.kind) {
    case 'line': {
      if (!turned('k')) return `Зам y тэнхлэгийг $b = ${num(n.b)}$ дээр огтолно.`;
      const x = near(n.k % 1, 0) ? 1 : near((n.k * 2) % 1, 0) ? 2 : 3;
      return `Налалт $k = ${num(n.k)}$: x ${by(x)} өсөхөд y ${by(x * n.k)} буурна.`;
    }
    case 'abs':
    case 'square':
      return `Орой нь $(${num(n.h)};\\ ${num(n.k)})$${turned('a') ? `, $a ${n.a < 0 ? '< 0$ тул салаа нь доошоо' : n.a < 1 ? '< 1$ тул налуу' : '> 1$ тул огцом'}` : ''}.`;
    case 'roots':
      return `Зам x тэнхлэгийг $${num(n.p)}$, $${num(n.q)}$ дээр огтолно.`;
    case 'general':
      return `Оройн x: $-\\dfrac{b}{2a} = ${num(-n.b / (2 * n.a))}$.`;
    case 'cos':
      return near(n.n, 1) ? `Далайц $${num(n.a)}$, дундаж шугам $y = ${num(n.d)}$.` : `Үе нь $\\dfrac{2\\pi}{n} = ${n.n === 2 ? '\\pi' : '4\\pi'}$.`;
    case 'sin':
      return '$\\sin\\left(x + \\tfrac{\\pi}{2}\\right) = \\cos x$.';
    case 'half':
      return `x нэгээр өсөх бүрд $\\left(\\tfrac12\\right)^x$ хоёр дахин багасаж, зам $y = ${num(n.c)}$ руу ойртоно.`;
    case 'two':
      return 'x нэгээр өсөх бүрд $2^{x-h}$ хоёр дахин ихэсдэг тул зам улам огцом болно.';
    case 'joint':
      return `$x = ${n.j}$ дээр хоёр хэсгийн утга хоёулаа $${num(height('joint', n, n.j))}$ тул зам тасралтгүй.`;
  }
}
