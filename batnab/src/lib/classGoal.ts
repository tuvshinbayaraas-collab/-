// «Ангийн зорилго»: the class's week of practice, done together. A student who finishes the day's practice (lib/stats
// practised: the daily five, or the bank's ten) adds that day to their class:
//   classDays/{class}/{day}/{uid} = when    day: the day's number in Ulaanbaatar (whole days since 1970-01-01 there).
//                                           Once, for today or yesterday (a practice finished offline and saved after
//                                           midnight), only to one's own class: the rules check it by the server's
//                                           clock. The class's students and the teacher read it.
// The week is the leaderboard's (Saturday to Friday, lib/week). Its three steps grow with the class (classRoster):
// bronze when the days add up to the number of students, silver at twice that, gold at three times, so gold takes most
// of the class. The teacher can turn it off (settings/classGoal); what was added stays.
import {onValue, orderByKey, query, ref, serverTimestamp, set, startAt} from 'firebase/database';
import {useEffect, useState} from 'react';
import {db} from './firebase';
import {useSignIns} from './live';
import {currentSession} from './session';
import {classGoalOn} from './settings';
import type {Stats} from './stats';
import {serverNow} from './time';
import {WEEK, weekStart} from './week';

const DAY = 86_400_000;
const UB = 8 * 3_600_000;

/** The day's number in Ulaanbaatar, as the rules work it out from the server's clock. */
export const dayNo = (at = serverNow()) => Math.floor((at + UB) / DAY);
/** That day's date, as lib/stats keeps the days practised ("2026-12-17"). */
export const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
/** The first day of the week `at` is in (a Saturday). */
export const weekFirst = (at = serverNow()) => dayNo(weekStart(at));

/** day → uid → when it was added. */
export type Days = Record<number, Record<string, number>>;

/** The steps, each a number of days per student. `place` is the medal's (components/MedalBadge METAL). */
export const STEPS = [
  {id: 'bronze', name: 'Хүрэл', to: 'хүрэлд', times: 1, place: 3},
  {id: 'silver', name: 'Мөнгө', to: 'мөнгөнд', times: 2, place: 2},
  {id: 'gold', name: 'Алт', to: 'алтанд', times: 3, place: 1},
] as const;
export type Step = (typeof STEPS)[number];

/** This week and the four before it are read. */
export const WEEKS = 5;

function parse(v: unknown): Days {
  const out: Days = {};
  for (const [day, byUid] of Object.entries((v ?? {}) as Record<string, unknown>)) {
    if (!/^[0-9]{5}$/.test(day) || !byUid || typeof byUid !== 'object') continue;
    const marks: Record<string, number> = {};
    for (const [uid, at] of Object.entries(byUid as Record<string, unknown>)) if (typeof at === 'number') marks[uid] = at;
    out[Number(day)] = marks;
  }
  return out;
}

/** The class's days of the last five weeks (null while loading; nothing when it may not be read). */
export function useClassDays(cls: string | undefined, on = true): Days | null {
  const from = dayNo(weekStart(serverNow()) - (WEEKS - 1) * WEEK);
  const path = on && cls ? `classDays/${cls}` : null;
  const key = `${useSignIns()}|${path}|${from}`;
  const [state, setState] = useState<{key: string; value: Days} | null>(null);
  useEffect(() => {
    if (!path) return;
    return onValue(
      query(ref(db, path), orderByKey(), startAt(String(from))),
      (s) => setState({key, value: parse(s.val())}),
      () => setState({key, value: {}}),
    );
    // The key holds the path and the first day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return path && state?.key === key ? state.value : null;
}

export interface Week {
  /** Its first day (a Saturday). */
  first: number;
  /** Days added, all students together. */
  count: number;
  /** uid → days they added. */
  by: Record<string, number>;
}

export function weekIn(days: Days, first: number): Week {
  const by: Record<string, number> = {};
  for (let d = first; d < first + 7; d++) for (const uid of Object.keys(days[d] ?? {})) by[uid] = (by[uid] ?? 0) + 1;
  return {first, count: Object.values(by).reduce((a, b) => a + b, 0), by};
}

/** How many students the steps are counted for: the class's list, or more if more have added days. */
export function classSize(roster: Record<string, string> | null, days: Days) {
  const seen = new Set(Object.values(days).flatMap((byUid) => Object.keys(byUid)));
  for (const uid of Object.keys(roster ?? {})) seen.add(uid);
  return Math.max(1, seen.size);
}

/** Each step's number of days for a class of `n`. */
export const goals = (n: number) => STEPS.map((s) => ({...s, goal: s.times * n}));

/** The highest step `count` reaches (null: none yet). */
export const stepOf = (count: number, n: number) => [...goals(n)].reverse().find((s) => count >= s.goal) ?? null;

/** Where the week stands, as the end of a sentence: "мөнгөнд 19 өдөр дутуу", "алтанд хүрлээ". */
export function standing(count: number, n: number) {
  const next = goals(n).find((s) => count < s.goal);
  return next ? `${next.to} ${next.goal - count} өдөр дутуу` : 'алтанд хүрлээ';
}

// Tried once a visit for each day, so a refusal can't make it try again and again.
const tried = new Set<string>();

/**
 * Adds the student's day to their class (today, or `day`): a student with a class, while the teacher has it on. Not
 * the teacher, even one with a class of their own to try things in.
 */
export function addMyDay(uid: string, day = dayNo()) {
  const s = currentSession();
  const cls = s.profile?.class;
  if (!cls || s.admin || s.user?.uid !== uid || s.profile?.disabled || !classGoalOn()) return Promise.resolve();
  const k = `${cls}/${day}/${uid}`;
  if (tried.has(k)) return Promise.resolve();
  tried.add(k);
  return set(ref(db, `classDays/${k}`), serverTimestamp());
}

/**
 * Today's and yesterday's practice, if done and not yet in the class's days (finished before this was here, on
 * another phone, or offline with the page closed since): put in now.
 */
export function useAddMissing(uid: string | undefined, stats: Stats | null, days: Days | null) {
  useEffect(() => {
    if (!uid || !stats || !days) return;
    const today = dayNo();
    for (const d of [today - 1, today]) {
      const date = dateOf(d);
      if ((date in stats.days || stats.last === date) && !days[d]?.[uid]) void addMyDay(uid, d).catch(() => {});
    }
  }, [uid, stats, days]);
}

/** "12.06–12.12": the week's first and last days. */
export function weekLabel(first: number) {
  const md = (d: number) => dateOf(d).slice(5).replace('-', '.');
  return `${md(first)}–${md(first + 6)}`;
}
