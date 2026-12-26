// A student's daily practice streak and counters: stats/{uid} = {streak, best, last (the last day practised,
// Ulaanbaatar date), rest? (the missed day the streak was last kept over), learned (problems learned in the mistakes
// notebook), days: {date: problems done}, ayan?: {season: points} (lib/ayan), sled?: the hills of «Чарга» (pages/Sled)}.
// One day a week may be missed: the streak goes on over it (it doesn't count as a day), and the next such day is a
// week later. Two in a row, or a second one within the week, and it starts again at 1.
import {ref, update} from 'firebase/database';
import {addMyDay} from './classGoal';
import {auth, db} from './firebase';
import {useLive} from './live';
import {sendKept} from './outbox';
import {serverNow} from './time';

export interface Stats {
  streak: number;
  best: number;
  last?: string;
  rest?: string;
  learned: number;
  days: Record<string, number>;
  ayan: Record<string, number>;
  /** «Чарга» (pages/Sled): the stars of each hill, one after another, 0–3. */
  sled: string;
}

const DAY = 86_400_000;
/** The date in Ulaanbaatar (UTC+8), as "2026-10-19". */
export const dayKey = (at = serverNow()) => new Date(at + 8 * 3600_000).toISOString().slice(0, 10);

export const useStats = (uid: string | undefined) =>
  useLive(uid ? `stats/${uid}` : null, (v): Stats => {
    const s = (v ?? {}) as Partial<Stats>;
    const text = (x: unknown) => (typeof x === 'string' ? x : undefined);
    return {streak: Number(s.streak) || 0, best: Number(s.best) || 0, last: text(s.last), rest: text(s.rest), learned: Number(s.learned) || 0, days: s.days ?? {}, ayan: s.ayan ?? {}, sled: text(s.sled) ?? ''};
  });

/** «Чарга»: how many hills there are; their stars, as one text (stats/{uid}/sled); and how many are done of it. */
export const HILLS = 24;
export const saveSled = (uid: string, stars: string) => update(ref(db, `stats/${uid}`), {sled: stars});
export const hillsDone = (stars: string) => stars.replace(/0/g, '').length;

/** The date `n` days ago. */
const ago = (n: number) => dayKey(serverNow() - n * DAY);
/** The first day another one may be missed, when one was in the last week (undefined: any day). */
export const nextRest = (s: Stats | null) => {
  const next = s?.rest && dayKey(Date.parse(`${s.rest}T00:00:00+08:00`) + 7 * DAY);
  return next && next > dayKey() ? next : undefined;
};
/** What a streak is told by. */
type Run = Pick<Stats, 'streak' | 'last' | 'rest'>;
/** Yesterday was the week's day off: today's practice still keeps the streak. */
export const rested = (s: Run | null) => !!s && s.streak > 0 && s.last === ago(2) && (!s.rest || Date.parse(ago(1)) - Date.parse(s.rest) >= 7 * DAY);
/** The streak as it stands today: gone if yesterday was missed and it wasn't the week's day off. */
export const liveStreak = (s: Run | null) => (s && (s.last === dayKey() || s.last === ago(1) || rested(s)) ? s.streak : 0);
export const doneToday = (s: Stats | null) => !!s && s.last === dayKey();

/** Someone else's streak as it stands today (the rules let it be read while they are in the students' directory); 0 when there is none to see. */
export function useStreakOf(uid: string | undefined) {
  const at = uid && `stats/${uid}`;
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const streak = useLive(at && `${at}/streak`, (v) => Number(v) || 0);
  const last = useLive(at && `${at}/last`, text);
  const rest = useLive(at && `${at}/rest`, text);
  return streak && last !== null && rest !== null ? liveStreak({streak, last, rest: rest || undefined}) : 0;
}

/**
 * Today's practice is finished: the streak grows by one (or starts again at 1). Kept on the phone until it is saved
 * (lib/outbox), so a practice finished without a connection still counts for its day; not sent again once the
 * database has that day (or a later one).
 */
