import {ChevronRight, Snowflake} from 'lucide-react';
import {lazy, Suspense, useState, type CSSProperties, type ReactNode} from 'react';
import {dayPoints, daysTo, endsAt, feastNow, isDone, LEVELS, nextGift, nextStep, openGifts, phase, POINTS, reachedOf, season, startsAt, todayIndex, towardNext, useAyan, type Ayan} from '../lib/ayan';
import {extra} from '../lib/extra';
import {useRoster} from '../lib/lead';
import {Link} from '../lib/router';
import {useSession, type Profile} from '../lib/session';
import {useNow} from '../lib/time';

const GiftOpen = lazy(() => import('./GiftOpen'));
// (The pictures come after the words: the home page doesn't wait for them, nor bring them when there is no season.)
const Art = extra(() => import('./AyanArt'));
const NewNumbers = extra(() => import('./Numbers').then((m) => ({default: m.NewNumbers})));
const PalNote = extra(() => import('./Pal').then((m) => ({default: m.PalNote})));

/** "12.28" of "2026-12-28". */
export const dotted = (day: string) => day.slice(5).replace('-', '.');

/** What a strip shows beside its words: a gift to open, the next one to be had, or a few to look forward to. */
export type Side = {gift: number} | {next: number} | 'fan';

/** The season in one low strip, in the view of the part of its road one is on: words, a picture, and the way to the next. */
function Strip({title, text, side, bar, from, points, me}: {title: ReactNode; text: ReactNode; side: Side; bar?: number; from?: number; points: number; me?: Profile | null}) {
  return (
    <span className="relative block overflow-hidden rounded-2xl px-4 py-3" style={{background: '#101a4a', color: '#ffffff'}}>
      <Suspense fallback={null}>
        <Art points={points} side={side} me={me} />
      </Suspense>
      <span className="relative block min-h-[50px]">
        {/* (The picture's place: large text goes on under it.) */}
        <span className="float-right h-[50px]" style={{width: side === 'fan' ? 114 : 62}} aria-hidden />
        <span className="block text-lg font-bold leading-snug [overflow-wrap:normal]">{title}</span>
        <span className="block text-sm leading-snug [text-wrap:pretty]" style={{color: '#dbeafe'}}>
          {text}
        </span>
      </span>
      {bar !== undefined && (
        <span className="relative mt-2.5 block h-2 overflow-hidden rounded-full" style={{background: 'rgba(255,255,255,0.24)'}} aria-hidden>
          <span className={`block h-full rounded-full ${from === undefined ? '' : 'ayan-fill'}`} style={{background: '#ffc53d', '--from': `${(from ?? 0) * 100 - 100}%`, transform: `translateX(${bar * 100 - 100}%)`} as CSSProperties} />
        </span>
      )}
    </span>
  );
}

/** What has just been reached: a level, or a treasure for the crown. */
export const came = (a: Ayan) => (a.gifts[0] < LEVELS ? `Level ${a.level} боллоо. Бэлгээ нээгээрэй.` : 'Титмийн эрдэнэ ирлээ. Нээгээрэй.');

/**
 * The season (lib/ayan) on a student's home page: one low strip with the level and what comes next, or the gifts waiting
 * to be opened. The week before it says when it begins; the week after, how far they came.
 */
