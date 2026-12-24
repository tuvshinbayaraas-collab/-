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

export const ORNAMENTED = new Set(['fire', 'perfect', 'master', 'rainbow', 'gold', 'galaxy', 'snow', 'frost', 'lead']);

/** `live`: it moves a little (big pictures only; never where reduced motion is asked for). */
export default function FrameOrnament({id, live}: {id: string; live?: boolean}) {
  const uid = useId().replace(/:/g, '');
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
      {id === 'frost' && (
        <>
          {/* A crown of ice: five shards, each with a side in the light and one in the shade. */}
          {([[-128, 11, 6], [-52, 11, 6], [-110, 18, 7], [-70, 18, 7], [-90, 26, 8]] as const).map(([d, h, w]) => (
            <g key={d} strokeLinejoin="round" stroke="#0284c7" strokeWidth=".8">
              <path d={`M${pts([d - w, 48], [d - w * 0.7, 48 + h * 0.62], [d, 48 + h], [d, 48])}Z`} fill="#f0f9ff" />
              <path d={`M${pts([d + w, 48], [d + w * 0.7, 48 + h * 0.62], [d, 48 + h], [d, 48])}Z`} fill="#7dd3fc" />
            </g>
          ))}
          <path d={arc(-140, -40, 49)} fill="none" stroke="#e0f2fe" strokeWidth="4" strokeLinecap="round" />
          <path d={arc(-140, -40, 49)} fill="none" stroke="#38bdf8" strokeWidth="1" strokeLinecap="round" opacity=".7" />
          <path d={star(50, -15, 6)} fill="#ffffff" className="fx fx-twinkle" />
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
