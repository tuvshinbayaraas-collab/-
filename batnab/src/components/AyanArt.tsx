import type {CSSProperties} from 'react';
import {levelOf, nextStep, PART, season, twiceNow, type Gives} from '../lib/ayan';
import {bannerOf} from '../lib/bannerArt';
import type {Profile} from '../lib/session';
import type {Side} from './Ayan';
import {GiftBox, RewardMini} from './Gift';
import {ProfileEffect} from './ProfileCard';

const VIEWS = ['taiga', 'lake', 'altai'];
const disc = (ring: string): CSSProperties => ({background: 'linear-gradient(#25357f, #101a4a)', boxShadow: `0 0 0 2px ${ring}`});

/** The pictures of the season's strip (components/Ayan): the view behind the words, and what stands beside them. */
export default function AyanArt({points, side, me}: {points: number; side: Side; me?: Profile | null}) {
  const view = side === 'fan' ? 'winter' : VIEWS[Math.min(2, Math.floor(levelOf(points) / PART))];
  const mini = (gives: Gives, size: number, ring: string, more = '') => (
    <span className={`rounded-full ${more}`} style={disc(ring)}>
      <RewardMini gives={gives} me={me} size={size} />
    </span>
  );
  return (
    <span className="ayan-art absolute inset-0" style={{background: `linear-gradient(90deg, rgba(8,15,44,0.94), rgba(8,15,44,0.74) 52%, rgba(8,15,44,0.12)), ${bannerOf(view)!.bg}`}}>
      {twiceNow() && (
        <span className="pe-night absolute inset-y-0 right-0 w-3/5">
          <ProfileEffect id="fireworks" count={7} />
        </span>
      )}
      <span className="absolute right-4 top-3 flex h-[50px] items-center">
        {side === 'fan'
          ? [season.steps[3], season.steps[15], season.steps[21]].map((s, i) => <span key={s.key}>{mini(s.gives, 42, '#dff3ff', i ? '-ml-3 block' : 'block')}</span>)
          : 'gift' in side
            ? <GiftBox level={side.gift} size={50} live />
            : mini((nextStep(side.next) ?? season.steps[season.steps.length - 1]).gives, 46, '#ffc53d')}
      </span>
    </span>
  );
}
