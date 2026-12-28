import type {CSSProperties, ReactNode} from 'react';
import {isBig, LEVELS, PART, type Gives} from '../lib/ayan';
import {bannerOf} from '../lib/bannerArt';
import {accentOf, moodOf} from '../lib/looks';
import {shownName, type Profile} from '../lib/session';
import {effectOf} from '../lib/themes';
import Avatar from './Avatar';
import {accentVars, LooksName, TitleChip} from './Looks';
import ProfileBanner, {BANNER_SHAPE} from './ProfileBanner';
import {ProfileCard, themeVars} from './ProfileCard';

// The season's gifts (lib/ayan): the box each comes in, what is in it as a small round picture, and on the student's own card.

/** The paper and the ribbon of each part of the road: the taiga's, the ice's, the mountain's; and of the crown's treasures. */
const PAPER = [
  {box: '#15803d', shade: '#0d5b2b', lid: '#22a552', ribbon: '#ef4444', fold: '#b01c1c'},
  {box: '#0e93b8', shade: '#0a6a8c', lid: '#38bfdc', ribbon: '#f8fafc', fold: '#b9d3e6'},
  {box: '#6d3fd6', shade: '#4c24a6', lid: '#9268f0', ribbon: '#fbbf24', fold: '#c77a06'},
  {box: '#1e3a8a', shade: '#111f57', lid: '#2f55c4', ribbon: '#fcd34d', fold: '#b45309'},
];

/**
 * The gift of a level (0: the first). Its lid and its box are groups of their own, so the opening can lift the one off the
 * other (components/GiftOpen); `live`: it shakes a little now and then, waiting.
 */
