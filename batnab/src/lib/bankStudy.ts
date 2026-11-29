// A student's own side of the problem bank: today's ten problems («Өнөөдрийн 10 бодлого») and their progress
// («Миний ахиц»: the days of this week they solved, the folders they worked in last).
import type {BankAnswer, BankProblem} from './bank';
import {dayKey} from './stats';
import {serverNow} from './time';

/** How many problems a day. */
export const DAILY = 10;
const STORE = 'batnab.bankDaily';

/**
 * A number from a string, the same each time (to shuffle the same way all day), well stirred at the end so ids that
 * differ only in their last letters (problems added in one go) don't come out side by side.
 */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

/** A part-2 problem can be answered once its cells are known. */
const answerable = (p: BankProblem) => p.kind !== 'boxes' || !!p.boxes;

/**
 * Today's problems: ten of the open folders' problems not solved before today, in a shuffle of their own for each
 * student and day, so the same all day (solving one doesn't swap it out). Kept on the phone too, so a problem the
 * teacher adds during the day doesn't push one out either.
 */
export function dailyPick(uid: string, all: BankProblem[], answers: Record<string, BankAnswer>, today = dayKey()) {
  const pool = all.filter((p) => answerable(p) && (!answers[p.id] || dayKey(answers[p.id].at) >= today));
  const byId = new Map(pool.map((p) => [p.id, p]));
  let kept: string[] = [];
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null') as {uid?: unknown; day?: unknown; ids?: unknown} | null;
    if (s && s.uid === uid && s.day === today && Array.isArray(s.ids)) kept = s.ids.filter((id): id is string => typeof id === 'string');
  } catch {
    // Not kept (a private window): worked out again, the same way.
  }
  const first = kept.flatMap((id) => byId.get(id) ?? []);
  const rest = pool.filter((p) => !first.includes(p)).sort((a, b) => hash(`${uid}|${today}|${a.id}`) - hash(`${uid}|${today}|${b.id}`));
  const out = [...first, ...rest].slice(0, DAILY);
  try {
    localStorage.setItem(STORE, JSON.stringify({uid, day: today, ids: out.map((p) => p.id)}));
  } catch {
    // As above.
  }
  return out;
}

/** Today's problems as kept on this phone (for the home page, without reading the bank): their ids, or null. */
export function keptDaily(uid: string, today = dayKey()) {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null') as {uid?: unknown; day?: unknown; ids?: unknown} | null;
    return s && s.uid === uid && s.day === today && Array.isArray(s.ids) ? s.ids.filter((id): id is string => typeof id === 'string') : null;
  } catch {
    return null;
  }
}

export const WEEKDAYS = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

/** This week, Monday first (Ulaanbaatar dates): each day with how many bank problems were solved on it. */
export function weekDays(answers: Record<string, BankAnswer>, now = serverNow()) {
  const today = dayKey(now);
  const t = Date.parse(`${today}T00:00:00Z`);
  const monday = t - ((new Date(t).getUTCDay() + 6) % 7) * 86_400_000;
  const count: Record<string, number> = {};
  for (const a of Object.values(answers)) if (a.at) count[dayKey(a.at)] = (count[dayKey(a.at)] ?? 0) + 1;
  return WEEKDAYS.map((name, i) => {
    const day = new Date(monday + i * 86_400_000).toISOString().slice(0, 10);
    return {name, day, n: count[day] ?? 0, today: day === today, later: day > today};
  });
}

/**
 * The folders a student worked in last (by their latest answer), each with its problems and their answers there.
 * Problems are found where they are now (one moved to another folder counts there).
 */
export function recentFolders(problems: Record<string, BankProblem[]>, answers: Record<string, BankAnswer>, count = 3) {
  return Object.entries(problems)
    .map(([fid, ps]) => {
      const mine = ps.filter((p) => answers[p.id]);
      return {fid, problems: ps, answered: mine, last: Math.max(0, ...mine.map((p) => answers[p.id].at))};
    })
    .filter((f) => f.answered.length)
    .sort((a, b) => b.last - a.last)
    .slice(0, count);
}
