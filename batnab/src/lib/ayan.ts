// «Winter Pass»: a season of three weeks over the winter holiday: a road of 24 levels across a winter Mongolia, eight in the
// taiga, eight on Lake Khövsgöl, eight up the Altai. What a student does anyway earns points; every 12 points are a level,
// and each level a gift: a look for the profile (lib/frames, banners, themes, looks, avatars: `earn.badge` is the level's
// key). Free, nothing left to chance, and nothing to do with marks.
//   stats/{uid}/ayan/{season}  = the most points they have had. Counted here from what is there anyway, kept by the
//                                student's own page (components/WorkSync), so nothing is lost whatever is taken down since.
//   stats/{uid}/ayan/{season}g = the gifts opened, a bit for each level. A look is theirs once its gift is opened; when the
//                                season is over, those of every level reached.
//   stats/{uid}/ayan/{season}c = the stars of their class's ice town that are theirs, 0–3 (components/IceTown keeps it: the
//                                class's days are read on the season's page alone).
//   ayanRoad/{season}/{class}/{uid} = where they are, for their class's road: the season's day they were last on the site
//                                (0: the first) × 100 + their level. Their own page keeps it (components/WorkSync), and takes
//                                it off while they hide their profile or stay off the boards; the class reads it.
//   ayanPal/{season}/{class}/{uid} = {to, at}: the classmate a student picked for «Найзтайгаа» (the days both practised), and
//                                when. Theirs to set, change and take back; read by the two of them alone.
// Points: the day's practice (twice as many on the feasts' days), two small quests a day, homework, and eight long quests for the
// whole season with three stars each, which can be done any day, so one who begins late still has time. All of it is worked
// out from the days themselves: a quest done on a day counts for good, whether they looked here that day or not.
import {onValue, ref, runTransaction, serverTimestamp, set} from 'firebase/database';
import {useEffect, useMemo, useState} from 'react';
import {dayNo} from './classGoal';
import {db, emulators} from './firebase';
import {useLive, useSignIns} from './live';
import {rightTwiceAt, useMistakes} from './mistakes';
import {useSettings} from './settings';
import {dayKey, HILLS, hillsDone, useStats, type Stats} from './stats';
import {useTasks, type Task} from './tasks';
import {serverNow} from './time';
import {useProgress, type Progress} from './topics';

const DAY = 86_400_000;
/** What each earns: a day's practice, a day's small quest, a homework finished, a star of a long quest. */
export const POINTS = {day: 10, quest: 5, task: 15, star: 10};

