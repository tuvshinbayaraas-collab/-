import type {CSSProperties} from 'react';
import {feastNow, GIFTS, levelOf, nextStep, PART, season, type Gives} from '../lib/ayan';
import {bannerOf} from '../lib/bannerArt';
import type {Profile} from '../lib/session';
import type {Side} from './Ayan';
import {GiftBox, RewardMini} from './Gift';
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
  const mini = (gives: Gives, size: number, ring: string, more = '') => (
    <span className={`rounded-full ${more}`} style={disc(ring)}>
      <RewardMini gives={gives} me={me} size={size} />
    </span>
  );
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
        {side === 'fan'
          ? [season.steps[3], season.steps[15], season.steps[21]].map((s, i) => <span key={s.key}>{mini(s.gives, 42, '#dff3ff', i ? '-ml-3 block' : 'block')}</span>)
          : 'gift' in side
            ? <GiftBox level={side.gift} size={50} live />
            : mini((nextStep(side.next) ?? GIFTS[GIFTS.length - 1]).gives, 46, '#ffc53d')}
      </span>
    </span>
  );
}