export function GiftBox({level, size, live, className = ''}: {level: number; size: number; live?: boolean; className?: string}) {
  const c = PAPER[level < LEVELS ? Math.floor(level / PART) : 3];
  const big = isBig(level);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 ${live ? 'gift-live' : ''} ${className}`} aria-hidden data-gift={level + 1}>
      <g className="gift-body">
        <path d="M17 46H83V85Q83 90 78 90H22Q17 90 17 85Z" fill={c.box} />
        <path d="M57 46H83V85Q83 90 78 90H57Z" fill={c.shade} opacity=".55" />
        {/* (The big ones' paper has snowflakes on it.) */}
        {big && (
          <g stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity=".55">
            {[[30, 62], [70, 74], [71, 57], [29, 80]].map(([x, y]) => (
              <path key={`${x}${y}`} d={`M${x} ${y - 4.5}v9M${x - 3.9} ${y - 2.2}l7.8 4.5M${x + 3.9} ${y - 2.2}l-7.8 4.5`} />
            ))}
          </g>
        )}
        <path d="M43 46H57V90H43Z" fill={c.ribbon} />
        <path d="M52.5 46H57V90H52.5Z" fill={c.fold} opacity=".6" />
        <path d="M17 46H83V52Q50 56 17 52Z" fill="#000" opacity=".16" />
      </g>
      <g className="gift-lid">
        <path d="M12 36Q12 32 16 32H84Q88 32 88 36V46Q88 49 85 49H15Q12 49 12 46Z" fill={c.lid} />
        <path d="M58 32H84Q88 32 88 36V46Q88 49 85 49H58Z" fill={c.shade} opacity=".35" />
        <path d="M13.5 35.5Q14 33.5 16 33.5H84Q86 33.5 86.5 35.5Z" fill="#fff" opacity=".35" />
        <path d="M42 32H58V49H42Z" fill={c.ribbon} />
        <path d="M53 32H58V49H53Z" fill={c.fold} opacity=".6" />
        <path d="M50 31C44 12 22 8 21 20C20.5 30 38 33 50 31Z" fill={c.ribbon} />
        <path d="M50 31C56 12 78 8 79 20C79.5 30 62 33 50 31Z" fill={c.ribbon} />
        <path d="M50 31C45 20 30 14 27 20C26 26 39 31 50 31Z" fill={c.fold} opacity=".75" />
        <path d="M50 31C55 20 70 14 73 20C74 26 61 31 50 31Z" fill={c.fold} opacity=".75" />
        <path d="M43.5 25.5Q50 21.5 56.5 25.5L57.5 33Q50 36 42.5 33Z" fill={c.ribbon} />
        <path d="M51 23.7Q54 24 56.5 25.5L57.5 33Q54 34.5 51 34.7Z" fill={c.fold} opacity=".5" />
      </g>
    </svg>
  );
}

// Where the best of each banner is, across it: in the middle of the round picture.
const FOCUS: Record<string, number> = {taiga: 0.68, lake: 0.65, altai: 0.46, winter: 0.62};

const FLAKE = <path d="M0 -9V9M-7.8 -4.5L7.8 4.5M7.8 -4.5L-7.8 4.5M-2.5 -7L0 -4.8L2.5 -7M-2.5 7L0 4.8L2.5 7" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />;
// (Each ray, then the spark at its end: a line with no length, round.)
const RAYS = Array.from({length: 12}, (_, i) => {
  const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
  const p = (r: number) => `${(c * r).toFixed(1)} ${(s * r).toFixed(1)}`;
  return i % 2 ? `M${p(3)}L${p(6.4)}` : `M${p(3)}L${p(8.6)}M${p(11.6)}h.01`;
}).join('');
/** An effect, still, as a few of its bits. */
function EffectArt({id}: {id: string}) {
  const [a, b, c] = effectOf(id)!.colors.concat('#ffffff', '#ffffff');
  return (
    <svg viewBox="-24 -24 48 48" className="absolute inset-0 h-full w-full" aria-hidden>
      {id === 'fireworks' ? (
        <g fill="none" strokeWidth="1.5" strokeLinecap="round">
          <path d={RAYS} stroke={a} transform="translate(-5 -5) scale(1.2)" />
          <path d={RAYS} stroke={b} transform="translate(12 9) scale(.74)" />
          <path d={RAYS} stroke={c} transform="translate(-9 15) scale(.5)" />
        </g>
      ) : id === 'blizzard' ? (
        <g fill="none" stroke={a} strokeWidth="2.2" strokeLinecap="round">
          <path d="M-18 -7H6q7 0 7 -5t-5 -5q-4 0 -4.5 3.5M-14 2H15q6 0 6 5t-5 5q-4 0 -4.5 -3.5M-19 10H-2q5 0 5 4t-4 4" />
          <g fill={b} stroke="none">
            <circle cx="-13" cy="-14" r="1.8" />
            <circle cx="17" cy="-5" r="1.6" />
            <circle cx="8" cy="17" r="1.8" />
          </g>
        </g>
      ) : (
        <g>
          <g stroke={a} transform="translate(-4 -3) scale(1.25)">
            {FLAKE}
          </g>
          <g stroke={b} transform="translate(12 11) scale(.7)">
            {FLAKE}
          </g>
          <g stroke={c} transform="translate(11 -14) scale(.45)">
            {FLAKE}
          </g>
        </g>
      )}
    </svg>
  );
}

/** What isn't known yet: a round of ice, `size` across. */
export const Secret = ({size, className = ''}: {size: number; className?: string}) => (
  <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 overflow-hidden rounded-full ${className}`} aria-hidden data-secret>
    <path d="M0 0H100V100H0Z" fill="#3a68c4" />
    <path d="M0 0H62L30 44L0 30Z" fill="#7fb4f2" />
    <path d="M62 0H100V38L72 30Z" fill="#5a8fe0" />
    <path d="M30 44L62 0L72 30L56 62Z" fill="#4c7fd6" />
    <path d="M100 38V100H70L56 62L72 30Z" fill="#2c51a8" />
    <path d="M0 30L30 44L22 100H0Z" fill="#4a7bd2" />
    <path d="M22 100L30 44L56 62L70 100Z" fill="#3560bb" />
    <path d="M62 0L30 44L56 62L72 30ZM30 44L0 30M30 44L22 100M56 62L70 100M72 30L100 38" fill="none" stroke="#e6f4ff" strokeWidth="1.2" opacity=".5" />
    <text x="50" y="69" textAnchor="middle" fontSize="54" fontWeight="800" fill="#ffffff">
      ?
    </text>
  </svg>
);

