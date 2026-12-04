// «Англи хэл» (/english): English words with their Mongolian meaning, kept in notes, and quizzes from them. Built for
// big word banks (thousands of words, years of use): a note's head is small and read always; its words are read only
// when they're needed (a quiz, the note itself, a search, a file) and kept on the device under the note's version
// (lib/englishCache), so they don't come down again until they change.
//   englishMine/{uid}/{sid} = {title, at, n (words in it), v (its words' version), archived?}: a user's own note (they
//                             read and write it, the teacher reads it); archived: off the list, still gone over
//   englishWords/{uid}/{sid}/{wid} = {en, mn, ex?, at}: its words
//   englishSets/{sid} = {title, at, n, v, published? (true), order}, englishSetWords/{sid}/{wid}: the teacher's for the
//                       class; students read the published ones
//   englishLearn/{uid}/{sid}/{wid} = "i,e,d,r,w,f": how well the user knows a word (lib/englishQuiz Seen, packSeen)
//   englishDays/{uid}/{day} = {n, ok, m?, s?, k?}: that day's answers, right ones, words memorized (the season's board,
//                             lib/englishBoard), and at its end the words started and learned (lib/englishQuiz DayLog,
//                             today()): the streak, the year's map, the growth chart
//   englishStats/{uid} = {name, cls?, words, started, learned, mastered, answers, right, day, streak, best, at,
//                         goal?, fresh?}: the user's totals (for the teacher's table) and their daily aims
import {equalTo, get, increment, onValue, orderByChild, push, query, ref, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {db} from './firebase';
import {keepNote, pruneNotes, readNote} from './englishCache';
import {FRESH, GOALS, levelOf, MAX_EN, MAX_EX, MAX_MN, MAX_TITLE, packSeen, tidy, tidyEx, unpackSeen, type DayLog, type Parsed, type PoolWord, type Seen, type Word} from './englishQuiz';
import {useLive, useSignIns} from './live';

export interface WordSet {
  id: string;
  title: string;
  at: number;
  /** How many words it has. */
  n: number;
  /** Its words' version: changes with every word added, changed or deleted. */
  v: string;
  /** A user's own note (else the teacher's, for the class). */
  mine: boolean;
  published: boolean;
  /** One's own note put away: not listed, still gone over. */
  archived: boolean;
  order: number;
}
/** Where a note is kept: a user's own, or the teacher's for the class. */
export type Owner = {mine: true; uid: string} | {mine: false};
const base = (o: Owner) => (o.mine ? `englishMine/${o.uid}` : 'englishSets');
const wordsBase = (o: Owner) => (o.mine ? `englishWords/${o.uid}` : 'englishSetWords');
export const ownerOf = (s: WordSet, uid: string): Owner => (s.mine ? {mine: true, uid} : {mine: false});

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** A new version for a note's words (only told apart, never ordered). */
const version = () => Math.random().toString(36).slice(2, 10);

/**
 * A word cleaned as read (lib/englishQuiz tidy): one saved with a copy's «- », «.» or invisible space shows and is
 * checked as the word itself, with nothing written over (kept on the device before this, too).
 */
const tidyWord = (w: Word): Word => {
  const ex = tidyEx(w.ex ?? '');
  return {id: w.id, en: tidy(w.en) || w.en.trim(), mn: tidy(w.mn) || w.mn.trim(), ...(ex ? {ex} : {}), at: w.at};
};
export const parseWords = (v: unknown): Word[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, w]) => (w && typeof w.en === 'string' && typeof w.mn === 'string' ? [tidyWord({id, en: w.en, mn: w.mn, ...(typeof w.ex === 'string' ? {ex: w.ex} : {}), at: num(w.at)})] : []))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

