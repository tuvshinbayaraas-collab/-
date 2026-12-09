// «Англи хэл»'s season: who memorized the most English words in it, and medals for the top three, once a season.
//   englishDays/{uid}/{day}/m   that day's words that reached «сурсан» (21+ days apart, lib/englishQuiz MATURE):
//                               counted as the answer moves them there (lib/english record), never taken back
//   englishBoard/{season}/{uid} = {s, w, at, name, cls?}   the season's board: s the words memorized in it, w all the
//                               words memorized so far. The rules take it only for the season now on, only as high as
//                               before or higher, with the name the leaderboards show, and only from a student with
//                               words in a note of their own (englishWords/{uid}): those who learn words they add
//                               themselves. Off the board while the student keeps scores off boards (prefs.lbOff).
//                               The teacher takes a place off for the season with {out: true, at}: then the student
//                               may neither write it nor take it away; the teacher may put it back (delete it).
//   englishMedals/{uid}/{season} = {place, score}   the top three of a season over, given by the teacher's dashboard
//                               (awardEnglishMedals), which then marks the season englishRounds/{season} = {at, medals}.
// A season is 13 weeks (a quarter of a year) from a Saturday 00:00 in Ulaanbaatar, the first on 28 November 2026; they
// fall near the year's seasons (winter from late November, and so on) and are named after them.
import {get, ref, serverTimestamp, update} from 'firebase/database';
import {db} from './firebase';
import {MATURE, today, type DayLog, type Seen} from './englishQuiz';
import {useLive} from './live';
import {serverNow} from './time';

const DAY = 86_400_000;
/** A season's length: 13 weeks. */
export const SEASON = 91 * DAY;
/** The first season's start: Saturday 28 November 2026, 00:00 in Ulaanbaatar. */
export const SEASON_ANCHOR = 1_795_795_200_000;
/** The start of the season `at` is in. */
export const seasonStart = (at = serverNow()) => at - ((((at - SEASON_ANCHOR) % SEASON) + SEASON) % SEASON);

const NAMES = [
  {name: 'Өвөл', of: 'Өвлийн', sign: '❄️'},
  {name: 'Хавар', of: 'Хаврын', sign: '🌱'},
  {name: 'Зун', of: 'Зуны', sign: '☀️'},
  {name: 'Намар', of: 'Намрын', sign: '🍂'},
] as const;
/** The year's season a season falls in (by its middle): Өвөл, Хавар, Зун, Намар. */
export function seasonOf(start: number) {
  const month = new Date(start + SEASON / 2 + 8 * 3600_000).getUTCMonth();
  return NAMES[Math.floor(((month + 1) % 12) / 3)];
}
const md = (at: number) => {
  const d = new Date(at + 8 * 3600_000);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
};
/** "11.28–02.26": a season's first and last day. */
export const seasonLabel = (start: number) => `${md(start)}–${md(start + SEASON - DAY)}`;

/** Whether an answer moved a word up to «сурсан» (from not known, or known but not that well). */
export const matured = (before: Seen | undefined, now: Seen) => (before?.i ?? 0) < MATURE && now.i >= MATURE;

/** The words memorized in the season from `start`, from the days' counts (on this device's calendar). */
export function seasonScore(days: Record<number, DayLog>, start: number) {
  const from = today(start);
  const to = today(start + SEASON);
  let s = 0;
  for (const [d, x] of Object.entries(days)) if (Number(d) >= from && Number(d) < to) s += x.m ?? 0;
  return s;
}

export interface BoardEntry {
  uid: string;
  /** Words memorized this season. */
  s: number;
  /** Words memorized in all. */
  w: number;
  at: number;
  name: string;
  cls?: string;
}
/** A season's board, best first (the same count: who got there first). */
export function boardOf(v: unknown): BoardEntry[] {
  return Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([uid, x]) =>
      x && typeof x.s === 'number' && x.s >= 1 && typeof x.name === 'string'
        ? [{uid, s: x.s, w: typeof x.w === 'number' ? x.w : 0, at: typeof x.at === 'number' ? x.at : 0, name: x.name, ...(typeof x.cls === 'string' ? {cls: x.cls} : {})}]
        : [],
    )
    .sort((a, b) => b.s - a.s || a.at - b.at || a.uid.localeCompare(b.uid));
}
/** Those the teacher took off a season's board. */
const outOf = (v: unknown) => Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>).flatMap(([uid, x]) => (x?.out === true ? [uid] : []));
/** The season's board as it is now: its places, best first, and who was taken off it (null while loading). */
export const useBoard = (season: number, on = true) => useLive(on ? `englishBoard/${season}` : null, (v) => ({list: boardOf(v), out: outOf(v)}));
/** The student's own place on the season's board (null while loading; `entry` null when not on it, `out` when taken off). */
export const useMyEntry = (uid: string | undefined, season: number, on = true) =>
  useLive(uid && on ? `englishBoard/${season}/${uid}` : null, (v) => ({entry: boardOf(v ? {[uid!]: v} : null)[0] ?? null, out: (v as {out?: unknown} | null)?.out === true}));

