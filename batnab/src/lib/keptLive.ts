// A big part of the database that changes seldom (the topics), kept on the student's device: instead of the whole of it on
// every visit, only its signatures are listened to ({id: signature}, a few bytes each), and a record is downloaded when its
// signature isn't the one kept here. The teacher's page writes the signatures (keepSigs) whenever the records change, so
// whatever wrote them, they are right again once the teacher has the site open. Without signatures: the whole, live.
import {get, onValue, ref, update} from 'firebase/database';
import {db} from './firebase';
import {kv} from './kv';
import {onSignInChange} from './live';

/** A copy is downloaded again after this long all the same. */
const LONG = 7 * 86_400_000;

/** A short signature of a value (two teachers' pages must agree on it: never changed on its own, only with the path's name). */
export function sigOf(v: unknown) {
  const s = JSON.stringify(v);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Shared by every component that reads it, as lib/live's sharedLive: null while loading, `refused` when it may not be read. */
export function keptLive<T>(path: string, sigs: string, parse: (v: unknown) => T, refused: T) {
  const box = kv<{sig: string; at: number; v: unknown}>(path);
  let have: Awaited<ReturnType<typeof box.all>> | null = null;
  let value: T | null = null;
  // What is kept here, shown until the database has answered (for showing only: it may be out of date).
  let early: T | null = null;
  let visit = 0;
  let turn = 0;
  let whole = false;
  let came = false;
  let stops: (() => void)[] = [];
  const listeners = new Set<() => void>();
  const say = (v: T | null) => {
    value = v;
    listeners.forEach((l) => l());
  };
  const all = () => {
    if (whole) return;
    whole = true;
    const arrived = (v: T) => ((came = true), say(v));
    stops.push(onValue(ref(db, path), (s) => arrived(parse(s.val())), () => arrived(refused)));
  };
  const take = async (now: Record<string, string> | null) => {
    // (Once the whole is being read, it stays so for the visit: it is there already, and live.)
    if (whole) return;
    if (!now) return all();
    const mine = ++turn;
    have ??= await box.all().catch(() => new Map());
    const kept = have;
    const old = Date.now() - LONG;
    const need = Object.keys(now).filter((id) => kept.get(id)?.sig !== now[id] || kept.get(id)!.at < old);
    const got = await Promise.all(need.map(async (id) => [id, (await get(ref(db, `${path}/${id}`))).val()] as const));
    for (const [id, v] of got) {
      const x = {sig: now[id], at: Date.now(), v};
      kept.set(id, x);
      void box.put(id, x).catch(() => {});
    }
    if (mine !== turn || whole) return;
    for (const id of [...kept.keys()])
      if (!(id in now)) {
        kept.delete(id);
        void box.drop(id).catch(() => {});
      }
    say(parse(Object.fromEntries(Object.keys(now).map((id) => [id, kept.get(id)?.v]))));
  };
  const listen = () => {
    stops.forEach((f) => f());
    turn++;
    whole = false;
    came = false;
    early = null;
    stops = [onValue(ref(db, sigs), (s) => void take(s.val()).catch(all), () => say(refused))];
    const mine = ++visit;
    box.all().then(
      (rows) => {
        if (mine !== visit || value !== null || !rows.size) return;
        early = parse(Object.fromEntries([...rows].map(([id, x]) => [id, x.v])));
        listeners.forEach((l) => l());
      },
      () => {},
    );
  };
  let on = false;
  const subscribe = (l: () => void) => {
    if (!on) {
      on = true;
      listen();
      onSignInChange(() => {
        early = null;
        say(null);
        listen();
      });
    }
    listeners.add(l);
    return () => listeners.delete(l);
  };
  /** The whole of it read live from now on (a page that edits it), whatever is kept here. */
  const readWhole = () => {
    if (on) all();
  };
  return {subscribe, get: () => value, getSeen: () => value ?? early, readWhole, getWhole: () => (came ? value : null)};
}

/** The teacher's page: the signatures kept as the records are, from now until it is stopped. */
export function keepSigs(path: string, sigs: string) {
  let want: Record<string, string> | null = null;
  let have: Record<string, string> | null = null;
  const fix = () => {
    if (!want || !have) return;
    const ops: Record<string, string | null> = {};
    for (const [id, sig] of Object.entries(want)) if (have[id] !== sig) ops[id] = sig;
    for (const id of Object.keys(have)) if (!(id in want)) ops[id] = null;
    if (Object.keys(ops).length) update(ref(db, sigs), ops).catch(() => {});
  };
  const stops = [
    onValue(
      ref(db, path),
      (s) => {
        want = Object.fromEntries(Object.entries((s.val() ?? {}) as Record<string, unknown>).map(([id, v]) => [id, sigOf(v)]));
        fix();
      },
      () => {},
    ),
    onValue(
      ref(db, sigs),
      (s) => {
        have = (s.val() ?? {}) as Record<string, string>;
        fix();
      },
      () => {},
    ),
  ];
  return () => stops.forEach((f) => f());
}
