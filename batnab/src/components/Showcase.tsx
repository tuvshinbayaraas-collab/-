import {Award, BookOpen, ChevronDown, Flame} from 'lucide-react';
import {useState} from 'react';
import {sledOut} from '../lib/ayan';
import {medalName, type Medal} from '../lib/leaderboard';
import {medalFor} from '../lib/medals';
import {favText, goalText, pinnable, showcased, type Pin} from '../lib/showcase';
import {ALL_BADGES, SEASON_BADGES, yearBadges} from '../lib/stats';
import {TitleChip} from './Looks';
import {Art, testTitle} from './MedalBadge';
import MedalCase, {MedalCard} from './MedalCase';
import Sheet from './Sheet';

/** Where a value will be while it is on its way: never a sentence that may turn out wrong. */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/** Under the name on a profile card: the title, the streak going on (from two days), «Зорилго 700+» and «Дуртай сэдэв», on one line while they fit. */
export function ProfileTags({title, goal, fav, streak = 0}: {title?: string; goal?: string; fav?: string; streak?: number}) {
  const aim = goalText(goal);
  const topic = favText(fav);
  const tag = 'on-card inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-neutral-200';
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1 empty:hidden" data-profile-tags>
      <TitleChip id={title} />
      {streak > 1 && (
        <span className={tag} data-streak-tag={streak}>
          <Flame size={12} className="shrink-0 text-orange-400" fill="currentColor" aria-hidden /> {streak}-Day Streak
        </span>
      )}
      {aim && <span className={tag}>Зорилго {aim}</span>}
      {topic && (
        <span className={tag}>
          <BookOpen size={12} className="shrink-0 text-neutral-300" aria-hidden /> <span className="sr-only">Дуртай сэдэв: </span>
          {topic}
        </span>
      )}
    </p>
  );
}

export const pinName = (p: Pin) => (p.medal ? medalName(p.medal) : p.badge.name);
/** A pin's name with what it was for. */
export const pinSays = (p: Pin) => (p.medal ? `${medalName(p.medal)}, ${medalFor(p.medal, testTitle)}` : `${p.badge.name}, ${p.badge.hint}`);

/** A medal as drawn, or a badge's sign in an amber disc; `size` high. */
export function PinArt({pin, size}: {pin: Pin; size: number}) {
  return pin.medal ? (
    <Art m={pin.medal} size={size * 0.8} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-amber-500/20 leading-none ring-1 ring-amber-400/50" style={{width: size, height: size, fontSize: size * 0.52}} aria-hidden>
      {pin.badge.icon}
    </span>
  );
}

/** Four places across a card; fewer where large text leaves no room for four. */
export const PIN_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(max(3.5rem,calc(25%-0.3rem)),1fr))] gap-1.5';

/** The badges earned, named, in a grid. */
function BadgeList({ids}: {ids: string[]}) {
  return (
    <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(5.5rem,calc(25%-0.375rem))),1fr))] gap-2" data-badge-list>
      {ALL_BADGES.filter((b) => ids.includes(b.id)).map((b) => (
        <li key={b.id} className="on-card flex flex-col items-center rounded-xl px-2 py-3 text-center" title={b.hint}>
          <span className="text-2xl" aria-hidden>
            {b.icon}
          </span>
          <span className="mt-1 text-xs font-medium leading-tight">{b.name}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The achievements on a profile card: the 4 picked («Showcase», lib/showcase) large in a row, each opening a card that says
 * what it was for; under them «Бүх медаль, амжилт (N)», opening to every badge and medal. `medals` and `badges` (ids) are
 * null while on their way. Nothing earned: one line to the student themself (`mine`), nothing at all to others.
 * `withMedals`: the medals are shown here (not while the leaderboard and the games are off, for others). `withBadges`: not
 * for others when the student has no directory entry (a hidden profile): their badges aren't known.
 */
export default function Achievements({pins, medals, badges, withMedals, withBadges = true, mine, self}: {pins?: string; medals: Medal[] | null; badges: string[] | null; withMedals: boolean; withBadges?: boolean; mine: boolean; self: boolean}) {
  const [open, setOpen] = useState<Pin | null>(null);
  const [all, setAll] = useState(false);
  if (!medals || !badges)
    return (
      <div className="mt-4">
        <Pulse className="h-28 w-full rounded-xl" />
      </div>
    );
  const {list} = showcased(pins, pinnable(medals, badges));
  const has = (id: string) => badges.includes(id);
  const earned = ALL_BADGES.filter((b) => has(b.id)).length;
  // (A season's own counts only for those who have it.)
  const of = yearBadges(sledOut(), has).length + SEASON_BADGES.filter((b) => has(b.id)).length;
  const total = medals.length + earned;
  if (!total) return mine ? <p className="mt-4 text-sm text-neutral-300">Анхны тестээ өгвөл эхний амжилт нээгдэнэ.</p> : null;
  return (
    <div className="mt-4">
      <ul className={PIN_GRID} aria-label="Showcase">
        {list.map((p) => (
          <li key={p.key} className="min-w-0" data-pin={p.key}>
            <button type="button" onClick={() => setOpen(p)} aria-label={pinSays(p)} className="on-card flex h-full w-full flex-col items-center gap-1.5 rounded-xl px-0.5 py-2.5 text-center hover:brightness-125">
              <span className="flex h-14 items-center">
                <PinArt pin={p} size={p.medal ? 56 : 48} />
              </span>
              <span className="text-[11px] font-medium leading-tight [overflow-wrap:anywhere] min-[22rem]:text-xs">{pinName(p)}</span>
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mt-2">
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="on-card flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:brightness-125" data-all-medals>
          <Award size={18} className="shrink-0 text-amber-300" aria-hidden />
          <span className="flex-auto">Бүх медаль, амжилт ({total})</span>
          <ChevronDown size={18} className={`shrink-0 text-neutral-300 transition-transform motion-reduce:transition-none ${all ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </h2>
      {all && (
        <>
          {withBadges && (
            <div className="mt-4">
              <h3 className="font-semibold">
                Амжилтууд{' '}
                <span className="text-sm font-normal text-neutral-300">
                  {earned}/{of}
                </span>
              </h3>
              {earned ? <BadgeList ids={badges} /> : <p className="mt-1 text-sm text-neutral-400">Одоогоор амжилт алга.</p>}
            </div>
          )}
          {withMedals && (
            <div className="mt-4" data-medals>
              <h3 className="font-semibold">
                Медалиуд {!!medals.length && <span className="text-sm font-normal text-neutral-300">{medals.length}</span>}
              </h3>
              {medals.length ? <MedalCase medals={medals} detail={self} first={self ? 3 : undefined} /> : <p className="mt-1 text-sm text-neutral-400">Одоогоор медаль алга.</p>}
            </div>
          )}
        </>
      )}
      {open?.medal && <MedalCard m={open.medal} onClose={() => setOpen(null)} />}
      {open?.badge && (
        <Sheet title={open.badge.name} sub="Амжилт" onClose={() => setOpen(null)}>
          <div className="flex flex-col items-center pb-2 text-center" data-badge-card={open.badge.id}>
            <PinArt pin={open} size={112} />
            <p className="mt-4 max-w-xs text-neutral-100">{open.badge.hint}.</p>
          </div>
        </Sheet>
      )}
    </div>
  );
}