/** The student's place on the board, brought up to date (the rules check the rest). */
export const putEntry = (uid: string, season: number, e: Omit<BoardEntry, 'uid' | 'at'>) =>
  update(ref(db), {[`englishBoard/${season}/${uid}`]: {s: e.s, w: e.w, name: e.name, ...(e.cls ? {cls: e.cls} : {}), at: serverTimestamp()}});
/** Off the board: the student keeps scores off boards (not when the teacher has taken them off: that stays). */
export const dropEntry = (uid: string, season = seasonStart()) => update(ref(db), {[`englishBoard/${season}/${uid}`]: null});
/** The teacher takes a place off the season's board, for the season (the student's page doesn't put it back). */
export const takeOff = (uid: string, season: number) => update(ref(db), {[`englishBoard/${season}/${uid}`]: {out: true, at: serverTimestamp()}});
/** The teacher lets them back: their page puts their place up again on their next visit. */
export const letBack = (uid: string, season: number) => update(ref(db), {[`englishBoard/${season}/${uid}`]: null});
/** A deleted student's places on this season's board and the last one's (whose medals may be still to give). */
export function boardPathsOf(uid: string) {
  const q = seasonStart();
  return {[`englishBoard/${q}/${uid}`]: null, [`englishBoard/${q - SEASON}/${uid}`]: null};
}

export interface WordMedal {
  /** The season's start (its key under englishMedals/{uid}). */
  key: string;
  season: number;
  place: 1 | 2 | 3;
  /** Words memorized in the season. */
  score: number;
}
/** A finished season's medals: the board's top three, among the students `counts` keeps. */
export function seasonMedals(season: number, tree: unknown, counts: (uid: string) => boolean = () => true) {
  return boardOf(tree)
    .filter((e) => counts(e.uid))
    .slice(0, 3)
    .map((e, i) => ({uid: e.uid, m: {key: String(season), season, place: (i + 1) as 1 | 2 | 3, score: e.s} satisfies WordMedal}));
}

/**
 * The teacher's dashboard, as it opens: the last two seasons over that aren't marked yet get their medals (for the
 * students who still have an account), then their mark. The boards stay; a season's medals go out once.
 */
export async function awardEnglishMedals(users: Record<string, unknown>) {
  const current = seasonStart();
  const marks = ((await get(ref(db, 'englishRounds'))).val() ?? {}) as Record<string, unknown>;
  for (const q of [current - 2 * SEASON, current - SEASON]) {
    if (q < SEASON_ANCHOR || marks[q]) continue;
    const medals = seasonMedals(q, (await get(ref(db, `englishBoard/${q}`))).val(), (uid) => !!users[uid]);
    const ops: Record<string, unknown> = {[`englishRounds/${q}`]: {at: serverTimestamp(), medals: medals.length}};
    for (const {uid, m} of medals) ops[`englishMedals/${uid}/${m.key}`] = {place: m.place, score: m.score};
    await update(ref(db), ops);
  }
}

const parseMedals = (v: unknown): WordMedal[] =>
  Object.entries((v ?? {}) as Record<string, Partial<WordMedal> | null>).flatMap(([key, m]) => {
    const season = Number(key);
    return [1, 2, 3].includes(Number(m?.place)) && season >= SEASON_ANCHOR ? [{key, season, place: Number(m!.place) as 1 | 2 | 3, score: Number(m!.score) || 0}] : [];
  });

/**
 * A student's English medals: those given, and the last season's when the teacher's dashboard hasn't given them yet
 * (worked out here from its board, as it will be). Null while loading.
 */
export function useWordMedals(uid: string | undefined, on = true): WordMedal[] | null {
  const read = !!uid && on;
  const last = seasonStart() - SEASON;
  const early = last < SEASON_ANCHOR;
  const given = useLive(read ? `englishMedals/${uid}` : null, parseMedals);
  const marked = useLive(read && !early ? `englishRounds/${last}` : null, (v) => !!v);
  const tree = useLive(read && !early && marked === false ? `englishBoard/${last}` : null, (v) => v ?? {});
  if (!read) return [];
  if (!given || (!early && (marked === null || (!marked && tree === null)))) return null;
  const have = new Set(given.map((m) => m.key));
  const pending = early || marked ? [] : seasonMedals(last, tree).flatMap((x) => (x.uid === uid && !have.has(x.m.key) ? [x.m] : []));
  return [...given, ...pending];
}