export async function practised(s: Stats, count: number) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const today = dayKey();
  if (s.last === today) return;
  const off = rested(s);
  const streak = off || s.last === ago(1) ? s.streak + 1 : 1;
  const at = `stats/${uid}`;
  // A day for the class's week too (lib/classGoal): a write of its own, so the streak is saved even if this isn't.
  void addMyDay(uid).catch(() => {});
  await sendKept(
    uid,
    `d:${today}`,
    {
      [`${at}/streak`]: streak,
      [`${at}/best`]: Math.max(s.best, streak),
      [`${at}/last`]: today,
      [`${at}/days/${today}`]: count,
      // (A streak begun again has its day off from the start.)
      ...(off ? {[`${at}/rest`]: ago(1)} : streak === 1 && s.rest ? {[`${at}/rest`]: null} : {}),
    },
    {path: `${at}/last`, atLeast: today},
  );
}

export async function learnedOne(s: Stats | null) {
  const uid = auth.currentUser?.uid;
  if (uid) await update(ref(db, `stats/${uid}`), {learned: (s?.learned ?? 0) + 1});
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  hint: string;
  earned: boolean;
}

/** Everything the badges look at. */
export interface BadgeFacts {
  tests: number;
  perfect: boolean;
  topicsDone: number;
  topicMaster: boolean;
  bestStreak: number;
  learned: number;
  medals: number;
  asked: boolean;
  weeks: number;
  /** English words learned («Сурсан»: 21+ days apart, lib/english totals). */
  words: number;
  /** The essays for the word titles Claude let through, by level (lib/essay). */
  essays: {w50: boolean; w250: boolean; w1000: boolean};
  /** English season medals, and whether one is a gold. */
  wordMedals: number;
  wordGold: boolean;
  /** Hills of «Чарга» done. */
  hills: number;
  /** «Чарга» is out (lib/ayan sledOut). */
  sled: boolean;
  /** The seasons' gifts opened, and those still to be (lib/ayan openedKeys, waitingKeys). */
  season: string[];
  waiting: string[];
}

/** Every badge there is all year (lib/people publishes the ids a student earned, for their public profile). */
export const BADGES: Omit<Badge, 'earned'>[] = [
  {id: 'first', icon: '🚀', name: 'First Step', hint: 'Анхны тестээ өгөх'},
  {id: 'perfect', icon: '💯', name: 'Perfect Score', hint: 'Тестэд бүх бодлогыг зөв бодох'},
  {id: 'topic', icon: '📘', name: 'Topic Clear', hint: 'Нэг сэдвийн бүх бодлогыг бодох'},
  {id: 'topics5', icon: '📚', name: '5 Topics', hint: '5 сэдвийг бүрэн бодох'},
  {id: 'master', icon: '🎯', name: 'Topic Master', hint: 'Сэдвийн бүх бодлогыг эхний оролдлогоор зөв бодох'},
  {id: 'streak3', icon: '🔥', name: 'Warm Up', hint: '3 өдөр дараалан өдрийн дасгал хийх'},
  {id: 'streak7', icon: '⚡', name: 'On Fire', hint: '7 өдөр дараалан өдрийн дасгал хийх'},
  {id: 'streak30', icon: '🌟', name: 'Unstoppable', hint: '30 өдөр дараалан өдрийн дасгал хийх'},
  {id: 'fixer', icon: '🛠️', name: 'Fixer', hint: 'Алдааны дэвтрээс 10 бодлого сурах'},
  {id: 'medal', icon: '🏅', name: 'Medalist', hint: 'Тест, тоглоом эсвэл англи хэлнээс медаль авах'},
  {id: 'sled', icon: '🛷', name: 'Downhill', hint: `«Чарга»-д ${HILLS} уулнаас буух`},
  {id: 'curious', icon: '💬', name: 'Curious', hint: 'Багшаас анхны асуултаа асуух'},
  {id: 'regular', icon: '📅', name: 'Regular', hint: '4 өөр долоо хоногт тест өгөх'},
  {id: 'words50', icon: '🔤', name: 'Word Hunter', hint: '50 англи үг сурч, essay бичих'},
  {id: 'words250', icon: '📗', name: 'Word Pro', hint: '250 англи үг сурч, essay бичих'},
  {id: 'words1000', icon: '🦉', name: 'Word Master', hint: '1000 англи үг сурч, essay бичих'},
  {id: 'enmedal', icon: '🎖️', name: 'Word Medalist', hint: 'Англи хэлний улирлын тэмцээнд эхний 3-т орох'},
  {id: 'enchamp', icon: '👑', name: 'Word Champion', hint: 'Англи хэлний улирлын тэмцээнд 1-р байр эзлэх'},
];