/** What a level gives, as a round picture `size` across: a frame round the student's own picture, a banner's view, … */
export function RewardMini({gives: g, me, size}: {gives: Gives; me?: Profile | null; size: number}) {
  const name = me ? shownName(me) : 'Б';
  const banner = g.banner ? bannerOf(g.banner) : null;
  let inside: ReactNode = null;
  if (g.avatar) inside = <Avatar name={name} photo={`avatar:${g.avatar}`} size={size} />;
  else if (g.frame) inside = <Avatar name={name} photo={me?.photo} frame={g.frame} size={Math.round(size * (banner ? 0.62 : 0.72))} />;
  else if (g.mood) inside = <span style={{fontSize: size * 0.54, lineHeight: 1}}>{moodOf(g.mood)}</span>;
  else if (g.effect) inside = <EffectArt id={g.effect} />;
  else if (g.accent) {
    const a = accentOf(g.accent)!;
    inside = (
      <span className="font-extrabold" style={{fontSize: size * 0.42, lineHeight: 1, letterSpacing: '-0.03em'}}>
        <span className="accent-two" style={{...accentVars(a), '--accents-light': a.stops!.join(', ')} as CSSProperties}>
          Аа
        </span>
      </span>
    );
  } else if (g.theme)
    inside = (
      <span className="profile-theme relative flex flex-col items-center overflow-hidden rounded-[12%] shadow-md" style={{...themeVars(g.theme), '--light-1': 'var(--dark-1)', '--light-2': 'var(--dark-2)', width: size * 0.6, height: size * 0.68, paddingTop: size * 0.1} as CSSProperties}>
        <i className="block rounded-full bg-white/85" style={{width: size * 0.2, height: size * 0.2}} />
        <i className="mt-[14%] block h-[6%] w-[58%] rounded-full bg-white/75" />
        <i className="mt-[10%] block h-[6%] w-[40%] rounded-full bg-white/45" />
      </span>
    );
  return (
    <span className="reward-mini relative flex shrink-0 items-center justify-center overflow-hidden rounded-full" style={{width: size, height: size}} aria-hidden>
      {banner && <span className="absolute inset-y-0" style={{background: banner.bg, width: size * 2.83, left: size * (0.5 - 2.83 * (FOCUS[banner.id] ?? 0.5))}} />}
      {inside && <span className="relative flex h-full w-full items-center justify-center">{inside}</span>}
    </span>
  );
}

/** What a level gives on the student's own card, as others will see it: the rest of the card is theirs as it is. */
export function LookCard({gives: g, me, className = '', count = 10}: {gives: Gives; me?: Profile | null; className?: string; count?: number}) {
  const name = me ? shownName(me) : 'Сурагч';
  const pick = <K extends 'frame' | 'banner' | 'theme' | 'effect' | 'accent' | 'mood' | 'title'>(k: K) => g[k] ?? me?.[k];
  const title = pick('title');
  return (
    <ProfileCard
      as="div"
      theme={pick('theme')}
      effect={pick('effect')}
      count={count}
      className={`rounded-2xl text-left text-neutral-50 ${className}`}
      banner={<ProfileBanner id={pick('banner')} seed={name} className={BANNER_SHAPE} />}
    >
      {/* (With large text the name goes under the picture.) */}
      <div className="relative flex min-h-[74px] flex-wrap items-start gap-x-3 px-3 pb-3">
        <span className="profile-ring -mt-9 shrink-0 rounded-full p-1">
          <Avatar name={name} photo={g.avatar ? `avatar:${g.avatar}` : me?.photo} frame={pick('frame')} size={84} />
        </span>
        <span className="min-w-0 flex-1 basis-28 pt-2">
          <span className="block text-lg font-bold leading-tight [overflow-wrap:anywhere]">
            <LooksName name={name} accent={pick('accent')} mood={pick('mood')} />
          </span>
          {title && <TitleChip id={title} className="mt-1" />}
        </span>
      </div>
    </ProfileCard>
  );
}

/** The kinds of things, by name: said once over what is in a gift. */
export const kindOf = (g: Gives) =>
  g.frame ? 'Frame' : g.banner ? 'Banner' : g.theme ? 'Картын өнгө' : g.effect ? 'Effect' : g.accent ? 'Нэрийн өнгө' : g.avatar ? 'Зураг' : g.mood ? 'Тэмдэг' : 'Цол';