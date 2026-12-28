// «Тооны карт» 1–21 (components/NumberCard): what each number is known for, in a drawing and a line. The winter season
// (lib/ayan) opens them one by one. All drawn here in a 100×100 box, nothing to download; every line was checked by
// computing it or in the literature (17: Gauss's diary, 1796; 12: Schütte and van der Waerden, 1953; 21: Duijvestijn, 1978).

const [WHITE, GOLD, SKY, PINK, MINT, INK] = ['#ffffff', '#ffd166', '#7dd3fc', '#f9a8d4', '#86efac', '#152052'];
const n1 = (x: number) => +x.toFixed(1);
const dot = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx='${n1(x)}' cy='${n1(y)}' r='${r}' fill='${fill}' ${more}/>`;
type P = readonly [number, number];
const pts = (all: readonly P[]) => all.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L');
const poly = (all: readonly P[], fill: string, more = '') => `<path d='M${pts(all)}Z' fill='${fill}' ${more}/>`;
const line = (all: readonly P[], stroke: string, w: number, more = '') => `<path d='M${pts(all)}' fill='none' stroke='${stroke}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round' ${more}/>`;
const say = (x: number, y: number, size: number, fill: string, text: string | number) => `<text x='${n1(x)}' y='${n1(y)}' font-size='${size}' font-weight='800' text-anchor='middle' fill='${fill}'>${text}</text>`;
/** The point at `deg` (0 to the right, clockwise) and `r` from (x, y). */
const at = (deg: number, r: number, x = 50, y = 50): P => [x + r * Math.cos((deg * Math.PI) / 180), y + r * Math.sin((deg * Math.PI) / 180)];
const ring = (n: number, r: number, from = -90, x = 50, y = 50) => Array.from({length: n}, (_, i) => at(from + (360 / n) * i, r, x, y));
/** A ball with a light on it. */
const ball = (x: number, y: number, r: number, fill: string) => dot(x, y, r, fill) + dot(x + r * 0.12, y + r * 0.14, n1(r * 0.99), INK, "opacity='.16'") + dot(x - r * 0.14, y - r * 0.16, n1(r * 0.8), fill) + dot(x - r * 0.34, y - r * 0.38, n1(r * 0.22), WHITE, "opacity='.85'");

/** The five regular solids, seen from the front. */
const solids: ((x: number, y: number, r: number, fill: string) => string)[] = [
  (x, y, r, f) => {
    const t = ring(3, r, -90, x, y + r * 0.15);
    return poly(t, f, SOLID) + t.map((p) => line([p, [x, y + r * 0.15]], WHITE, 1.2)).join('');
  },
  (x, y, r, f) => {
    const h = ring(6, r, -90, x, y);
    return poly(h, f, SOLID) + [1, 3, 5].map((i) => line([h[i], [x, y]], WHITE, 1.2)).join('');
  },
  (x, y, r, f) => {
    const h = ring(6, r, -90, x, y);
    return poly(h, f, SOLID) + poly([h[0], h[2], h[4]], WHITE, "fill-opacity='.28' " + SOLID);
  },
  (x, y, r, f) => {
    const [out, inner] = [ring(10, r, -90, x, y), ring(5, r * 0.62, -90, x, y)];
    return poly(out, f, SOLID) + poly(inner, WHITE, "fill-opacity='.28' " + SOLID) + inner.map((p, i) => line([p, out[i * 2]], WHITE, 1.2)).join('');
  },
  (x, y, r, f) => {
    const [out, inner] = [ring(6, r, -90, x, y), ring(3, r * 0.62, -90, x, y)];
    return poly(out, f, SOLID) + poly(inner, WHITE, "fill-opacity='.28' " + SOLID) + inner.map((p, i) => [-1, 0, 1].map((k) => line([p, out[(i * 2 + k + 6) % 6]], WHITE, 1.2)).join('')).join('');
  },
];
const SOLID = `stroke='${WHITE}' stroke-width='1.4' stroke-linejoin='round'`;

/** A square of squares, all of different sizes (Duijvestijn's), as rows of sizes put in from the top left. */
const TILES = [50, 35, 27, 8, 19, 15, 17, 11, 6, 24, 29, 25, 9, 2, 7, 18, 16, 42, 4, 37, 33];
function squares() {
  const top = new Array<number>(112).fill(0);
  const put = TILES.map((s) => {
    const y = Math.min(...top);
    const x = top.indexOf(y);
    for (let i = x; i < x + s; i++) top[i] = y + s;
    return {x, y, s};
  });
  const touch = (a: (typeof put)[0], b: (typeof put)[0]) => a.x <= b.x + b.s && b.x <= a.x + a.s && a.y <= b.y + b.s && b.y <= a.y + a.s;
  const used: number[] = [];
  return put
    .map((t, i) => {
      const near = put.slice(0, i).flatMap((u, k) => (touch(t, u) ? [used[k]] : []));
      const c = [0, 1, 2, 3, 4, 5].find((k) => !near.includes(k)) ?? 0;
      used.push(c);
      const [k, q] = [0.8, (v: number) => 5.2 + v * 0.8];
      return `<rect x='${n1(q(t.x) + 0.4)}' y='${n1(q(t.y) + 0.4)}' width='${n1(t.s * k - 0.8)}' height='${n1(t.s * k - 0.8)}' rx='${t.s > 10 ? 1.6 : 0.6}' fill='${[GOLD, SKY, PINK, WHITE, MINT, '#c4b5fd'][c]}'/>${t.s >= 15 ? say(q(t.x + t.s / 2), q(t.y + t.s / 2) + t.s * 0.14, n1(t.s * 0.38), INK, t.s) : ''}`;
    })
    .join('');
}

