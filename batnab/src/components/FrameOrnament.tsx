import {useId} from 'react';

// The special frames' ornaments (lib/frames), drawn over the ring in a 100×100 box around the picture (its centre at
// 50,50, the ring at radius 50) and spilling a little outside it: they grow and shrink with the picture.

/** A point on the circle around the picture: `deg` from the right, clockwise (down is 90). */
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)] as const;
};
const arc = (from: number, to: number, r: number) => {
  const [x1, y1] = at(from, r);
  const [x2, y2] = at(to, r);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};
/** A four-pointed sparkle. */
const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`;
/** A cut gem with its point down. */
const gem = (cx: number, cy: number, w: number) => `M${cx} ${cy - w} L${cx + w} ${cy} L${cx} ${cy + w * 1.25} L${cx - w} ${cy}Z`;
/** Points on circles around the picture, [deg, r], as a path's coordinates. */
const pts = (...p: [number, number][]) => p.map(([d, r]) => at(d, r).map((n) => n.toFixed(2)).join(' ')).join(' ');
/** A snowflake's lines: six arms, a small V on each. */
const flake = (cx: number, cy: number, r: number) =>
  [0, 60, 120, 180, 240, 300]
    .map((d) => {
      const p = (deg: number, k: number) => `${(cx + r * k * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(cy + r * k * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
      return `M${cx} ${cy} L${p(d, 1)} M${p(d - 24, 0.82)} L${p(d, 0.5)} L${p(d + 24, 0.82)}`;
    })
    .join('');
/** A flame in a 1-high box, its base at 0,0. */
const FLAME = 'M0 0C-.55 0-.62-.45-.36-.72C-.3-.5-.16-.45-.1-.56C-.2-.82 0-1 .16-1.12C.12-.86.46-.7.46-.36C.5-.1.3 0 0 0Z';

/** A fir's tip in a 1-high box, its base at 0,0. */
const TWIG = 'M0 .05L-.24-.2L-.1-.2L-.27-.5L-.1-.47L-.2-.76L0-1L.2-.76L.1-.47L.27-.5L.1-.2L.24-.2Z';
/** Twigs around the lower left of the picture: [where, how long, turned], a darker one behind each lighter. */
const TWIGS = [[58, 14, 62], [69, 17, 52], [80, 18, 42], [91, 20, 30], [103, 21, 18], [115, 22, 6], [127, 22, -6], [139, 21, -18], [151, 20, -30], [163, 19, -42], [175, 17, -52], [187, 14, -62]] as const;
/** The northern lights' rays: longer and shorter by turns, as they stand in the sky; each fades out by its end. */
const RAYS = Array.from({length: 42}, (_, i) => ({d: -174 + i * 4.1, h: Math.round(((8 + 6 * Math.sin(i * 0.52) + 3 * Math.sin(i * 1.9)) * Math.min(1, 0.45 + Math.min(i, 41 - i) / 9)) / 3) * 3}));
/** A snow leopard's spots along the ring: [where, how big]. */
const SPOTS = [[-38, 2.4], [-20, 1.7], [-6, 2.6], [10, 1.8], [122, 2.2], [137, 1.6], [152, 2.6], [168, 1.8], [184, 2.5], [200, 1.7], [216, 2.3], [-86, 2], [-100, 1.5], [-72, 1.5]] as const;


// The Ice Crown's treasures, as set in a Mongolian headdress: turquoise, coral, lapis lazuli, pearl, and gold. [the shade
// at its edge, its colour, the light on it].
const GEMS = [['#0f766e', '#2dd4bf', '#99f6e4'], ['#9f1239', '#f43f5e', '#fda4af'], ['#1e3a8a', '#2563eb', '#93c5fd'], ['#c4b5fd', '#fdf4ff', '#f0abfc'], ['#b45309', '#fbbf24', '#fef3c7']] as const;
/** The `n`th of them (1: the first) at x, y, `r` big, in its setting of silver, or of gold. */
function Gem({n, x, y, r, gold}: {n: number; x: number; y: number; r: number; gold?: boolean}) {
  const [shade, color, light] = GEMS[n - 1];
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${r / 10})`}>
      <circle r="13.4" fill={gold ? '#92400e' : '#475569'} />
      <circle r="12.4" fill={gold ? '#fcd34d' : '#e2e8f0'} />
      <circle r="10" fill={shade} />
      <circle cx="-.9" cy="-1.1" r="8.5" fill={color} />
      <path d="M-6.6 1.4A6.8 6.8 0 0 0 3.6 5.4A8.6 8.6 0 0 1-6.6 1.4Z" fill={light} opacity=".55" />
      {n === 1 && <path d="M-8 3L-3.4 1.4L-1.6 4.4L2.6 3.2L4.4 6.4M2.6 3.2L5.4-1.4" fill="none" stroke="#115e59" strokeWidth="1" strokeLinejoin="round" opacity=".75" />}
      {n === 3 && <path d="M-3 4.6h.01M1.6 1.2h.01M4 4.4h.01M3.2-3.4h.01" stroke="#fcd34d" strokeWidth="2" strokeLinecap="round" />}
      {n === 5 && <path d="M0-6.2Q0 0 6.2 0Q0 0 0 6.2Q0 0-6.2 0Q0 0 0-6.2Z" fill="#92400e" />}
      <ellipse cx="-3.6" cy="-4.6" rx="3" ry="1.9" transform="rotate(-38 -3.6 -4.6)" fill="#ffffff" opacity={n === 5 ? 0.5 : 0.9} />
    </g>
  );
}
/** One of them by itself, `size` across. */
export const Treasure = ({n, size, className = ''}: {n: number; size: number; className?: string}) => (
  <svg viewBox="-14 -14 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden data-treasure={n}>
    <Gem n={n} x={0} y={0} r={10} gold={n === 5} />
  </svg>
);
/** Where they are on the crown, [where, how big]: the turquoise in the middle, a coral and a lapis at its sides, then the pearls. */
const SET = [[2, -114, 5], [3, -66, 5], [4, -134, 4.1], [4, -46, 4.1], [1, -90, 6.1]] as const;
/** The places of the `n`th, from the picture's middle, as parts of the picture's width: [across, down, how big]. (The gold's: the top.) */
export const placesOf = (n: number) => (n === 5 ? [[-90, 66, 7] as const] : SET.flatMap(([k, d, r]) => (k === n ? [[d, 50, r] as const] : []))).map(([d, far, r]) => [(at(d, far)[0] - 50) / 100, (at(d, far)[1] - 50) / 100, (r * 2.8) / 100] as const);

/** `live`: it moves a little (big pictures only; never where reduced motion is asked for). */
export default function FrameOrnament({id, live}: {id: string; live?: boolean}) {
  const uid = useId().replace(/:/g, '');
  // (frost, or frost1 … frost5: the crown with its treasures.)
  const stones = id.startsWith('frost') ? Number(id[5] ?? 0) : -1;
  const gold = stones === 5;
  const g = (name: string) => `${name}-${uid}`;
  const url = (name: string) => `url(#${g(name)})`;
  return (
    <svg viewBox="0 0 100 100" className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${live ? 'fx-live' : ''}`} aria-hidden>
      {id === 'fire' && (
        <>
          <defs>
            <linearGradient id={g('f')} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ef4444" />
              <stop offset=".55" stopColor="#f97316" />
              <stop offset="1" stopColor="#fde047" />
            </linearGradient>
          </defs>
          <g className="fx fx-base fx-flicker">
            <path d={FLAME} transform="translate(86 99) rotate(-28) scale(30)" fill={url('f')} />
            <path d={FLAME} transform="translate(85 97) rotate(-28) scale(16)" fill="#fef08a" />
            <path d={FLAME} transform="translate(73 104) rotate(-55) scale(15)" fill={url('f')} opacity=".9" />
          </g>
        </>
      )}
      {id === 'perfect' && (
        <>
          <path d={arc(100, 172, 55)} fill="none" stroke="#15803d" strokeWidth="1.6" strokeLinecap="round" />
          {[106, 121, 136, 151, 166].map((d, i) => {
            const [x, y] = at(d, 55 + (i % 2 ? 4 : -3));
            return <ellipse key={d} cx={x} cy={y} rx="7" ry="3" transform={`rotate(${d + 90 + (i % 2 ? 35 : -35)} ${x} ${y})`} fill={i % 2 ? '#4ade80' : '#22c55e'} />;
          })}
        </>
      )}
      {id === 'master' && (
        <>
          <defs>
            <linearGradient id={g('m')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#a5f3fc" />
              <stop offset="1" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <path d={arc(-72, -22, 53)} fill="none" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" />
          <path d={arc(-66, -30, 53)} fill="none" stroke="#cffafe" strokeWidth="1.4" strokeLinecap="round" opacity=".8" />
          <path d={gem(50, 99, 8.5)} fill={url('m')} stroke="#e0f2fe" strokeWidth=".9" className="fx-glint" />
          <path d="M41.5 99 L58.5 99 M50 90.5 L50 109.6" stroke="#e0f2fe" strokeWidth=".6" opacity=".7" />
        </>
      )}
      {id === 'rainbow' && (
        <>
          <defs>
            <linearGradient id={g('r')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f472b6" stopOpacity="0" />
              <stop offset=".5" stopColor="#f472b6" />
              <stop offset="1" stopColor="#fb923c" />
            </linearGradient>
          </defs>
          <g className="fx-hub fx-orbit">
            <path d={arc(-100, -12, 57)} fill="none" stroke={url('r')} strokeWidth="4.5" strokeLinecap="round" />
            <circle cx={at(-12, 57)[0]} cy={at(-12, 57)[1]} r="3" fill="#fdba74" />
          </g>
        </>
      )}
      {id === 'gold' && (
        <>
          <defs>
            <linearGradient id={g('c')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fef3c7" />
              <stop offset="1" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <path d="M36 7 L33.5 -10 L43.5 -1.5 L50 -14 L56.5 -1.5 L66.5 -10 L64 7 Z" fill={url('c')} stroke="#b45309" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="33.5" cy="-10" r="2.3" fill="#fde68a" stroke="#b45309" strokeWidth=".8" />
          <circle cx="50" cy="-14" r="2.6" fill="#fde68a" stroke="#b45309" strokeWidth=".8" className="fx-glint" />
          <circle cx="66.5" cy="-10" r="2.3" fill="#fde68a" stroke="#b45309" strokeWidth=".8" />
        </>
      )}
      {id === 'galaxy' && (
        <>
          <defs>
            <radialGradient id={g('s')}>
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="#fcd34d" />
            </radialGradient>
          </defs>
          <path d={arc(-78, -38, 56)} fill="none" stroke="#c4b5fd" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
          <path d={star(87, 13, 12)} fill={url('s')} stroke="#f59e0b" strokeWidth=".5" className="fx fx-twinkle" />
          <path d={star(12, 88, 8)} fill={url('s')} stroke="#f59e0b" strokeWidth=".5" className="fx fx-twinkle fx-late" />
          <path d={star(96, 31, 3.5)} fill="#ede9fe" />
        </>
      )}
      {id === 'snow' && (
        <>
          {/* Snow lying on the top of it, melting at its lower edge; a flake at the other side. */}
          <path
            d={`M${pts([-150, 49])} Q${pts([-138, 60], [-122, 56])} Q${pts([-106, 66], [-90, 58])} Q${pts([-73, 65], [-60, 56])} Q${pts([-44, 60], [-32, 49])} Q${pts([-40, 45], [-48, 47])} Q${pts([-54, 40], [-62, 46])} Q${pts([-74, 45], [-82, 47])} Q${pts([-89, 37], [-96, 46])} Q${pts([-110, 45], [-118, 47])} Q${pts([-126, 41], [-133, 47])} Q${pts([-142, 45], [-150, 49])}Z`}
            fill="#ffffff"
            stroke="#93c5fd"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path d={arc(-122, -104, 53)} fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" />
          <circle cx={at(42, 51)[0]} cy={at(42, 51)[1]} r="10.5" fill="#2563eb" stroke="#dbeafe" strokeWidth="1.2" />
          <path d={flake(...at(42, 51), 7.4)} fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="fx-glint" />
        </>
      )}
      {id === 'pine' && (
        <>
          {/* Fir twigs with red berries, a little snow on them, and a star at the other side. */}
          {TWIGS.map(([d, h, turn], i) => {
            const [x, y] = at(d, 47);
            return <path key={d} d={TWIG} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(d + 90 + turn).toFixed(1)}) scale(${h})`} fill={i % 2 ? '#22c55e' : '#15803d'} stroke="#14532d" strokeWidth=".03" />;
          })}
          {[94, 124, 153].map((d) => (
            <circle key={d} cx={at(d, 56)[0]} cy={at(d, 56)[1]} r="1.5" fill="#f0fdf4" />
          ))}
          {([[118, 49, 3.6], [127, 53, 3.2], [131, 46, 3]] as const).map(([d, r, w]) => (
            <g key={d}>
              <circle cx={at(d, r)[0]} cy={at(d, r)[1]} r={w} fill="#ef4444" stroke="#7f1d1d" strokeWidth=".6" />
              <circle cx={at(d, r)[0] - w * 0.3} cy={at(d, r)[1] - w * 0.35} r={w * 0.28} fill="#fecaca" />
            </g>
          ))}
          <path d={star(...at(-42, 51), 8.5)} fill="#fde68a" stroke="#d97706" strokeWidth=".6" className="fx fx-twinkle" />
        </>
      )}
      {id === 'crystal' && (
        <>
          {/* Two clusters of clear ice, each shard with a side in the light. */}
          {([[34, 20, 6], [52, 27, 7], [70, 18, 6], [16, 13, 5], [86, 11, 5], [214, 17, 6], [231, 12, 5], [198, 11, 5]] as const).map(([d, h, w]) => (
            <g key={d} strokeLinejoin="round" stroke="#0e7490" strokeWidth=".7">
              <path d={`M${pts([d - w, 46], [d - w * 0.62, 46 + h * 0.66], [d, 46 + h], [d + w * 0.12, 46])}Z`} fill="#ecfeff" />
              <path d={`M${pts([d + w, 46], [d + w * 0.62, 46 + h * 0.6], [d, 46 + h], [d + w * 0.12, 46])}Z`} fill="#67e8f9" />
            </g>
          ))}
          <path d={star(...at(52, 74), 5)} fill="#ffffff" className="fx fx-twinkle" />
          <path d={star(...at(214, 66), 4)} fill="#ffffff" className="fx fx-twinkle fx-late" />
        </>
      )}
      {id === 'aurora' && (
        <>
          {/* The lights standing over it, green at their foot and violet above, and stars among them. */}
          <defs>
            {[...new Set(RAYS.map((x) => x.h))].map((h) => (
              <radialGradient key={h} id={g(`n${h}`)} gradientUnits="userSpaceOnUse" cx="50" cy="50" r={51 + h}>
                <stop offset={49 / (51 + h)} stopColor="#6ee7b7" stopOpacity=".95" />
                <stop offset={(51 + h * 0.4) / (51 + h)} stopColor="#2dd4bf" stopOpacity=".7" />
                <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          <g className="fx-glint" strokeWidth="4.4">
            {RAYS.map(({d, h}) => (
              <path key={d} d={`M${pts([d, 48.5], [d, 51 + h])}`} stroke={url(`n${h}`)} />
            ))}
          </g>
          <path d={arc(-174, -6, 49)} fill="none" stroke="#d1fae5" strokeWidth="1.6" strokeLinecap="round" opacity=".9" />
          <path d={star(...at(-58, 62), 5.5)} fill="#ffffff" className="fx fx-twinkle" />
          <path d={star(...at(-128, 61), 4)} fill="#ffffff" className="fx fx-twinkle fx-late" />
          <path d={star(...at(48, 51), 9)} fill="#ffffff" stroke="#a78bfa" strokeWidth=".7" className="fx fx-twinkle fx-late" />
        </>
      )}
      {id === 'leopard' && (
        <>
          {/* Two ears, its spots along the ring, and its long tail around the lower side. */}
          {[-126, -54].map((d) => (
            <g key={d} strokeLinejoin="round">
              <path d={`M${pts([d - 13, 46])} Q${pts([d - 9, 64], [d, 65])} Q${pts([d + 9, 64], [d + 13, 46])}Z`} fill="#dbe3ef" stroke="#64748b" strokeWidth="1" />
              <path d={`M${pts([d - 7, 48])} Q${pts([d - 5, 59], [d, 60])} Q${pts([d + 5, 59], [d + 7, 48])}Z`} fill="#64748b" />
            </g>
          ))}
          <g fill="none" strokeLinecap="round" className="fx-hub fx-sway">
            <path d={`${arc(34, 104, 53)} Q${pts([112, 53], [116, 60])}`} stroke="#64748b" strokeWidth="11" />
            <path d={`${arc(34, 104, 53)} Q${pts([112, 53], [116, 60])}`} stroke="#eef2f8" strokeWidth="9" />
            {[44, 56, 68, 80, 92].map((d) => (
              <path key={d} d={arc(d, d + 3, 53)} stroke="#64748b" strokeWidth="8.6" strokeLinecap="butt" />
            ))}
            <path d={`M${pts([106, 54])} Q${pts([112, 54], [116, 60])}`} stroke="#475569" strokeWidth="9" />
          </g>
          <circle cx="50" cy="50" r="49.6" fill="none" stroke="#94a3b8" strokeWidth=".8" />
          {SPOTS.map(([d, w]) => (
            <g key={d}>
              <ellipse cx={at(d, 47.6)[0]} cy={at(d, 47.6)[1]} rx={w * 1.25} ry={w} transform={`rotate(${d + 90} ${at(d, 47.6)[0].toFixed(2)} ${at(d, 47.6)[1].toFixed(2)})`} fill="#64748b" />
              {w > 2 && <circle cx={at(d, 47.6)[0]} cy={at(d, 47.6)[1]} r={w * 0.42} fill="#cbd5e1" />}
            </g>
          ))}
        </>
      )}
      {stones >= 0 && (
        <>
          {/* A crown of ice: five shards, each with a side in the light and one in the shade. */}
          {([[-128, 11, 6], [-52, 11, 6], [-110, 18, 7], [-70, 18, 7], [-90, 26, 8]] as const).map(([d, h, w]) => (
            <g key={d} strokeLinejoin="round" stroke={gold ? '#b45309' : '#0284c7'} strokeWidth={gold ? 1.1 : 0.8}>
              <path d={`M${pts([d - w, 48], [d - w * 0.7, 48 + h * 0.62], [d, 48 + h], [d, 48])}Z`} fill={gold ? '#fffbeb' : '#f0f9ff'} />
              <path d={`M${pts([d + w, 48], [d + w * 0.7, 48 + h * 0.62], [d, 48 + h], [d, 48])}Z`} fill={gold ? '#fcd34d' : '#7dd3fc'} />
            </g>
          ))}
          <path d={arc(-140, -40, 49)} fill="none" stroke={gold ? '#b45309' : '#e0f2fe'} strokeWidth={gold ? 6 : 4} strokeLinecap="round" />
          <path d={arc(-140, -40, 49)} fill="none" stroke={gold ? '#fcd34d' : '#38bdf8'} strokeWidth={gold ? 4 : 1} strokeLinecap="round" opacity={gold ? 1 : 0.7} />
          {SET.map(([n, d, r]) => n <= stones && <Gem key={d} n={n} x={at(d, 50)[0]} y={at(d, 50)[1]} r={r} gold={gold} />)}
          <path d={star(50, -15, gold ? 8 : 6)} fill={gold ? '#fde68a' : '#ffffff'} stroke={gold ? '#d97706' : undefined} strokeWidth=".7" className="fx fx-twinkle" />
          <path d={star(88, 86, 9)} fill="#ffffff" stroke="#38bdf8" strokeWidth=".7" className="fx fx-twinkle fx-late" />
          <path d={star(10, 80, 6.5)} fill="#ffffff" stroke="#38bdf8" strokeWidth=".7" className="fx fx-twinkle" />
          <circle cx={at(66, 58)[0]} cy={at(66, 58)[1]} r="1.8" fill="#bae6fd" />
          <circle cx={at(130, 57)[0]} cy={at(130, 57)[1]} r="1.5" fill="#bae6fd" />
        </>
      )}
      {id === 'lead' && (
        <>
          <path d={arc(155, 205, 58)} fill="none" stroke="#2dd4bf" strokeWidth="4" strokeLinecap="round" />
          <path d={arc(-25, 25, 58)} fill="none" stroke="#2dd4bf" strokeWidth="4" strokeLinecap="round" />
          <path d={arc(164, 196, 63)} fill="none" stroke="#99f6e4" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
          <path d={arc(-16, 16, 63)} fill="none" stroke="#99f6e4" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
          <path d={gem(50, 99, 7)} fill="#5eead4" stroke="#ccfbf1" strokeWidth=".9" className="fx-glint" />
        </>
      )}
    </svg>
  );
}