/** A season's own (lib/ayan), for finishing it: listed only once earned, since it can't be earned any other time. */
export const SEASON_BADGES: Omit<Badge, 'earned'>[] = [
  {id: 'w26n16', icon: '🧊', name: 'Ice Breaker', hint: 'Winter Pass 2026-д Level 16 болох'},
  {id: 'w26n24', icon: '❄️', name: 'Winter Hero', hint: 'Winter Pass 2026-г дуусгах'},
];
export const ALL_BADGES = [...BADGES, ...SEASON_BADGES];

/** The badges that need a medal given (not only due): the rules check it for the title and the gold looks. */
export const MEDAL_BADGES = {medal: 'any', enmedal: 'english', enchamp: 'english'} as const;

/** How far the ones that can be counted are: [so far, needed]. A streak counts from the one going on (`streak`), not the best. */
const steps = (f: BadgeFacts, streak: number): Record<string, [number, number]> => ({
  topic: [f.topicsDone, 1],
  topics5: [f.topicsDone, 5],
  streak3: [streak, 3],
  streak7: [streak, 7],
  streak30: [streak, 30],
  fixer: [f.learned, 10],
  regular: [f.weeks, 4],
  words50: [f.words, 50],
  words250: [f.words, 250],
  words1000: [f.words, 1000],
  sled: [f.hills, HILLS],
});

/** The one to go for next: the nearest of those begun; none begun, the first of all not earned that anyone can start on. */
export function nextBadge(f: BadgeFacts, streak: number): (Badge & {now: number; need: number}) | null {
  const at = steps(f, streak);
  const left = badges(f).flatMap((b) => (b.earned ? [] : [{...b, now: Math.min(...(at[b.id] ?? [0, 1])), need: at[b.id]?.[1] ?? 1}]));
  const begun = left.filter((b) => b.now > 0).sort((a, b) => b.now / b.need - a.now / a.need || a.need - b.need);
  return begun[0] ?? ['first', 'streak3', 'topic', 'curious', 'fixer'].flatMap((id) => left.find((b) => b.id === id) ?? [])[0] ?? null;
}

/** Those there are to earn now: «Чарга»'s own comes out with the game (till then only for one who has it). */
export const yearBadges = (sled: boolean, has: (id: string) => boolean) => BADGES.filter((b) => b.id !== 'sled' || sled || has(b.id));

export function badges(f: BadgeFacts): Badge[] {
  const earned: Record<string, boolean> = {
    first: f.tests > 0,
    perfect: f.perfect,
    topic: f.topicsDone >= 1,
    topics5: f.topicsDone >= 5,
    master: f.topicMaster,
    streak3: f.bestStreak >= 3,
    streak7: f.bestStreak >= 7,
    streak30: f.bestStreak >= 30,
    fixer: f.learned >= 10,
    medal: f.medals > 0,
    curious: f.asked,
    regular: f.weeks >= 4,
    words50: f.words >= 50 && f.essays.w50,
    words250: f.words >= 250 && f.essays.w250,
    words1000: f.words >= 1000 && f.essays.w1000,
    enmedal: f.wordMedals > 0,
    enchamp: f.wordGold,
    sled: f.hills >= HILLS,
  };
  return [...yearBadges(f.sled, (id) => earned[id]).map((b) => ({...b, earned: !!earned[b.id]})), ...SEASON_BADGES.filter((b) => f.season.includes(b.id)).map((b) => ({...b, earned: true}))];
}

