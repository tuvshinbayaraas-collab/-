import {useEffect, useMemo, useRef, useState} from 'react';
import {DAYS, endsAt, keepTown, POINTS, season, startsAt, type Ayan, type Phase} from '../lib/ayan';
import {classSize, dayNo, useClassDays, type Days} from '../lib/classGoal';
import {town, TOWN, townAt, TOWN_H, TOWN_W} from '../lib/iceTown';
import {usePics} from '../lib/leaderboard';
import {useRoster} from '../lib/lead';
import {shownName, type Profile} from '../lib/session';
import {serverNow} from '../lib/time';
import Avatar from './Avatar';
import {dotted} from './Ayan';
import Stars from './Stars';
import type {Friend} from './Pal';

// «Ангийн мөсөн хотхон» (lib/iceTown): the ice town a class puts up together over the season. Whoever practises adds a
// piece of ice that day, and the buildings go up one after another; the third part of the way, the half and the whole of it
// light a star for everyone who has added at least one.

/** The town as drawn; the buildings after the first `seen` come up when it is first in sight. */
function Picture({done, part, seen}: {done: number; part: number; seen?: number}) {
  const box = useRef<HTMLDivElement>(null);
  const fresh = seen !== undefined && seen < done;
  const [here, setHere] = useState(!fresh);
  useEffect(() => {
    if (here || !box.current) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setHere(true), {threshold: 0.6});
    io.observe(box.current);
    return () => io.disconnect();
  }, [here]);
  const html = useMemo(() => town(done, part, seen), [done, part, seen]);
  return (
    <div ref={box} className={here ? undefined : 'town-hold'} style={{aspectRatio: `${TOWN_W}/${TOWN_H}`}}>
      <svg viewBox={`0 0 ${TOWN_W} ${TOWN_H}`} className="block h-full w-full" role="img" aria-label={`${TOWN.length} барилгаас ${done} нь боссон`} dangerouslySetInnerHTML={{__html: html}} />
    </div>
  );
}

/** Who may stand before it. */
const FACES = 6;

