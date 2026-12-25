// Two colours to pick (components/ColorMaker): ready pairs, the last ones saved on this device, by chance, from a picture.
import {clamp, fromLch, toLch, type Lch} from './color';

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