const HEX = [[3, 17, 18], [19, 7, 1, 11], [16, 2, 5, 6, 9], [12, 4, 8, 14], [10, 13, 15]];

interface NumberFact {
  /** Said beside the card. */
  fact: string;
  art: () => string;
}
/** By number: NUMBERS[0] is 1. */
export const NUMBERS: NumberFact[] = [
  {
    fact: '11² = 121, 111² = 12321, 1111² = 1234321. Цааш үргэлжилсээр 111 111 111² = 12 345 678 987 654 321.',
    art: () => ['1', '121', '12321', '1234321', '123454321'].map((t, i) => [...t].map((c, k) => say(50 + (k - (t.length - 1) / 2) * 10, 22 + i * 16, 14, k === (t.length - 1) / 2 ? GOLD : WHITE, c)).join('')).join(''),
  },
  {
    fact: 'A4 цаасыг хоёр нугалахад хэлбэр нь хэвээр үлдэнэ. Талуудынх нь харьцаа √2.',
    art: () => {
      let [x, y, w, h] = [7, 19.6, 86, 60.8];
      const out = [];
      for (let i = 0; i < 7; i++) {
        const wide = w > h;
        const [a, b] = wide ? [w / 2, h] : [w, h / 2];
        out.push(`<rect x='${n1(x + 0.6)}' y='${n1(y + 0.6)}' width='${n1(a - 1.2)}' height='${n1(b - 1.2)}' rx='1.4' fill='${[WHITE, GOLD, SKY, PINK, MINT, WHITE, GOLD][i]}'/>${i < 4 ? say(x + a / 2, y + b / 2 + 4.5 - i * 0.6, 13 - i * 2, INK, `A${i + 1}`) : ''}`);
        [x, y, w, h] = wide ? [x + a, y, a, b] : [x, y + b, a, b];
      }
      return out.join('');
    },
  },
  {
    fact: 'Ямар ч натурал тоо гурваас олонгүй гурвалжин тооны нийлбэр болдог. Гаусс 19 настайдаа баталжээ.',
    art: () => {
      const tri = (x: number, rows: number, c: string) => Array.from({length: rows}, (_, r) => Array.from({length: r + 1}, (_, k) => dot(x + (k - r / 2) * 11, 62 - (rows - 1 - r) * 10, 4.6, c)).join('')).join('');
      return tri(25, 4, GOLD) + tri(65, 3, SKY) + tri(92, 1, PINK) + say(50, 86, 11.5, WHITE, '17 = 10 + 6 + 1');
    },
  },
  {
    fact: 'Ямар ч газрын зургийг хил залгаа хоёр нутаг нь өөр өнгөтэй байхаар будахад 4 өнгө хүрнэ.',
    art: () => {
      const a = [-96, -20, 48, 118, 196];
      const inner = a.map((d, i) => at(d, [17, 20, 16, 19, 18][i]));
      const out = a.map((d, i) => at(d, [42, 45, 40, 45, 43][i]));
      const mid = a.map((d, i) => at(d + [6, -5, 7, -6, 5][i], 31));
      const coast = a.map((d, i) => [at(d + 24, [45, 41, 46, 41, 45][i]), at(d + 50, [40, 45, 41, 45, 40][i])]);
      const edge = `stroke='${INK}' stroke-width='1.8' stroke-linejoin='round'`;
      return a.map((_, i) => poly([inner[i], mid[i], out[i], ...coast[i], out[(i + 1) % 5], mid[(i + 1) % 5], inner[(i + 1) % 5]], [SKY, PINK, SKY, PINK, MINT][i], edge)).join('') + poly(inner, GOLD, edge);
    },
  },
  {
    fact: 'Гүдгэр зөв олон талст ердөө 5 байдаг: тетраэдр, куб, октаэдр, додекаэдр, икосаэдр.',
    art: () => ([[17, 28, 0], [50, 28, 1], [83, 28, 2], [29, 73, 3], [71, 73, 4]] as const).map(([x, y, i]) => solids[i](x, y, i < 3 ? 17 : 20, [GOLD, SKY, PINK, MINT, '#c4b5fd'][i])).join(''),
  },
  {
    fact: '6 = 1 + 2 + 3 = 1 · 2 · 3. Өөрөөсөө бага хуваагчдынхаа нийлбэртэй тэнцүү тоог төгс тоо гэдэг. Хамгийн бага нь 6.',
    art: () => [[50, 24, GOLD], [36, 49, SKY], [64, 49, SKY], [22, 74, PINK], [50, 74, PINK], [78, 74, PINK]].map(([x, y, c]) => ball(+x, +y, 13, String(c))).join(''),
  },
  {
    fact: 'Нэг зоосны эргэн тойронд яг 6 ижил зоос шүргэлцэж багтана. Нийт 7 зоос.',
    art: () => {
      const coin = (x: number, y: number, c: string, d: string) => dot(x, y, 14, c) + dot(x, y, 10.4, 'none', `stroke='${d}' stroke-width='1.3'`) + say(x, y + 4, 11, d, '₮');
      return ring(6, 28, 0).map(([x, y]) => coin(x, y, '#dbe7ff', '#6f86c9')).join('') + coin(50, 50, GOLD, '#b7791f');
    },
  },
  {
    fact: 'Фибоначчийн дараалалд (1, 1, 2, 3, 5, 8, 13 …) 1-ээс их куб тоо ганцхан: 8 = 2³.',
    art: () => {
      const u = 20;
      const p = (i: number, j: number, k: number): P => [50 + (i - j) * u * 0.866, 50 + (i + j) * u * 0.5 - k * u];
      const face = (a: P, b: P, c: P, d: P, f: string) => poly([a, b, c, d], f, `stroke='${INK}' stroke-width='1.6' stroke-linejoin='round'`);
      const two = [0, 1];
      return two.flatMap((a) => two.map((b) => face(p(a - 2, b - 2, 0), p(a - 1, b - 2, 0), p(a - 1, b - 1, 0), p(a - 2, b - 1, 0), WHITE) + face(p(a - 2, 0, b - 2), p(a - 1, 0, b - 2), p(a - 1, 0, b - 1), p(a - 2, 0, b - 1), SKY) + face(p(0, a - 2, b - 2), p(0, a - 1, b - 2), p(0, a - 1, b - 1), p(0, a - 2, b - 1), '#38a3d8'))).join('');
    },
  },
  {
    fact: '9 = 1 + 3 + 5. 1-ээс эхэлсэн дараалсан сондгой тоонуудын нийлбэр үргэлж бүтэн квадрат.',
    art: () => Array.from({length: 9}, (_, i) => [i % 3, Math.floor(i / 3)]).map(([x, y]) => ball(24 + x * 26, 24 + y * 26, 11, [GOLD, SKY, PINK][Math.max(x, y)])).join(''),
  },
  {
    fact: '5 хүн бүгд хоорондоо гар барихад нийт 10 удаа барина: 5 · 4 : 2 = 10.',
    art: () => {
      const v = ring(5, 38, -90, 50, 53);
      return v.flatMap((a, i) => v.slice(i + 1).map((b, k) => line([a, b], k === 0 || (i === 0 && k === 3) ? SKY : GOLD, 2.2))).join('') + v.map(([x, y]) => dot(x, y, 7, WHITE)).join('');
    },
  },
  {
    fact: '11-ийн зэргүүд Паскалийн гурвалжны эхний мөрүүдтэй таарна: 11² = 121, 11³ = 1331, 11⁴ = 14641.',
    art: () => [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]].map((r, i) => r.map((v, k) => dot(50 + (k - i / 2) * 18, 17 + i * 16.5, 8, [GOLD, SKY, PINK, MINT, WHITE][i]) + say(50 + (k - i / 2) * 18, 20.8 + i * 16.5, 10.5, INK, v)).join('')).join(''),
  },
  {
    fact: 'Нэг бөмбөгийг ижил 12 бөмбөг зэрэг шүргэж чадна, 13 дахь нь багтахгүй. Ньютон үүнийг зөв таажээ.',
    art: () => {
      // (The corners of a cuboctahedron, turned a little so that all twelve are seen.)
      const v = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[a, b, 0], [a, 0, b], [0, a, b]]));
      const [s, c, t, q] = [Math.sin(0.42), Math.cos(0.42), Math.sin(0.5), Math.cos(0.5)];
      const seen = v.map(([x, y, z]) => ({x: 50 + (x * c + z * s) * 25, y: 50 + (y * q - (z * c - x * s) * t) * 25, z: y * t + (z * c - x * s) * q})).sort((a, b) => a.z - b.z);
      const draw = (p: (typeof seen)[0]) => line([[50, 50], [p.x, p.y]], WHITE, 1.6, "opacity='.5'") + ball(p.x, p.y, n1(8.6 + p.z * 1.5), p.z > 0.1 ? WHITE : SKY);
      return seen.filter((p) => p.z <= 0).map(draw).join('') + ball(50, 50, 10.5, GOLD) + seen.filter((p) => p.z > 0).map(draw).join('');
    },
  },
  {
    fact: '5² + 12² = 13². Мөн 13 = 2² + 3².',
    art: () => poly([[8, 70], [92, 70], [92, 35]], GOLD, `fill-opacity='.3'`) + line([[8, 70], [92, 70], [92, 35]], WHITE, 3) + line([[8, 70], [92, 35]], GOLD, 3.6) + poly([[86, 70], [86, 64], [92, 64], [92, 70]], 'none', `stroke='${WHITE}' stroke-width='1.6'`) + say(50, 87, 14, WHITE, 12) + say(80, 58, 14, WHITE, 5) + say(43, 45, 17, GOLD, 13),
  },
  {
    fact: '14 = 1² + 2² + 3²: гурван давхар бөмбөг овоолсон пирамид.',
    art: () => {
      const all = [3, 2, 1].flatMap((n, k) => Array.from({length: n * n}, (_, i) => ({i: (i % n) - (n - 1) / 2, j: Math.floor(i / n) - (n - 1) / 2, k})));
      return all.sort((a, b) => a.k - b.k || a.i + a.j - b.i - b.j).map(({i, j, k}) => ball(50 + (i - j) * 17.5, 64 + (i + j) * 9.5 - k * 17, 12.2, [PINK, SKY, GOLD][k])).join('');
    },
  },
  {
    fact: '1-ээс 9 хүртэлх тоог ингэж байрлуулахад мөр, багана, диагональ бүрийн нийлбэр 15.',
    art: () => [2, 7, 6, 9, 5, 1, 4, 3, 8].map((v, i) => {
      const [x, y, lit] = [10.5 + (i % 3) * 27, 10.5 + Math.floor(i / 3) * 27, i % 4 === 0];
      return `<rect x='${x}' y='${y}' width='25' height='25' rx='5' fill='${lit ? GOLD : WHITE}' ${lit ? '' : "opacity='.92'"}/>${say(x + 12.5, y + 18.6, 17, INK, v)}`;
    }).join(''),
  },
  {
    fact: '16 = 2⁴ = 4². aᵇ = bᵃ байх ялгаатай натурал тоо 2, 4-өөс өөр байхгүй.',
    art: () => {
      const out: string[] = [];
      const grow = (level: number, i: number): P => {
        const p = level ? at(-90 + ((i + 0.5) * 360) / 2 ** level, [0, 13, 24, 34, 43][level]) : ([50, 50] as P);
        if (level < 4) for (const k of [0, 1]) out.unshift(line([p, grow(level + 1, i * 2 + k)], WHITE, [2.6, 2.2, 1.7, 1.3][level], "opacity='.8'"));
        out.push(dot(p[0], p[1], [6.4, 5, 4.2, 3.6, 3.4][level], [GOLD, PINK, SKY, MINT, GOLD][level]));
        return p;
      };
      grow(0, 0);
      return out.join('');
    },
  },
  {
    fact: 'Гаусс 18 настайдаа зөв 17 өнцөгтийг гортиг, шугамаар байгуулж болохыг баталжээ.',
    art: () => {
      const v = ring(17, 42);
      return poly(v, WHITE, `fill-opacity='.08' stroke='${WHITE}' stroke-width='1.6'`) + poly(Array.from({length: 17}, (_, i) => v[(i * 6) % 17]), 'none', `stroke='${SKY}' stroke-width='1'`) + v.map(([x, y]) => dot(x, y, 3, GOLD)).join('');
    },
  },
  {
    fact: '3 × 6 тэгш өнцөгтийн периметр 18, талбай нь бас 18.',
    art: () => Array.from({length: 18}, (_, i) => `<rect x='${31.8 + (i % 3) * 13}' y='${8.8 + Math.floor(i / 3) * 13}' width='11.4' height='11.4' rx='2' fill='${(i + Math.floor(i / 3)) % 2 ? SKY : WHITE}'/>`).join('') + `<path d='M31 8h39v78h-39Z' fill='none' stroke='${GOLD}' stroke-width='3' stroke-linejoin='round'/>` + say(50.5, 98.5, 12, GOLD, 3) + say(80, 51, 12, GOLD, 6),
  },
  {
    fact: '1-ээс 19 хүртэлх тоогоор бүтдэг цорын ганц шидэт зургаан өнцөгт: шулуун мөр бүрийн нийлбэр 38.',
    art: () => HEX.map((r, i) => r.map((v, k) => {
      const [x, y] = [50 + (k - (r.length - 1) / 2) * 18.2, 50 + (i - 2) * 15.8];
      return poly(ring(6, 9.7, -90, x, y), i === 2 ? GOLD : WHITE, i === 2 ? '' : "opacity='.92'") + say(x, y + 3.2, 9, INK, v);
    }).join('')).join(''),
  },
  {
    fact: 'Икосаэдр 20 гурвалжин талстай. Орой − ирмэг + талс = 12 − 30 + 20 = 2.',
    art: () => {
      const [out, inner] = [ring(6, 43), ring(3, 26.6)];
      const f = (p: P[], c: string, o: number) => poly(p, c, `fill-opacity='${o}' stroke='${WHITE}' stroke-width='1.8' stroke-linejoin='round'`);
      return [0, 1, 2].map((i) => {
        const [a, b, l, m, r] = [inner[i], inner[(i + 1) % 3], out[(i * 2 + 5) % 6], out[i * 2], out[i * 2 + 1]];
        return f([a, l, m], SKY, 0.5) + f([a, m, r], SKY, 0.75) + f([a, b, r], PINK, 0.8);
      }).join('') + f(inner, GOLD, 1);
    },
  },
  {
    fact: 'Бүгд өөр хэмжээтэй квадратуудаар нэг том квадрат эвлүүлэхэд хамгийн цөөндөө 21 хэрэгтэй. 1978 онд олжээ.',
    art: squares,
  },
];
