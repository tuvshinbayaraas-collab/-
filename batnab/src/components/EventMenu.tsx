import type {CSSProperties, ReactNode} from 'react';
import {goToPart} from '../lib/anchor';
import {season} from '../lib/ayan';
import {Link} from '../lib/router';
import {shownName, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import Avatar from './Avatar';
import SledOn, {sledSize} from './SledOn';
import './opening.css';

/** The season's places beside its road, each with a picture of its own: what comes out after the opening, and stands on the season's page. */
export type EventId = 'sled' | 'pal' | 'town' | 'cards' | 'crown';
export interface EventItem {
  id: EventId;
  name: string;
  href: string;
}
/** Those a student has, in the order they come out: not «Чарга» while the games are shut, nor what is done with a class for one without a class (or with its goal off). `all`: the teacher's look at it. */
export function useEvents(me: Profile | null, all?: boolean): EventItem[] {
  const s = useSettings();
  const cls = all || (!!me?.class && s?.classGoal !== false);
  return [
    ...(all || s?.games !== false ? [{id: 'sled', name: 'Чарга', href: '/games/sled'} as const] : []),
    ...(cls ? [{id: 'pal', name: 'Найзтайгаа', href: '/ayan#pal'} as const, {id: 'town', name: 'Мөсөн хотхон', href: '/ayan#town'} as const] : []),
    {id: 'cards', name: 'Тооны карт', href: '/ayan#cards'},
    {id: 'crown', name: 'Титэм', href: '/ayan#crown'},
  ];
}

const svg = (inside: ReactNode) => (
  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
    {inside}
  </svg>
);
const SKY: Record<EventId, string> = {
  sled: 'linear-gradient(#2b4fc0, #9cc4ff)',
  pal: 'linear-gradient(#0f5b78, #4fd1c5)',
  town: 'linear-gradient(#1a1d5c, #6b5bd0)',
  cards: 'linear-gradient(#7a2f7d, #f08aa6)',
  crown: 'linear-gradient(#a64a5e, #ffb27a)',
};
/** An ice crown in facets, as the film's. */
const CROWN = [
  ['M16 74L10 30L30 56Z', '#8fd8ff'],
  ['M16 74L30 56L34 74Z', '#4aa3f0'],
  ['M30 56L34 40L42 56Z', '#c9efff'],
  ['M34 74L30 56L42 56L50 74Z', '#7cc6fb'],
  ['M42 56L50 18L50 74Z', '#e8fbff'],
  ['M58 56L50 18L50 74Z', '#5fb4f7'],
  ['M58 56L66 40L70 56Z', '#a8e2ff'],
  ['M50 74L58 56L70 56L66 74Z', '#3f93e6'],
  ['M84 74L90 30L70 56Z', '#2f7fd8'],
  ['M84 74L70 56L66 74Z', '#69baf8'],
  ['M16 74H84L81 84H19Z', '#d5f3ff'],
];
const GEMS = ['#2dd4bf', '#f43f5e', '#fbbf24', '#3b82f6', '#fdf4ff'];
const crown = (
  <>
    {CROWN.map(([d, fill]) => (
      <path key={d} d={d} fill={fill} />
    ))}
    {GEMS.map((c, i) => (
      <circle key={c} cx={26 + i * 12} cy="79" r="3.4" fill={c} stroke="#ffffff" strokeWidth="1" />
    ))}
  </>
);
/** The crown alone. */
export const CrownArt = ({className}: {className?: string}) => (
  <svg viewBox="8 16 84 70" className={className} aria-hidden>
    {crown}
  </svg>
);
const card = (x: number, turn: number, back: string, text: string) => (
  <g transform={`translate(${x} 54) rotate(${turn})`}>
    <rect x="-15" y="-21" width="30" height="42" rx="4" fill={back} stroke="#ffffff" strokeWidth="1.6" />
    <text textAnchor="middle" y="7" fontSize="20" fontWeight="800" fill="#ffffff">
      {text}
    </text>
  </g>
);

/** One place's picture, round, `size` across. */
export function EventArt({id, me, size}: {id: EventId; me: Profile | null; size: number}) {
  const face = Math.round(size * 0.34);
  const sled = sledSize(face);
  const name = me ? shownName(me) : 'Сурагч';
  return (
    <span className="ev-disc" style={{width: size, height: size, background: SKY[id]}}>
      {id === 'sled' && (
        <>
          {svg(<path d="M0 38Q34 44 58 74Q74 92 100 88V100H0Z" fill="#f4f9ff" />)}
          <span className="absolute" style={{left: size * 0.17, top: size * 0.5 - sled.h * 0.62, width: sled.w, height: sled.h, transform: 'rotate(28deg)'}}>
            <SledOn me={me} face={face} />
          </span>
        </>
      )}
      {id === 'pal' && (
        <>
          {svg(<path d="M0 78Q50 68 100 78V100H0Z" fill="#eafcff" opacity=".85" />)}
          <span className="absolute rounded-full" style={{left: size * 0.12, top: size * 0.28, boxShadow: '0 0 0 2px #ffffff'}}>
            <Avatar name={name} photo={me?.photo} size={Math.round(size * 0.42)} />
          </span>
          <span className="ev-who absolute" style={{right: size * 0.12, top: size * 0.28, width: Math.round(size * 0.42), height: Math.round(size * 0.42), fontSize: size * 0.24}}>
            ?
          </span>
        </>
      )}
      {id === 'town' &&
        svg(
          <>
            <circle cx="76" cy="24" r="8" fill="#fff7d6" />
            <path d="M22 84V52H40V84ZM60 84V44H80V84Z" fill="#7fc9ee" />
            <path d="M19 52L31 34L43 52ZM57 44L70 24L83 44Z" fill="#e6fbff" />
            <path d="M31 34L43 52H33ZM70 24L83 44H72Z" fill="#9fdcf4" />
            <path d="M36 84V40H64V84Z" fill="#b9ecfb" />
            <path d="M54 40H64V84H54Z" fill="#7cccec" />
            <path d="M32 40L50 12L68 40Z" fill="#f4fdff" />
            <path d="M50 12L68 40H53Z" fill="#a5e1f6" />
            <path d="M43 84V68a7 7 0 0 1 14 0V84Z" fill="#ffd27a" />
            <path d="M27 62h7v9h-7zM66 56h8v10h-8zM45 48h10v8H45z" fill="#ffd27a" />
            <path d="M0 82Q50 76 100 82V100H0Z" fill="#f4f9ff" />
          </>,
        )}
      {id === 'cards' && svg([card(30, -14, '#4353b8', '7'), card(70, 14, '#0f7f97', '21'), card(50, 0, '#c2557f', '1')].map((c, i) => <g key={i}>{c}</g>))}
      {id === 'crown' && svg(crown)}
    </span>
  );
}

/**
 * The places in a row on the season's page: down to its part of the page, or to a page of its own. (`onCrown`: the road goes
 * to its end with it.)
 */
export function EventRow({items, me, onCrown}: {items: EventItem[]; me: Profile | null; onCrown: () => void}) {
  return (
    // (Coming out, each is a little larger for a moment: cut at the window's edge, no sideways scroll.)
    <nav aria-label={`${season.name}-ын цэс`} className="-mx-gut mt-4 overflow-x-clip sm:mx-0">
      <ul className="ev-row" data-events={items.length}>
        {items.map((it, i) => {
          const part = it.href.split('#')[1];
          return (
            <li key={it.id} style={{'--i': i} as CSSProperties}>
              <Link
                href={it.href}
                onClick={(e) => {
                  if (!part) return;
                  e.preventDefault();
                  if (it.id === 'crown') onCrown();
                  goToPart(part);
                }}
                className="ev-item press"
                data-event={it.id}
              >
                <EventArt id={it.id} me={me} size={56} />
                <span className="ev-label">{it.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