const parseSets = (mine: boolean) => (v: unknown): WordSet[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, s]) =>
      s && typeof s.title === 'string'
        ? [{id, title: s.title, at: num(s.at), n: Math.max(0, num(s.n)), v: str(s.v), mine, published: s.published === true, archived: s.archived === true, order: num(s.order) || num(s.at)}]
        : [],
    )
    .sort((a, b) => (mine ? b.at - a.at : a.order - b.order) || (a.id < b.id ? -1 : 1));

/** A user's own notes (newest first). */
export const useMySets = (uid: string | null | undefined) => useLive(uid ? `englishMine/${uid}` : null, parseSets(true));

/** The teacher's notes for the class: every one for the teacher, the published ones for a student. */
export function useClassSets(admin: boolean, on = true) {
  const key = `${useSignIns()}|${admin}|${on}`;
  const [state, setState] = useState<{key: string; list: WordSet[]} | null>(null);
  useEffect(() => {
    if (!on) return;
    const r = admin ? ref(db, 'englishSets') : query(ref(db, 'englishSets'), orderByChild('published'), equalTo(true));
    return onValue(
      r,
      (s) => setState({key, list: parseSets(false)(s.val())}),
      () => setState({key, list: []}),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return on && state?.key === key ? state.list : null;
}

/** How well the user knows each word: note → word → Seen. */
export const useLearn = (uid: string | null | undefined) =>
  useLive(uid ? `englishLearn/${uid}` : null, (v) => {
    const out: Record<string, Record<string, Seen>> = {};
    for (const [sid, ws] of Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>))
      for (const [wid, s] of Object.entries(ws ?? {}))
      {
        const x = unpackSeen(s);
        if (x) (out[sid] ??= {})[wid] = x;
      }
    return out;
  });

/** Every day with an answer: day → its log (a few dozen bytes a day: years of them are small). */
export const useDays = (uid: string | null | undefined) =>
  useLive(uid ? `englishDays/${uid}` : null, (v) => {
    const out: Record<number, DayLog> = {};
    for (const [d, x] of Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>))
      if (x && typeof x === 'object') out[Number(d)] = {n: num(x.n), ok: num(x.ok), ...(typeof x.m === 'number' ? {m: x.m} : {}), ...(typeof x.s === 'number' ? {s: x.s} : {}), ...(typeof x.k === 'number' ? {k: x.k} : {})};
    return out;
  });

export interface Stats {
  name: string;
  cls?: string;
  /** Words in the notes. */
  words: number;
  started: number;
  learned: number;
  mastered: number;
  answers: number;
  right: number;
  /** The last day with an answer. */
  day: number;
  streak: number;
  best: number;
  at: number;
  goal: number;
  fresh: number;
}
const parseStats = (v: unknown): Stats | null => {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x !== 'object') return null;
  return {
    name: str(x.name),
    ...(typeof x.cls === 'string' ? {cls: x.cls} : {}),
    words: num(x.words),
    started: num(x.started),
    learned: num(x.learned),
    mastered: num(x.mastered),
    answers: num(x.answers),
    right: num(x.right),
    day: num(x.day),
    streak: num(x.streak),
    best: num(x.best),
    at: num(x.at),
    goal: GOALS.includes(num(x.goal)) ? num(x.goal) : GOALS[0],
    fresh: FRESH.includes(num(x.fresh)) ? num(x.fresh) : FRESH[0],
  };
};
/** The user's own totals and daily aims: null while loading; `stats` null when none are saved yet. */
export const useStats = (uid: string | null | undefined) => useLive(uid ? `englishStats/${uid}` : null, (v) => ({stats: parseStats(v)}));
/** Every student's totals (the teacher's): uid → totals. */
export const useAllStats = (on: boolean) =>
  useLive(on ? 'englishStats' : null, (v) =>
    Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).flatMap(([uid, x]) => (parseStats(x) ? [[uid, parseStats(x)!]] : []))) as Record<string, Stats>,
  );

