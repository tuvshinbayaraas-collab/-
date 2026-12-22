import type {ReactNode} from 'react';

// The drawn picture of a show that has none: an anime background, a sky at some hour over a place, flat cel colours and
// all shapes. Which sky and which place come from the show (lib/promo looksOf), so its picture stays its own.

interface Sky {
  /** Top to horizon. */
  sky: string;
  /** Clouds: the lit side, the shaded one. */
  lit: string;
  shade: string;
  far: string;
  near: string;
  /** The sun or the moon: colour, size, place. */
  disc: string;
  r: number;
  x: number;
  y: number;
  stars: number;
  /** Lit windows. */
  lamp: string;
}
const SKIES: Sky[] = [
  // A summer noon.
  {sky: '#1668c7 0%, #4ea6ea 45%, #c9ecfa 78%', lit: '#ffffff', shade: '#b4d6f0', far: '#5c9fb0', near: '#123d33', disc: '#ffffff', r: 13, x: 284, y: 128, stars: 0, lamp: '#cfeaf2'},
  // Sunset.
  {sky: '#352463 0%, #a93d74 38%, #f47f56 62%, #ffc879 78%', lit: '#ffc9a3', shade: '#c4567f', far: '#74356f', near: '#210f33', disc: '#fff0b8', r: 34, x: 246, y: 190, stars: 0, lamp: '#ffd27a'},
  // Night.
  {sky: '#050924 0%, #14225c 45%, #3c4f9e 78%', lit: '#5566b3', shade: '#2c3a80', far: '#1b2763', near: '#060a1f', disc: '#fdf6d8', r: 19, x: 278, y: 136, stars: 46, lamp: '#ffdf8f'},
  // Dawn.
  {sky: '#5b83cc 0%, #b9a3d6 34%, #f6b7bd 58%, #ffe7bf 78%', lit: '#fff4ec', shade: '#e2a6c3', far: '#8d80b8', near: '#352f5c', disc: '#fffbe6', r: 23, x: 152, y: 178, stars: 0, lamp: '#ffe9b5'},
  // The green hour after it.
  {sky: '#06263f 0%, #136a78 42%, #79cdb0 70%, #dcf3c4 80%', lit: '#c4ecd8', shade: '#4f9f9f', far: '#1f6170', near: '#07242d', disc: '#f4ffe2', r: 15, x: 268, y: 132, stars: 16, lamp: '#ffe59a'},
];
const PLACES = 5;
export const LOOKS = {skies: SKIES.length, places: PLACES};

