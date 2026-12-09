// buddyStats/{group}/{kind}/{line} = {s (said), g (gone well)}: how «Бодоо»'s lines went with many students
// (lib/buddy says what counts as going well). Counts only, nothing about who. A student adds 1 at a time (rules);
// everyone signed in reads them, so Бодоо picks the lines that help their group.
import {get, increment, ref, update} from 'firebase/database';
import {GROUPS, parseMem, parseStats, type Group, type Kind, type Remember, type Stats} from './buddy';
import {db} from './firebase';
import {useLive} from './live';

/** A group's counts, read once in a while (a lesson needs them as it starts, not live). */
const kept = new Map<Group, {at: number; stats?: Stats; wait: Promise<Stats>}>();
const FRESH = 10 * 60 * 1000;

export function loadStats(g: Group): Promise<Stats> {
  const k = kept.get(g);
  if (k && Date.now() - k.at < FRESH) return k.wait;
  const row: {at: number; stats?: Stats; wait: Promise<Stats>} = {at: Date.now(), wait: Promise.resolve({})};
  row.wait = get(ref(db, `buddyStats/${g}`)).then(
    (s) => (row.stats = parseStats(s.val())),
    () => {
      kept.delete(g);
      return {};
    },
  );
  kept.set(g, row);
  return row.wait;
}

/** The counts already read, if they are. */
export const peekStats = (g: Group): Stats | undefined => kept.get(g)?.stats;

/** Adds 1 to a line's «said», «gone well» or both (one write, so «gone well» is never above «said»). */
export function bump(g: Group, kind: Kind, id: string, add: {s?: true; g?: true}) {
  const row: Record<string, object> = {};
  if (add.s) row.s = increment(1);
  if (add.g) row.g = increment(1);
  void update(ref(db, `buddyStats/${g}/${kind}/${id}`), row).catch(() => {});
}

/** All groups' counts (the teacher's view). */
export const useBuddyStats = (on = true) => useLive(on ? 'buddyStats' : null, (v) => Object.fromEntries(GROUPS.map((g) => [g, parseStats((v as Record<string, unknown> | null)?.[g])])) as Record<Group, Stats>);

// buddyMine/{uid}: what Бодоо remembers of one student (lib/buddy Mem). Only they (and the teacher) read it.

/** The student's, live (null while loading; nothing for the teacher). */
export const useBuddyMine = (uid: string | null) => useLive(uid ? `buddyMine/${uid}` : null, parseMem);

/** Writes to it (a failed write is let go: Бодоо forgets that one thing). */
export const rememberer =
  (uid: string): Remember =>
  (patch) =>
    void update(ref(db, `buddyMine/${uid}`), patch).catch(() => {});
