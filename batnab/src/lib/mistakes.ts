// The mistakes notebook ("Алдааны дэвтэр"): every problem a student got wrong, to solve again until it sticks.
//   mistakes/{uid}/{id} = {s: 'p' (topic problem) | 't' (test question), t: topic or test, q: problem id or question
//   index, box, next, at, why?, note?, done?}. Solved right, a problem moves up a box and comes back later (tomorrow,
//   in 3 days, in a week); right in the last box (on a similar problem, Practice.tsx), it is learned: kept with `done`
//   (when), to look at again. Wrong, it starts over tomorrow. `why`: the student's own reason for the mistake;
//   `note`: their own few words on it.
//   mistakeTests/{uid}/{test} = true keeps a test's key readable for its questions after the weekly reset.
import {get, ref, set, update} from 'firebase/database';
import {auth, db} from './firebase';
import {entries, useLive} from './live';
import {serverNow} from './time';
import type {Topic} from './topics';
import {testInfo} from '../tests';

export interface Mistake {
  id: string;
  s: 'p' | 't';
  t: string;
  q: string;
  box: number;
  next: number;
  at: number;
  why?: Why;
  note?: string;
  /** When it was learned: out of the notebook, kept to look at again. */
  done?: number;
  /** When it was last solved right for the second time in a row (kept when it is missed later: what the season counts). */
  two?: number;
}

/** Why a problem went wrong, as the student sees it. */
export type Why = 'formula' | 'calc' | 'read' | 'guess';
export const WHYS: [Why, string, string][] = [
  ['formula', 'Томьёо мартсан', 'Томьёогоо цаасан дээр бичээд өдөр бүр нэг хараарай.'],
  ['calc', 'Тооцоонд алдсан', 'Алхам бүрээ бичээд эцэст нь шалгаарай.'],
  ['read', 'Нөхцөлийг буруу уншсан', 'Юу асуусныг нь доогуур нь зураарай.'],
  ['guess', 'Таасан', 'Сэдвийнх нь хичээлийг дахин уншаарай.'],
];
export const NOTE_MAX = 300;

const DAY = 86_400_000;
/** Days until a problem comes back, by box (box 0: right away). */
const WAIT = [0, 1, 3, 7];
export const LAST_BOX = WAIT.length - 1;
/** Days a problem waits in a box before it comes back. */
export const daysAt = (box: number) => WAIT[Math.max(0, Math.min(box, LAST_BOX))];
/** How many times right it takes to be learned (one per box). */
export const STEPS = LAST_BOX + 1;

/** When a problem comes back, in words: «одоо», «маргааш», «3 өдрийн дараа». */
export const whenNext = (next: number, now: number) => {
  const d = Math.ceil((next - now) / DAY);
  return next <= now ? 'одоо' : d <= 1 ? 'маргааш' : `${d} өдрийн дараа`;
};

