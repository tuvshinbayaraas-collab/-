// The country the opening flies over (./film): the season's own road, from a ger in the taiga over the ice of Lake Khövsgöl
// up the Altai, made here from a few formulas, in flat facets. x: across, y: up, z: along the road.
import {seeded} from '../lib/rand';

export type V3 = [number, number, number];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f));
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const fbm = (x: number, y: number) => (noise(x, y) * 4 + noise(x * 2.1 + 5, y * 2.1) * 2 + noise(x * 4.3, y * 4.3 + 9)) / 7;
/** Sharp crests. */
const crest = (x: number, y: number) => {
  const r = (a: number, b: number) => 1 - Math.abs(2 * noise(a, b) - 1);
  return (r(x, y) * 4 + r(x * 2.2 + 3, y * 2.2) * 2 + r(x * 4.7, y * 4.7 + 7)) / 7;
};

// ---- the road ----
/** Where the lake's ice begins and ends, and the top of the mountain. */
export const [LAKE, SHORE, TOP] = [228, 486, 776];
/** The levels, along the road: eight in the taiga, eight on the ice, eight up the mountain. */
export const LEVEL_Z = Array.from({length: 24}, (_, i) => (i < 8 ? 30 + i * 25 : i < 16 ? 250 + (i - 8) * 29 : 520 + (i - 16) * 33));
const lands = (z: number) => {
  const [a, b] = [smooth(LAKE - 24, LAKE + 10, z), smooth(SHORE - 12, SHORE + 34, z)];
  return [1 - a, a * (1 - b), a * b];
};
/** How far to the side the road is: winding through the trees, a sine wave over the ice, bends up the slope. */
export function roadX(z: number) {
  const [t, l, a] = lands(z);
  const up = clamp((z - SHORE) / (TOP - SHORE));
  return t * (12 * Math.sin(z * 0.029) + 6 * Math.sin(z * 0.066 + 0.8) - 4.3) + l * 19 * Math.sin((z - LAKE) * 0.0487) + a * 24 * (1 - up) * Math.sin((z - SHORE) * 0.049);
}
/** The mountain itself, without its crags. */
const massif = (x: number, z: number) => {
  const r = Math.hypot(x * 0.95, (z - TOP) * 0.7);
  return 104 * Math.exp(-r / 72) + 42 * Math.exp(-((r / 34) ** 2));
};
/** The ground's height. */
export function ground(x: number, z: number) {
  const [t, l, a] = lands(z);
  const off = Math.abs(x - roadX(z));
  const wide = Math.abs(x);
  let h = 0;
  if (t > 0) h += t * (2.2 + 7 * (fbm(x * 0.03, z * 0.03) - 0.4) * smooth(4, 40, off) + 74 * crest(x * 0.012, z * 0.012 + 4) * smooth(62, 190, wide));
  if (l > 0) {
    const edge = 96 + 34 * noise(z * 0.024, x > 0 ? 3 : 8);
    h += l * (-2.5 + 4 * smooth(edge - 8, edge + 4, wide) + 92 * crest(x * 0.011 + 6, z * 0.011) * smooth(edge, edge + 120, wide));
  }
  if (a > 0) h += a * (massif(x, z) + 46 * (crest(x * 0.021, z * 0.021) - 0.5) * smooth(5, 60, off) * smooth(26, 90, Math.hypot(x, z - TOP)) + 60 * crest(x * 0.012 + 2, z * 0.012) * smooth(90, 210, wide));
  return h;
}
/** The road's own height (over the ice, just on it). */
export const roadY = (z: number) => Math.max(ground(roadX(z), z), 0.05);
export const onRoad = (z: number, up = 0): V3 => [roadX(z), roadY(z) + up, z];

// ---- the meshes ----
export interface Mesh {
  /** x, y, z and what else each corner has (`size` numbers in all). */
  at: Float32Array;
  size: number;
  index: Uint16Array;
}
/** The ground, in uneven facets: each corner with how far to the side the road is at it. */
export function land(): Mesh {
  const [cols, rows] = [76, 236];
  const at = new Float32Array((cols + 1) * (rows + 1) * 4);
  const index = new Uint16Array(cols * rows * 6);
  let n = 0;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1;
      const step = 230 * (Math.abs(u) + 0.012) ** 1.55;
      const edge = i === 0 || i === cols || j === 0 || j === rows ? 0 : 1;
      const wide = 1.4 + 5 * Math.abs(u);
      const x = Math.sign(u) * step + (hash(i, j) - 0.5) * wide * edge;
      const z = -70 + (j / rows) * 960 + (hash(i + 99, j) - 0.5) * 2.6 * edge;
      at.set([x, ground(x, z), z, roadX(z)], n);
      n += 4;
    }
  n = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const [b, c, d] = [a + 1, a + cols + 1, a + cols + 2];
      index.set((i + j) % 2 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], n);
      n += 6;
    }
  return {at, size: 4, index};
}