/** The totals as they now are (the aims left as they are), and today's started and learned, in one write. */
export function saveStats(uid: string, t: Omit<Stats, 'at' | 'goal' | 'fresh'>, day: number, logToday: boolean) {
  const ops: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(t)) ops[`englishStats/${uid}/${k}`] = v;
  // Out of every class now: no class shown for them.
  if (!t.cls) ops[`englishStats/${uid}/cls`] = null;
  ops[`englishStats/${uid}/at`] = serverTimestamp();
  if (logToday) {
    ops[`englishDays/${uid}/${day}/s`] = t.started;
    ops[`englishDays/${uid}/${day}/k`] = t.learned;
  }
  return update(ref(db), ops);
}
/** The daily aims: answers to give and new words to start (the name with them: a first save makes the record). */
export const saveAims = (uid: string, name: string, goal: number, fresh: number) => update(ref(db, `englishStats/${uid}`), {name: name.slice(0, 80), goal, fresh});

/** The records of how well words are known that belong to these notes (not to notes gone or hidden). */
export const seenIn = (sets: WordSet[], learn: Record<string, Record<string, Seen>>) => sets.flatMap((s) => Object.values(learn[s.id] ?? {}));

/** The totals from the notes' heads, how well their words are known, every day's answers (no words needed). */
export function totalsOf(sets: WordSet[], learn: Record<string, Record<string, Seen>>, days: Record<number, DayLog>) {
  let started = 0;
  let learned = 0;
  let mastered = 0;
  for (const s of seenIn(sets, learn)) {
    started++;
    const l = levelOf(s);
    if (l === 'learned' || l === 'mastered') learned++;
    if (l === 'mastered') mastered++;
  }
  let answers = 0;
  let right = 0;
  let last = 0;
  for (const [d, x] of Object.entries(days)) {
    answers += x.n;
    right += x.ok;
    if (x.n > 0) last = Math.max(last, Number(d));
  }
  return {words: sets.reduce((a, s) => a + s.n, 0), started, learned, mastered, answers, right, day: last};
}

// ---- a note's words: live for the note itself, else from the device when unchanged

/** A note's words, live (for the note's own page: what's added shows at once, offline too). */
export const useSetWords = (o: Owner, sid: string) => useLive(`${wordsBase(o)}/${sid}`, parseWords);

const memory = new Map<string, {v: string; words: Word[]}>();
const keyOf = (o: Owner, sid: string) => `${o.mine ? o.uid : 'class'}/${sid}`;

/**
 * A note's words: kept here (in memory, else on the device) while its version is the same, else read from the
 * database (and kept). Read while the version moved on, or with fewer words than its head says, isn't kept.
 */
export async function loadWords(o: Owner, s: WordSet): Promise<Word[]> {
  const key = keyOf(o, s.id);
  const m = memory.get(key);
  if (m && s.v && m.v === s.v) return m.words;
  const kept = s.v ? await readNote(key) : null;
  if (kept && kept.v === s.v) {
    const words = kept.words.map(tidyWord);
    memory.set(key, {v: kept.v, words});
    return words;
  }
  const words = parseWords((await get(ref(db, `${wordsBase(o)}/${s.id}`))).val());
  if (s.v && words.length === s.n) {
    memory.set(key, {v: s.v, words});
    keepNote(key, {v: s.v, words});
  }
  return words;
}

/** The words of several notes, together (each knowing its note). */
export async function loadPool(uid: string, sets: WordSet[]): Promise<PoolWord[]> {
  const lists = await Promise.all(sets.map((s) => loadWords(ownerOf(s, uid), s)));
  return sets.flatMap((s, k) => lists[k].map((w) => ({...w, set: s.id})));
}

/** Words kept on the device for notes no longer there let go. */
export const pruneKept = (uid: string, sets: WordSet[]) => {
  const keep = new Set(sets.map((s) => keyOf(ownerOf(s, uid), s.id)));
  return Promise.all([pruneNotes(`${uid}/`, keep), pruneNotes('class/', keep)]);
};

