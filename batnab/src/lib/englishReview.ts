// Once a month a student asks Claude (the agent, scripts/agent.mjs) to look over every English word they study: the
// level they are at, what is missing, words written wrong in their own lists, tips for the words they keep missing, and
// 20 words to learn next (added to their notes with one tap).
//   englishReviews/{uid} = {at, status ('sent' | 'done' | 'failed'), and the agent's: level, summary, fixes, hard,
//                           next, doneAt, startedAt?, tries?}
//   agentWaiting/{uid} = when they asked: the teacher's open site starts the agent while one waits.
// A student asks again 30 days after the last time, at once when it failed, or after 2 days when no answer came.
import {ref, serverTimestamp, update} from 'firebase/database';
import {db} from './firebase';
import {useLive} from './live';

export const MONTH = 30 * 86_400_000;
/** An ask left this long without an answer may go again. */
export const STUCK = 2 * 86_400_000;

export interface Review {
  at: number;
  status: 'sent' | 'done' | 'failed';
  level: string;
  summary: string;
  fixes: {en: string; mn: string; fix: string}[];
  hard: {en: string; tip: string}[];
  next: {en: string; mn: string}[];
  doneAt: number;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = <K extends string>(v: unknown, keys: K[], max: number) =>
  Object.values((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .map((x) => Object.fromEntries(keys.map((k) => [k, str(x?.[k], 300)])) as Record<K, string>)
    .filter((x) => x[keys[0]])
    .slice(0, max);

function parse(v: unknown): Review | undefined {
  const x = v as Record<string, unknown> | null;
  if (!x || (x.status !== 'sent' && x.status !== 'done' && x.status !== 'failed')) return undefined;
  return {
    at: typeof x.at === 'number' ? x.at : 0,
    status: x.status,
    level: str(x.level, 4),
    summary: str(x.summary, 2000),
    fixes: list(x.fixes, ['en', 'mn', 'fix'], 15),
    hard: list(x.hard, ['en', 'tip'], 8),
    next: list(x.next, ['en', 'mn'], 20),
    doneAt: typeof x.doneAt === 'number' ? x.doneAt : 0,
  };
}

/** One's review (null while loading, undefined when never asked). */
export const useReview = (uid: string | null | undefined) => useLive(uid ? `englishReviews/${uid}` : null, parse);

/** How long until one may ask again (0: now). */
export function untilAsk(r: Review | undefined, now: number) {
  if (!r || r.status === 'failed') return 0;
  return Math.max(0, r.at + (r.status === 'sent' ? STUCK : MONTH) - now);
}

/** Asked: the agent reads it on its next run (a new ask takes the place of the last answer). */
export const askReview = (uid: string) =>
  update(ref(db), {
    [`englishReviews/${uid}`]: {at: serverTimestamp(), status: 'sent'},
    [`agentWaiting/${uid}`]: serverTimestamp(),
  });
