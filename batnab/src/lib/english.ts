// «Англи хэл» (/english): English words with their Mongolian meaning, kept in notes, and quizzes from them.
//   englishMine/{uid}/{sid} = {title, at, words/{wid}: {en, mn, ex?, at}}: a user's own note (they read and write it,
//                             the teacher reads it)
//   englishSets/{sid} = the same, the teacher's, with published? (true) and order: students read the published ones
//   englishLearn/{uid}/{sid}/{wid} = {b, d, r, w}: how well the user knows a word (lib/englishQuiz Seen)
//   englishDays/{uid}/{day} = how many answers that day (lib/englishQuiz today()): the streak
import {equalTo, increment, limitToLast, onValue, orderByChild, orderByKey, push, query, ref, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {db} from './firebase';
import {MAX_EN, MAX_EX, MAX_MN, MAX_TITLE, type Parsed, type Seen, type Word} from './englishQuiz';
import {useLive, useSignIns} from './live';

export interface WordSet {
  id: string;
  title: string;
  at: number;
  words: Word[];
  /** A user's own note (else the teacher's, for the class). */
  mine: boolean;
  published: boolean;
  order: number;
}
/** Where a note is kept: a user's own, or the teacher's for the class. */
export type Owner = {mine: true; uid: string} | {mine: false};
const base = (o: Owner) => (o.mine ? `englishMine/${o.uid}` : 'englishSets');
export const ownerOf = (s: WordSet, uid: string): Owner => (s.mine ? {mine: true, uid} : {mine: false});

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const parseWords = (v: unknown): Word[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, w]) => (w && typeof w.en === 'string' && typeof w.mn === 'string' ? [{id, en: w.en, mn: w.mn, ...(typeof w.ex === 'string' && w.ex ? {ex: w.ex} : {}), at: num(w.at)}] : []))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

const parseSets = (mine: boolean) => (v: unknown): WordSet[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, s]) =>
      s && typeof s.title === 'string' ? [{id, title: s.title, at: num(s.at), words: parseWords(s.words), mine, published: s.published === true, order: num(s.order) || num(s.at)}] : [],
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
    for (const [sid, ws] of Object.entries((v ?? {}) as Record<string, Record<string, Record<string, unknown>> | null>))
      for (const [wid, s] of Object.entries(ws ?? {}))
        if (s && typeof s.b === 'number' && typeof s.d === 'number') (out[sid] ??= {})[wid] = {b: s.b, d: s.d, r: num(s.r), w: num(s.w)};
    return out;
  });

/** Answers each day, the last 60 days with any: day → count. */
export function useDays(uid: string | null | undefined) {
  const key = `${useSignIns()}|${uid}`;
  const [state, setState] = useState<{key: string; days: Record<number, number>} | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onValue(
      query(ref(db, `englishDays/${uid}`), orderByKey(), limitToLast(60)),
      (s) => setState({key, days: Object.fromEntries(Object.entries((s.val() ?? {}) as Record<string, unknown>).map(([d, n]) => [Number(d), num(n)]))}),
      () => setState({key, days: {}}),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return uid && state?.key === key ? state.days : null;
}

const clean = (w: Parsed) => ({en: w.en.trim().slice(0, MAX_EN), mn: w.mn.trim().slice(0, MAX_MN), ...(w.ex?.trim() ? {ex: w.ex.trim().slice(0, MAX_EX)} : {})});

export async function addSet(o: Owner, title: string, order = 0) {
  const id = push(ref(db, base(o))).key!;
  await set(ref(db, `${base(o)}/${id}`), {title: title.trim().slice(0, MAX_TITLE) || 'Нэргүй тэмдэглэл', at: serverTimestamp(), ...(o.mine ? {} : {order: order || Date.now()})});
  return id;
}
export const renameSet = (o: Owner, sid: string, title: string) => set(ref(db, `${base(o)}/${sid}/title`), title.trim().slice(0, MAX_TITLE) || 'Нэргүй тэмдэглэл');
export const publishSet = (sid: string, on: boolean) => set(ref(db, `englishSets/${sid}/published`), on ? true : null);
/** A note gone, with (for one's own) how well its words were known. */
export const deleteSet = (o: Owner, sid: string) => update(ref(db), {[`${base(o)}/${sid}`]: null, ...(o.mine ? {[`englishLearn/${o.uid}/${sid}`]: null} : {})});

/** Words added to a note, in one write (in the order given). */
export function addWords(o: Owner, sid: string, words: Parsed[]) {
  const ops: Record<string, unknown> = {};
  const now = Date.now();
  words.forEach((w, i) => {
    const id = push(ref(db, `${base(o)}/${sid}/words`)).key!;
    ops[`${base(o)}/${sid}/words/${id}`] = {...clean(w), at: now + i};
  });
  return update(ref(db), ops);
}
export const saveWord = (o: Owner, sid: string, w: Word, c: Parsed) => set(ref(db, `${base(o)}/${sid}/words/${w.id}`), {...clean(c), at: w.at});
export const deleteWord = (o: Owner, sid: string, wid: string) =>
  update(ref(db), {[`${base(o)}/${sid}/words/${wid}`]: null, ...(o.mine ? {[`englishLearn/${o.uid}/${sid}/${wid}`]: null} : {})});

/** An answer: how well the word is now known, and one more answer today. */
export const record = (uid: string, sid: string, wid: string, s: Seen, day: number) =>
  update(ref(db), {[`englishLearn/${uid}/${sid}/${wid}`]: s, [`englishDays/${uid}/${day}`]: increment(1)});