/** What a level gives: looks for the profile, by their ids. */
export interface Gives {
  mood?: string;
  frame?: string;
  banner?: string;
  theme?: string;
  effect?: string;
  accent?: string;
  avatar?: string;
  title?: string;
}
export interface Step {
  /** The points that open it. */
  at: number;
  key: string;
  name: string;
  gives: Gives;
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
  id: 'w26', name: 'Winter Pass', from: '2026-12-28', to: '2027-01-17',
  steps: [
    {at: 10, key: 'w26n1', name: '«Pine» frame', gives: {frame: 'pine'}},
    {at: 22, key: 'w26n2', name: '«Snow Hare» зураг, ❄️ тэмдэг', gives: {avatar: 'hare', mood: 'snow'}},
    {at: 34, key: 'w26n3', name: '«Frost» нэрийн өнгө', gives: {accent: 'frost'}},
    {at: 46, key: 'w26n4', name: '«Reindeer» зураг', gives: {avatar: 'reindeer'}},
    {at: 58, key: 'w26n5', name: '«Snowflakes» effect', gives: {effect: 'flakes'}},
    {at: 70, key: 'w26n6', name: '«Taiga» banner', gives: {banner: 'taiga'}},
    {at: 82, key: 'w26n7', name: '«Ice» картын өнгө', gives: {theme: 'ice'}},
    {at: 94, key: 'w26n8', name: '«Snow» frame, «Winter Night» banner', gives: {frame: 'snow', banner: 'winter'}},
    {at: 106, key: 'w26n9', name: '«Arctic Fox» зураг, ⛸️ тэмдэг', gives: {avatar: 'snowfox', mood: 'skate'}},
    {at: 118, key: 'w26n10', name: '«Crystal» frame', gives: {frame: 'crystal'}},
    {at: 130, key: 'w26n11', name: '«Aurora» нэрийн өнгө', gives: {accent: 'aurora'}},
    {at: 142, key: 'w26n12', name: '«Ice Horse» зураг', gives: {avatar: 'icehorse'}},
    {at: 154, key: 'w26n13', name: '«Fireworks» effect', gives: {effect: 'fireworks'}},
    {at: 166, key: 'w26n14', name: '«Frozen Lake» banner', gives: {banner: 'lake'}},
    {at: 178, key: 'w26n15', name: '«Northern Lights» картын өнгө', gives: {theme: 'aurora'}},
    {at: 190, key: 'w26n16', name: '«Northern Lights» frame, «Ice Breaker» цол', gives: {frame: 'aurora', title: 'w26n16'}},
    {at: 202, key: 'w26n17', name: '«Golden Eagle» зураг, 🏔️ тэмдэг', gives: {avatar: 'goldeneagle', mood: 'peak'}},
    {at: 214, key: 'w26n18', name: '«Snow Leopard» frame', gives: {frame: 'leopard'}},
    {at: 226, key: 'w26n19', name: '«Sunrise» нэрийн өнгө', gives: {accent: 'sunrise'}},
    {at: 238, key: 'w26n20', name: '«Snow Leopard» зураг', gives: {avatar: 'snowleopard'}},
    {at: 250, key: 'w26n21', name: '«Blizzard» effect', gives: {effect: 'blizzard'}},
    {at: 262, key: 'w26n22', name: '«Altai» banner', gives: {banner: 'altai'}},
    {at: 274, key: 'w26n23', name: '«Alpine Glow» картын өнгө', gives: {theme: 'alpine'}},
    {at: 286, key: 'w26n24', name: '«Ice Crown» frame, «Winter Hero» цол', gives: {frame: 'frost', title: 'w26n24'}},
  ],
};
/**
 * After the last level the points go into its crown: a treasure set in it for every 60 more (each frame has those before
 * it too, lib/frames). (In the order of the steps, after them: the gifts' bits and scripts/remind.mjs go on through them.)
 */
export const STONES: Step[] = [
  {at: 346, key: 'w26n25', name: 'Титмийн оюу', gives: {frame: 'frost1'}},
  {at: 406, key: 'w26n26', name: 'Титмийн шүр', gives: {frame: 'frost2'}},
  {at: 466, key: 'w26n27', name: 'Титмийн номин', gives: {frame: 'frost3'}},
  {at: 526, key: 'w26n28', name: 'Титмийн сувд', gives: {frame: 'frost4'}},
  {at: 586, key: 'w26n29', name: 'Титмийн алт', gives: {frame: 'frost5'}},
];
/** Every gift there is, the levels' and then the crown's. */
export const GIFTS = [...SEASON.steps, ...STONES];
export const LEVELS = SEASON.steps.length;
/** The road's three parts, eight levels each; the last of each is the big gift. */
export const CHAPTERS = ['Тайга', 'Хөвсгөл', 'Алтай'];
export const PART = 8;
export const isBig = (i: number) => (i + 1) % PART === 0 || i >= LEVELS;
/** Everything of a part of the road, to wear together. */
export const setOf = (c: number): Gives => ({...Object.assign({}, ...SEASON.steps.slice(c * PART, (c + 1) * PART).map((s) => s.gives)), ...(c === 0 ? {banner: 'taiga'} : {})});
/** Whether the gifts of a part are all opened (`open`: a bit each). */
export const hasSet = (open: number, c: number) => ((open >> (c * PART)) & 0xff) === 0xff;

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
export const DAYS = Math.round((endsAt - startsAt) / DAY);
/** The first morning's note, in the bell (lib/notifications) and on the phones (scripts/push.mjs says the same). */
export const startNote = {at: startsAt + 10 * 3_600_000, text: `${season.name} эхэллээ. Өдрийн дасгалаа хийгээд эхний бэлгээ нээгээрэй.`};

