// Duels («Тулаан»): a student challenges a classmate to one of the games, both get the same problems (seeded by the
// duel), each plays once, and the higher score wins.
//   duels/{did} = {a, b, g, at, no?: {by, at}, p?: {uid: {at, s, end?}}}
//                        a challenged b to game g at `at`. Each player's go: `at` as it starts (set once, the 3-2-1
//                        included), `s` the score as it grows (others see it live; never down), `end` as the time runs
//                        out. A go lasts 5 minutes at most: after that nothing more is taken and its last score counts.
//                        b may play within a day of the challenge; `no` is b turning it down, or a calling it off,
//                        before b has started (a only before playing too). Only a, b and the teacher read it.
//   duelsOf/{uid}/{did} = at   each player's list of their duels, set with the duel (by a). They may take one off.
//   duelLast/{uid} = at   the last challenge: one each 30 seconds at most (so a classmate isn't flooded).
import {onValue, ref, serverTimestamp, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {auth, db} from './firebase';
import {gameOf, type GameId} from './games';
import {useLive, useSignIns} from './live';
import {seeded, seedOf, type Rng} from './rand';
import {serverNow} from './time';

/** A go at a duel: from its start (the 3-2-1 included) to the end of the game's clock, with time to spare. */
export const DUEL_PLAY = 300_000;
/** The challenged one's time to play. */
export const DUEL_OPEN = 86_400_000;
/** A player still on the page this long after their go sees how the duel ended (no note for it). */
const SAW = 60_000;
/** Between two challenges by the same student. */
export const DUEL_GAP = 30_000;

export interface Go {
  at: number;
  s: number;
  end?: number;
}

export interface Duel {
  id: string;
  a: string;
  b: string;
  g: GameId;
  at: number;
  no?: {by: string; at: number};
  p: Record<string, Go>;
}

function parseDuel(id: string, v: unknown): Duel | null {
  const x = v as Partial<Record<keyof Duel, unknown>> | null;
  const g = gameOf(typeof x?.g === 'string' ? x.g : undefined)?.id;
  if (!x || typeof x.a !== 'string' || typeof x.b !== 'string' || !g || typeof x.at !== 'number') return null;
  const no = x.no as {by?: unknown; at?: unknown} | undefined;
  const p: Record<string, Go> = {};
  for (const [uid, go] of Object.entries((x.p ?? {}) as Record<string, Partial<Go>>))
    if (typeof go?.at === 'number') p[uid] = {at: go.at, s: Number(go.s) || 0, ...(typeof go.end === 'number' ? {end: go.end} : {})};
  return {id, a: x.a, b: x.b, g, at: x.at, ...(no && typeof no.by === 'string' ? {no: {by: no.by, at: Number(no.at) || x.at}} : {}), p};
}

/** One duel, live (null while loading; false when it is gone or not theirs to see). */
export const useDuel = (did: string | undefined) => useLive(did && /^[A-Za-z0-9_-]{1,40}$/.test(did) ? `duels/${did}` : null, (v) => parseDuel(did!, v) ?? false);

/** The student's duels (ids), newest first (null while loading). */
export const useMyDuelIds = (uid: string | undefined) =>
  useLive(uid ? `duelsOf/${uid}` : null, (v) =>
    Object.entries((v ?? {}) as Record<string, unknown>)
      .flatMap(([id, at]) => (typeof at === 'number' ? [{id, at}] : []))
      .sort((x, y) => y.at - x.at),
  );

/** Several duels, live: those that can be read, in the order given (null until each has come). */
export function useDuels(ids: string[] | null): Duel[] | null {
  const key = `${useSignIns()}|${ids?.join(',') ?? ''}`;
  const [got, setGot] = useState<{key: string; v: Record<string, Duel | false>}>({key: '', v: {}});
  useEffect(() => {
    if (!ids) return;
    const offs = ids.map((id) =>
      onValue(
        ref(db, `duels/${id}`),
        (s) => setGot((g) => ({key, v: {...(g.key === key ? g.v : {}), [id]: parseDuel(id, s.val()) ?? false}})),
        () => setGot((g) => ({key, v: {...(g.key === key ? g.v : {}), [id]: false}})),
      ),
    );
    return () => offs.forEach((off) => off());
    // The ids are in `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!ids) return null;
  const v = got.key === key ? got.v : {};
  if (ids.some((id) => !(id in v))) return null;
  return ids.flatMap((id) => (v[id] ? [v[id] as Duel] : []));
}

/** The other player. */
export const rivalOf = (d: Duel, me: string) => (d.a === me ? d.b : d.a);

/** When a go is over: its end, or 5 minutes after it began (a game left half way). Undefined while it may still run. */
export function goEnd(go: Go | undefined, now: number) {
  if (!go) return undefined;
  if (go.end !== undefined) return go.end;
  return now > go.at + DUEL_PLAY ? go.at + DUEL_PLAY : undefined;
}

export type Outcome = 'win' | 'lose' | 'draw' | 'off';

export interface DuelState {
  /** May `me` start their go now? */
  canPlay: boolean;
  /** Is `me` the one challenged, not played yet, and may still? (An invitation.) */
  invited: boolean;
  /** Has `me` played (or begun)? */
  played: boolean;
  /** Over: how it went for `me`; undefined while it isn't. */
  outcome?: Outcome;
  /** Why it is off: turned down, called off, or nobody played in time. */
  off?: 'declined' | 'cancelled' | 'expired';
  /** When it was decided (for the notes): the last go's end, or when the time ran out. */
  decided?: number;
  /** Won (or lost) because the other didn't play. */
  forfeit?: boolean;
  /** Each one's score as it stands. */
  mine: number;
  theirs: number;
}

/** Where a duel stands for one of its players. */
export function duelState(d: Duel, me: string, now = serverNow()): DuelState {
  const rival = rivalOf(d, me);
  const my = d.p[me];
  const their = d.p[rival];
  const base = {played: !!my, mine: my?.s ?? 0, theirs: their?.s ?? 0};
  if (d.no) return {...base, canPlay: false, invited: false, outcome: 'off', off: d.no.by === d.b ? 'declined' : 'cancelled', decided: d.no.at};
  const open = now < d.at + DUEL_OPEN;
  const myEnd = goEnd(my, now);
  const theirEnd = goEnd(their, now);
  const canPlay = !my && open;
  const invited = canPlay && me === d.b;
  // Both played: the higher score.
  if (myEnd !== undefined && theirEnd !== undefined) {
    const outcome = base.mine > base.theirs ? 'win' : base.mine < base.theirs ? 'lose' : 'draw';
    return {...base, canPlay, invited, outcome, decided: Math.max(myEnd, theirEnd)};
  }
  // The time to start is over and no one is still playing: whoever played wins; if no one did, it's off.
  if (!open && (!my || myEnd !== undefined) && (!their || theirEnd !== undefined)) {
    const decided = Math.max(d.at + DUEL_OPEN, myEnd ?? 0, theirEnd ?? 0);
    if (!my && !their) return {...base, canPlay, invited, outcome: 'off', off: 'expired', decided};
    return {...base, canPlay, invited, outcome: my ? 'win' : 'lose', forfeit: true, decided};
  }
  return {...base, canPlay, invited};
}

/** The same problems for both players: the duel's own seed, problem by problem. */
export const duelRng = (d: Duel) => (i: number): Rng => seeded(seedOf('duel', d.id, d.g, i));

const key = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[b % 62]).join('');

/** A challenge to a classmate (the rules check they are in the same class and the games are on). Resolves its id. */
export async function challenge(b: string, g: GameId) {
  const a = auth.currentUser?.uid;
  if (!a) throw new Error('Нэвтэрнэ үү');
  const did = key();
  await update(ref(db), {
    [`duels/${did}`]: {a, b, g, at: serverTimestamp()},
    [`duelsOf/${a}/${did}`]: serverTimestamp(),
    [`duelsOf/${b}/${did}`]: serverTimestamp(),
    [`duelLast/${a}`]: serverTimestamp(),
  });
  return did;
}

/** The player's go begins (the rules let it once). Resolves false when it was refused. */
export async function startGo(did: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  return update(ref(db, `duels/${did}/p/${uid}`), {at: serverTimestamp(), s: 0}).then(
    () => true,
    () => false,
  );
}

/** The score so far, for the other player to watch (a lost write is made up by the next, or the last). */
export function liveScore(did: string, s: number) {
  const uid = auth.currentUser?.uid;
  if (uid) update(ref(db, `duels/${did}/p/${uid}`), {s}).catch(() => {});
}

/** The go is over: its last score and its end. */
export async function endGo(did: string, s: number) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await update(ref(db, `duels/${did}/p/${uid}`), {s, end: serverTimestamp()});
}

/** Turned down (by the one challenged) or called off (by the challenger), before it is played. */
export async function refuse(did: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await update(ref(db, `duels/${did}`), {no: {by: uid, at: serverTimestamp()}});
}

/** Off the student's own list (the duel itself stays for the other). */
export async function forget(did: string) {
  const uid = auth.currentUser?.uid;
  if (uid) await update(ref(db), {[`duelsOf/${uid}/${did}`]: null});
}

/**
 * What a duel puts on a player's notes (lib/notifications, scripts/push.mjs the same): the invitation, while it may be
 * played; then how it went, unless they saw it end on the page; to the challenger, a no.
 */
export function duelNotes(d: Duel, me: string, name: (uid: string) => string, now = serverNow()) {
  const st = duelState(d, me, now);
  const rival = rivalOf(d, me);
  const title = gameOf(d.g)?.title ?? d.g;
  const href = `/games/duel/${d.id}`;
  if (st.invited) return [{id: `du:${d.id}`, at: d.at, text: `${name(d.a)} таныг тулаанд урилаа: ${title}`, href}];
  if (!st.outcome || st.decided === undefined) return [];
  if (st.outcome === 'off') return st.off === 'declined' && me === d.a ? [{id: `dr:${d.id}`, at: st.decided, text: `${name(d.b)} тулаанаас татгалзлаа: ${title}`, href}] : [];
  // Not to the one who saw it end: the last to finish, or within a minute of the other (the result came up on the page).
  const mine = goEnd(d.p[me], now);
  if (!st.forfeit && mine !== undefined && mine + SAW >= st.decided) return [];
  const score = `Та ${st.mine}, ${name(rival)} ${st.theirs}`;
  const text = st.forfeit
    ? st.outcome === 'win'
      ? `${name(rival)} тоглоогүй тул тулаанд яллаа: ${title}`
      : `Тоглоогүй тул тулаанд ялагдлаа: ${title}`
    : st.outcome === 'win'
      ? `Тулаанд яллаа! ${score}`
      : st.outcome === 'lose'
        ? `Тулаанд ялагдлаа. ${score}`
        : `Тулаан тэнцлээ. ${score}`;
  return [{id: `dr:${d.id}`, at: st.decided, text, href}];
}

/** Wins, losses and draws among duels that are over. */
export function tally(duels: Duel[], me: string, now = serverNow()) {
  const t = {win: 0, lose: 0, draw: 0};
  for (const d of duels) {
    const o = duelState(d, me, now).outcome;
    if (o && o !== 'off') t[o]++;
  }
  return t;
}

/**
 * A deleted student's duels: the duels themselves, the other player's line for each, and their own list (as read by
 * the teacher before the deletion).
 */
export function duelPathsOf(uid: string, mine: Record<string, unknown> | null, duels: Record<string, {a?: string; b?: string} | null> | null) {
  const ops: Record<string, null> = {[`duelsOf/${uid}`]: null, [`duelLast/${uid}`]: null};
  for (const did of Object.keys(mine ?? {})) {
    const d = duels?.[did];
    ops[`duels/${did}`] = null;
    const other = d?.a === uid ? d?.b : d?.a;
    if (typeof other === 'string') ops[`duelsOf/${other}/${did}`] = null;
  }
  return ops;
}