/** Numbers that look random, the same each time for the same seed. */
function dice(seed: number) {
  let a = seed + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A summer thunderhead: circles in the shade colour, the same a little smaller and to the light over them. */
function cloud(roll: () => number, cx: number, base: number, w: number, h: number) {
  const n = Math.max(7, Math.round(w / 11));
  return Array.from({length: n * 3}, (_, i) => {
    const k = ((i % n) + 0.5) / n;
    // Higher towards its middle: three rows of puffs, one on the other.
    const rise = Math.sin(k * Math.PI) ** 1.6 * h * [0.35, 0.7, 1][Math.floor(i / n)] * (0.7 + roll() * 0.3);
    return {x: cx - w / 2 + k * w + (roll() - 0.5) * 8, y: base - rise, r: (w / n) * (1.15 + roll() * 0.75)};
  });
}

const hill = (y: number, a: number, b: number) => `M-20 ${y}Q80 ${y - a} 190 ${y - 4}T420 ${y - b}V310H-20Z`;

function Poles({c}: {c: Sky}) {
  const at = [
    {x: 112, top: 92, foot: 250, k: 1},
    {x: 222, top: 142, foot: 244, k: 0.62},
    {x: 286, top: 170, foot: 242, k: 0.4},
    {x: 326, top: 187, foot: 240, k: 0.27},
  ];
  const wire = (dx: number, dy: number) =>
    `M-30 ${40 + dy * 1.4}Q30 ${96 + dy} ${at[0].x + dx} ${at[0].top + dy}` +
    at
      .slice(1)
      .map((p, i) => {
        const q = at[i];
        const [x1, y1, x2, y2] = [q.x + dx * q.k, q.top + dy * q.k, p.x + dx * p.k, p.top + dy * p.k];
        return `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 16 * p.k + 6} ${x2} ${y2}`;
      })
      .join('');
  return (
    <>
      <path d={hill(232, 26, 14)} fill={c.far} />
      <path d={hill(256, 14, 20)} fill={c.near} />
      <g stroke={c.near} fill="none" strokeLinecap="round">
        {at.map((p) => (
          <path key={p.x} strokeWidth={5 * p.k} d={`M${p.x} ${p.top - 10 * p.k}V${p.foot}M${p.x - 24 * p.k} ${p.top}h${48 * p.k}M${p.x - 19 * p.k} ${p.top + 15 * p.k}h${38 * p.k}`} />
        ))}
        <path strokeWidth="1.1" d={wire(-22, -3) + wire(22, -3) + wire(17, 12)} />
      </g>
      <rect x="117" y="122" width="11" height="17" rx="2" fill={c.near} />
    </>
  );
}

function Sea({c, roll}: {c: Sky; roll: () => number}) {
  return (
    <>
      <path d="M40 208q26-16 58-10 16-12 36-4 22 2 34 14Z" fill={c.far} />
      <path d="M-20 207H420V310H-20Z" fill={c.far} />
      <g stroke={c.lit} strokeLinecap="round" strokeWidth="1.8">
        {Array.from({length: 26}, (_, i) => {
          const y = 211 + (i / 26) * 52;
          const w = 5 + roll() * (6 + i * 0.9);
          const x = c.x + (roll() - 0.5) * (18 + i * 5);
          return <path key={i} opacity={0.85 - i * 0.018} d={`M${x - w} ${y}h${w * 2}`} />;
        })}
      </g>
      <path d="M176 207l13-30v30ZM191 207v-24q12 12 12 24ZM172 209h36l-6 7h-24Z" fill={c.lit} />
      <path d="M-20 262Q70 236 150 256T300 268 420 258V310H-20Z" fill={c.near} />
      <path d="M95 250l3-58h14l3 58ZM93 186h24v7H93ZM98 172h14v14H98ZM96 172l9-9 9 9Z" fill={c.near} />
      <rect x="101" y="176" width="8" height="8" fill={c.lamp} />
    </>
  );
}

function Town({c, roll}: {c: Sky; roll: () => number}) {
  const far: ReactNode[] = [];
  for (let x = -10, i = 0; x < 410; i++) {
    const w = 16 + roll() * 22;
    const h = 14 + roll() * 46;
    far.push(<rect key={i} x={x} y={236 - h} width={w + 0.5} height={h + 30} />);
    x += w;
  }
  const near: ReactNode[] = [];
  const lamps: ReactNode[] = [];
  for (let x = -24, i = 0; x < 410; i++) {
    const w = 44 + roll() * 26;
    const y = 240 + roll() * 14;
    near.push(<path key={i} d={`M${x} 310V${y + 2}h-5L${x + w * 0.24} ${y - 17}H${x + w * 0.76}L${x + w + 5} ${y + 2}h-5V310Z`} />);
    for (const k of [0.2, 0.58]) if (roll() < 0.62) lamps.push(<path key={`${i}${k}`} d={`M${x + w * k} ${y + 9}h10v9h-10Z`} />);
    x += w - 3;
  }
  return (
    <>
      <g fill={c.far}>{far}</g>
      <g stroke={c.near} strokeWidth="2.2" fill={c.near}>
        <path d="M284 240v-46M302 240v-46M284 232l18-20M302 232l-18-20" fill="none" />
        <path d="M279 194v-20l14-9 14 9v20Z" strokeWidth="0" />
        <path d="M133 226v-34M125 199h16M128 206h10" fill="none" />
      </g>
      <g fill={c.near}>{near}</g>
      <g fill={c.lamp}>{lamps}</g>
    </>
  );
}

function Peak({c, roll}: {c: Sky; roll: () => number}) {
  return (
    <>
      <path d="M-20 240Q110 214 176 122q6-7 13-3 8-5 16-1 7-3 12 4Q286 214 420 240V310H-20Z" fill={c.far} />
      <path d="M176 122q6-7 13-3 8-5 16-1 7-3 12 4 13 19 25 33l-11-3-7 14-11-15-11 19-10-18-11 13-7-12-13 6q14-17 25-37Z" fill={c.lit} />
      <path d={hill(250, 18, 24)} fill={c.near} opacity="0.55" />
      <g fill={c.near}>
        <path d="M-20 268Q200 252 420 270V310H-20Z" />
        {Array.from({length: 34}, (_, i) => {
          const x = -14 + i * 12.8 + roll() * 6;
          const h = 16 + roll() * 24;
          const y = 270;
          return <path key={i} d={`M${x} ${y - h}l${h * 0.17} ${h * 0.42}h${-h * 0.06}l${h * 0.2} ${h * 0.58}h${-h * 0.62}l${h * 0.2} ${-h * 0.58}h${-h * 0.06}Z`} />;
        })}
      </g>
    </>
  );
}

function Train({c}: {c: Sky}) {
  return (
    <>
      <path d={hill(226, 32, 26)} fill={c.far} />
      <g fill={c.near}>
        <path d="M-20 231H420v8H-20Z" />
        {[10, 92, 174, 256, 338].map((x) => (
          <path key={x} d={`M${x - 6} 239h26l-5 9v62h-16v-62Z`} />
        ))}
        <path d="M-20 276Q180 262 420 280V310H-20Z" />
        <path strokeWidth="2" stroke={c.near} d="M66 231v-46h30M238 231v-46h30" fill="none" />
        <path strokeWidth="1" stroke={c.near} d="M-20 187H420" fill="none" />
      </g>
      {[74, 152, 230].map((x) => (
        <g key={x}>
          <rect x={x} y="202" width="76" height="27" rx={3} fill={c.lit} />
          <path d={`M${x} 219h76v5h-76Z`} fill={c.shade} />
          <path d={`M${x + 6} 207h12v9h-12ZM${x + 23} 207h12v9h-12ZM${x + 41} 207h12v9h-12ZM${x + 58} 207h12v9h-12Z`} fill={c.near} opacity="0.85" />
        </g>
      ))}
    </>
  );
}

const VIEW = {viewBox: '0 0 400 300', preserveAspectRatio: 'xMidYMax slice', className: 'absolute inset-0 h-full w-full'} as const;

/** The picture, filling the box it is put in. `moving`: its clouds drift (one on a page, and only where motion is wanted). */
export default function AnimeSky({look, moving}: {look: number; moving?: boolean}) {
  const c = SKIES[look % SKIES.length];
  const place = Math.floor(look / SKIES.length) % PLACES;
  const roll = dice(look * 97 + 5);
  const puffs = [...cloud(roll, 92 + roll() * 30, 226, 190, 92), ...cloud(roll, 330, 224, 150, 48)];
  const wisps = [0, 1, 2].map((i) => `M${40 + roll() * 230} ${60 + i * 24 + roll() * 12}h${40 + roll() * 70}`).join('');
  const back = (
    <>
      <g fill="#ffffff">
        {Array.from({length: c.stars}, (_, i) => (
          <circle key={i} cx={roll() * 400} cy={roll() * 175} r={0.5 + roll() * 0.9} opacity={0.4 + roll() * 0.6} />
        ))}
      </g>
      <circle cx={c.x} cy={c.y} r={c.r * 2.1} fill={c.disc} opacity="0.13" />
      <circle cx={c.x} cy={c.y} r={c.r * 1.45} fill={c.disc} opacity="0.2" />
      <circle cx={c.x} cy={c.y} r={c.r} fill={c.disc} />
    </>
  );
  const clouds = (
    <>
      <path d={wisps} stroke={c.lit} strokeWidth="4" strokeLinecap="round" opacity="0.45" />
      <g fill={c.shade}>
        {puffs.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} />
        ))}
      </g>
      <g fill={c.lit}>
        {puffs.map((p, i) => (
          <circle key={i} cx={p.x + p.r * 0.16} cy={p.y - p.r * 0.2} r={p.r * 0.8} />
        ))}
      </g>
    </>
  );
  const front = [<Poles key="p" c={c} />, <Sea key="s" c={c} roll={roll} />, <Town key="t" c={c} roll={roll} />, <Peak key="k" c={c} roll={roll} />, <Train key="r" c={c} />][place];
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{background: `linear-gradient(to bottom, ${c.sky})`}} data-sky={look} aria-hidden>
      {moving ? (
        <>
          <svg {...VIEW}>{back}</svg>
          {/* (Its own layer, a little wider than the box: the phone only slides it, and its ends stay out of sight.) */}
          <span className="sky-drift absolute inset-y-0 -inset-x-[6%] block">
            <svg {...VIEW}>{clouds}</svg>
          </span>
          <svg {...VIEW}>{front}</svg>
        </>
      ) : (
        <svg {...VIEW}>
          {back}
          {clouds}
          {front}
        </svg>
      )}
    </span>
  );
}
