// «Өдрийн дасгал» (/daily): today's set and how far it is, kept on this device for the day: `batnab.daily.{uid}.{date}` =
// {items, done}. An item is `m:{id}` a problem of the mistakes notebook, `n:{tid}/{pid}` a topic problem not solved yet,
// `a:{tid}/{pid}` one solved before, to solve again.
import {isDue, mistakeExists, type Mistake} from './mistakes';
import {dayKey} from './stats';
import {forClassOf, type Progress, type Topic} from './topics';

/** Problems in a day. */
export const SIZE = 5;
/** At most so many of them from the notebook, while there are new ones: one with many mistakes gets on with the topics too. */
const DUE = 3;
/** From here on in a topic (0–1) its problems are the hard ones. */
const HARD = 0.7;

export type Daily = {items: string[]; done: string[]};
const keyOf = (uid: string, day: string) => `batnab.daily.${uid}.${day}`;
export function loadDaily(uid: string, day = dayKey()): Daily | null {
  try {
    return JSON.parse(localStorage.getItem(keyOf(uid, day)) ?? 'null');
  } catch {
    return null;
  }
}
export function saveDaily(uid: string, v: Daily, day = dayKey()) {
  try {
    localStorage.setItem(keyOf(uid, day), JSON.stringify(v));
  } catch {
    // storage blocked: today's set is picked again on the next visit
  }
}
/** How many of today's are left, once one of them is done on this device (0: not begun, or none left). */
export function dailyLeft(uid: string) {
  const v = loadDaily(uid);
  const done = v?.items.filter((x) => v.done.includes(x)).length ?? 0;
  return v && done > 0 ? v.items.length - done : 0;
}

/** The same shuffle all day long, different each day. */
function shuffle<T>(xs: T[], seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * `n` topic problems not solved yet, the easiest first. A topic gets harder towards its end, so how far into it a problem
 * stands (`at`, 0–1) tells how hard it is. They come from the topics begun, one from each in turn; the next topic in the
 * teacher's order joins once those begun are half done (none begun: the first one). One hard one a day at most, while
 * there are others.
 */
function fresh(mine: Topic[], progress: Progress, n: number) {
  const all = mine.map((t) => {
    const did = (id: string) => !!progress[t.id]?.[id];
    const left = t.problems.flatMap((p, i) => (p.k && !did(p.id) ? [{item: `n:${t.id}/${p.id}`, at: i / t.problems.length}] : []));
    return {left, did: t.problems.filter((p) => did(p.id)).length, of: t.problems.length};
  });
  const begun = all.filter((x) => x.did);
  const next = begun.every((x) => x.did * 2 >= x.of) ? all.find((x) => !x.did && x.left.length) : undefined;
  const open = all.filter((x) => x.did || x === next);
  const turns = Array.from({length: Math.max(0, ...open.map((x) => x.left.length))}, (_, k) => open.flatMap((x) => x.left[k] ?? []).sort((a, b) => a.at - b.at)).flat();
  const more = turns.filter((x) => x.at >= HARD).slice(1);
  return [...turns.filter((x) => !more.includes(x)), ...more, ...all.filter((x) => !open.includes(x)).flatMap((x) => x.left)]
    .slice(0, n)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.item);
}

/**
 * Today's set: up to three of those due in the notebook and topic problems not solved yet; none left, more from the
 * notebook, then solved ones again. It opens with the easiest new one, and the notebook's come after it.
 */
export function pickDaily(uid: string, cls: string | undefined, mistakes: Mistake[], topics: Topic[], progress: Progress, day = dayKey()): string[] {
  const mine = topics.filter((t) => forClassOf(t, cls));
  const due = mistakes
    .filter((m) => isDue(m) && mistakeExists(m, topics))
    .sort((a, b) => a.next - b.next)
    .map((m) => `m:${m.id}`);
  const [first, ...others] = fresh(mine, progress, SIZE - Math.min(due.length, DUE));
  const items = [...(first ? [first] : []), ...due.slice(0, DUE), ...others];
  items.push(...due.slice(DUE, DUE + SIZE - items.length));
  const again = mine.flatMap((t) => t.problems.filter((p) => p.k && progress[t.id]?.[p.id]).map((p) => `a:${t.id}/${p.id}`));
  return [...items, ...shuffle(again, uid + day).slice(0, SIZE - items.length)];
}