export function AyanCard({uid}: {uid: string}) {
  useNow(60_000);
  const me = useSession().profile;
  const p = phase();
  const a = useAyan(p ? uid : undefined, me?.class);
  // The friend they picked has practised today, and they have not yet.
  const ahead = a?.pal?.today && a.today[0] && !isDone(a.today[0]) ? a.pal.uid : undefined;
  const friend = useRoster(me?.class, !!ahead)?.[ahead ?? ''];
  if (!p || (p === 'over' && !a?.level)) return null;
  const points = a?.points ?? 0;
  const waiting = p === 'soon' ? [] : (a?.gifts ?? []);
  const next = nextStep(points);
  const feast = feastNow();
  const wait = daysTo(startsAt);
  const text =
    p === 'soon'
      ? `${wait > 1 ? `${wait} өдрийн дараа` : 'Маргааш'} эхэлнэ. ${season.steps.length}\u00a0бэлэгтэй.`
      : p === 'over'
        ? `Дууслаа. Level ${a!.level} хүрсэн.`
        : waiting.length
          ? waiting.length > 1
            ? `${waiting.length} бэлэг нээгээгүй байна.`
            : came(a!)
          : !points
            ? 'Дасгалаа хийвэл эхний бэлэг нээгдэнэ.'
            : friend
              ? `${friend} өнөөдөр хийчихсэн. Чамайг хүлээж байна.`
            : next && feast && a?.today[0] && !isDone(a.today[0])
              ? `${feast.id === 'ice' ? feast.name : `Level ${a.level}`}. Өнөөдөр оноо, карт хоёр дахин.`
              : next
              ? `Level ${a!.level}. ${nextGift(points)} хүртэл ${next.at - points} оноо.`
              : `Level ${a!.level}. Титэм бүтэн боллоо.`;
  return (
    <Link href={waiting.length ? '/ayan?gift=1' : '/ayan'} className="press block" data-ayan={p} data-points={a ? points : ''} data-gifts={waiting.length || undefined}>
      <Strip
        title={season.name}
        text={a || p === 'soon' ? text : ' '}
        points={points}
        side={p === 'soon' ? 'fan' : waiting.length ? {gift: waiting[0]} : {next: points}}
        me={me}
        bar={p === 'on' ? towardNext(points) : undefined}
      />
    </Link>
  );
}

/** The teacher's line to the season's page, on the dashboard. */
export function AyanLine() {
  const p = phase();
  if (!p) return null;
  return (
    <Link href="/ayan" className="flex min-h-11 items-center gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm hover:bg-neutral-800" data-ayan-line={p}>
      <Snowflake size={18} className="shrink-0 text-sky-300" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{season.name}</span>{' '}
        <span className="text-neutral-400">{p === 'soon' ? `${dotted(season.from)}-нд эхэлнэ` : p === 'on' ? `${daysTo(endsAt)} өдөр үлдсэн` : 'дууссан'}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-neutral-500" />
    </Link>
  );
}

/**
 * What was just finished brought to the season: under a day's practice (`day`: with the number card it opened), or a
 * homework topic (`href`: only when it counts). The line to the next level fills from where it was; a level reached with
 * it, its gift is opened right here.
 */
export function AyanNote({uid, day, href}: {uid: string; day?: boolean; href?: string}) {
  const on = phase() === 'on';
  const {profile, live} = useSession();
  const a = useAyan(on ? uid : undefined, profile?.class);
  const [opening, setOpening] = useState<number[] | null>(null);
  if (!on || !a) return null;
  if (href && !a.tasks.some((t) => t.href === href && t.done)) return null;
  const more = day ? dayPoints(todayIndex()) : POINTS.task;
  const before = Math.max(0, a.points - more);
  const up = reachedOf(before) < reachedOf(a.points);
  const next = nextStep(a.points);
  const title = (
    <>
      {season.name} <span style={{color: '#ffd873'}}>+{more}</span>
    </>
  );
  const strip = (text: string, side: Side) => <Strip title={title} text={text} side={side} bar={towardNext(a.points)} from={up ? 0 : towardNext(before)} points={a.points} me={profile} />;
  return (
    <div className="mt-3" data-ayan-note={a.points}>
      {a.gifts.length ? (
        <button type="button" onClick={() => setOpening(a.gifts)} className="press block w-full text-left">
          {strip(up ? came(a) : `${a.gifts.length} бэлэг нээгээгүй байна.`, {gift: a.gifts[0]})}
        </button>
      ) : (
        <Link href="/ayan" className="press block">
          {strip(next ? `Level ${a.level}. ${nextGift(a.points)} хүртэл ${next.at - a.points} оноо.` : `Level ${a.level}`, {next: a.points})}
        </Link>
      )}
      {day && a.newCards.length > 0 && (
        <Suspense fallback={null}>
          <NewNumbers of={a.newCards} />
        </Suspense>
      )}
      {day && a.pal?.uid && profile?.class && (
        <Suspense fallback={null}>
          <PalNote cls={profile.class} me={profile} a={a} />
        </Suspense>
      )}
      {opening && (
        <Suspense fallback={null}>
          <GiftOpen levels={opening} me={profile} live={live} onOpen={(i) => void openGifts(uid, [i]).catch(() => {})} onClose={() => setOpening(null)} />
        </Suspense>
      )}
    </div>
  );
}
