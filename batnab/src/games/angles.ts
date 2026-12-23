// «Өнцөг ол»: a picture with the angles given and one, x, to find. Drawn true to size, so a look helps, and the wrong
// answers are the slips that lead to them (180 for 90, the given angle itself, the half left out). Five levels: straight
// and right angles, crossing lines; triangles; parallel lines, outer angles, four-sided figures; circles and regular
// polygons; tangents, bisectors, two steps. `why` is the rule with its numbers. The check measures every picture again.
import {coin, int, pick, rnd, shuffle, withRng, type Rng} from '../lib/rand';

export type Pt = [number, number];

export interface Mark {
  /** At `v`, between the ways to `a` and to `b` (always under 180°). */
  v: string;
  a: string;
  b: string;
  /** What is written in it: degrees, or x. Nothing: a right angle's square, or one of two equal halves (`half`). */
  deg?: number;
  x?: true;
  right?: true;
  half?: 1 | 2;
}

export interface Figure {
  /** y up. */
  pts: Record<string, Pt>;
  lines: [string, string][];
  /** Its centre and radius. */
  circle?: [string, number];
  marks: Mark[];
  /** Sides of the same length. */
  ticks?: [string, string][];
  /** Parallel lines: an arrow on each. */
  arrows?: [string, string][];
  /** Points called by name. */
  names?: string[];
  /** The centre's name a little to the side: something is written over it. */
  aside?: true;
}

export interface Puzzle {
  fig: Figure;
  /** What the picture is, when it doesn't say it itself. */
  note?: string;
  answer: number;
  choices: number[];
  level: number;
  kind: string;
  /** The rule, with its numbers. */
  why: string;
}

const rad = (d: number) => (d * Math.PI) / 180;
const at = (r: number, deg: number, [x, y]: Pt = [0, 0]): Pt => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
/** A multiple of `step`, none of `but`. */
const deg = (lo: number, hi: number, step = 5, ...but: number[]) => {
  for (;;) {
    const d = int(Math.ceil(lo / step), Math.floor(hi / step)) * step;
    if (!but.includes(d)) return d;
  }
};
/** The third point of a triangle on (0, 0) – (1, 0) with these angles there. */
const third = (a: number, b: number): Pt => at(Math.sin(rad(b)) / Math.sin(rad(a + b)), a);

interface Made {
  fig: Figure;
  note?: string;
  answer: number;
  slips: number[];
  why: string;
}