/** A short id for a problem, the same every time (so a mistake is only listed once). */
export function mistakeId(s: 'p' | 't', t: string, q: string) {
  let h = 0x811c9dc5;
  for (const ch of `${t}/${q}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return `${s}${h.toString(36)}`;
}

export const useMistakes = (uid: string | undefined) =>
  useLive(uid ? `mistakes/${uid}` : null, (v) => entries<Omit<Mistake, 'id'>>(v).filter((m) => (m.s === 'p' || m.s === 't') && typeof m.next === 'number'));

export const isDue = (m: Mistake, now = serverNow()) => !m.done && m.next <= now;

/** Whether a notebook problem can still be solved again: it's there, and (a topic's) still has a right answer to check against. */
export const mistakeExists = (m: Mistake, topics: Topic[]) =>
  m.s === 't' ? !!testInfo(m.t) && Number(m.q) < testInfo(m.t)!.count : !!topics.find((t) => t.id === m.t)?.problems.some((p) => p.id === m.q && p.k);

/** When it was solved right twice or more: learned, the second time, and its last step since (all that is kept of the ones
 * from before `two` was). */
export const rightTwiceAt = (m: Mistake) => [m.done, m.two, !m.done && m.box >= 2 ? m.next - daysAt(m.box) * DAY : undefined].filter((at) => at !== undefined);

/** Due now and can be solved: what the notebook lists today (a problem taken off since is left out). */
export const dueCount = (mistakes: Mistake[] | null, topics: Topic[] | null) =>
  mistakes && topics ? mistakes.filter((m) => isDue(m) && mistakeExists(m, topics)).length : 0;
/** Still in the notebook (not learned yet). */
export const open = (m: Mistake) => !m.done;

/**
 * Puts problems in the notebook. Those already there stay as they are; one learned before comes back in, unless the wrong
 * answer is an old one only shown again (its topic opened: `onlyNew`; or answered, `at`, before it was learned): that
 * doesn't undo what was learned since.
 */
export async function addMistakes(items: {s: 'p' | 't'; t: string; q: string; at?: number}[], have: Mistake[] | null, onlyNew = false) {
  const uid = auth.currentUser?.uid;
  if (!uid || !items.length) return;
  const known = new Map((have ?? []).map((m) => [m.id, m]));
  const now = serverNow();
  const ops: Record<string, unknown> = {};
  for (const it of items) {
    const id = mistakeId(it.s, it.t, it.q);
    const was = known.get(id);
    if ((was && (onlyNew || !was.done || (it.at ?? now) <= was.done)) || ops[`mistakes/${uid}/${id}`] || ops[`mistakes/${uid}/${id}/box`]) continue;
    if (was) Object.assign(ops, {[`mistakes/${uid}/${id}/box`]: 0, [`mistakes/${uid}/${id}/next`]: now, [`mistakes/${uid}/${id}/done`]: null});
    else ops[`mistakes/${uid}/${id}`] = {s: it.s, t: it.t, q: it.q, box: 0, next: now, at: now};
  }
  if (!Object.keys(ops).length) return;
  await update(ref(db), ops);
  // Test questions: keep the test's key readable for the notebook after this week's results are cleared.
  // Marked once (the rules refuse a second write).
  for (const test of new Set(items.filter((i) => i.s === 't').map((i) => i.t))) {
    const mark = ref(db, `mistakeTests/${uid}/${test}`);
    if (
      !(await get(mark).then(
        (x) => x.exists(),
        () => false,
      ))
    )
      await set(mark, true).catch(() => {});
  }
}

/** After solving a notebook problem: up a box (or learned), or back to the start. Right with the hint opened before
 * answering (`hinted`): the box stays. Returns true when learned. */
export async function reviewed(m: Mistake, right: boolean, hinted?: boolean) {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const path = `mistakes/${uid}/${m.id}`;
  if (right && hinted) {
    await update(ref(db, path), {next: serverNow() + (WAIT[m.box] || 1) * DAY});
    return false;
  }
  if (right && m.box >= LAST_BOX) {
    await update(ref(db, path), {done: serverNow()});
    return true;
  }
  const now = serverNow();
  const box = right ? m.box + 1 : 0;
  // Wrong: tomorrow. Right: after the wait of its new box.
  await update(ref(db, path), {box, next: now + (right ? WAIT[box] : 1) * DAY, ...(right && box === 2 ? {two: now} : {})});
  return false;
}

const mine = (m: Mistake) => {
  const uid = auth.currentUser?.uid;
  return uid ? ref(db, `mistakes/${uid}/${m.id}`) : null;
};

/** The reason the student gives for the mistake (the same one again: none). */
export async function setWhy(m: Mistake, why: Why | null) {
  const r = mine(m);
  if (r) await update(r, {why: why === m.why ? null : why});
}

/** The student's own note on the problem (empty: none). */
export async function setNote(m: Mistake, note: string) {
  const r = mine(m);
  if (r) await update(r, {note: note.trim().slice(0, NOTE_MAX) || null});
}

/** A learned problem back into the notebook, from the start. */
export async function reopen(m: Mistake) {
  const r = mine(m);
  if (r) await update(r, {done: null, box: 0, next: serverNow()});
}
