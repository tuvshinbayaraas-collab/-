// What the teacher's pages need of every student, kept on the teacher's device: their records (users/{uid}, pictures and
// all) and their first answers in the topics (topicProgress/{uid}). Every visit used to download all of both; now only the
// students whose mark isn't the one kept here are read, live from then on. The marks:
//   fresh/{uid} = {u, p}   u: the signature of users/{uid} (sigOf), written by the student's own page after any change to it
//                          (components/WorkSync) and put right by the teacher's page whenever it has read the record;
//                          p: anything new, written with each answer (lib/outbox)
// Whoever else changes one of the two writes a new mark with it (`changed`). What was changed without one (the console, a
// page still open from before the marks) shows when everyone's is read again, every third day.
// What is kept goes when the teacher signs out, or when the next to open the site here isn't a teacher (forgetStudents).
import {onChildAdded, onChildChanged, onChildRemoved, onValue, ref, update} from 'firebase/database';
import {useSyncExternalStore} from 'react';
import {db} from './firebase';
import {sigOf} from './keptLive';
import {kv} from './kv';
import {onSignInChange} from './live';
import type {Profile} from './session';

type What = 'u' | 'p';
type Marks = Record<string, {u?: string; p?: string}>;
interface Row {
  mark: string;
  v: unknown;
}

/** Everyone's is read again after this long, whatever the marks say. */
const LONG = 3 * 86_400_000;
/** {u, p}: when everyone's was last read here; there while something is kept. */
const KEPT = 'batnab.students';
const readAt = (): Partial<Record<What, number>> => {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? '{}');
  } catch {
    return {};
  }
};

/** A mark no one has used. */
export const newMark = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** For a write that changes these students' records ('u') or answers ('p'): their new marks, in the same write. */
export const changed = (uids: string[], what: What) => Object.fromEntries(uids.map((uid) => [`fresh/${uid}/${what}`, newMark()]));