/** A spruce one unit tall: three tiers, each with how much snow lies there. */
export function spruce(): Mesh {
  const at: number[] = [];
  const index: number[] = [];
  const tiers = [
    [0.02, 0.5, 0.27],
    [0.28, 0.74, 0.2],
    [0.55, 1, 0.125],
  ];
  tiers.forEach(([lo, hi, r], k) => {
    for (let i = 0; i < 6; i++) {
      const [p, q] = [i, i + 1].map((s) => (s / 6) * Math.PI * 2 + k * 0.5);
      const o = at.length / 4;
      at.push(0, hi, 0, 1, Math.cos(p) * r, lo + (i % 2) * 0.03, Math.sin(p) * r, 0.15, Math.cos(q) * r, lo + ((i + 1) % 2) * 0.03, Math.sin(q) * r, 0.15);
      index.push(o, o + 2, o + 1);
    }
  });
  return {at: new Float32Array(at), size: 4, index: new Uint16Array(index)};
}
/** Where the trees stand: x, y, z, how tall. */
export function woods() {
  const r = seeded(26);
  const out: number[] = [];
  const add = (x: number, z: number, tall: number) => out.push(x, ground(x, z) - 0.2, z, tall);
  for (let i = 0; i < 2100; i++) {
    const z = -62 + r() * 306;
    const x = roadX(z) + (r() < 0.5 ? -1 : 1) * (5.2 + 104 * r() ** 1.7);
    if (Math.hypot(x - roadX(2), z - 4) < 15 || (z < 0 && Math.abs(x - roadX(z)) < 12)) continue;
    if (noise(x * 0.05, z * 0.05) < 0.36 || (z > LAKE - 18 && ground(x, z) < 0.6)) continue;
    add(x, z, 4.4 + 5.4 * r());
  }
  // (By the road, for the light to run past.)
  for (let i = 0; i < 150; i++) {
    const z = 24 + r() * 118;
    const x = roadX(z) + (i % 2 ? -1 : 1) * (5.8 + 5 * r());
    add(x, z, 3.6 + 4.4 * r());
  }
  for (let i = 0; i < 260; i++) {
    const z = SHORE + 6 + r() * 120;
    const x = roadX(z) + (r() < 0.5 ? -1 : 1) * (9 + 70 * r());
    if (ground(x, z) > 1) add(x, z, 3 + 3 * r());
  }
  return new Float32Array(out);
}

/** The ger the road begins at: x, y, z and which part (0 felt, 1 bands, 2 door, 3 the crown's opening, lit). */
export function ger(): Mesh {
  const at: number[] = [];
  const index: number[] = [];
  const N = 14;
  const ring = (r: number, y: number, part: number, k = 0) => Array.from({length: N}, (_, i) => [Math.cos(((i + k) / N) * Math.PI * 2) * r, y, Math.sin(((i + k) / N) * Math.PI * 2) * r, part]);
  const band = (a: number[][], b: number[][], skip?: (i: number) => boolean) => {
    for (let i = 0; i < N; i++) {
      if (skip?.(i)) continue;
      const o = at.length / 4;
      const j = (i + 1) % N;
      at.push(...a[i], ...a[j], ...b[i], ...b[j]);
      index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  };
  band(ring(4.4, 0, 0), ring(4.4, 1.1, 0));
  band(ring(4.46, 1.1, 1), ring(4.46, 1.35, 1));
  band(ring(4.4, 1.35, 0), ring(4.4, 2.5, 0));
  band(ring(4.7, 2.45, 0), ring(1.15, 4.35, 0));
  band(ring(1.15, 4.35, 3), ring(0.5, 4.7, 3));
  // The door, towards whoever is watching.
  const o = at.length / 4;
  at.push(-0.85, 0, -4.62, 2, 0.85, 0, -4.62, 2, -0.85, 2.1, -4.62, 2, 0.85, 2.1, -4.62, 2);
  index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  return {at: new Float32Array(at), size: 4, index: new Uint16Array(index)};
}

/** The crown on the top: a ring of ice with tall and short crystals. x, y, z and how high in the crown (0–1). */
export function crown(): Mesh {
  const at: number[] = [];
  const index: number[] = [];
  const tri = (a: V3, b: V3, c: V3) => {
    const o = at.length / 4;
    for (const p of [a, b, c]) at.push(...p, clamp(p[1] / 3.4));
    index.push(o, o + 1, o + 2);
  };
  const N = 10;
  for (let i = 0; i < N; i++) {
    const [p, q] = [i, i + 1].map((s) => (s / N) * Math.PI * 2);
    const tall = i % 2 ? 1.9 : 3.4;
    const pt = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    const m = (p + q) / 2;
    const [a, b, c, d] = [pt(p, 2.5, 0), pt(q, 2.5, 0), pt(p, 2.62, 0.8), pt(q, 2.62, 0.8)];
    tri(a, c, b);
    tri(b, c, d);
    const tip = pt(m, 3 + tall * 0.12, tall);
    const [out, inn] = [pt(m, 2.98, 0.7), pt(m, 2.3, 0.7)];
    tri(c, tip, out);
    tri(out, tip, d);
    tri(d, tip, inn);
    tri(inn, tip, c);
  }
  return {at: new Float32Array(at), size: 4, index: new Uint16Array(index)};
}
