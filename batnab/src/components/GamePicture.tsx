import type {ReactNode} from 'react';
import type {GameId} from '../lib/games';

const INK = 'var(--color-neutral-200)';
const LINE = 'var(--color-neutral-600)';
const BLUE = 'var(--color-blue-400)';
const PAPER = 'var(--color-neutral-950)';

const words = {textAnchor: 'middle', fontWeight: 800} as const;

/** What each game looks like to play, on a square of the notebook's paper: grey is what is given, blue is the answer. */
const PICTURES: Record<GameId, ReactNode> = {
  sprint: (
    <>
      <text x="32" y="34" fontSize="20" fill={INK} {...words}>
        7×8
      </text>
      <path d="M12 48h40" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
      <path d="M12 48h25" stroke={BLUE} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // (8 : (3 − 8 : 3) is 24.)
  g24: (
    <>
      {['8', '3', '8', '3'].map((n, i) => (
        <g key={i} transform={`translate(${i % 2 ? 34 : 10} ${i < 2 ? 10 : 34})`}>
          <rect width="20" height="20" rx="5" fill={i === 1 ? BLUE : 'var(--color-neutral-800)'} stroke={i === 1 ? BLUE : LINE} strokeWidth="1.5" />
          <text x="10" y="15" fontSize="14" fill={i === 1 ? PAPER : INK} {...words}>
            {n}
          </text>
        </g>
      ))}
    </>
  ),
  graph: (
    <>
      <path d="M8 48h48M24 8v48" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M17 10Q36 82 55 10" fill="none" stroke={BLUE} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  tf: (
    <>
      <text x="32" y="28" fontSize="17" fill={INK} {...words}>
        2³=8
      </text>
      <path d="M13 46l5 5 9-10" fill="none" stroke={BLUE} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 41l9 9m0-9l-9 9" stroke={LINE} strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  ees: (
    <>
      {['А', 'Б', 'В', 'Г', 'Д'].map((n, i) => (
        <g key={n} transform={`translate(${i < 3 ? 14 + i * 18 : 23 + (i - 3) * 18} ${i < 3 ? 23 : 41})`}>
          <circle r="7.5" fill={i === 2 ? BLUE : 'var(--color-neutral-800)'} stroke={i === 2 ? BLUE : LINE} strokeWidth="1.5" />
          <text y="3.4" fontSize="9.5" fill={i === 2 ? PAPER : INK} {...words}>
            {n}
          </text>
        </g>
      ))}
    </>
  ),
  angle: (
    <>
      <path d="M10 48L25.3 35.1A20 20 0 0 1 30 48Z" fill={BLUE} fillOpacity="0.3" />
      <path d="M25.3 35.1A20 20 0 0 1 30 48" fill="none" stroke={BLUE} strokeWidth="3" strokeLinecap="round" />
      <path d="M55 48H10L48 16" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <text x="43" y="42" fontSize="15" fill={BLUE} {...words}>
        x°
      </text>
    </>
  ),
};

/** A game's picture, where the game itself is offered (a list, a mention: `GameIcon`). */
export default function GamePicture({game, className = 'h-16 w-16'}: {game: GameId; className?: string}) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={`shrink-0 rounded-xl ${className}`} data-game-picture={game}>
      <rect width="64" height="64" fill={PAPER} />
      <path d="M8 0v64M16 0v64M24 0v64M32 0v64M40 0v64M48 0v64M56 0v64M0 8h64M0 16h64M0 24h64M0 32h64M0 40h64M0 48h64M0 56h64" stroke={LINE} strokeOpacity="0.35" strokeWidth="0.75" />
      {PICTURES[game]}
    </svg>
  );
}
