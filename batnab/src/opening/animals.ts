// The season's animals as stars joined by lines (./film): each an outline drawn by hand, going right, y up, about 100 long,
// with a few stars inside; the lines between them are worked out here (ears clipped, then flipped to the rounder pairs).
export type XY = [number, number];
interface Drawn {
  /** The outline, from the nose over the back, and the stars inside it. */
  out: string;
  in: string;
  /** Lines of their own: antlers, a mane, whiskers. */
  more?: string[];
  /** How high the legs begin, and how far they swing. */
  leg: number;
  swing: number;
}
const DRAWN = {
  hare: {
    out: '89 51 84 58 79 61 66 73 55 77 62 67 70 60 62 59 50 63 36 62 24 55 18 58 13 53 18 47 9 38 -2 27 -8 17 -3 15 6 24 18 31 27 33 36 38 50 40 61 37 74 27 88 18 92 21 82 31 74 40 80 45 87 46',
    in: '80 54 70 50 58 51 44 52 30 47 22 41',
    leg: 42,
    swing: 5,
  },
  reindeer: {
    out: '94 57 87 64 82 68 76 67 71 62 61 61 46 58 31 60 22 57 17 51 21 47 21 38 12 27 7 9 12 8 19 26 31 33 32 21 26 8 31 7 38 22 41 35 52 36 58 34 55 21 47 11 51 8 61 20 65 34 79 27 76 14 81 13 85 30 73 41 77 48 82 54 91 52',
    in: '84 60 73 54 62 50 49 48 35 48 27 46',
    more: ['80 67 78 78 68 88 66 100 74 108', '78 78 88 82 92 90', '68 88 58 92 52 101', '66 100 58 107', '82 67 86 74 96 76'],
    leg: 37,
    swing: 4,
  },
  fox: {
    out: '97 47 88 54 83 57 81 69 74 59 66 56 52 55 37 55 27 53 14 60 -2 60 -14 51 -4 44 12 42 26 42 25 31 14 22 9 6 14 5 21 18 35 30 38 20 41 5 46 5 44 21 49 35 60 35 57 20 51 6 56 5 63 18 68 33 78 22 87 9 91 12 84 25 76 38 81 44 88 43',
    in: '84 51 74 48 61 46 47 45 36 43 12 52 0 53',
    leg: 36,
    swing: 5,
  },
  horse: {
    out: '99 63 93 71 88 76 87 84 82 77 74 73 65 63 52 58 38 60 28 57 14 61 0 54 -9 42 4 46 16 49 24 47 24 36 11 25 -3 15 -6 9 1 9 16 20 32 31 30 20 19 9 23 5 36 17 42 34 54 35 64 36 80 32 98 25 101 20 104 26 86 38 72 42 60 27 70 16 74 17 68 27 78 45 82 57 89 61 96 58',
    in: '88 68 76 62 68 52 54 47 40 48 31 46',
    more: ['85 80 76 81 68 74 60 68', '80 76 70 77 62 70 54 65'],
    leg: 37,
    swing: 6,
  },
  eagle: {
    out: '57 74 53 80 48 80 44 75 43 67 34 73 22 76 10 71 -4 60 -14 47 -8 49 -9 41 -2 45 -2 37 6 42 7 34 14 40 25 41 36 44 42 38 38 20 45 14 50 17 55 14 62 20 58 38 64 44 75 41 86 40 93 34 94 42 102 37 102 45 109 41 108 49 114 47 104 60 90 71 78 76 66 73 57 67 63 73',
    in: '50 72 50 58 50 42 50 28 32 60 16 58 68 60 84 58',
    leg: -99,
    swing: 0,
  },
  leopard: {
    out: '100 57 96 64 91 67 89 72 85 67 78 66 66 66 52 61 38 60 26 59 14 63 0 60 -14 62 -28 72 -33 68 -20 57 -4 54 12 55 22 49 17 40 4 33 -8 21 -4 16 8 26 24 34 31 31 19 15 24 11 38 25 44 39 58 44 68 41 80 28 92 19 96 23 87 34 80 47 95 43 110 42 113 47 97 51 90 52 97 53',
    in: '90 60 80 56 70 54 58 53 46 50 35 48 27 46 6 58 -12 59',
    leg: 40,
    swing: 3,
  },
} satisfies Record<string, Drawn>;
export type Animal = keyof typeof DRAWN;

const pairs = (s: string): XY[] => {
  const v = s.split(' ').map(Number);
  return Array.from({length: v.length / 2}, (_, i) => [v[i * 2], v[i * 2 + 1]]);
};
const turn = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const within = (p: XY, a: XY, b: XY, c: XY) => {
  const [x, y, z] = [turn(a, b, p), turn(b, c, p), turn(c, a, p)];
  return (x >= 0 && y >= 0 && z >= 0) || (x <= 0 && y <= 0 && z <= 0);
};
/** Is `p` inside the circle through a, b, c (counter-clockwise)? */
const round = (a: XY, b: XY, c: XY, p: XY) => {
  const m = [a, b, c].map((q) => [q[0] - p[0], q[1] - p[1], (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2]);
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]) > 1e-6;
};

