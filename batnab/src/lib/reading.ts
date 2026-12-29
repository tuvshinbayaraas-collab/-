// What a reader has read («Миний уншсан», /books?tab=mine): the books finished and the time spent on each. Theirs alone:
// the rules let nobody else read it, the teacher neither.
//   reading/{uid}/{bid} = {done?: when it was read to its end (the first time), t?: {day: {device: seconds}}}
// Time is counted on the device and kept there (localStorage `batnab.reading.{uid}`), so no internet, or the page closed,
// loses none of it. A device writes its own total of a day over what it wrote before: sent twice it changes nothing, and
// two devices leave each other's alone.
import {get, ref, set, update} from 'firebase/database';
import {useEffect, useMemo, useRef} from 'react';
import {isFinished, type BookEntry, type Reads, type SharedBook} from './books';
import {auth, db} from './firebase';
import {useLive} from './live';
import {dayKey} from './stats';
import {serverNow} from './time';

/** No page turned, no touch for this long: they have stopped (a full page read slowly takes less). */
const STILL = 3 * 60_000;
/** Sent this often while they read, and as they leave. */
const SEND = 5 * 60_000;
const DAY = 86_400_000;
/** The day the counting began. */
export const SINCE = '2026-12-30';

/** By book, then day: `t` ms counted here, `sent` the seconds of them the database has. */
interface Kept {
  dev: string;
  t: Record<string, Record<string, number>>;
  sent: Record<string, Record<string, number>>;
}
// (Storage blocked: for as long as the page is open.)
const memory: Record<string, Kept> = {};
const keyOf = (uid: string) => `batnab.reading.${uid}`;
function kept(uid: string): Kept {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(uid)) ?? 'null') as Kept | null;
    if (v && /^[a-z0-9]{6}$/.test(v.dev) && v.t && v.sent) return v;
  } catch {
    // storage blocked
  }
  return (memory[uid] ??= {dev: Math.random().toString(36).slice(2, 8).padEnd(6, '0'), t: {}, sent: {}});
}
function keep(uid: string, v: Kept) {
  memory[uid] = v;
  try {
    localStorage.setItem(keyOf(uid), JSON.stringify(v));
  } catch {
    // storage blocked
  }
}

/** More time read in a book today, on this device (ms). */
export function addTime(uid: string, bid: string, ms: number) {
  if (!(ms > 0)) return;
  const v = kept(uid);
  const days = (v.t[bid] ??= {});
  const day = dayKey();
  days[day] = Math.min(DAY, Math.round((days[day] ?? 0) + ms));
  keep(uid, v);
}

let sending = false;
/** What this device has counted and the database doesn't have yet. (Without internet it waits for it.) */
export async function sendTimes(uid: string) {
  if (sending || auth.currentUser?.uid !== uid) return;
  sending = true;
  try {
    for (const bid of Object.keys(kept(uid).t)) {
      const {dev, t, sent} = kept(uid);
      const more = Object.entries(t[bid] ?? {})
        .map(([day, ms]) => [day, Math.floor(ms / 1000)] as const)
        .filter(([day, s]) => s > (sent[bid]?.[day] ?? 0));
      // (Refused, the book taken off since: not tried again.)
      if (more.length) await update(ref(db, `reading/${uid}/${bid}/t`), Object.fromEntries(more.map(([day, s]) => [`${day}/${dev}`, s]))).catch(() => {});
      // Counted on meanwhile, perhaps: read again. A day gone by and sent is let go of here.
      const v = kept(uid);
      const [days, had] = [(v.t[bid] ??= {}), (v.sent[bid] ??= {})];
      for (const [day, s] of more) had[day] = s;
      for (const day of Object.keys(days))
        if (day < dayKey() && Math.floor(days[day] / 1000) <= (had[day] ?? 0)) {
          delete days[day];
          delete had[day];
        }
      if (!Object.keys(days).length) {
        delete v.t[bid];
        delete v.sent[bid];
      }
      keep(uid, v);
    }
  } finally {
    sending = false;
  }
}

/** A book read to its end, `at` when. (The rules keep the first time.) */
export const tellDone = (uid: string, bid: string, at: number) => set(ref(db, `reading/${uid}/${bid}/done`), Math.round(at));

/**
 * Counts the time a book is read: from one sign of the reader to the next, at most `STILL` of it, while the page is in
 * view. `signs` change as they read (the place in the book, something opened in it): the pages are in a frame of their
 * own, whose touches don't come here.
 */
export function useReadingTime(uid: string, bid: string | undefined, tell: boolean, signs: unknown[]) {
  const beat = useRef(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => beat.current(), signs);
  useEffect(() => {
    if (!bid) return;
    // Counted up to here (null: out of view).
    let from: number | null = document.visibilityState === 'visible' ? performance.now() : null;
    let sent = performance.now();
    const count = () => {
      if (from === null) return;
      const now = performance.now();
      addTime(uid, bid, Math.min(now - from, STILL));
      from = now;
    };
    const send = () => {
      sent = performance.now();
      if (tell) void sendTimes(uid);
    };
    const sign = () => {
      if (from === null || performance.now() - from < 1000) return;
      count();
      if (performance.now() - sent > SEND) send();
    };
    const gone = () => {
      count();
      from = null;
      send();
    };
    const seen = () => (document.visibilityState === 'visible' ? (from ??= performance.now()) : gone());
    beat.current = sign;
    const events = ['pointerdown', 'keydown', 'scroll', 'wheel'] as const;
    for (const e of events) addEventListener(e, sign, {passive: true, capture: true});
    document.addEventListener('visibilitychange', seen);
    addEventListener('pagehide', gone);
    addEventListener('pageshow', seen);
    return () => {
      beat.current = () => {};
      for (const e of events) removeEventListener(e, sign, {capture: true});
      document.removeEventListener('visibilitychange', seen);
      removeEventListener('pagehide', gone);
      removeEventListener('pageshow', seen);
      count();
      send();
    };
  }, [uid, bid, tell]);
}

