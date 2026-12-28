import type {CSSProperties} from 'react';
import {feastNow, GIFTS, isSurprise, levelOf, nextStep, PART} from '../lib/ayan';
import {bannerOf} from '../lib/bannerArt';
import type {Profile} from '../lib/session';
import type {Side} from './Ayan';
import {GiftBox, RewardMini, Secret} from './Gift';
import {ProfileEffect} from './ProfileCard';

const VIEWS = ['taiga', 'lake', 'altai'];
const disc = (ring: string): CSSProperties => ({background: 'linear-gradient(#25357f, #101a4a)', boxShadow: `0 0 0 2px ${ring}`});

// (The ice feast's bulbs, hung over the strip.)
const BULBS = ['#f472b6', '#a78bfa', '#38bdf8', '#fbbf24'];
const bulbs = Array.from({length: 23}, (_, i) => ({x: 8 + i * 13, t: ((i * 13 + 8) % 100) / 100, color: BULBS[i % 4]}));

/** The pictures of the season's strip (components/Ayan): the view behind the words, and what stands beside them. */
export default function AyanArt({points, side, me}: {points: number; side: Side; me?: Profile | null}) {
  const feast = feastNow()?.id;
  const view = side === 'fan' ? 'winter' : VIEWS[Math.min(2, Math.floor(levelOf(points) / PART))];
  const next = 'next' in Object(side) ? (nextStep((side as {next: number}).next) ?? GIFTS[GIFTS.length - 1]) : null;
  return (
    <span className="ayan-art absolute inset-0" style={{background: '#0a1233'}}>
      {/* (On a wide strip the view keeps to the right end, whole: stretched, only a band of it would show.) */}
      <span className="absolute inset-y-0 right-0 w-full max-w-md" style={{background: `linear-gradient(90deg, #0a1233, rgba(8,15,44,0.74) 52%, rgba(8,15,44,0.12)), ${bannerOf(view)!.bg}`}} />
      {feast === 'year' && (
        <span className="pe-night absolute inset-y-0 right-0 w-3/5">
          <ProfileEffect id="fireworks" count={7} />
        </span>
      )}
      {feast === 'ice' && (
        <svg viewBox="0 0 300 16" width="300" height="16" className="absolute right-0 top-0" aria-hidden>
          <path d="M0 -2q50 20 100 0q50 20 100 0q50 20 100 0" fill="none" stroke="#28335f" strokeWidth="1.3" />
          {bulbs.map(({x, t, color}) => (
            <circle key={x} cx={x} cy={1 + 40 * t * (1 - t)} r="3" fill={color} />
          ))}
        </svg>
      )}
      <span className="absolute right-4 top-3 flex h-[50px] items-center">
        {side === 'fan' ? (
          // (Before it begins: a box of each part of the road, closed.)
          [3, 15, 23].map((i, k) => <GiftBox key={i} level={i} size={[40, 46, 40][k]} live={k === 1} className={k ? '-ml-1.5' : ''} />)
        ) : 'gift' in side ? (
          <GiftBox level={side.gift} size={50} live />
        ) : (
          <span className="rounded-full" style={disc('#ffc53d')}>
            {isSurprise(GIFTS.indexOf(next!), 0) ? <Secret size={46} /> : <RewardMini gives={next!.gives} me={me} size={46} />}
          </span>
        )}
      </span>
    </span>
  );
}