function perStudent<V>(path: string, what: What, name: string) {
  const box = kv<Row>(name);
  const values = new Map<string, V>();
  let value: Record<string, V> | null = null;
  let marks: Marks = {};
  let kept = new Map<string, Row>();
  const listeners = new Set<() => void>();
  let stops: (() => void)[] = [];
  /** Read live on this visit, one by one; or everyone's. */
  const live = new Set<string>();
  let whole = false;
  let wholeAt = 0;
  /** Asked for and not here yet. */
  const waiting = new Set<string>();
  /** Asked for and refused: what is here of them may be old. */
  const failed = new Set<string>();
  let ready = false;
  let visit = 0;
  const say = () => {
    if (!ready || waiting.size) return;
    value = Object.fromEntries(values);
    listeners.forEach((l) => l());
  };

  // What has come is kept here (and a record's right signature written), a moment later and together.
  const toKeep = new Set<string>();
  let timer = 0;
  const keep = (uid: string) => {
    toKeep.add(uid);
    timer ||= window.setTimeout(write, 300);
  };
  const write = () => {
    timer = 0;
    const rows: [string, Row | undefined][] = [];
    const right: Record<string, string | null> = {};
    for (const uid of toKeep) {
      const v = values.get(uid);
      const said = marks[uid]?.[what] ?? '';
      if (v === undefined) {
        // (No answers, but marked: that there are none is kept too, or they would be looked for on every visit.)
        rows.push([uid, what === 'p' && said ? {mark: said, v: null} : undefined]);
        if (what === 'u' && marks[uid]) right[`fresh/${uid}`] = null;
        continue;
      }
      const mark = what === 'u' ? sigOf(v) : said;
      if (what === 'u' && said !== mark) right[`fresh/${uid}/u`] = mark;
      rows.push([uid, {mark, v}]);
    }
    toKeep.clear();
    try {
      // (Said before anything is kept, so that it is found again to clear; the time only once everyone's is here.)
      const said = (at?: number) => localStorage.setItem(KEPT, JSON.stringify({...readAt(), ...(at ? {[what]: at} : {})}));
      const at = wholeAt;
      const mine = visit;
      said();
      void box.putAll(rows).then(
        () => mine === visit && at && said(at),
        () => {},
      );
    } catch {
      // (Storage off: nothing is kept that couldn't be found again to clear.)
    }
    if (Object.keys(right).length) update(ref(db), right).catch(() => {});
  };

  const take = (uid: string, v: unknown) => {
    if (v === null || v === undefined) values.delete(uid);
    else values.set(uid, v as V);
    keep(uid);
  };
  const follow = (uid: string) => {
    if (whole || live.has(uid)) return;
    live.add(uid);
    waiting.add(uid);
    stops.push(
      onValue(
        ref(db, `${path}/${uid}`),
        (s) => (take(uid, s.val()), waiting.delete(uid), say()),
        () => (failed.add(uid), waiting.delete(uid), say()),
      ),
    );
  };
  const everyone = () => {
    whole = true;
    waiting.clear();
    waiting.add('*');
    const all = ref(db, path);
    const here = () => !waiting.has('*');
    stops.push(
      onValue(
        all,
        (s) => {
          if (here()) return;
          values.clear();
          if (!kept.size) void box.clear().catch(() => {});
          s.forEach((c) => void take(c.key!, c.val()));
          for (const uid of [...kept.keys(), ...Object.keys(marks)]) if (!values.has(uid)) keep(uid);
          waiting.delete('*');
          wholeAt = Date.now();
          say();
        },
        () => (values.clear(), waiting.delete('*'), say()),
      ),
      // (After the first: one student's change at a time.)
      onChildAdded(all, (c) => void (here() && (take(c.key!, c.val()), say()))),
      onChildChanged(all, (c) => void (here() && (take(c.key!, c.val()), say()))),
      onChildRemoved(all, (c) => void (here() && (take(c.key!, null), say()))),
    );
  };

  const listen = () => {
    const mine = visit;
    const begin = async () => {
      kept = Date.now() - (readAt()[what] ?? 0) < LONG ? await box.all().catch(() => new Map<string, Row>()) : new Map<string, Row>();
      if (mine !== visit) return;
      const known = new Set([...kept.keys(), ...Object.keys(marks).filter((uid) => marks[uid]?.[what])]);
      const need = [...known].filter((uid) => {
        const k = kept.get(uid);
        return !k || k.mark !== (marks[uid]?.[what] ?? '');
      });
      ready = true;
      // Nothing kept, or most of it changed: everyone's in one go.
      if (!kept.size || need.length > Math.max(8, known.size / 2)) return everyone();
      for (const [uid, k] of kept) if (k.v !== null && k.v !== undefined) values.set(uid, k.v as V);
      need.forEach(follow);
      say();
    };
    let begun = false;
    stops.push(
      onValue(
        ref(db, 'fresh'),
        (s) => {
          const was = marks;
          marks = (s.val() ?? {}) as Marks;
          if (!begun) return ((begun = true), void begin());
          if (!ready) return;
          for (const uid of new Set([...Object.keys(was), ...Object.keys(marks)])) {
            if (was[uid]?.[what] === marks[uid]?.[what]) continue;
            // Read live already: what is kept gets the new mark. (A record's mark is its own signature, whatever is said.)
            if (whole || live.has(uid)) what === 'p' && keep(uid);
            else if (!values.has(uid) || kept.get(uid)?.mark !== (marks[uid]?.[what] ?? '')) follow(uid);
          }
        },
        // (Not a teacher, or the database doesn't know of the marks yet: as it says to the whole.)
        () => {
          begun = ready = true;
          if (!whole) everyone();
        },
      ),
    );
  };
  const leave = () => {
    visit++;
    stops.forEach((f) => f());
    stops = [];
    clearTimeout(timer);
    timer = 0;
    toKeep.clear();
    values.clear();
    kept = new Map();
    marks = {};
    live.clear();
    waiting.clear();
    failed.clear();
    whole = ready = false;
    wholeAt = 0;
    value = null;
  };
  let on = false;
  const subscribe = (l: () => void) => {
    listeners.add(l);
    if (!on) {
      on = true;
      listen();
    }
    return () => void listeners.delete(l);
  };
  onSignInChange(() => {
    if (!on) return;
    leave();
    on = false;
    listeners.forEach((l) => l());
    if (listeners.size) {
      on = true;
      listen();
    }
  });
  const stale = (from: unknown, uids: string[]) => {
    // (Newer ones are already on their way to the page.)
    if (from !== value) return true;
    if (whole) return false;
    const old = uids.filter((uid) => !live.has(uid) || waiting.has(uid) || failed.has(uid));
    old.forEach(follow);
    return old.length > 0;
  };
  return {stale, subscribe, get: () => value, clear: () => box.clear(), read: (uid: string) => void (ready && !values.has(uid) && follow(uid))};
}

const records = perStudent<Profile>('users', 'u', 'students');
const answers = perStudent<unknown>('topicProgress', 'p', 'answers');
const none = {subscribe: () => () => {}, get: () => null};

/** Every student's record (the teachers' too), for the teacher's pages: null while loading, or with `on` false. */
export const useAllUsers = (on = true) => useSyncExternalStore(on ? records.subscribe : none.subscribe, on ? records.get : none.get) as Record<string, Profile> | null;
/** A student none of these pages know of, who does have a record (made without a mark): read, so they do. */
export const readUser = (uid: string) => records.read(uid);
/**
 * Before the teacher's page publishes something about these students from `users` (useAllUsers): true if a record of
 * theirs may be old (a student who hid their profile and closed the app before the mark was written). Those only kept
 * here are read, live from then on; don't write, `users` changes when they are here.
 */
export const staleUsers = (users: Record<string, Profile>, uids: string[]) => records.stale(users, uids);
/** Every student's first answers (lib/topics useAllProgress). */
export const useAnswers = (on: boolean) => useSyncExternalStore(on ? answers.subscribe : none.subscribe, on ? answers.get : none.get);

/** No teacher here now: what was kept of the students goes from this device. */
export async function forgetStudents() {
  try {
    if (!localStorage.getItem(KEPT)) return;
  } catch {
    return;
  }
  await Promise.all([records.clear(), answers.clear()]);
  localStorage.removeItem(KEPT);
}
