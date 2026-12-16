// «Бодоо»: the step lessons' companion, drawn here (no picture files, nothing to download) in the site's own colours,
// the logo's blue square with its yellow dot. It moves by CSS (index.css, «.bd»): blinks and breathes while waiting,
// jumps at a right answer, shakes its head at a wrong one, droops when sad, crosses its arms when annoyed and puffs its
// cheeks and turns away when it sulks (lib/buddy says when), shuts its eyes and breathes slow with z's rising when it
// dozes, and sways with spinning eyes and stars when it is dizzy (shaken while carried, components/FloatBuddy). With
// reduced motion it only changes its face. It can wear what the student has earned (lib/buddy WEARS): a cap, a scarf,
// glasses, a flower or a crown.
import {useId, type ReactNode} from 'react';
import type {Mood, Wear} from '../lib/buddy';

/** `play` changes with every new reaction, so the movement plays again; `still`: the face only (a list of them). */
export default function Buddy({mood, size, play, still, wear}: {mood: Mood; size: number; play?: number; still?: boolean; wear?: Wear | null}) {
  const g = `bd${useId().replace(/:/g, '')}`;
  return (
    <svg key={play} viewBox="0 0 120 120" width={size} height={size} className={`bd shrink-0 overflow-visible ${still ? 'bd-still' : ''}`} data-mood={mood} aria-hidden="true" focusable="false" data-buddy={mood} data-wear={wear || undefined}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6b86ff" />
          <stop offset="1" stopColor="#2f3fc9" />
        </linearGradient>
      </defs>
      <ellipse className="bd-shade" cx="60" cy="113" rx="28" ry="4.5" />
      <g className="bd-fig">
        <ellipse cx="46" cy="106" rx="10" ry="5.5" fill="#2a36b0" />
        <ellipse cx="74" cy="106" rx="10" ry="5.5" fill="#2a36b0" />
        <g className="bd-dot">
          <path d="M60 31 Q59 21 65 14" fill="none" stroke="#2f3fc9" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="66" cy="12" r="6.5" fill="#ffbf2e" />
        </g>
        <rect x="23" y="29" width="74" height="77" rx="25" fill={`url(#${g})`} />
        <ellipse cx="60" cy="88" rx="23" ry="13" fill="#fff" opacity=".1" />
        <path d="M47 89.5 51 87.8 55 95 60.5 80.5H69" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".45" />
        <line className="bd-arm bd-arm-l" x1="25" y1="68" x2="13" y2="81" stroke="#3a4fde" strokeWidth="9" strokeLinecap="round" />
        <line className="bd-arm bd-arm-r" x1="95" y1="68" x2="107" y2="81" stroke="#3a4fde" strokeWidth="9" strokeLinecap="round" />
        {wear === 'scarf' && (
          <g>
            <path d="M21 85 Q60 93 99 85 L99 94 Q60 102 21 94 Z" fill="#f59e0b" />
            <path d="M70 93 L74 111 L84 109 L80 92 Z" fill="#f59e0b" />
            <path d="M33 90 V97 M47 92 V99 M61 92.5 V99.5 M75 104 L83 102.5" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}
        <g className="bd-face">
          <g className="bd-eyes">
            <ellipse cx="46" cy="57" rx="9.5" ry="10.5" fill="#fff" />
            <ellipse cx="74" cy="57" rx="9.5" ry="10.5" fill="#fff" />
            <g className="bd-look">
              <circle cx="47" cy="59" r="5" fill="#161a45" />
              <circle cx="75" cy="59" r="5" fill="#161a45" />
              <circle cx="49" cy="56.5" r="1.7" fill="#fff" />
              <circle cx="77" cy="56.5" r="1.7" fill="#fff" />
            </g>
          </g>
          {/* Shut, dozing; spinning, dizzy. */}
          <g className="bd-sleep" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round">
            <path d="M38 58 Q46 64.5 54 58" />
            <path d="M66 58 Q74 64.5 82 58" />
          </g>
          <g className="bd-spin" fill="none" stroke="#161a45" strokeWidth="2.2" strokeLinecap="round">
            <path d="M46 57 a1.5 1.5 0 0 1 3 0 a3 3 0 0 1 -6 0 a4.5 4.5 0 0 1 9 0 a6 6 0 0 1 -12 0" />
            <path d="M74 57 a1.5 1.5 0 0 1 3 0 a3 3 0 0 1 -6 0 a4.5 4.5 0 0 1 9 0 a6 6 0 0 1 -12 0" />
          </g>
          {wear === 'glasses' && (
            <g fill="none" stroke="#161a45" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="46" cy="57" r="12.5" fill="#fff" fillOpacity=".08" />
              <circle cx="74" cy="57" r="12.5" fill="#fff" fillOpacity=".08" />
              <path d="M58.5 55 Q60 53 61.5 55 M33.5 55 L24 51 M86.5 55 L96 51" />
            </g>
          )}
          {/* Half shut, for a sulk. */}
          <g className="bd-lid">
            <path d="M36 57.5 A10 11 0 0 1 56 57.5 Z" fill={`url(#${g})`} />
            <path d="M66 57.5 A10 11 0 0 1 86 57.5 Z" fill={`url(#${g})`} />
            <path d="M36.5 57.5 H55.5 M66.5 57.5 H85.5" stroke="#161a45" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <path className="bd-tear" d="M38 67 Q34.5 72.5 38 75 Q41.5 72.5 38 67 Z" fill="#8fd3ff" />
          <g className="bd-joy" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round">
            <path d="M37 60 Q46 49 55 60" />
            <path d="M65 60 Q74 49 83 60" />
          </g>
          {/* Brows: worried (inner ends up), cross (inner ends down), raised. */}
          <g className="bd-brow" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round">
            <path d="M37 45 L52 41" />
            <path d="M68 41 L83 45" />
          </g>
          <g className="bd-brow-x" fill="none" stroke="#161a45" strokeWidth="3.5" strokeLinecap="round">
            <path d="M37 40 L53 46" />
            <path d="M67 46 L83 40" />
          </g>
          <g className="bd-brow-up" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round">
            <path d="M37 41 Q45 34.5 53 39" />
            <path d="M67 39 Q75 34.5 83 41" />
          </g>
          <circle className="bd-cheek" cx="34" cy="72" r="5" fill="#ff8fb1" opacity=".5" />
          <circle className="bd-cheek" cx="86" cy="72" r="5" fill="#ff8fb1" opacity=".5" />
          <path className="bd-m bd-m-smile" d="M52 73 Q60 80 68 73" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round" />
          <g className="bd-m bd-m-open">
            <path d="M50 71 H70 Q69 84 60 84.5 Q51 84 50 71 Z" fill="#161a45" />
            <ellipse cx="60" cy="80.5" rx="5" ry="2.8" fill="#ff8fb1" />
          </g>
          <path className="bd-m bd-m-wavy" d="M51 77 Q55.5 73 60 77 Q64.5 81 69 77" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round" />
          <ellipse className="bd-m bd-m-o" cx="62" cy="76" rx="3.6" ry="4.2" fill="#161a45" />
          <path className="bd-m bd-m-frown" d="M52 79 Q60 71.5 68 79" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round" />
          <path className="bd-m bd-m-flat" d="M53 77 H67" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round" />
          <path className="bd-m bd-m-pout" d="M55 78.5 Q60 74.5 65 78.5" fill="none" stroke="#161a45" strokeWidth="3" strokeLinecap="round" />
        </g>
        {wear === 'cap' && (
          <g>
            <path d="M31 36 Q31 17 60 17 Q89 17 89 36 Z" fill="#ef4444" />
            <path d="M84 34 Q101 32 108 38 Q98 41 84 39 Z" fill="#dc2626" />
            <path d="M31 36 H89" stroke="#b91c1c" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="18" r="2.5" fill="#fff" />
          </g>
        )}
        {wear === 'flower' && (
          <g>
            {[
              [30, 25],
              [35.2, 28.8],
              [33.2, 34.9],
              [26.8, 34.9],
              [24.8, 28.8],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="4.6" fill="#f472b6" />
            ))}
            <circle cx="30" cy="30.5" r="3.2" fill="#ffbf2e" />
          </g>
        )}
        {wear === 'crown' && (
          <g transform="rotate(-6 52 25)">
            <path d="M36 33 L35 17 L44 25 L52 12 L60 25 L68 17 L67 33 Z" fill="#ffbf2e" stroke="#d97706" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="52" cy="28" r="2.6" fill="#f472b6" />
            <circle cx="35" cy="17" r="2" fill="#fde68a" />
            <circle cx="52" cy="12" r="2" fill="#fde68a" />
            <circle cx="68" cy="17" r="2" fill="#fde68a" />
          </g>
        )}
      </g>
      <g className="bd-spark" fill="#ffbf2e">
        <Star x={14} y={30} r={6} />
        <Star x={106} y={22} r={5} />
        <Star x={104} y={54} r={4} />
      </g>
      <g className="bd-daze" fill="#ffbf2e">
        <Star x={36} y={19} r={4.5} />
        <Star x={88} y={13} r={4} />
        <Star x={50} y={8} r={3} />
      </g>
      <g className="bd-zz" fill="none" stroke="#6b86ff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <Zed x={86} y={26} s={6} />
        <Zed x={96} y={12} s={8} />
        <Zed x={107} y={-4} s={10} />
      </g>
    </svg>
  );
}

const Zed = ({x, y, s}: {x: number; y: number; s: number}) => <path d={`M${x} ${y} h${s} l${-s} ${s} h${s}`} />;
const Star = ({x, y, r}: {x: number; y: number; r: number}) => <path d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} />;

/** Бодоо to tap: it answers (glad, then cross, then it turns away: lib/buddy). */
export function PokeBuddy({mood, size, play, wear, onPoke, className = ''}: {mood: Mood; size: number; play?: number; wear?: Wear | null; onPoke: () => void; className?: string}) {
  return (
    <button type="button" onClick={onPoke} aria-label="Бодоог хөндөх" className={`hit pointer-events-auto shrink-0 rounded-full ${className}`} data-poke>
      <Buddy mood={mood} size={size} play={play} wear={wear} />
    </button>
  );
}

/** What Бодоо says, in a bubble pointing up at it. */
export function Bubble({children, className = ''}: {children: ReactNode; className?: string}) {
  return (
    <p className={`relative rounded-2xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm font-medium text-neutral-100 shadow-sm animate-[q-in_.2s_var(--ease-out)] ${className}`} data-bubble>
      <span aria-hidden="true" className="absolute -top-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-neutral-700 bg-neutral-900" />
      {children}
    </p>
  );
}