/** How long before it begins and after it ends it still shows. */
const AROUND = 7 * DAY;
/** 'soon' the week before, 'on', 'over' the week after; else null. */
export const phase = (now = serverNow()) => (now < startsAt - AROUND || now >= endsAt + AROUND ? null : now < startsAt ? 'soon' : now < endsAt ? 'on' : 'over');
export type Phase = ReturnType<typeof phase>;
/** Whole days until it begins, or until it ends (today counted). */
export const daysTo = (at: number, now = serverNow()) => Math.ceil((at - now) / DAY);

/** How many of the gifts `points` reach, and how many levels. */
export const reachedOf = (points: number) => GIFTS.filter((s) => points >= s.at).length;
export const levelOf = (points: number) => Math.min(LEVELS, reachedOf(points));
/** The gifts opened, a bit each: of those reached, all of them once the season is over. */
const openBits = (ayan: Record<string, number>, now = serverNow()) => {
  const reached = 2 ** reachedOf(ayan[SEASON.id] ?? 0) - 1;
  return now >= endsAt ? reached : (ayan[`${SEASON.id}g`] ?? 0);
};
/** The keys of the gifts opened (lib/stats, components/Badges). */
export const openedKeys = (ayan: Record<string, number>) => {
  const bits = openBits(ayan);
  return GIFTS.filter((_, i) => bits & (1 << i)).map((s) => s.key);
};
/** The keys of those reached but still to be opened. */
export const waitingKeys = (ayan: Record<string, number>) => {
  const [bits, reached] = [openBits(ayan), reachedOf(ayan[SEASON.id] ?? 0)];
  return GIFTS.filter((_, i) => i < reached && !(bits & (1 << i))).map((s) => s.key);
};

