// «Өвлийн аян»: a season of three weeks over the winter holiday. Work already asked for (a day's practice, homework, a
// mistake learned) earns points; points open five steps, each a look for the profile (lib/frames, banners, themes, looks:
// `earn.badge` is the step's key). Free, and nothing to do with marks.
//   stats/{uid}/ayan/{season} = the most points they have had. Counted here from what is there anyway, kept by the
//                               student's own page (components/WorkSync), so what was opened stays theirs after the
//                               season, whatever is taken down since.
// One who begins late has time for all of it: the last step is about 15 days of practice, of 21.
import {ref, set} from 'firebase/database';
import {db, emulators} from './firebase';
import {useMistakes} from './mistakes';
import {dayKey, useStats, type Stats} from './stats';
import {useTasks, type Task} from './tasks';
import {serverNow} from './time';

const DAY = 86_400_000;
/** What each earns: a day's practice (once a day), a homework finished, a mistake learned in the notebook. */
export const POINTS = {day: 10, task: 15, learned: 5};

export interface Step {
  /** The points that open it. */
  at: number;
  key: string;
  name: string;
  gives: {mood?: string; frame?: string; banner?: string; theme?: string; effect?: string; title?: string};
}
export interface Season {
  id: string;
  name: string;
  /** Its first and last day, in Ulaanbaatar. */
  from: string;
  to: string;
  steps: Step[];
}

// (scripts/push.mjs reads the name, the days and the steps from here, line by line.)
const SEASON: Season = {
  id: 'w26', name: 'Өвлийн аян', from: '2026-12-28', to: '2027-01-17',
  steps: [
    {at: 10, key: 'w26s1', name: '❄️ тэмдэг', gives: {mood: 'snow'}},
    {at: 40, key: 'w26s2', name: '«Цас» хүрээ', gives: {frame: 'snow'}},
    {at: 75, key: 'w26s3', name: '«Өвлийн шөнө» баннер', gives: {banner: 'winter'}},
    {at: 110, key: 'w26s4', name: '«Мөс» өнгө, «Цасан ширхэг» эффект', gives: {theme: 'ice', effect: 'flakes'}},
    {at: 150, key: 'w26s5', name: '«Мөсөн титэм» хүрээ, «Өвлийн аянчин» цол', gives: {frame: 'frost', title: 'w26s5'}},
  ],
};

const midnight = (day: string) => Date.parse(`${day}T00:00:00+08:00`);
/** The season, on other days when the checks ask for it (against the local emulators only). */
export const season: Season = (() => {
  if (!emulators) return SEASON;
  try {
    const from = localStorage.getItem('batnab.ayan.from');
    return from ? {...SEASON, from, to: dayKey(midnight(from) + 20 * DAY)} : SEASON;
  } catch {
    return SEASON;
  }
})();
export const startsAt = midnight(season.from);
export const endsAt = midnight(season.to) + DAY;
/** The first morning's note, in the bell (lib/notifications) and on the phones (scripts/push.mjs says the same). */
export const startNote = {at: startsAt + 10 * 3_600_000, text: `${season.name} эхэллээ. Дасгал, даалгавар бүр оноо өгч, ${season.steps.length} шагнал нээнэ.`};

/** How long before it begins and after it ends it still shows. */
const AROUND = 7 * DAY;
/** 'soon' the week before, 'on', 'over' the week after; else null. */
export const phase = (now = serverNow()) => (now < startsAt - AROUND || now >= endsAt + AROUND ? null : now < startsAt ? 'soon' : now < endsAt ? 'on' : 'over');
/** Whole days until it begins, or until it ends (today counted). */
export const daysTo = (at: number, now = serverNow()) => Math.ceil((at - now) / DAY);

/** The steps' keys the points kept have opened (lib/stats, components/Badges). */
export const openedKeys = (ayan: Record<string, number>) => SEASON.steps.filter((s) => (ayan[SEASON.id] ?? 0) >= s.at).map((s) => s.key);
/** Whether a special look is on offer: always, or (a season's) while it can be earned or once it is theirs. */
export const offered = (x: {earn?: {badge?: string; season?: true}}, open: Set<string>) => {
  const e = x.earn;
  if (!e?.season) return !!e;
  const p = phase();
  return p === 'soon' || p === 'on' || (!!e.badge && open.has(e.badge));
};

/** An assignment that counts: its time is in the season, or it was given in it, and done before the end. */
const inSeason = (t: Task) => t.due >= startsAt && t.due < endsAt + AROUND;
const taskCounts = (t: Task) => inSeason(t) && t.done && (t.at ?? 0) < endsAt;

export interface Ayan {
  points: number;
  /** The points kept in the database. */
  saved: number;
  /** All they are counted from is in. */
  full: boolean;
  /** The days practised in the season. */
  days: Set<string>;
  /** Homework finished, and still to do, that counts. */
  tasks: Task[];
  learned: number;
}

const daysIn = (s: Stats) => new Set(Object.keys(s.days).filter((d) => d >= season.from && d <= season.to));

/** A student's season so far (null until their stats are in; the rest is added as it comes). Long over: as it was kept. */
export function useAyan(uid: string | undefined, classId: string | undefined): Ayan | null {
  const on = phase() ? uid : undefined;
  const stats = useStats(uid);
  const tasks = useTasks(on, classId);
  const mistakes = useMistakes(on);
  if (!uid || !stats) return null;
  const days = daysIn(stats);
  const mine = (tasks ?? []).filter(inSeason);
  const learned = (mistakes ?? []).filter((m) => m.done && m.done >= startsAt && m.done < endsAt).length;
  const saved = stats.ayan[season.id] ?? 0;
  const points = serverNow() < startsAt ? 0 : days.size * POINTS.day + mine.filter(taskCounts).length * POINTS.task + learned * POINTS.learned;
  return {points: Math.max(points, saved), saved, full: !!tasks && !!mistakes, days, tasks: mine, learned};
}

export const nextStep = (points: number) => season.steps.find((s) => points < s.at);
export const keepPoints = (uid: string, points: number) => set(ref(db, `stats/${uid}/ayan/${season.id}`), points);