/**
 * How well words were known that are no longer in their note (the teacher took a word out of a class list): let go,
 * once the note's words have been read whole.
 */
export function dropGone(uid: string, sets: WordSet[], words: PoolWord[], learn: Record<string, Record<string, Seen>>) {
  const there = new Set(words.map((w) => `${w.set}/${w.id}`));
  const ops: Record<string, null> = {};
  for (const s of sets) {
    const have = words.filter((w) => w.set === s.id).length;
    if (have !== s.n) continue;
    for (const wid of Object.keys(learn[s.id] ?? {})) if (!there.has(`${s.id}/${wid}`)) ops[`englishLearn/${uid}/${s.id}/${wid}`] = null;
  }
  return Object.keys(ops).length ? update(ref(db), ops) : Promise.resolve();
}

/** A word as saved: what a copy leaves at its edges taken off (lib/englishQuiz tidy), within the lengths. */
const clean = (w: Parsed) => {
  const ex = tidyEx(w.ex ?? '');
  return {en: (tidy(w.en) || w.en.trim()).slice(0, MAX_EN), mn: (tidy(w.mn) || w.mn.trim()).slice(0, MAX_MN), ...(ex ? {ex: ex.slice(0, MAX_EX)} : {})};
};

/** A note made: its id at once (it shows here at once, offline too), `saved` once the server has it. */
export function addSet(o: Owner, title: string, order = 0) {
  const id = push(ref(db, base(o))).key!;
  const saved = set(ref(db, `${base(o)}/${id}`), {title: title.trim().slice(0, MAX_TITLE) || 'Нэргүй тэмдэглэл', at: serverTimestamp(), n: 0, v: version(), ...(o.mine ? {} : {order: order || Date.now()})});
  return {id, saved};
}
export const renameSet = (o: Owner, sid: string, title: string) => set(ref(db, `${base(o)}/${sid}/title`), title.trim().slice(0, MAX_TITLE) || 'Нэргүй тэмдэглэл');
export const publishSet = (sid: string, on: boolean) => set(ref(db, `englishSets/${sid}/published`), on ? true : null);
/** One's own note put away (or back): its words are still gone over. */
export const archiveSet = (uid: string, sid: string, on: boolean) => set(ref(db, `englishMine/${uid}/${sid}/archived`), on ? true : null);
/** A note gone, its words with it, and (for one's own) how well they were known. */
export const deleteSet = (o: Owner, sid: string) =>
  update(ref(db), {[`${base(o)}/${sid}`]: null, [`${wordsBase(o)}/${sid}`]: null, ...(o.mine ? {[`englishLearn/${o.uid}/${sid}`]: null} : {})});

/** Words added to a note, in one write (in the order given), its count and version with them. */
export function addWords(o: Owner, sid: string, words: Parsed[]) {
  const ops: Record<string, unknown> = {};
  const now = Date.now();
  words.forEach((w, i) => {
    const id = push(ref(db, `${wordsBase(o)}/${sid}`)).key!;
    ops[`${wordsBase(o)}/${sid}/${id}`] = {...clean(w), at: now + i};
  });
  ops[`${base(o)}/${sid}/n`] = increment(words.length);
  ops[`${base(o)}/${sid}/v`] = version();
  return update(ref(db), ops);
}
/**
 * Ready words (lib/wordPacks) as notes, one write each: to a user's own notes (`uid`: one's own, or a student's the
 * teacher gives them to), or the class lists (null; not published). A note of the same name already there is left as
 * it is. The first given is listed first. `step` hears how many are done; the number added comes back.
 */
