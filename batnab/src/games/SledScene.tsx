import {memo, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import SledOn, {sledSize} from '../components/SledOn';
import {PEAKS} from '../components/SledPicture';
import type {Profile} from '../lib/session';
import {seeded} from '../lib/rand';
import {aurora, far, moon, PINE, spruce, stars} from '../lib/winterSky';
import {height, isPi, place, startOf, type Hill, type Nums, type Ride} from './sled';
import './sled.css';

/** The three parts, as on the season's road: the sky from the top down, the snow from its edge down (the last two: the
 * deepest, at the top and at the foot of the picture), the paper's lines, and which mountains of the road stand behind (the taiga has its own). */
const LOOK = [
  {sky: ['#0a1440', '#1f3b86', '#4a6dbb'], snow: ['#eef4ff', '#d3e1fc', '#b3c9f5', '#93aeea', '#7592d8', '#4265b4'], grid: '#7f9fe6'},
  {sky: ['#031b29', '#0b4a5d', '#2f8696'], snow: ['#effcff', '#cdf1f6', '#a3dfe9', '#7cc8d8', '#57a9be', '#2c7590'], grid: '#58b4c4', view: '556 104 420 268', dim: 0.75},
  {sky: ['#251b58', '#83508f', '#eda68b'], snow: ['#fff8f3', '#ffe6d8', '#f5cdd0', '#d9afd0', '#b48cc2', '#7a62a8'], grid: '#c79ac8', view: '1046 70 450 287', dim: 0.95},
];
/** How far under the edge each of the snow's shades begins, in units of the plane. */
const DEEP = [0, 0.26, 0.7, 1.4, 2.4];
/** The margins of the picture past the plane it shows, in px: at its sides, and of sky above. */
const PAD = 14;
const SKY = 16;
const POLE = 31;
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const plain = (v: number) => String(Math.round(v * 100) / 100).replace('-', '−').replace('.', ',');

/** Where everything is, for a hill in a picture `w` wide. */
function lay(h: Hill, w: number) {
  const u = (w - 2 * PAD) / (h.x[1] - h.x[0]);
  const px = (x: number) => PAD + (x - h.x[0]) * u;
  const py = (y: number) => SKY + (h.y[1] - y) * u;
  // The snow's edge goes through these: every 3px, and both sides of each whole x (a corner, a break in the road).
  const xs = Array.from({length: Math.ceil(w / 3) + 1}, (_, i) => h.x[0] + (i * 3 - PAD) / u);
  for (let x = Math.ceil(h.x[0]); x <= h.x[1]; x++) xs.push(x - 1e-6, x);
  xs.sort((a, b) => a - b);
  const tall = Math.round(SKY + (h.y[1] - h.y[0]) * u);
  const edge = (n: Nums | null) => xs.map((x) => Math.min(tall + 40, Math.max(-60 - 2.4 * u, py(n ? height(h.kind, n, x) : h.y[0] + 0.32 + 0.07 * Math.sin(x * 1.7)))));
  return {w, u, px, py, xs, tall, edge, size: Math.max(22, Math.min(36, u * 0.78))};
}
type Lay = ReturnType<typeof lay>;
const line = (l: Lay, ys: number[]) => l.xs.map((x, i) => `${i ? 'L' : 'M'}${l.px(x).toFixed(1)} ${ys[i].toFixed(1)}`).join('');

/** The taiga: peaks, and before them the forest's edge on a field of snow. */
function Taiga({l}: {l: Lay}) {
  const foot = l.tall * 0.7;
  const forest = useMemo(() => {
    const r = seeded(11);
    let d = `M0 ${foot}`;
    for (let x = -5; x < l.w; ) {
      const [w, h] = [l.u * (0.2 + r() * 0.16), l.u * (0.32 + r() * 0.5)];
      d += `L${x.toFixed(1)} ${foot}l${(w / 2).toFixed(1)} ${(-h).toFixed(1)} ${(w / 2).toFixed(1)} ${h.toFixed(1)}`;
      x += w * 0.92;
    }
    return `${d}V${foot + 4}H0Z`;
  }, [l, foot]);
  return (
    <>
      <svg y={foot - l.w * 0.4} width={l.w} height={l.w * 0.42} viewBox="236 18 300 126">
        <path d={PEAKS[0]} fill="#3f61b4" />
        <path d={PEAKS[1]} fill="#6f8ed4" />
      </svg>
      <rect y={foot} width={l.w} height={l.tall - foot} fill="url(#sled-field)" />
      <path d={forest} fill="#2a478f" />
    </>
  );
}

/** The sky and the mountains: they stay as they are. */
const Behind = memo(function Behind({l, part}: {l: Lay; part: number}) {
  const {sky, view, dim} = LOOK[part];
  const night = useMemo(() => ({far: far(), stars: stars(), aurora: aurora(0), moon: moon()}), []);
  return (
    <>
      <defs>
        <linearGradient id="sled-sky" x2="0" y2="1">
          {sky.map((c, i) => (
            <stop key={c} offset={[0, 0.5, 1][i]} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id="sled-field" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7fca" />
          <stop offset="1" stopColor="#8aa6e6" />
        </linearGradient>
      </defs>
      <rect width={l.w} height={l.tall} fill="url(#sled-sky)" />
      {part < 2 && <svg width={l.w} height={l.w * 0.3} viewBox="0 0 760 228" opacity=".8" dangerouslySetInnerHTML={{__html: night.stars}} />}
      {part === 1 && <svg y={-l.w * 0.02} width={l.w} height={l.w * 0.32} viewBox="0 0 720 230" opacity=".55" dangerouslySetInnerHTML={{__html: night.aurora}} />}
      {part === 0 && <svg x={l.w * 0.66} y={-l.w * 0.02} width={l.w * 0.3} height={l.w * 0.3} viewBox="0 0 148 148" dangerouslySetInnerHTML={{__html: night.moon}} />}
      {part === 0 ? (
        <Taiga l={l} />
      ) : (
        <svg y={l.tall * 0.24} width={l.w} height={l.tall * 0.78} viewBox={view} preserveAspectRatio="xMidYMin slice" opacity={dim} overflow="visible" dangerouslySetInnerHTML={{__html: night.far}} />
      )}
    </>
  );
});

/** The taiga's trees along the road, behind its edge: where they stand (not by a flag), and each as SVG text. */
function trees(h: Hill, u: number) {
  const r = seeded(h.x[0] + 40);
  const out: {x: number; svg: string}[] = [];
  for (let x = h.x[0] + 1.3; x < h.x[1] + 0.3; x += 0.85 + r() * 1.1) {
    const [tall, by] = [u * (0.75 + r() * 0.5), x];
    if (h.flags.every(([fx]) => Math.abs(fx - by) > 0.55)) out.push({x: by, svg: spruce(0, 0, tall, PINE.mid, r)});
  }
  return out;
}

/** What a flag says. */
const sign = (h: Hill, i: number) => `(${place(h, h.flags[i][0]).replace('\\pi', 'π').replace('-', '−')}; ${plain(h.flags[i][1])})`;
/** A flag as it stands: its foot, how high its pole is, and its cloth, as long as what it says, to the right (1) or left (-1). */
interface Pole {
  x: number;
  y: number;
  len: number;
  s: number;
  pole: number;
  from: number;
  to: number;
}
/** The three flags together: to the right on a plain pole if there's room; else to the left, or on a taller one, so that no
 *  cloth is cut at the edge, over another cloth or over another flag's foot. */
function poles(l: Lay, h: Hill): Pole[] {
  const ways = h.flags.map(([fx, fy], i) => {
    const [x, y] = [l.px(fx), l.py(fy)];
    const len = [...sign(h, i)].reduce((n, c) => n + ('();/ '.includes(c) ? 3.9 : 7.1), 15);
    return [[1, POLE], [-1, POLE], [1, POLE + 22], [-1, POLE + 22]].map(([s, pole], n) => {
      const way = {x, y, len, s, pole, from: s > 0 ? x : x - len, to: s > 0 ? x + len : x};
      const out = Math.max(0, 2 - way.from, way.to - l.w + 2, 2 - y + pole);
      return {...way, cost: n + (out ? 100 + out : 0)};
    });
  });
  const clash = (a: Pole, b: Pole) => {
    const over = a.from < b.to + 2 && b.from < a.to + 2 && Math.abs(a.y - a.pole - b.y + b.pole) < 19;
    // `b`'s foot (20), or only its pole (5), where `a`'s cloth is.
    const across = (a: Pole, b: Pole) => {
      if (b.x < a.from - 5 || b.x > a.to + 5 || Math.abs(b.x - a.x) < 1) return 0;
      const top = a.y - a.pole;
      return b.y > top - 6 && b.y < top + 21 ? 20 : b.y > top && b.y - b.pole < top + 17 ? 5 : 0;
    };
    return (over ? 20 : 0) + across(a, b) + across(b, a);
  };
  let best = {cost: Infinity, all: [ways[0][0], ways[1][0], ways[2][0]]};
  for (const a of ways[0])
    for (const b of ways[1])
      for (const c of ways[2]) {
        const cost = a.cost + b.cost + c.cost + clash(a, b) + clash(a, c) + clash(b, c);
        if (cost < best.cost) best = {cost, all: [a, b, c]};
      }
  return best.all;
}

/** The paper's lines and the axes with their numbers, over the snow (no number where a flag's foot is). */
const Axes = memo(function Axes({l, h, grid, flags}: {l: Lay; h: Hill; grid: string; flags: Pole[]}) {
  const [x0, y0] = [l.px(0), l.py(0)];
  const at = isPi(h) ? [1, 2, 3, 4, 5, 6].map((i) => (i * Math.PI) / 2) : Array.from({length: h.x[1] - h.x[0] + 1}, (_, i) => Math.ceil(h.x[0]) + i).filter((x) => x && x < h.x[1] + 0.1);
  const rows = Array.from({length: h.y[1] - h.y[0] + 1}, (_, i) => h.y[0] + i);
  const up = rows.filter((y) => y && y > h.y[0] && y < h.y[1]);
  const hidden = (x: number) => flags.some((f) => (Math.abs(f.x - l.px(x)) < 10 && Math.abs(f.y - y0) < 12) || (l.px(x) + 13 > f.from && l.px(x) - 13 < f.to && y0 + 17 > f.y - f.pole && y0 + 5 < f.y - f.pole + 17));
  return (
    <g className="sled-axes" aria-hidden>
      <path d={at.map((x) => `M${l.px(x).toFixed(1)} 0V${l.tall}`).join('') + rows.map((y) => `M0 ${l.py(y).toFixed(1)}H${l.w}`).join('')} stroke={grid} strokeOpacity=".32" />
      <path d={`M0 ${y0}H${l.w - 5}M${x0} ${l.tall}V6`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" />
      <path d={`M${l.w - 11} ${y0 - 4}l7 4-7 4M${x0 - 4} 11l4-7 4 7`} fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" strokeLinejoin="round" />
      {at.map((x) => (
        <g key={x}>
          <path d={`M${l.px(x)} ${y0 - 3}v6`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" />
          {!hidden(x) && (
            <text x={l.px(x)} y={y0 + 15} textAnchor="middle">
              {isPi(h) ? place(h, x).replace('\\pi', 'π') : plain(x)}
            </text>
          )}
        </g>
      ))}
      {up.map((y) => (
        <g key={y}>
          <path d={`M${x0 - 3} ${l.py(y)}h6`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" />
          <text x={x0 - 7} y={l.py(y) + 4} textAnchor="end">
            {plain(y)}
          </text>
        </g>
      ))}
    </g>
  );
});

function Flag({l, h, i, at: {x, y, len, s, pole}, on, off}: {l: Lay; h: Hill; i: number; at: Pole; on: boolean; off?: number}) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="sled-flag" data-flag={i + 1} data-on={on || undefined}>
      {off !== undefined && <Off l={l} y={y} off={off} />}
      <path d={`M0 0V${-pole}`} stroke="#0c1a45" strokeOpacity=".45" strokeWidth="4.5" strokeLinecap="round" />
      <path d={`M0 0V${-pole}`} stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
      <g className="sled-cloth">
        <path d={`M0 ${-pole}h${s * len}l${-s * 5} 8.5 ${s * 5} 8.5H0Z`} className="sled-dye" />
        <text x={(s * (len - 4)) / 2} y={-pole + 12.8} textAnchor="middle">
          {sign(h, i)}
        </text>
      </g>
      <circle r="4.2" fill="#fff" stroke="#0c1a45" strokeWidth="2" />
    </g>
  );
}

/** How far the road goes over or under a flag's foot. */
function Off({l, y, off}: {l: Lay; y: number; off: number}) {
  const to = Math.max(4 - y, Math.min(l.tall - 4 - y, -off * l.u));
  const mid = to / 2;
  const text = plain(Math.abs(off));
  return (
    <g className="sled-off" data-off>
      <path d={`M0 0V${to.toFixed(1)}`} strokeDasharray="4 4" />
      <path d={`M-4 ${to.toFixed(1)}h8`} />
      {Math.abs(to) > 26 && (
        <>
          <rect x={-8 - text.length * 7.2} y={mid - 8.5} width={text.length * 7.2 + 4} height="17" rx="5" />
          <text x={-6 - text.length * 3.6} y={mid + 4.3} textAnchor="middle">
            {text}
          </text>
        </>
      )}
    </g>
  );
}

export interface SceneProps {
  hill: Hill;
  /** 0 the taiga, 1 the lake, 2 the mountains. */
  part: number;
  /** The numbers of the road that is there; null: flat snow, the road not made yet. */
  road: Nums | null;
  /** The road tried before, as a dotted line. */
  before: Nums | null;
  /** The ride to show; the sled stays where it ended until it is taken away. */
  ride: Ride | null;
  /** The flags passed so far. */
  passed: boolean[];
  /** The flag missed, and how far the road is over it. */
  miss: {i: number; off: number} | null;
  me: Profile | null;
  /** Grows to go straight to the end of the ride. */
  hurry: number;
  onFlag: (i: number) => void;
  onEnd: () => void;
}

/**
 * A hill of «Чарга»: the plane as a winter evening, the graph as the edge of the snow, three flags at their points, and the
 * student on a sled. The snow moves to a new road by itself; a ride goes down it (a tap: straight to its end).
 */
export default function SledScene({hill, part, road, before, ride, passed, miss, me, hurry, onFlag, onEnd}: SceneProps) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const on = () => setW(el.clientWidth);
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const l = useMemo(() => (w > 60 ? lay(hill, w) : null), [hill, w]);
  const flags = useMemo(() => (l ? poles(l, hill) : []), [l, hill]);
  const wood = useMemo(() => (l && part === 0 ? trees(hill, l.u) : []), [l, hill, part]);
  const woods = useRef<SVGGElement>(null);
  const snow = useRef<SVGPathElement>(null);
  const edge = useRef<SVGPathElement>(null);
  const sled = useRef<HTMLDivElement>(null);
  /** What is drawn now: the snow's edge, and where the sled is. */
  const now = useRef<{l: Lay; ys: number[]; x: number; rode: boolean} | null>(null);
  const skip = useRef(false);
  const tell = useRef({onFlag, onEnd});
  tell.current = {onFlag, onEnd};
  const key = road && JSON.stringify(road);

  useLayoutEffect(() => {
    if (!l) return;
    const ys = l.edge(road);
    const first = !now.current || now.current.l !== l;
    const home = (road && startOf(hill, road)) ?? hill.x[0] + 1;
    const draw = (e: number[]) => {
      const d = line(l, e);
      edge.current?.setAttribute('d', d);
      snow.current?.setAttribute('d', `${d}V${l.tall + 60}H0Z`);
      wood.forEach((t, i) => {
        const el = woods.current?.children[i];
        const [y, y1] = [yAt(t.x, e), yAt(t.x + 0.3, e)];
        // (Not on a wall, nor where the snow is out of the picture.)
        const room = y > 24 && y < l.tall && Math.abs(y1 - y) < 0.4 * l.u;
        el?.setAttribute('transform', `translate(${l.px(t.x).toFixed(1)} ${(y + 4 + Math.abs(y1 - y) * 0.3).toFixed(1)})`);
        el?.setAttribute('opacity', room ? '1' : '0');
      });
    };
    /** The snow's edge over (or under) a place on the plane. */
    function yAt(q: number, e: number[]) {
      const xs = l!.xs;
      let i = Math.min(e.length - 1, Math.max(1, Math.ceil(((q - xs[0]) / (xs[xs.length - 1] - xs[0])) * (e.length - 1))));
      while (i < e.length - 1 && xs[i] < q) i++;
      while (i > 1 && xs[i - 1] > q) i--;
      const [a, b] = [xs[i - 1], xs[i]];
      return e[i - 1] + (e[i] - e[i - 1]) * Math.min(1, Math.max(0, (q - a) / (b - a || 1)));
    }
    /** The snow under the sled at `x`, and its slope there: its runners on the edge a little before and after it. */
    const under = (x: number, e: number[]) => {
      const by = 0.34;
      const [p, q] = [yAt(x - by, e), yAt(x + by, e)];
      return {y: Math.min(yAt(x, e), (p + q) / 2), turn: (Math.atan2(q - p, 2 * by * l.u) * 180) / Math.PI};
    };
    const set = (x: number, y: number, turn: number) => {
      const el = sled.current;
      if (!el) return;
      el.style.transform = `translate3d(${l.px(x).toFixed(1)}px, ${(y + 1).toFixed(1)}px, 0) rotate(${turn.toFixed(1)}deg)`;
      // (Who is on it leans half as far.)
      (el.lastElementChild as HTMLElement).style.transform = `rotate(${(-turn / 2).toFixed(1)}deg)`;
    };
    const put = (x: number, e: number[]) => {
      const {y, turn} = under(x, e);
      set(x, y, turn);
      return y;
    };
    const from = now.current;
    now.current = {l, ys, x: home, rode: false};
    // Its size changed, or it is the first time: straight there.
    if (first && !ride) {
      draw(ys);
      put(home, ys);
      return;
    }
    let raf = 0;
    const state = now.current;
    // (Pressed while the road is still coming up counts too.)
    skip.current = still();
    /** The road is there: down it goes. */
    const go = () => {
      if (!ride) return;
      state.rode = true;
      if (!ride.xs.length) return void (raf = requestAnimationFrame(() => tell.current.onEnd()));
      const told = ride.at.map(() => false);
      const last = ride.xs.length - 1;
      const rate = Math.max(1, last / 60 / 3);
      sled.current?.setAttribute('data-go', '');
      let t0 = 0;
      const done = () => {
        sled.current?.removeAttribute('data-go');
        tell.current.onEnd();
      };
      const step = (t: number) => {
        t0 ||= t;
        const i = skip.current ? last : Math.min(last, (t - t0) * 0.06 * rate);
        const a = Math.floor(i);
        const x = ride.xs[a] + ((ride.xs[Math.min(last, a + 1)] ?? 0) - ride.xs[a]) * (i - a);
        state.x = x;
        const y = put(x, ys);
        ride.at.forEach((k, f) => {
          if (k < 0 || told[f] || i < k) return;
          told[f] = true;
          tell.current.onFlag(f);
        });
        if (i < last) return void (raf = requestAnimationFrame(step));
        if (ride.end !== 'gap' || skip.current) return done();
        // Off the end of a broken road, and down onto what is under it.
        const v = Math.max(1.5, (x - ride.xs[Math.max(0, last - 6)]) * 10 * rate);
        t0 = t;
        const fall = (now: number) => {
          const s = (now - t0) / 1000;
          const [fx, fy] = [x + v * s, y + 700 * s * s];
          if (skip.current || s > 0.7 || fy >= under(fx, ys).y) return void (put(fx, ys), done());
          set(fx, fy, 18 + 60 * s);
          raf = requestAnimationFrame(fall);
        };
        fall(t);
      };
      raf = requestAnimationFrame(step);
    };
    if (first || !from) {
      draw(ys);
      put(home, ys);
      go();
    } else {
      // The sled was at the end of a ride: it is back at the start at once.
      if (from.rode && sled.current) {
        sled.current.classList.remove('sled-back');
        void sled.current.offsetWidth;
        sled.current.classList.add('sled-back');
      }
      const x0 = from.rode ? home : from.x;
      const same = from.ys.every((v, i) => Math.abs(v - ys[i]) < 0.5);
      const ms = still() || same ? 0 : ride ? 460 : 300;
      let t0 = 0;
      const step = (t: number) => {
        t0 ||= t;
        const s = ms && !skip.current ? Math.min(1, (t - t0) / ms) : 1;
        const k = 1 - (1 - s) ** 3;
        const e = s < 1 ? ys.map((v, i) => from.ys[i] + (v - from.ys[i]) * k) : ys;
        if (!same) draw(e);
        put(x0 + (home - x0) * k, e);
        state.ys = e;
        state.x = x0 + (home - x0) * k;
        if (s < 1) raf = requestAnimationFrame(step);
        else go();
      };
      if (ms) raf = requestAnimationFrame(step);
      else step(performance.now());
    }
    return () => cancelAnimationFrame(raf);
    // (The numbers of the road are in its key.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l, key, ride]);
  // «Явах» once more on the way: to the end at once.
  useEffect(() => {
    if (hurry) skip.current = true;
  }, [hurry]);

  const {snow: dye, grid} = LOOK[part];
  return (
    <div
      ref={box}
      className="sled-box relative overflow-hidden rounded-2xl"
      style={{height: l?.tall, minHeight: l ? undefined : '14rem', background: LOOK[part].sky[1]}}
      onPointerDown={() => (skip.current = true)}
      data-scene
    >
      {l && (
        <>
          <svg width={l.w} height={l.tall} className="absolute inset-0" role="img" aria-label={`Координатын хавтгай. Гурван туг: ${hill.flags.map((_, i) => sign(hill, i)).join(', ')}`}>
            <Behind l={l} part={part} />
            <defs>
              <path ref={snow} id="sled-snow" />
              <linearGradient id="sled-deep" gradientUnits="userSpaceOnUse" x2="0" y2={l.tall}>
                <stop offset="0" stopColor={dye[4]} />
                <stop offset="1" stopColor={dye[5]} />
              </linearGradient>
            </defs>
            <g ref={woods}>
              {wood.map((t) => (
                <g key={t.x} dangerouslySetInnerHTML={{__html: t.svg}} />
              ))}
            </g>
            {DEEP.map((by, i) => (
              <use key={by} href="#sled-snow" y={by * l.u} fill={i < 4 ? dye[i] : 'url(#sled-deep)'} />
            ))}
            <path ref={edge} fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
            <Axes l={l} h={hill} grid={grid} flags={flags} />
            {before && <path d={line(l, l.edge(before))} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" data-before />}
          </svg>
          <Sled at={sled} size={l.size} me={me} />
          {/* The flags are in front of the sled, so what they say is never covered. */}
          <svg width={l.w} height={l.tall} className="absolute inset-0" aria-hidden>
            {flags.map((at, i) => (
              <Flag key={i} l={l} h={hill} i={i} at={at} on={passed[i]} off={miss?.i === i ? miss.off : undefined} />
            ))}
          </svg>
        </>
      )}
    </div>
  );
}

/** The student on their sled, its runners' middle at 0, 0. */
function Sled({at, size, me}: {at: React.RefObject<HTMLDivElement | null>; size: number; me: Profile | null}) {
  const {w, h} = sledSize(size);
  return (
    <div ref={at} className="sled" style={{width: w, height: h, marginLeft: -w / 2, marginTop: -h}} aria-hidden data-sled>
      <i className="sled-spray" />
      <SledOn me={me} face={size} />
    </div>
  );
}
