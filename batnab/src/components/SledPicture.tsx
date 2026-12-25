import type {Profile} from '../lib/session';
import SledOn, {sledSize} from './SledOn';

// «Чарга» (pages/Sled) in one picture, for the places it is opened from: the graph of 2 + cos(πx/4) as a snowy road, three
// flags at their points, and the student at its top. Drawn 760 wide; a phone sees the middle of it.
const [W, H, U] = [760, 150, 40];
const px = (x: number) => W / 2 + (x - 4) * U;
const py = (x: number) => 132 - (1 + Math.cos((Math.PI * x) / 4)) * U;
const EDGE = Array.from({length: W / 8 + 1}, (_, i) => `${i ? 'L' : 'M'}${i * 8} ${py((i * 8 - W / 2) / U + 4).toFixed(1)}`).join('');
const GRID = [...Array.from({length: 19}, (_, i) => `M${20 + i * U} 0V${H}`), ...[12, 52, 92, 132].map((y) => `M0 ${y}H${W}`)].join('');
const SNOW = [['#eef4ff', 0], ['#d3e1fc', 9], ['#b3c9f5', 24], ['#93aeea', 46]] as const;
const STARS = [[30, 22, 1.4], [96, 60, 1], [150, 16, 1.2], [214, 30, 1], [262, 12, 1.5], [330, 34, 1.1], [372, 14, 1.3], [432, 26, 1], [610, 20, 1.3], [668, 52, 1], [728, 18, 1.5]];
const TREES = [[-4.7, 0.9], [-3.2, 1], [-1.35, 0.9], [2.55, 0.8], [5.25, 0.75], [6.65, 1], [7.3, 1.15], [8.75, 0.95], [9.4, 1.1], [11.1, 0.85], [12.7, 1]];
/** The mountains behind (in the game too): the rock, and the snow on its lit side. */
export const PEAKS = ['M0 96L70 52L104 78L168 36L236 98L300 58L336 78L392 30L446 82L478 66L540 104L612 44L664 86L712 60L760 92V150H0Z', 'M70 52L104 78L88 80L78 72L66 82ZM168 36L236 98L206 90L184 74L170 80L156 66ZM392 30L446 82L424 78L406 62L394 70L376 56ZM612 44L664 86L640 84L622 68L608 76L596 62Z'];
/** A spruce with snow on it, its foot at 0, 0. */
const TREE = 'M0-34L6-23H3.5L8.5-13H5L11 0H-11L-5-13H-8.5L-3.5-23H-6Z';
const CAP = 'M0-34L6-23Q3-25 1-23Q-1-21.5-3-23.5L-6-23ZM-3.5-23L-8.5-13Q-5-15.5-2-13Q0-11.5 2-13.5L-1-19ZM-5-13L-11 0Q-7-3-3-.5Q0 1 2.5-1L-1-8Z';

/** The picture; `className` its height. */
export default function SledPicture({me, className = 'h-[150px]'}: {me: Profile | null; className?: string}) {
  const face = 32;
  const {w, h} = sledSize(face);
  const at = 0.95;
  return (
    <span className={`relative block overflow-hidden ${className}`} style={{background: 'linear-gradient(#0a1440, #1f3b86 55%, #4a6dbb)'}} aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2">
        <defs>
          <radialGradient id="sled-moon">
            <stop offset=".3" stopColor="#fff4d6" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff4d6" stopOpacity="0" />
          </radialGradient>
          <path id="sled-road" d={`${EDGE}V${H + 60}H0Z`} />
        </defs>
        {STARS.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#fff" opacity=".75" />
        ))}
        <circle cx="497" cy="32" r="34" fill="url(#sled-moon)" />
        <circle cx="497" cy="32" r="13" fill="#fff8e4" />
        <path d={PEAKS[0]} fill="#3b5cb0" />
        <path d={PEAKS[1]} fill="#7f9ddf" />
        <path d={GRID} stroke="#a9c0f7" strokeOpacity=".2" />
        {TREES.map(([x, k]) => (
          <g key={x} transform={`translate(${px(x)} ${(py(x) + 4).toFixed(1)}) scale(${k})`}>
            <path d={TREE} fill="#1b3a80" />
            <path d={CAP} fill="#cfdffc" />
          </g>
        ))}
        {SNOW.map(([c, y]) => (
          <use key={y} href="#sled-road" y={y} fill={c} />
        ))}
        <path d={EDGE} fill="none" stroke="#fff" strokeWidth="3" />
      </svg>
      <span className="absolute" style={{left: `calc(50% + ${px(at) - W / 2 - w / 2}px)`, bottom: H - py(at) - 1, width: w, height: h, transformOrigin: '50% 100%', transform: `rotate(${((Math.atan(Math.sin((Math.PI * at) / 4) * (Math.PI / 4)) * 180) / Math.PI).toFixed(1)}deg)`}}>
        <SledOn me={me} face={face} />
      </span>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2">
        {[2, 4, 6].map((x) => (
          <g key={x} transform={`translate(${px(x)} ${py(x)})`}>
            <path d="M0 0V-31" stroke="#0c1a45" strokeOpacity=".45" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M0 0V-31" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M0-31h45l-5 8.5 5 8.5H0Z" fill="#fcd34d" />
            <text x="20.5" y="-18.2" textAnchor="middle" fill="#1e1b4b" fontSize="12" fontWeight="700">
              ({x}; {x === 4 ? 1 : 2})
            </text>
            <circle r="4.2" fill="#fff" stroke="#0c1a45" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </span>
  );
}