export async function giveWords(uid: string | null, packs: {title: string; words: Parsed[]}[], step?: (k: number) => void) {
  const o: Owner = uid ? {mine: true, uid} : {mine: false};
  const heads = ((await get(ref(db, base(o)))).val() ?? {}) as Record<string, {title?: unknown} | null>;
  const there = new Set(Object.values(heads).map((s) => s?.title));
  const todo = packs.map((p) => ({...p, title: p.title.trim().slice(0, MAX_TITLE)})).filter((p) => !there.has(p.title));
  const now = Date.now();
  // One's own notes are listed newest first: added from the last.
  const run = o.mine ? [...todo].reverse() : todo;
  for (const [k, p] of run.entries()) {
    const id = push(ref(db, base(o))).key!;
    const ops: Record<string, unknown> = {[`${base(o)}/${id}`]: {title: p.title, at: serverTimestamp(), n: p.words.length, v: version(), ...(o.mine ? {} : {order: now + k})}};
    p.words.forEach((w, i) => (ops[`${wordsBase(o)}/${id}/${push(ref(db, `${wordsBase(o)}/${id}`)).key!}`] = {...clean(w), at: now + i}));
    await update(ref(db), ops);
    step?.(k + 1);
  }
  return todo.length;
}
export const saveWord = (o: Owner, sid: string, w: Word, c: Parsed) => update(ref(db), {[`${wordsBase(o)}/${sid}/${w.id}`]: {...clean(c), at: w.at}, [`${base(o)}/${sid}/v`]: version()});
export const deleteWord = (o: Owner, sid: string, wid: string) =>
  update(ref(db), {[`${wordsBase(o)}/${sid}/${wid}`]: null, [`${base(o)}/${sid}/n`]: increment(-1), [`${base(o)}/${sid}/v`]: version(), ...(o.mine ? {[`englishLearn/${o.uid}/${sid}/${wid}`]: null} : {})});
/** A note's count set right when its words, read whole, say otherwise (two devices adding at once, say). */
export const fixCount = (o: Owner, sid: string, n: number) => set(ref(db, `${base(o)}/${sid}/n`), n);

/**
 * An answer: how well the word is now known, and one more answer today (a right one, or not); one more word memorized
 * today when the answer took it there (`grew`: lib/englishBoard matured).
 */
export const record = (uid: string, sid: string, wid: string, s: Seen, day: number, right: boolean, grew = false) =>
  update(ref(db), {
    [`englishLearn/${uid}/${sid}/${wid}`]: packSeen(s),
    [`englishDays/${uid}/${day}/n`]: increment(1),
    [`englishDays/${uid}/${day}/ok`]: increment(right ? 1 : 0),
    ...(grew ? {[`englishDays/${uid}/${day}/m`]: increment(1)} : {}),
  });

/** A file saved on the device. */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** A note as a list that «Олноор нэмэх» reads back: «word - meaning | example». */
export const noteText = (words: Word[]) => words.map((w) => `${w.en} - ${w.mn}${w.ex ? ` | ${w.ex}` : ''}`).join('\n') + '\n';
const cell = (v: string | number) => {
  // A cell that would start like a formula is kept as text (a spreadsheet would run «=…»).
  const t = /^[=+@\t\r]|^-[\d(]/.test(String(v)) ? `'${v}` : String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
/** Every word with how well it's known, for a spreadsheet (Excel opens it with the Mongolian letters right). */
export function wordsCsv(sets: WordSet[], words: PoolWord[], learn: Record<string, Record<string, Seen>>, dateOf: (d: number) => string) {
  const LABEL = {new: 'Шинэ', learning: 'Сурч байна', learned: 'Сурсан', mastered: 'Цээжилсэн'};
  const title = new Map(sets.map((s) => [s.id, s.title]));
  const rows: (string | number)[][] = [['Тэмдэглэл', 'English', 'Монгол', 'Жишээ', 'Түвшин', 'Дараагийн давталт', 'Зөв', 'Алдсан']];
  for (const w of words) {
    const x = learn[w.set]?.[w.id];
    rows.push([title.get(w.set) ?? '', w.en, w.mn, w.ex ?? '', LABEL[levelOf(x)], x ? dateOf(x.d) : '', x?.r ?? 0, x?.w ?? 0]);
  }
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}