/** The triangles between an outline's points and the ones inside it. */
export function facets(at: XY[], outline: number): [number, number, number][] {
  let ring = Array.from({length: outline}, (_, i) => i);
  if (ring.reduce((n, i) => n + at[i][0] * at[(i + 1) % outline][1] - at[(i + 1) % outline][0] * at[i][1], 0) < 0) ring = ring.reverse();
  const tri: [number, number, number][] = [];
  while (ring.length > 3) {
    let best = -1;
    let most = -Infinity;
    for (let k = 0; k < ring.length; k++) {
      const [a, b, c] = [ring[(k + ring.length - 1) % ring.length], ring[k], ring[(k + 1) % ring.length]];
      if (turn(at[a], at[b], at[c]) <= 0) continue;
      if (ring.some((i) => i !== a && i !== b && i !== c && within(at[i], at[a], at[b], at[c]))) continue;
      // (The shortest cut first: it leaves the roundest pieces.)
      const cut = -Math.hypot(at[a][0] - at[c][0], at[a][1] - at[c][1]);
      if (cut > most) [best, most] = [k, cut];
    }
    if (best < 0) break;
    tri.push([ring[(best + ring.length - 1) % ring.length], ring[best], ring[(best + 1) % ring.length]]);
    ring.splice(best, 1);
  }
  if (ring.length === 3) tri.push(ring as [number, number, number]);
  for (let i = outline; i < at.length; i++) {
    const k = tri.findIndex(([a, b, c]) => within(at[i], at[a], at[b], at[c]));
    if (k < 0) continue;
    const [a, b, c] = tri[k];
    tri.splice(k, 1, [a, b, i], [b, c, i], [c, a, i]);
  }
  const edge = (a: number, b: number) => a < outline && b < outline && (Math.abs(a - b) === 1 || Math.abs(a - b) === outline - 1);
  for (let go = true, n = 0; go && n < 12; n++) {
    go = false;
    for (let i = 0; i < tri.length; i++)
      for (let e = 0; e < 3; e++) {
        const [a, b, c] = [tri[i][e], tri[i][(e + 1) % 3], tri[i][(e + 2) % 3]];
        if (edge(a, b)) continue;
        const j = tri.findIndex((t, k) => k !== i && t.includes(a) && t.includes(b));
        if (j < 0) continue;
        const d = tri[j].find((v) => v !== a && v !== b)!;
        if (!round(at[a], at[b], at[c], at[d]) || turn(at[c], at[a], at[d]) <= 0 || turn(at[c], at[d], at[b]) <= 0) continue;
        [tri[i], tri[j]] = [[c, a, d], [c, d, b]];
        go = true;
        break;
      }
  }
  return tri;
}

/** An animal's stars, its lines (`from`: when each begins, 0–1, nose first) and the facets between them. */
export function starsOf(name: Animal) {
  const d: Drawn = DRAWN[name];
  const out = pairs(d.out);
  const at = [...out, ...pairs(d.in)];
  const tri = facets(at, out.length);
  const lines: [number, number, number][] = [];
  const seen = new Set<string>();
  for (const t of tri)
    for (let e = 0; e < 3; e++) {
      const [a, b] = [t[e], t[(e + 1) % 3]].sort((x, y) => x - y);
      if (seen.has(`${a} ${b}`)) continue;
      seen.add(`${a} ${b}`);
      const rim = b < out.length && (b - a === 1 || b - a === out.length - 1);
      lines.push([a, b, rim ? 1 : 0.34]);
    }
  for (const m of d.more ?? []) {
    const p = pairs(m);
    p.forEach((q, i) => {
      at.push(q);
      if (i) lines.push([at.length - 2, at.length - 1, 1]);
    });
  }
  return {at, tri, lines, leg: d.leg, swing: d.swing};
}
/** Where a star is while the animal runs (`t` in seconds): the legs swing in turn, the body goes up and down; an eagle beats its wings. */
export function runs(name: Animal, [x, y]: XY, t: number, leg: number, swing: number): XY {
  if (name === 'eagle') {
    const wide = Math.abs(x - 50) / 50;
    return [50 + (x - 50) * (1 - 0.07 * Math.abs(Math.sin(t * 3.4))), y + Math.sin(t * 6.8) * 15 * wide ** 1.7 - Math.sin(t * 6.8) * 2.5];
  }
  const beat = t * 11;
  const down = Math.max(0, leg + 4 - y) / 30;
  const bob = Math.sin(beat) * 1.5 + Math.sin(beat - x * 0.03) * 1.2;
  return [x + Math.sin(beat + (x > 50 ? 1.6 : 0) + x * 0.045) * swing * down, y + bob + Math.max(0, Math.cos(beat + x * 0.06)) * swing * 0.4 * down];
}