/** One book's: when it was finished, the seconds read each day (all devices together). */
export interface BookRead {
  done?: number;
  days: Record<string, number>;
}
export type Reading = Record<string, BookRead>;
type Raw = Record<string, {done?: number; t?: Record<string, Record<string, number>>}>;

const seenKey = (uid: string) => `batnab.readingSeen.${uid}`;
/** As the database last had it, for before it answers. */
function lastSeen(uid: string): Raw | null {
  try {
    return JSON.parse(localStorage.getItem(seenKey(uid)) ?? 'null') as Raw | null;
  } catch {
    return null;
  }
}

/** A reader's books and times, with what this device hasn't sent yet (null: not known yet). `sure`: the database has answered. */
export function useReading(uid: string): {all: Reading | null; sure: boolean} {
  const now = useLive(`reading/${uid}`, (v) => (v ?? {}) as Raw);
  useEffect(() => {
    if (!now) return;
    try {
      localStorage.setItem(seenKey(uid), JSON.stringify(now));
    } catch {
      // storage blocked, or full
    }
  }, [uid, now]);
  const all = useMemo(() => {
    const raw = now ?? lastSeen(uid);
    const here = kept(uid);
    if (!raw && !Object.keys(here.t).length) return null;
    const out: Reading = {};
    for (const bid of new Set([...Object.keys(raw ?? {}), ...Object.keys(here.t)])) {
      const {done, t} = raw?.[bid] ?? {};
      const days: Record<string, number> = {};
      for (const day of new Set([...Object.keys(t ?? {}), ...Object.keys(here.t[bid] ?? {})])) {
        const by = {...t?.[day]};
        by[here.dev] = Math.max(Number(by[here.dev]) || 0, Math.floor((here.t[bid]?.[day] ?? 0) / 1000));
        days[day] = Object.values(by).reduce((n, s) => n + (Number(s) || 0), 0);
      }
      out[bid] = {...(typeof done === 'number' ? {done} : {}), days};
    }
    return out;
  }, [uid, now]);
  return {all, sure: !!now};
}

const toldKey = (uid: string) => `batnab.readingTold.${uid}`;
/**
 * What the database doesn't have yet, told once a visit: time counted without internet; the books finished on this
 * device before finished ones were kept there; and once ever, those finished on another device by what the teacher was
 * told (bookReads). `read`: as the database has it (null: not known yet); only of the books on the shelf.
 */
export function useCatchUp(uid: string, shared: SharedBook[] | null, mine: BookEntry[] | null, read: Reading | null) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !shared?.length || !mine || !read) return;
    done.current = true;
    void sendTimes(uid);
    const there = new Set(shared.map((b) => b.id));
    const tell = (bid: string, at: number) => void (there.has(bid) && !read[bid]?.done && tellDone(uid, bid, Math.min(at, serverNow())).catch(() => {}));
    const here = mine.filter((e) => e.bid && isFinished(e));
    for (const e of here) tell(e.bid!, e.done ?? e.opened);
    try {
      if (localStorage.getItem(toldKey(uid))) return;
      localStorage.setItem(toldKey(uid), '1');
    } catch {
      // storage blocked: looked at each visit
    }
    void get(ref(db, `bookReads/${uid}`)).then(
      (x) => {
        for (const [bid, r] of Object.entries((x.val() ?? {}) as Reads[string])) if (r.p >= 99 && !here.some((e) => e.bid === bid)) tell(bid, r.at);
      },
      // (No answer: the next visit.)
      () => {
        try {
          localStorage.removeItem(toldKey(uid));
        } catch {
          // storage blocked
        }
      },
    );
  }, [uid, shared, mine, read]);
}

/** Seconds read in a book (`month`, "2026-12": in that month). */
export const timeOf = (r: BookRead | undefined, month = '') => Object.entries(r?.days ?? {}).reduce((n, [day, s]) => (day.startsWith(month) ? n + s : n), 0);
/** Books finished and seconds read, in all or in a month. */
export function sumOf(r: Reading, month = '') {
  const all = Object.values(r);
  return {books: all.filter((x) => x.done && dayKey(x.done).startsWith(month)).length, time: all.reduce((n, x) => n + timeOf(x, month), 0)};
}

/** "4 цаг 20 мин", "35 мин"; nothing under a minute. */
export function spent(s: number) {
  const m = Math.round(s / 60);
  if (m < 1) return '';
  const h = Math.floor(m / 60);
  return h ? `${h} цаг${m % 60 ? ` ${m % 60} мин` : ''}` : `${m} мин`;
}