// ---- what isn't said yet ----
// Before the season has begun, nothing of what is in it. In it, a gift in each part of the road is a surprise until it is
// opened, and the crown's treasures until the crown is.
/** (scripts/push.mjs reads this line.) */
const SURPRISES = [5, 13, 21];
export const isSurprise = (i: number, open: number) => SURPRISES.includes(i + 1) && !(open & (1 << i));
/** The next gift, by the name it can be called. */
export const nextGift = (points: number) => (isSurprise(GIFTS.findIndex((s) => points < s.at), 0) ? 'Гэнэтийн бэлэг' : 'Дараагийн бэлэг');
/** The last level's gift is opened: the crown, and with it what comes after. */
export const hasCrown = (open: number) => !!(open & (1 << (LEVELS - 1)));
/** A part of the road to wear together, without what is still a surprise in it. */
export const knownSet = (c: number, open: number): Gives => {
  const {effect, ...rest} = setOf(c);
  return isSurprise(SURPRISES[c] - 1, open) ? rest : {effect, ...rest};
};
/** Whether a special look is shown in the profile's pickers: always; a season's once it is theirs, or while it can be earned and is known. */
export const offered = (x: {earn?: {badge?: string; season?: true}}, open: Set<string>) => {
  const e = x.earn;
  if (!e?.season) return !!e;
  if (e.badge && open.has(e.badge)) return true;
  const i = GIFTS.findIndex((s) => s.key === e.badge);
  return phase() === 'on' && !SURPRISES.includes(i + 1) && (i < LEVELS || open.has(GIFTS[LEVELS - 1].key));
};
/** «Чарга» (pages/Sled) comes out with the season, and stays. */
export const sledOut = (now = serverNow()) => now >= startsAt;
/** Drawn again at the very moment the season begins (a page waiting for it). */
export function useStart() {
  const [, begun] = useState(false);
  useEffect(() => {
    if (startsAt <= serverNow()) return;
    let t = 0;
    // (Looked at each minute, and as soon as the page is seen again: a phone left aside stops its timers.)
    const look = () => {
      clearTimeout(t);
      const left = startsAt - serverNow();
      if (left <= 0) begun(true);
      else t = window.setTimeout(look, Math.min(left + 50, 60_000));
    };
    look();
    const back = () => {
      if (document.visibilityState === 'visible') look();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
}

// ---- the quests ----
export interface Quest {
  id: string;
  title: string;
  now: number;
  need: number;
  points: number;
  href: string;
  /** Either of two will do: where each is. */
  either?: {name: string; href: string}[];
}
export const isDone = (q: Quest) => q.now >= q.need;
/** A quest for the whole season, with three stars. */
export interface LongQuest {
  id: string;
  title: string;
  now: number;
  steps: readonly [number, number, number];
  href: string;
}
export const starsOf = (q: LongQuest) => q.steps.filter((n) => q.now >= n).length;

/** A feast on the way, from its first day of the season to its last: on its days a day's practice counts twice. */
export interface Feast {
  id: 'year' | 'ice';
  name: string;
  /** «Over it», in a sentence. */
  over: string;
  from: number;
  to: number;
}
// (New Year, 31 December to 2 January, and halfway the ice feast, 9 and 10 January. scripts/push.mjs reads these lines.)
export const FEASTS: Feast[] = [
  {id: 'year', name: 'Шинэ жил', over: 'Шинэ жилээр', from: 3, to: 5},
  {id: 'ice', name: 'Мөсний баяр', over: 'Мөсний баяраар', from: 12, to: 13},
];
/** The feast a day of the season is in. */
const feastOn = (i: number) => FEASTS.find((f) => i >= f.from && i <= f.to);
export const dayPoints = (i: number) => POINTS.day * (feastOn(i) ? 2 : 1);

/** What the quests are counted from, by the season's days (0: the first). */
interface Days {
  practised: Set<number>;
  /** Problems answered in the topics (or as many as the day's practice had, which gives the notebook's first), and of how
   * many topics. */
  solved: Record<number, number>;
  topics: Record<number, number>;
  /** English words answered. */
  words: Record<number, number>;
  /** The day's game challenge played. */
  played: Set<number>;
}
const TOPIC_QUESTS = [
  {title: 'Сэдвээс 5 бодлого бодох', by: 'solved', need: 5},
  {title: '2 сэдвээс бодлого бодох', by: 'topics', need: 2},
  {title: 'Сэдвээс 6 бодлого бодох', by: 'solved', need: 6},
] as const;
const WORDS = 20;
/** The day's three: the practice, one from the topics, and the games' challenge or English, whichever they like. */
function questsOn(i: number, d: Days, games: boolean): Quest[] {
  const t = TOPIC_QUESTS[i % TOPIC_QUESTS.length];
  const words = Math.min(WORDS, d.words[i] ?? 0);
  return [
    {id: 'day', title: 'Өдрийн дасгал хийх', now: d.practised.has(i) ? 1 : 0, need: 1, points: dayPoints(i), href: '/daily'},
    {id: 'topic', title: t.title, now: d[t.by][i] ?? 0, need: t.need, points: POINTS.quest, href: '/topics'},
    games
      ? {
          id: 'either',
          title: `Өнөөдрийн сорил эсвэл англи ${WORDS} үг`,
          now: d.played.has(i) ? WORDS : words,
          need: WORDS,
          points: POINTS.quest,
          href: '/english',
          either: [
            {name: 'Сорилд тоглох', href: '/games/daily'},
            {name: 'Үг давтах', href: '/english'},
          ],
        }
      : {id: 'words', title: `Англи ${WORDS} үг давтах`, now: words, need: WORDS, points: POINTS.quest, href: '/english'},
  ];
}
const sum = (x: Record<number, number>) => Object.values(x).reduce((a, b) => a + b, 0);
/** «Найзтайгаа»: its three stars, in days practised by both. */
export const PAL = [3, 7, 12] as const;
/** `hills`: those of «Чарга» done (pages/Sled); `together`: the days so far with a friend (undefined: not offered). */
const longQuests = (d: Days, twice: number, games: boolean, hills: number, town: number, together?: number): LongQuest[] => [
  {id: 'days', title: 'Өдрийн дасгал хийсэн өдөр', now: d.practised.size, steps: [5, 10, 15], href: '/daily'},
  {id: 'topic', title: 'Сэдвээс бодсон бодлого', now: sum(d.solved), steps: [20, 50, 100], href: '/topics'},
  {id: 'fixed', title: 'Алдааны дэвтрээс 2 удаа зөв бодсон бодлого', now: twice, steps: [1, 3, 6], href: '/mistakes'},
  {id: 'words', title: 'Давтсан англи үг', now: sum(d.words), steps: [100, 250, 500], href: '/english'},
  ...(games ? [{id: 'game', title: 'Өнөөдрийн сорилд тоглосон өдөр', now: d.played.size, steps: [3, 7, 12], href: '/games/daily'} as const, {id: 'sled', title: '«Чарга»-д буусан уул', now: hills, steps: [3, 10, HILLS], href: '/games/sled'} as const] : []),
  {id: 'town', title: 'Ангийн мөсөн хотхоны од', now: town, steps: [1, 2, 3], href: '/ayan#town'},
  ...(together === undefined ? [] : [{id: 'pal', title: 'Найзтайгаа дасгал хийсэн өдөр', now: together, steps: PAL, href: '/ayan#pal'} as const]),
];

// ---- the number cards ----
/** «Тооны карт» 1–21 (lib/numberArt): the first is open from the start, then one more for each day practised, two over New Year. */
export const CARDS = 21;
const cardsOf = (practised: Iterable<number>) => Math.min(CARDS, [...practised].reduce((n, i) => n + dayPoints(i) / POINTS.day, 1));

const NOTHING: Days = {practised: new Set(), solved: {}, topics: {}, words: {}, played: new Set()};
/** The first day's and the long ones, nothing done yet: to show before it begins, and to the teacher. */
export const firstQuests = (games: boolean) => questsOn(0, NOTHING, games);
export const freshLong = (games: boolean, pal: boolean) => longQuests(NOTHING, 0, games, 0, 0, pal ? 0 : undefined);

const FIRST = dayNo(startsAt);
/** The season's day a moment is on (0: the first), or -1. */
const indexAt = (at: number) => (at >= startsAt && at < endsAt ? dayNo(at) - FIRST : -1);
/** Today in the season (-1 outside it). */
export const todayIndex = (now = serverNow()) => indexAt(now);
/** The date of the season's day `i`. */
const dateAt = (i: number) => dayKey(startsAt + i * DAY);
/** The feast that is on. */
export const feastNow = (now = serverNow()) => feastOn(todayIndex(now));
/** The one that is on or the next to come, with its dates. */
export const feastAhead = (now = serverNow()) => {
  const f = FEASTS.find((x) => now < startsAt + (x.to + 1) * DAY);
  return f && {...f, first: dateAt(f.from), last: dateAt(f.to)};
};
/** What the road shows of the ice feast: after New Year it is being built, then it is on, and its sculptures stay. */
export const iceStage = (now = serverNow()) => {
  const i = todayIndex(now);
  return i <= FEASTS[0].to ? undefined : i < FEASTS[1].from ? 'soon' : i <= FEASTS[1].to ? 'on' : 'after';
};
export type IceStage = NonNullable<ReturnType<typeof iceStage>>;
/** The ice feast's first morning, in the bell and on the phones, as `startNote`. */
export const iceNote = {at: startsAt + FEASTS[1].from * DAY + 10 * 3_600_000, text: `${FEASTS[1].name} эхэллээ. Өнөөдөр, маргааш өдрийн дасгалын оноо, карт хоёр дахин.`};

const inSeason = (day: string) => day >= season.from && day <= season.to;
function solvedByDay(progress: Progress | null) {
  const solved: Record<number, number> = {};
  const of: Record<number, Set<string>> = {};
  for (const [tid, answers] of Object.entries(progress ?? {}))
    for (const x of Object.values(answers)) {
      const i = indexAt(x.at);
      if (i < 0) continue;
      solved[i] = (solved[i] ?? 0) + 1;
      (of[i] ??= new Set()).add(tid);
    }
  return {solved, topics: Object.fromEntries(Object.entries(of).map(([i, s]) => [i, s.size])) as Record<number, number>};
}
/** The day's practice counts for its topic quest too: a student with mistakes is given those first, and they are not in the
 * topics' answers. (Its new ones are: the larger of the two, not both.) */
function withPractice(solved: Record<number, number>, stats: Stats) {
  const all = {...solved};
  for (const [k, n] of Object.entries(stats.days ?? {})) {
    const i = inSeason(k) ? indexAt(midnight(k)) : -1;
    if (i >= 0) all[i] = Math.max(all[i] ?? 0, Number(n) || 0);
  }
  return all;
}
/** The student's English answers and game challenges of the season, by its days: only those days are read. */
const useEnglish = (uid: string | undefined) =>
  useLive(uid ? `englishDays/${uid}` : null, (v) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, {n?: unknown}>).map(([d, x]) => [Number(d) - FIRST, Number(x?.n) || 0])) as Record<number, number>, {from: String(FIRST)});
const usePlayed = (uid: string | undefined) =>
  useLive(uid ? `gameTries/${uid}` : null, (v) => Object.entries((v ?? {}) as Record<string, {s?: unknown}>).flatMap(([d, x]) => (typeof x?.s === 'number' ? [Number(d) - FIRST] : [])), {from: String(FIRST)});

// ---- with a friend ----
const palPath = (cls: string, uid?: string) => `ayanPal/${season.id}/${cls}${uid ? `/${uid}` : ''}`;
/** Which of these places hold something (what is said, if it is); null while loading. */
function useHas(paths: string[], is?: string): Set<string> | null {
  const key = `${useSignIns()}|${is ?? ''}|${paths.join()}`;
  const [state, setState] = useState<{key: string; has: Record<string, boolean>}>({key: '', has: {}});
  useEffect(() => {
    const note = (path: string, yes: boolean) => setState((s) => ({key, has: {...(s.key === key ? s.has : {}), [path]: yes}}));
    const stops = paths.map((path) => onValue(ref(db, path), (s) => note(path, is === undefined ? s.exists() : s.val() === is), () => note(path, false)));
    return () => stops.forEach((stop) => stop());
    // The key holds them all.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => {
    if (!paths.length) return new Set<string>();
    return state.key === key && paths.every((x) => x in state.has) ? new Set(paths.filter((x) => state.has[x])) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);
}
/** (A friend is one the students' directory has in the class: not one who hides their profile, or has left it.) */
const inClass = (uid: string) => `people/${uid}/cls`;
/** Whom a student picked (null while loading, undefined: nobody). */
function useMyPal(uid: string | undefined, cls: string | undefined) {
  const to = useLive(uid && cls ? palPath(cls, uid) : null, (v) => {
    const x = (v as {to?: unknown} | null)?.to;
    return typeof x === 'string' ? x : undefined;
  });
  const here = useHas(to ? [inClass(to)] : [], cls);
  return to && (here ? (here.size ? to : undefined) : null);
}
/** Who picked them, the first one first. */
export function usePickers(uid: string | undefined, cls: string | undefined) {
  const all = useLive(
    uid && cls ? palPath(cls) : null,
    (v) =>
      Object.entries((v ?? {}) as Record<string, {at?: unknown}>)
        .map(([who, x]) => ({uid: who, at: Number(x?.at) || 0}))
        .sort((a, b) => a.at - b.at),
    {by: 'to', is: uid ?? ''},
  );
  const here = useHas((all ?? []).map((x) => inClass(x.uid)), cls);
  return useMemo(() => all && here && all.filter((x) => here.has(inClass(x.uid))), [all, here]);
}
export const pickPal = (uid: string, cls: string, to: string | null) => set(ref(db, palPath(cls, uid)), to && {to, at: serverTimestamp()});
/** On which of these days of the season a classmate practised, as their class has it (lib/classGoal); null while loading. */
function useDaysOf(cls: string | undefined, who: string | null | undefined, days: number[]): Set<number> | null {
  const at = (i: number) => `classDays/${cls}/${FIRST + i}/${who}`;
  const did = useHas(cls && who ? days.map(at) : []);
  // (`did` is made anew only when something it stands on changes.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (cls && who && did ? new Set(days.filter((i) => did.has(at(i)))) : null), [did]);
}

/** An assignment that counts: its time is in the season, and done before the season's end. */
const isOurs = (t: Task) => t.due >= startsAt && t.due < endsAt + AROUND;
const taskCounts = (t: Task) => isOurs(t) && t.done && (t.at ?? 0) < endsAt;

export interface Ayan {
  points: number;
  /** The points kept in the database. */
  saved: number;
  /** All they are counted from is in. */
  full: boolean;
  /** Levels reached. */
  level: number;
  /** The gifts opened, a bit each; and those (GIFTS, 0: the first) reached but not opened. */
  open: number;
  gifts: number[];
  /** The number cards opened, and those that today's practice opened. */
  cards: number;
  newCards: number[];
  /** Today's quests (none outside the season). */
  today: Quest[];
  long: LongQuest[];
  /** Homework finished, and still to do, that counts. */
  tasks: Task[];
  /** «Найзтайгаа» (null: not offered, or still loading): the classmate picked, the days both practised, whether they did today. */
  pal: {uid?: string; days: number; today: boolean} | null;
}
const practisedIn = (stats: Stats | null) => Object.keys(stats?.days ?? {}).filter(inSeason).map((k) => indexAt(midnight(k)));

/** A student's season so far (null until their stats are in; the rest is added as it comes). Long over: as it was kept. */
export function useAyan(uid: string | undefined, classId: string | undefined): Ayan | null {
  const p = phase();
  const on = p ? uid : undefined;
  const begun = p && p !== 'soon' ? uid : undefined;
  const stats = useStats(uid);
  const tasks = useTasks(on, classId);
  const progress = useProgress(begun);
  const mistakes = useMistakes(begun);
  const words = useEnglish(begun);
  const played = usePlayed(begun);
  const settings = useSettings();
  const byDay = useMemo(() => solvedByDay(progress), [progress]);
  // (The class's days are kept only while the teacher has its goal on.)
  const offered = !!settings?.classGoal && !!classId;
  const pal = useMyPal(offered ? on : undefined, classId);
  const today = todayIndex();
  const palDays = useDaysOf(begun && classId, pal, [...new Set([...practisedIn(stats), ...(today < 0 ? [] : [today])])].sort((a, b) => a - b));
  if (!uid || !stats) return null;
  const known = !offered || (pal !== null && (!pal || !begun || !!palDays));
  return count(stats, {
    tasks,
    byDay,
    twice: mistakes && mistakes.filter((m) => rightTwiceAt(m).some((at) => at >= startsAt && at < endsAt)).length,
    words,
    played,
    games: settings?.games !== false,
    pal: offered && known ? {uid: pal ?? undefined, did: palDays} : null,
    all: !begun || !!(progress && settings && known),
  });
}

function count(stats: Stats, x: {tasks: Task[] | null; byDay: ReturnType<typeof solvedByDay>; twice: number | null; words: Record<number, number> | null; played: number[] | null; games: boolean; pal: {uid?: string; did: Set<number> | null} | null; all: boolean}): Ayan {
  const now = serverNow();
  const d: Days = {
    practised: new Set(practisedIn(stats)),
    ...x.byDay,
    solved: withPractice(x.byDay.solved, stats),
    words: Object.fromEntries(Object.entries(x.words ?? {}).filter(([i]) => Number(i) >= 0 && Number(i) < DAYS)),
    played: new Set((x.played ?? []).filter((i) => i >= 0 && i < DAYS)),
  };
  const today = todayIndex(now);
  const together = [...(x.pal?.did ?? [])].filter((i) => d.practised.has(i)).length;
  const long = longQuests(d, x.twice ?? 0, x.games, hillsDone(stats.sled), stats.ayan[`${season.id}c`] ?? 0, x.pal ? together : undefined);
  const tasks = (x.tasks ?? []).filter(isOurs);
  let points = 0;
  if (now >= startsAt) {
    for (let i = 0; i < DAYS; i++) for (const q of questsOn(i, d, x.games)) if (isDone(q)) points += q.points;
    // (The hills have no days: once it is over they count no more, what they had earned is in `saved`.)
    const stars = long.filter((q) => q.id !== 'sled' || now < endsAt).reduce((n, q) => n + starsOf(q), 0);
    points += tasks.filter(taskCounts).length * POINTS.task + stars * POINTS.star;
  }
  const saved = stats.ayan[season.id] ?? 0;
  points = Math.min(1000, Math.max(points, saved));
  const level = levelOf(points);
  const open = openBits({...stats.ayan, [season.id]: points}, now);
  const cards = cardsOf(d.practised);
  return {
    points,
    saved,
    full: x.all && !!x.tasks && (now < startsAt || (x.twice !== null && !!x.words && !!x.played)),
    level,
    open,
    gifts: Array.from({length: reachedOf(points)}, (_, i) => i).filter((i) => !(open & (1 << i))),
    cards,
    newCards: Array.from({length: CARDS}, (_, i) => i + 1).filter((n) => n <= cards && n > cardsOf([...d.practised].filter((i) => i !== today))),
    today: today < 0 ? [] : questsOn(today, d, x.games),
    long,
    tasks,
    pal: x.pal && {uid: x.pal.uid, days: together, today: !!x.pal.did?.has(today)},
  };
}

/** The next gift: a level's, then the crown's. */
export const nextStep = (points: number): Step | undefined => GIFTS[reachedOf(points)];
/** How far from the last gift to the next (1 once all are had). */
export function towardNext(points: number) {
  const k = reachedOf(points);
  const from = k ? GIFTS[k - 1].at : 0;
  return k >= GIFTS.length ? 1 : (points - from) / (GIFTS[k].at - from);
}
// ---- what was done in it ----
/** One of them: how many of what. */
export interface Fact {
  n: number;
  of: string;
}
/** What was done in the season, only what there is of: the days, the problems, the words and the cards first. */
export const factsOf = (long: {id: string; now: number}[], cards: number): Fact[] => {
  const of = {days: 'өдөр', topic: 'бодлого', words: 'англи үг', fixed: 'алдаанаас сурсан бодлого', game: 'сорил', sled: 'чаргаар буусан уул', pal: 'өдөр найзтайгаа'} as Record<string, string>;
  const all = long.filter((q) => q.now > 0 && of[q.id]).map((q) => ({id: q.id, n: q.now, of: of[q.id]}));
  const small = (q: {id: string}) => ['fixed', 'game', 'sled', 'pal'].includes(q.id);
  return [...all.filter((q) => !small(q)), ...(cards > 1 ? [{n: cards, of: 'Тооны карт'}] : []), ...all.filter(small)].map(({n, of}) => ({n, of}));
};

// ---- the class on the road ----
const placePath = (cls: string, uid?: string) => `ayanRoad/${season.id}/${cls}${uid ? `/${uid}` : ''}`;
/** A student's own place as their class has it (0: none; null while loading), and the one it should be. */
export const useMyPlace = (uid: string, cls: string | undefined) => useLive(cls ? placePath(cls, uid) : null, (v) => Number(v) || 0);
export const placeNow = (level: number, day = todayIndex()) => (day < 0 || !level ? 0 : day * 100 + level);
export const keepPlace = (uid: string, cls: string, place: number) => set(ref(db, placePath(cls, uid)), place || null);
/** Not on the site for this many days: off the road (so nobody is left standing at its start for all to see). */
const AWAY = 6;
/** Where one's classmates are: uid → level, only those on their way. */
export function useMates(uid: string | undefined, cls: string | undefined): Record<string, number> | null {
  const p = phase();
  const all = useLive(uid && cls && (p === 'on' || p === 'over') ? placePath(cls) : null, (v) => (v ?? {}) as Record<string, unknown>);
  return useMemo(() => {
    if (!all) return null;
    const today = Math.min(DAYS - 1, dayNo(serverNow()) - FIRST);
    return Object.fromEntries(Object.entries(all).flatMap(([u, v]) => (typeof v === 'number' && u !== uid && today - Math.floor(v / 100) < AWAY ? [[u, v % 100]] : [])));
  }, [all, uid]);
}

export const keepPoints = (uid: string, points: number) => set(ref(db, `stats/${uid}/ayan/${season.id}`), points);
/** The stars of the class's ice town. */
export const keepTown = (uid: string, stars: number) => set(ref(db, `stats/${uid}/ayan/${season.id}c`), stars);
/** Notes the gifts opened: added to those there, so two phones at once lose nothing. */
export const openGifts = (uid: string, gifts: number[]) =>
  runTransaction(ref(db, `stats/${uid}/ayan/${season.id}g`), (v: unknown) => gifts.reduce((bits, i) => bits | (1 << i), Number(v) || 0));