/** The card: the town, those who added a piece today, what is being built and how far the next star is. */
export function TownView({p, count, size, today, mine, seen}: {p: Phase; count: number; size: number; today: Friend[]; mine: boolean; seen?: number}) {
  const t = townAt(count, size);
  const all = t.done === TOWN.length;
  const [title, text] =
    p === 'soon'
      ? [`${dotted(season.from)}-наас барьж эхэлнэ`, 'Дасгалаа хийсэн сурагч бүр өдөрт нэг мөс нэмнэ.']
      : all
        ? ['Хотхон баригдаж дууслаа', `Анги нийт ${count} мөс нэмсэн.`]
        : p === 'over'
          ? [`${t.done} барилга боссон`, `Анги нийт ${count} мөс нэмсэн.`]
          : [`Одоо ${TOWN[t.done].name} барьж байна`, `${mine ? 'Чи өнөөдөр мөсөө нэмсэн.' : 'Дасгалаа хийвэл чи нэг мөс нэмнэ.'} Дуустал ${t.left} мөс дутуу.`];
  return (
    <section id="town" className="scroll-mt-20" data-town={t.done} data-town-ice={count}>
      <h2 className="type-section flex flex-wrap items-baseline justify-between gap-x-3">
        Ангийн мөсөн хотхон {p !== 'over' && <span className="type-sub font-normal">Од бүр +{POINTS.star}</span>}
      </h2>
      <div className="mt-2 overflow-hidden rounded-2xl bg-neutral-900">
        <div className="relative">
          {p === 'soon' ? <Picture done={TOWN.length} part={0} /> : <Picture done={t.done} part={t.part} seen={seen} />}
          {p === 'on' && today.length > 0 && (
            <div className="absolute inset-x-3 bottom-[2%] flex items-center gap-2" style={{color: '#16225c'}}>
              <span className="flex shrink-0">
                {today.slice(0, FACES).map((x, i) => (
                  <span key={x.uid} className={`rounded-full ${i ? '-ml-1.5' : ''}`} style={{boxShadow: '0 0 0 2px #eef5ff'}}>
                    <Avatar name={x.name} photo={x.photo} size={28} />
                  </span>
                ))}
              </span>
              <span className="text-[13px] font-semibold leading-tight" aria-hidden>
                Өнөөдөр {today.length} хүн
              </span>
              <span className="sr-only">{`Өнөөдөр мөс нэмсэн: ${today.map((x) => x.name).join(', ')}`}</span>
            </div>
          )}
        </div>
        <div className="px-4 py-3.5">
          <p className="font-semibold leading-snug [overflow-wrap:anywhere]">{title}</p>
          <p className="type-sub mt-0.5 [overflow-wrap:anywhere]">{text}</p>
          {p !== 'soon' && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="block h-2 min-w-12 flex-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
                <span className="block h-full rounded-full" style={{background: '#f59e0b', transform: `translateX(${Math.min(1, count / t.goal) * 100 - 100}%)`}} />
              </span>
              {!all && <span className="shrink-0 text-xs font-medium tabular-nums text-neutral-400">{`${count}/${t.goal} мөс`}</span>}
              <Stars n={t.stars} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** What a class has put in: how many pieces, by whom, and who today (the first one first). */
function pieces(days: Days, roster: Record<string, string>) {
  const first = dayNo(startsAt);
  const by = new Set<string>();
  let count = 0;
  for (const [d, who] of Object.entries(days)) {
    if (Number(d) < first || Number(d) >= first + DAYS) continue;
    const ids = Object.keys(who);
    count += ids.length;
    ids.forEach((u) => by.add(u));
  }
  const today = serverNow() < endsAt ? Object.entries(days[dayNo()] ?? {}).sort((a, b) => a[1] - b[1]).map(([u]) => u) : [];
  return {count, size: classSize(roster, days), by, today};
}
function useTown(cls: string) {
  const days = useClassDays(cls);
  const roster = useRoster(cls);
  const t = useMemo(() => days && roster && pieces(days, roster), [days, roster]);
  const pics = usePics(t ? t.today.slice(0, FACES) : []);
  return t && roster && {...t, today: t.today.map((u): Friend => ({uid: u, name: roster[u] ?? 'Сурагч', photo: pics[u]?.photo}))};
}

/** How much of it this student had seen on this device. */
const seenKey = (uid: string) => `batnab.ayan.town.${season.id}.${uid}`;
const seenOf = (uid: string) => {
  try {
    return Number(localStorage.getItem(seenKey(uid)) ?? undefined);
  } catch {
    return NaN;
  }
};

/** A student's: their class's town, and its stars theirs once they have added a piece (kept: lib/ayan). */
export default function IceTown({uid, cls, me, p, a}: {uid: string; cls: string; me: Profile; p: Phase; a: Ayan}) {
  const t = useTown(cls);
  const [seen] = useState(() => seenOf(uid));
  const at = t && townAt(t.count, t.size);
  const mine = !!t?.by.has(uid);
  const [stars, had] = [mine && at ? at.stars : 0, a.long.find((q) => q.id === 'town')?.now ?? 0];
  const done = p === 'soon' ? undefined : at?.done;
  useEffect(() => {
    if (p !== 'soon' && stars > had) keepTown(uid, stars).catch(() => {});
  }, [p, uid, stars, had]);
  useEffect(() => {
    if (done === undefined) return;
    try {
      localStorage.setItem(seenKey(uid), String(done));
    } catch {
      // (A private window: they come up again next time.)
    }
  }, [uid, done]);
  if (!a.pal || !t || (p === 'over' && !at?.done)) return null;
  const did = t.today.some((x) => x.uid === uid);
  const today = did ? [{uid, name: shownName(me), photo: me.photo}, ...t.today.filter((x) => x.uid !== uid)] : t.today;
  return <TownView p={p} count={t.count} size={t.size} today={today} mine={did} seen={Number.isFinite(seen) ? seen : undefined} />;
}

/** The teacher's: one class's town, large; or a small one with the class's name, to press. */
export function ClassTown({cls, name, p, onPick}: {cls: string; name: string; p: Phase; onPick?: () => void}) {
  const t = useTown(cls);
  if (!t) return null;
  if (!onPick) return <TownView p={p} count={t.count} size={t.size} today={t.today} mine={false} />;
  const at = townAt(t.count, t.size);
  return (
    <button type="button" onClick={onPick} className="press block w-full overflow-hidden rounded-2xl bg-neutral-900 text-left hover:bg-neutral-800" data-class-town={at.done}>
      <Picture done={at.done} part={at.part} />
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-2.5">
        <span className="font-semibold">{name}</span>
        <span className="type-sub tabular-nums">{t.count} мөс</span>
      </span>
    </button>
  );
}
