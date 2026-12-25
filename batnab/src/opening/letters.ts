// «Winter Pass» cut from ice (./film): each letter an outline drawn by hand, 100 tall, with a slanted edge all round and
// uneven facets in front, so the light runs over it as over the crown.
import {facets, type XY} from './animals';
import type {Mesh} from './world';

/** Outlines, counter-clockwise from the lower left; a letter's hole is cut in from the outline. */
const SHAPES: Record<string, string> = {
  W: '22 0 48 0 60 42 72 0 98 0 120 100 93 100 82 44 69 88 51 88 38 44 27 100 0 100',
  i: '0 0 26 0 26 68 0 68',
  // (The dot: a small crystal.)
  '.': '13 76 29 91 13 108 -3 91',
  n: '0 0 25 0 25 38 33 46 41 38 41 0 66 0 66 48 48 70 34 70 25 61 25 70 0 70',
  t: '32 0 54 0 54 20 42 20 36 27 36 50 52 50 52 70 36 70 36 97 11 88 11 70 0 70 0 50 11 50 11 20',
  e: '20 0 62 0 62 19 31 19 25 25.5 25 28 24.9 41 31 51.5 38 51.5 44 41 25.1 40.9 25.1 28.1 68 28 68 48 48 70 20 70 0 48 0 22',
  r: '0 0 25 0 25 36 34 47 50 47 50 70 37 70 25 59 25 70 0 70',
  P: '0 0 27 0 27 32 27 51.9 27.1 80 42 80 46 75 46 57 42 52 27.2 51.8 27.2 32.1 48 32 72 52 72 80 50 100 0 100',
  a: '22 0 36 0 42 8 42 0 67 0 67 70 42 70 42 62 42 42 42 28 36 20 32 20 25 29 25 41 32 50 36 50 41.9 42.1 41.9 62.1 36 70 20 70 0 50 0 20',
  s: '2 0 44 0 60 16 60 30 44 44 30 44 27 47.5 30 51 56 51 56 70 18 70 2 55 2 40 18 26 32 26 35 22.5 32 19 2 19',
};
const WIDE: Record<string, number> = {W: 120, i: 26, '.': 0, n: 66, t: 54, e: 68, r: 48, P: 72, a: 67, s: 60};

/** One letter: x, y, z and how high in the letter (0–1). */
function letter(name: string): Mesh {
  const v = SHAPES[name].split(' ').map(Number);
  const out = Array.from({length: v.length / 2}, (_, i): XY => [v[i * 2], v[i * 2 + 1]]);
  const n = out.length;
  const at: number[] = [];
  const index: number[] = [];
  const put = (x: number, y: number, z: number) => at.push(x, y, z, Math.min(1, Math.max(0, y / 100))) / 4 - 1;
  // Each corner a little inwards, for the slanted edge.
  const inner = out.map((p, i): XY => {
    const [a, b] = [out[(i + n - 1) % n], out[(i + 1) % n]];
    const side = (q: XY, r: XY): XY => {
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
      return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l];
    };
    const [m, k] = [side(a, p), side(p, b)];
    const s = Math.min(2.2, 1 / Math.max(0.3, 1 + m[0] * k[0] + m[1] * k[1]));
    return [p[0] + (m[0] + k[0]) * s * 5.5, p[1] + (m[1] + k[1]) * s * 5.5];
  });
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    const o = [a, b, c, d].map((p) => put(...p));
    index.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  };
  // (The cut to a hole has no edges of its own.)
  const cut = (i: number) => {
    const [a, b] = [out[i], out[(i + 1) % n]];
    return out.some((p, j) => j !== i && Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.4 && Math.hypot(out[(j + 1) % n][0] - a[0], out[(j + 1) % n][1] - a[1]) < 0.4);
  };
  const high = (i: number) => 9 + ((i * 7.31 + v[1] + v.length * 1.7) % 1) * 5 - 2.5;
  for (let i = 0; i < n; i++) {
    if (cut(i)) continue;
    const j = (i + 1) % n;
    quad([...out[i], 0], [...out[j], 0], [...inner[j], high(j)], [...inner[i], high(i)]);
    quad([...out[i], -16], [...out[j], -16], [...out[j], 0], [...out[i], 0]);
  }
  for (const [a, b, c] of facets(inner, n)) index.push(...[a, b, c].map((i) => put(...inner[i], high(i))));
  return {at: new Float32Array(at), size: 4, index: new Uint16Array(index)};
}

export interface Placed {
  mesh: Mesh;
  /** Where it stands in its word (its middle), and how wide the word is. */
  x: number;
  mid: XY;
  word: number;
  wide: number;
}
/** The two words, letter by letter. */
export function title(): Placed[] {
  return ['Wi.nter', 'Pass'].flatMap((w, word) => {
    let x = 0;
    const all = [...w].map((c) => {
      const here = c === '.' ? x - WIDE.i - 9 : x;
      if (c !== '.') x += WIDE[c] + 9;
      const mid: XY = c === '.' ? [13, 91] : [WIDE[c] / 2, c === 'W' || c === 'P' ? 50 : c === 't' ? 48 : 35];
      return {mesh: letter(c), x: here, mid, word, wide: 0};
    });
    return all.map((l) => ({...l, wide: x - 9}));
  });
}