const MAKERS: Record<string, () => Made>[] = [
  {
    straight: () => {
      const a = deg(30, 150, 5, 90);
      return {
        fig: {pts: {O: [0, 0], A: [-1, 0], B: [1, 0], C: at(0.95, a)}, lines: [['A', 'B'], ['O', 'C']], marks: [{v: 'O', a: 'B', b: 'C', deg: a}, {v: 'O', a: 'C', b: 'A', x: true}]},
        answer: 180 - a,
        slips: [a, Math.abs(90 - a), 200 - a, 170 - a],
        why: `Хамар өнцгүүдийн нийлбэр 180°: 180 − ${a} = ${180 - a}`,
      };
    },
    cross: () => {
      const a = deg(35, 145, 5, 90);
      const pts = {O: [0, 0], A: at(1, 0), B: at(1, a), C: at(1, 180), D: at(1, 180 + a)} satisfies Record<string, Pt>;
      const same = coin();
      return {
        fig: {pts, lines: [['A', 'C'], ['B', 'D']], marks: [{v: 'O', a: 'A', b: 'B', deg: a}, {v: 'O', a: same ? 'C' : 'B', b: same ? 'D' : 'C', x: true}]},
        answer: same ? a : 180 - a,
        slips: [same ? 180 - a : a, Math.abs(90 - a), same ? a - 10 : 170 - a, same ? a + 10 : 190 - a],
        why: same ? `Босоо өнцгүүд тэнцүү: x = ${a}` : `Хамар өнцгүүдийн нийлбэр 180°: 180 − ${a} = ${180 - a}`,
      };
    },
    corner: () => {
      const a = deg(25, 65);
      return {
        // (The right angle is marked on the other side of the upright, clear of the two asked about.)
        fig: {pts: {O: [0, 0], A: [1.1, 0], B: [0, 1], C: at(1, a), D: [-0.75, 0]}, lines: [['D', 'A'], ['O', 'B'], ['O', 'C']], marks: [{v: 'O', a: 'B', b: 'D', right: true}, {v: 'O', a: 'A', b: 'C', deg: a}, {v: 'O', a: 'C', b: 'B', x: true}]},
        answer: 90 - a,
        slips: [a, 180 - a, 100 - a, 80 - a],
        why: `Тэгш өнцөг 90°: 90 − ${a} = ${90 - a}`,
      };
    },
  },
  {
    triangle: () => {
      for (;;) {
        const [a, b] = [deg(35, 100, 5, 90), deg(35, 100, 5, 90)];
        const c = 180 - a - b;
        if (c < 30 || c === 90) continue;
        return {
          fig: {pts: {A: [0, 0], B: [1, 0], C: third(a, b)}, lines: [['A', 'B'], ['B', 'C'], ['C', 'A']], marks: [{v: 'A', a: 'B', b: 'C', deg: a}, {v: 'B', a: 'A', b: 'C', deg: b}, {v: 'C', a: 'A', b: 'B', x: true}]},
          answer: c,
          slips: [180 - a, 180 - b, c + 10, c - 10, a + b < 180 ? a + b : 0],
          why: `Гурвалжны өнцгүүдийн нийлбэр 180°: 180 − ${a} − ${b} = ${c}`,
        };
      }
    },
    isosceles: () => {
      const top = deg(40, 110, 10, 60, 90);
      const base = (180 - top) / 2;
      const down = coin();
      return {
        fig: {
          pts: {A: [0, 0], B: [1, 0], C: third(base, base)},
          lines: [['A', 'B'], ['B', 'C'], ['C', 'A']],
          ticks: [['A', 'C'], ['B', 'C']],
          marks: down ? [{v: 'C', a: 'A', b: 'B', deg: top}, {v: 'A', a: 'B', b: 'C', x: true}] : [{v: 'A', a: 'B', b: 'C', deg: base}, {v: 'C', a: 'A', b: 'B', x: true}],
        },
        answer: down ? base : top,
        slips: down ? [top, 180 - top, base + 10, base - 10] : [base, 180 - base, top + 10, top - 10],
        why: down ? `Адил хажуут гурвалжны суурийн өнцгүүд тэнцүү: (180 − ${top}) : 2 = ${base}` : `Суурийн хоёр өнцөг тэнцүү: 180 − 2 · ${base} = ${top}`,
      };
    },
    rightTriangle: () => {
      const a = deg(25, 65, 5, 45);
      return {
        fig: {pts: {A: [0, 0], B: [Math.cos(rad(a)), 0], C: [Math.cos(rad(a)), Math.sin(rad(a))]}, lines: [['A', 'B'], ['B', 'C'], ['C', 'A']], marks: [{v: 'B', a: 'A', b: 'C', right: true}, {v: 'A', a: 'B', b: 'C', deg: a}, {v: 'C', a: 'A', b: 'B', x: true}]},
        answer: 90 - a,
        slips: [a, 180 - a, 100 - a, 80 - a],
        why: `Тэгш өнцөгт гурвалжны хоёр хурц өнцгийн нийлбэр 90°: 90 − ${a} = ${90 - a}`,
      };
    },
  },
  {
    parallel: () => {
      const t = deg(45, 135, 5, 90);
      const c = 0.5 / Math.tan(rad(t));
      const pts: Record<string, Pt> = {A: [-1.2, 0.5], B: [1.2, 0.5], C: [-1.2, -0.5], D: [1.2, -0.5], P: [c, 0.5], Q: [-c, -0.5], S: at(0.45, t, [c, 0.5]), T: at(0.45, t + 180, [-c, -0.5])};
      const way = pick(['corresponding', 'alternate', 'inside'] as const);
      const given = way === 'inside' ? 180 - t : t;
      const mark: Mark = way === 'corresponding' ? {v: 'P', a: 'B', b: 'S', deg: given} : way === 'alternate' ? {v: 'P', a: 'A', b: 'Q', deg: given} : {v: 'P', a: 'B', b: 'Q', deg: given};
      return {
        fig: {pts, lines: [['A', 'B'], ['C', 'D'], ['S', 'T']], arrows: [['A', 'B'], ['C', 'D']], marks: [mark, {v: 'Q', a: 'D', b: 'P', x: true}]},
        note: 'Параллель шулуунууд',
        answer: t,
        slips: [180 - t, Math.abs(90 - t), t + 10, t - 10],
        why: way === 'corresponding' ? `Харгалзах өнцгүүд тэнцүү: x = ${t}` : way === 'alternate' ? `Солбисон өнцгүүд тэнцүү: x = ${t}` : `Нэг талын дотоод өнцгүүдийн нийлбэр 180°: 180 − ${given} = ${t}`,
      };
    },
    outer: () => {
      for (;;) {
        const [a, c] = [deg(35, 75), deg(35, 75)];
        const x = a + c;
        if (x < 75 || x > 130 || x === 90) continue;
        return {
          fig: {pts: {A: [0, 0], B: [1, 0], C: third(a, 180 - x), D: [1.55, 0]}, lines: [['A', 'D'], ['B', 'C'], ['C', 'A']], marks: [{v: 'A', a: 'B', b: 'C', deg: a}, {v: 'C', a: 'A', b: 'B', deg: c}, {v: 'B', a: 'D', b: 'C', x: true}]},
          answer: x,
          slips: [180 - x, 180 - a, 180 - c, x + 10, x - 10],
          why: `Гадаад өнцөг нь хамар биш хоёр өнцгийн нийлбэр: ${a} + ${c} = ${x}`,
        };
      }
    },
    four: () => {
      for (;;) {
        const [a, b, c] = [deg(60, 125), deg(60, 125), deg(60, 125)];
        const d = 360 - a - b - c;
        if (d < 60 || d > 130 || [a, b, c, d].includes(90)) continue;
        // D is on the ray from A; C is where the side from D meets the ray from B.
        const D = at(0.55 + rnd() * 0.35, a);
        const [u, w] = [at(1, a + 180 + d), at(1, 180 - b)];
        const det = -u[0] * w[1] + u[1] * w[0];
        if (Math.abs(det) < 0.05) continue;
        const [ex, ey] = [1 - D[0], -D[1]];
        const s = (-ex * w[1] + ey * w[0]) / det;
        const q = (u[0] * ey - u[1] * ex) / det;
        if (s < 0.5 || s > 1.5 || q < 0.5 || q > 1.3) continue;
        return {
          fig: {pts: {A: [0, 0], B: [1, 0], C: at(q, 180 - b, [1, 0]), D}, lines: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']], marks: [{v: 'A', a: 'B', b: 'D', deg: a}, {v: 'B', a: 'A', b: 'C', deg: b}, {v: 'C', a: 'B', b: 'D', deg: c}, {v: 'D', a: 'A', b: 'C', x: true}]},
          answer: d,
          slips: [180 - d, d + 10, d - 10, d + 20],
          why: `Дөрвөн өнцөгтийн өнцгүүдийн нийлбэр 360°: 360 − ${a} − ${b} − ${c} = ${d}`,
        };
      }
    },
    slanted: () => {
      const a = deg(45, 135, 5, 90);
      const D = at(0.8, a);
      const same = coin();
      return {
        fig: {pts: {A: [0, 0], B: [1.25, 0], C: [1.25 + D[0], D[1]], D}, lines: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']], marks: [{v: 'A', a: 'B', b: 'D', deg: a}, same ? {v: 'C', a: 'B', b: 'D', x: true} : {v: 'B', a: 'A', b: 'C', x: true}]},
        note: 'Параллелограмм',
        answer: same ? a : 180 - a,
        slips: [same ? 180 - a : a, Math.abs(90 - a), same ? a + 10 : 190 - a, same ? a - 10 : 170 - a],
        why: same ? `Параллелограммын эсрэг өнцгүүд тэнцүү: x = ${a}` : `Параллелограммын нэг талын хоёр өнцгийн нийлбэр 180°: 180 − ${a} = ${180 - a}`,
      };
    },
  },
  {
    central: () => {
      const c = deg(80, 150, 10);
      const pts = {O: [0, 0], A: at(1, -90 - c / 2), B: at(1, -90 + c / 2), C: at(1, 90 + int(-3, 3) * 10)} satisfies Record<string, Pt>;
      const half = rnd() < 0.6;
      const [o, i]: Mark[] = [{v: 'O', a: 'A', b: 'B', ...(half ? {deg: c} : {x: true as const})}, {v: 'C', a: 'A', b: 'B', ...(half ? {x: true as const} : {deg: c / 2})}];
      return {
        fig: {pts, lines: [['O', 'A'], ['O', 'B'], ['C', 'A'], ['C', 'B']], circle: ['O', 1], marks: half ? [o, i] : [i, o], names: ['O'], aside: true},
        note: 'O нь тойргийн төв',
        answer: half ? c / 2 : c,
        slips: half ? [c, 180 - c, c / 2 + 10, c / 2 - 10] : [c / 2, 180 - c, 180 - c / 2, c + 10, c - 10],
        why: half ? `Багтсан өнцөг нь төв өнцгийн хагас: ${c} : 2 = ${c / 2}` : `Төв өнцөг нь багтсан өнцгөөс 2 дахин их: 2 · ${c / 2} = ${c}`,
      };
    },
    diameter: () => {
      const a = deg(25, 65, 5, 45);
      return {
        fig: {pts: {O: [0, 0], A: [-1, 0], B: [1, 0], C: at(1, 2 * a)}, lines: [['A', 'B'], ['A', 'C'], ['B', 'C']], circle: ['O', 1], marks: [{v: 'A', a: 'B', b: 'C', deg: a}, {v: 'B', a: 'A', b: 'C', x: true}], names: ['A', 'B', 'O']},
        note: 'AB нь диаметр',
        answer: 90 - a,
        slips: [a, 180 - 2 * a, 2 * a, 100 - a],
        why: `Диаметрт тулсан багтсан өнцөг 90°. Тэгэхээр 90 − ${a} = ${90 - a}`,
      };
    },
    regular: () => {
      const n = pick([5, 6, 8, 9, 10]);
      const pts = Object.fromEntries(Array.from({length: n}, (_, i) => [`P${i}`, at(1, 90 + (i * 360) / n)])) as Record<string, Pt>;
      const sum = (n - 2) * 180;
      return {
        fig: {pts, lines: Array.from({length: n}, (_, i): [string, string] => [`P${i}`, `P${(i + 1) % n}`]), marks: [{v: 'P0', a: 'P1', b: `P${n - 1}`, x: true}]},
        note: `Зөв ${n} өнцөгт`,
        answer: sum / n,
        slips: [360 / n, sum / n - 20, sum / n + 10, sum / n - 10],
        why: `${n} өнцөгтийн өнцгүүдийн нийлбэр (${n} − 2) · 180 = ${sum}. Нэг нь ${sum} : ${n} = ${sum / n}`,
      };
    },
    sameArc: () => {
      const a = deg(30, 60);
      const pts = {O: [0, 0], A: at(1, -90 - a), B: at(1, -90 + a), C: at(1, 58), D: at(1, 122)} satisfies Record<string, Pt>;
      return {
        fig: {pts, lines: [['C', 'A'], ['C', 'B'], ['D', 'A'], ['D', 'B']], circle: ['O', 1], marks: [{v: 'D', a: 'A', b: 'B', deg: a}, {v: 'C', a: 'A', b: 'B', x: true}]},
        answer: a,
        slips: [2 * a, 90 - a, 180 - 2 * a, a + 10],
        why: `Нэг нуманд тулсан багтсан өнцгүүд тэнцүү: x = ${a}`,
      };
    },
  },
  {
    cyclic: () => {
      for (;;) {
        const s = [deg(50, 130, 10), deg(50, 130, 10), deg(50, 130, 10)];
        const last = 360 - s[0] - s[1] - s[2];
        const a = (s[1] + s[2]) / 2;
        if (last < 50 || last > 130 || a === 90) continue;
        const from = 200;
        const pts = {O: [0, 0], A: at(1, from), B: at(1, from + s[0]), C: at(1, from + s[0] + s[1]), D: at(1, from + s[0] + s[1] + s[2])} satisfies Record<string, Pt>;
        return {
          fig: {pts, lines: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']], circle: ['O', 1], marks: [{v: 'A', a: 'B', b: 'D', deg: a}, {v: 'C', a: 'B', b: 'D', x: true}]},
          answer: 180 - a,
          slips: [a, Math.abs(90 - a), 360 - 2 * a < 180 ? 360 - 2 * a : 0, 190 - a, 170 - a],
          why: `Тойрогт багтсан дөрвөн өнцөгтийн эсрэг өнцгүүдийн нийлбэр 180°: 180 − ${a} = ${180 - a}`,
        };
      }
    },
    tangents: () => {
      const p = deg(50, 100, 10, 90);
      const pts = {O: [0, 0], P: [1 / Math.sin(rad(p / 2)), 0], A: at(1, 90 - p / 2), B: at(1, p / 2 - 90)} satisfies Record<string, Pt>;
      const there = coin();
      return {
        fig: {pts, lines: [['P', 'A'], ['P', 'B'], ['O', 'A'], ['O', 'B']], circle: ['O', 1], marks: [{v: 'P', a: 'A', b: 'B', ...(there ? {deg: p} : {x: true as const})}, {v: 'O', a: 'A', b: 'B', ...(there ? {x: true as const} : {deg: 180 - p})}], names: ['O', 'P', 'A', 'B']},
        note: 'PA, PB нь шүргэгч, O нь төв',
        answer: there ? 180 - p : p,
        slips: there ? [p, 2 * p, 90 - p / 2, 190 - p] : [180 - p, 90 - p / 2, p + 10, p - 10],
        why: `Шүргэгч радиустай 90° үүсгэнэ: 360 − 90 − 90 − ${there ? p : 180 - p} = ${there ? 180 - p : p}`,
      };
    },
    bisectors: () => {
      for (;;) {
        const a = deg(60, 100, 10, 90);
        const b = deg(40, 100, 10);
        const c = 180 - a - b;
        if (c < 40) continue;
        return {
          fig: {pts: {B: [0, 0], C: [1, 0], A: third(b, c), I: third(b / 2, c / 2)}, lines: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['B', 'I'], ['C', 'I']], marks: [{v: 'B', a: 'C', b: 'I', half: 1}, {v: 'B', a: 'I', b: 'A', half: 1}, {v: 'C', a: 'B', b: 'I', half: 2}, {v: 'C', a: 'I', b: 'A', half: 2}, {v: 'A', a: 'B', b: 'C', deg: a}, {v: 'I', a: 'B', b: 'C', x: true}]},
          note: 'Хоёр биссектрис огтлолцжээ',
          answer: 90 + a / 2,
          slips: [180 - a, 90 - a / 2, 2 * a, 100 + a / 2],
          why: `Доод хоёр өнцгийн хагасын нийлбэр (180 − ${a}) : 2 = ${90 - a / 2}. Тэгэхээр 180 − ${90 - a / 2} = ${90 + a / 2}`,
        };
      }
    },
    chord: () => {
      const c = deg(60, 120, 10);
      const pts = {O: [0, 0], A: [0, -1], S: [-1.25, -1], T: [1.25, -1], B: at(1, -90 + c)} satisfies Record<string, Pt>;
      const h = 90 - c / 2;
      return {
        fig: {pts, lines: [['S', 'T'], ['O', 'A'], ['O', 'B'], ['A', 'B']], circle: ['O', 1], marks: [{v: 'O', a: 'A', b: 'B', deg: c}, {v: 'A', a: 'T', b: 'B', x: true}], names: ['O', 'A', 'B']},
        note: 'A цэгт шүргэгч татав, O нь төв',
        answer: c / 2,
        slips: [c, h, 180 - c, c / 2 + 10],
        why: `OA = OB тул A дээрх өнцөг (180 − ${c}) : 2 = ${h}. Шүргэгч радиустай 90°: 90 − ${h} = ${c / 2}`,
      };
    },
    twoSteps: () => {
      const b = deg(50, 75, 5, 60);
      return {
        fig: {pts: {B: [0, 0], C: [1, 0], A: third(b, b), D: [1.6, 0]}, lines: [['B', 'D'], ['A', 'B'], ['A', 'C']], ticks: [['A', 'B'], ['A', 'C']], marks: [{v: 'C', a: 'D', b: 'A', deg: 180 - b}, {v: 'A', a: 'B', b: 'C', x: true}]},
        answer: 180 - 2 * b,
        slips: [b, 180 - b, 2 * b < 180 ? 2 * b : 0, 190 - 2 * b],
        why: `Суурийн өнцөг 180 − ${180 - b} = ${b}. Хоёр суурийн өнцөг тэнцүү: 180 − 2 · ${b} = ${180 - 2 * b}`,
      };
    },
  },
];

export const KINDS = MAKERS.map((m) => Object.keys(m));

/** The picture turned over or tilted a little, so the same kind doesn't look the same twice. */
function turned(fig: Figure): Figure {
  const flip = coin() ? -1 : 1;
  const over = !fig.circle && rnd() < 0.3 ? -1 : 1;
  const tilt = rad(int(-12, 12));
  const pts = Object.fromEntries(
    Object.entries(fig.pts).map(([k, [x, y]]): [string, Pt] => {
      const [u, v] = [x * flip, y * over];
      return [k, [u * Math.cos(tilt) - v * Math.sin(tilt), u * Math.sin(tilt) + v * Math.cos(tilt)]];
    }),
  );
  return {...fig, pts};
}

/** A puzzle of one kind (as KINDS lists them), from `rng` when given. */
export function puzzleOf(level: number, kind: string, rng?: Rng): Puzzle {
  return withRng(rng, () => {
    const m = MAKERS[level - 1][kind]();
    const wrong: number[] = [];
    const more = [m.answer + 15, m.answer - 15, m.answer + 5, m.answer - 5, m.answer + 20, m.answer - 20, m.answer + 30];
    for (const s of [...shuffle(m.slips), ...more]) if (wrong.length < 3 && s >= 10 && s < 180 && s !== m.answer && !wrong.includes(s)) wrong.push(s);
    return {fig: turned(m.fig), note: m.note, answer: m.answer, choices: shuffle([m.answer, ...wrong]), level, kind, why: m.why};
  });
}

/** A puzzle at `level` (1–5): mostly the level's own, now and then one from below, never the kind just given. */
export function puzzleAt(level: number, last?: Puzzle, rng?: Rng): Puzzle {
  const lv = Math.min(5, Math.max(1, level));
  return withRng(rng, () => {
    const from = lv > 1 && rnd() < 0.25 ? int(1, lv - 1) : lv;
    return puzzleOf(from, pick(KINDS[from - 1].filter((k) => k !== last?.kind)));
  });
}

/** The level of the n-th puzzle in the day's challenge. */
export const levelOfPuzzle = (n: number) => Math.min(5, 1 + Math.floor(n / 3));
