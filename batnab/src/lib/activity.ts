// The days a student solved something, out of what the site already keeps of them (nothing is written for it): their answers
// in the topics and the bank (topicProgress) and the daily practice (stats/{uid}/days). The tests are not in it: once their
// week is over only a score is kept of them (lib/history), not the day.
import {dayKey} from './stats';
import type {Progress} from './topics';

/** date ("2026-12-24") → problems solved that day; only answers after `from`, when given. */
export function solvedByDay(progress: Progress | null | undefined, practice: Record<string, number> | undefined, from = 0) {
  const n = new Map<string, number>();
  const add = (day: string, count: number) => count > 0 && n.set(day, (n.get(day) ?? 0) + count);
  for (const topic of Object.values(progress ?? {})) for (const {at} of Object.values(topic ?? {})) if (at > from) add(dayKey(at), 1);
  for (const [day, count] of Object.entries(practice ?? {})) add(day, Number(count) || 0);
  return n;
}

/** How much a day was worked, 0 to 4, for its shade: the daily practice is the second. */
export const shadeOf = (count: number) => (count <= 0 ? 0 : count < 5 ? 1 : count < 10 ? 2 : count < 20 ? 3 : 4);
