// «C++» (/code): programming problems the teacher sets, with tests a student's program is judged on (in the
// student's browser, lib/cpp), and the students' sent programs.
//   codeProblems/{pid} = {title, text (the statement, $math$ allowed), at, published? (true), ms? (time limit, 1000 if
//                         not set), order? (place in the list)}: students read the published ones
//   codeTests/{pid}/{tid} = {in, out, sample? (true: shown in the statement), at}: students read a published problem's
//                           (their browser judges the program with them)
//   codeSubs/{uid}/{pid} = {code, at, passed, total, best (most tests ever passed), solved? (true once all passed)}:
//                          a student's last program for a problem; the teacher reads them all
import {equalTo, onValue, orderByChild, push, query, ref, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {db} from './firebase';
import {useLive, useSignIns} from './live';

export interface CodeProblem {
  id: string;
  title: string;
  text: string;
  at: number;
  published: boolean;
  /** Time limit (ms). */
  ms: number;
  order: number;
}
export interface CodeTest {
  id: string;
  in: string;
  out: string;
  sample: boolean;
  at: number;
}
export interface CodeSub {
  code: string;
  at: number;
  passed: number;
  total: number;
  best: number;
  solved: boolean;
}

export const MAX_TITLE = 120;
export const MAX_TEXT = 8000;
export const MAX_IO = 10000;
export const MAX_CODE = 20000;
export const MAX_TESTS = 30;
export const LIMITS = [1000, 2000, 3000, 5000];

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const parseProblems = (v: unknown): CodeProblem[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, p]) =>
      p && typeof p.title === 'string' ? [{id, title: p.title, text: str(p.text), at: num(p.at), published: p.published === true, ms: LIMITS.includes(num(p.ms)) ? num(p.ms) : 1000, order: num(p.order) || num(p.at)}] : [],
    )
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));

const parseTests = (v: unknown): CodeTest[] =>
  Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, t]) => (t && typeof t.in === 'string' && typeof t.out === 'string' ? [{id, in: t.in, out: t.out, sample: t.sample === true, at: num(t.at)}] : []))
    // Samples first (as shown in the statement), then as added.
    .sort((a, b) => Number(b.sample) - Number(a.sample) || a.at - b.at || (a.id < b.id ? -1 : 1));

const parseSub = (x: Record<string, unknown> | null | undefined): CodeSub | null =>
  x && typeof x.code === 'string'
    ? {code: x.code, at: num(x.at), passed: num(x.passed), total: num(x.total), best: Math.max(num(x.best), num(x.passed)), solved: x.solved === true}
    : null;

// ---- the teacher's

/** Every problem (the teacher's). */
export const useCodeProblems = (on = true) => useLive(on ? 'codeProblems' : null, parseProblems);
/** A problem's tests (samples first). */
export const useCodeTests = (pid: string | null) => useLive(pid ? `codeTests/${pid}` : null, parseTests);
/** Every student's programs: student → problem → their last one. */
export const useAllCodeSubs = (on = true) =>
  useLive(on ? 'codeSubs' : null, (v) =>
    Object.fromEntries(
      Object.entries((v ?? {}) as Record<string, Record<string, Record<string, unknown>> | null>).map(([uid, ps]) => [
        uid,
        Object.fromEntries(Object.entries(ps ?? {}).flatMap(([pid, x]) => (parseSub(x) ? [[pid, parseSub(x)!]] : []))),
      ]),
    ) as Record<string, Record<string, CodeSub>>,
  );

export async function addCodeProblem(title: string, order: number) {
  const id = push(ref(db, 'codeProblems')).key!;
  await set(ref(db, `codeProblems/${id}`), {title: title.trim().slice(0, MAX_TITLE), text: '', at: serverTimestamp(), ms: 1000, order});
  return id;
}

export const saveCodeProblem = (p: Pick<CodeProblem, 'id'>, c: Partial<Pick<CodeProblem, 'title' | 'text' | 'ms'>>) =>
  update(ref(db, `codeProblems/${p.id}`), {
    ...(c.title !== undefined ? {title: c.title.trim().slice(0, MAX_TITLE) || 'Нэргүй бодлого'} : {}),
    ...(c.text !== undefined ? {text: c.text.slice(0, MAX_TEXT)} : {}),
    ...(c.ms !== undefined ? {ms: c.ms} : {}),
  });

export const publishCodeProblem = (p: CodeProblem, on: boolean) => set(ref(db, `codeProblems/${p.id}/published`), on ? true : null);

/** A problem moved one place up or down (the two trade places in the list). */
export function moveCodeProblem(list: CodeProblem[], i: number, by: -1 | 1) {
  const a = list[i];
  const b = list[i + by];
  if (!a || !b) return Promise.resolve();
  const [oa, ob] = a.order === b.order ? [b.order + by, a.order] : [b.order, a.order];
  return update(ref(db), {[`codeProblems/${a.id}/order`]: oa, [`codeProblems/${b.id}/order`]: ob});
}

/** A problem with its tests and every student's program for it, in one write. */
export function deleteCodeProblem(p: CodeProblem, subs: Record<string, Record<string, CodeSub>>) {
  const ops: Record<string, null> = {[`codeProblems/${p.id}`]: null, [`codeTests/${p.id}`]: null};
  for (const [uid, ps] of Object.entries(subs)) if (ps[p.id]) ops[`codeSubs/${uid}/${p.id}`] = null;
  return update(ref(db), ops);
}

export async function addCodeTest(pid: string, t: Pick<CodeTest, 'in' | 'out' | 'sample'>) {
  const id = push(ref(db, `codeTests/${pid}`)).key!;
  await set(ref(db, `codeTests/${pid}/${id}`), {in: t.in.slice(0, MAX_IO), out: t.out.slice(0, MAX_IO), sample: t.sample ? true : null, at: serverTimestamp()});
  return id;
}
export const saveCodeTest = (pid: string, t: Pick<CodeTest, 'id'> & Partial<Pick<CodeTest, 'in' | 'out' | 'sample'>>) =>
  update(ref(db, `codeTests/${pid}/${t.id}`), {
    ...(t.in !== undefined ? {in: t.in.slice(0, MAX_IO)} : {}),
    ...(t.out !== undefined ? {out: t.out.slice(0, MAX_IO)} : {}),
    ...(t.sample !== undefined ? {sample: t.sample ? true : null} : {}),
  });
export const deleteCodeTest = (pid: string, tid: string) => set(ref(db, `codeTests/${pid}/${tid}`), null);

// ---- the students'

/** The published problems (all a student may read of them). */
export function usePublishedCodeProblems(on = true) {
  const key = `${useSignIns()}|${on}`;
  const [state, setState] = useState<{key: string; list: CodeProblem[]} | null>(null);
  useEffect(() => {
    if (!on) return;
    return onValue(
      query(ref(db, 'codeProblems'), orderByChild('published'), equalTo(true)),
      (s) => setState({key, list: parseProblems(s.val())}),
      () => setState({key, list: []}),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return on && state?.key === key ? state.list : null;
}

/** A student's programs: problem → their last one. */
export const useMyCodeSubs = (uid: string | null | undefined) =>
  useLive(uid ? `codeSubs/${uid}` : null, (v) =>
    Object.fromEntries(Object.entries((v ?? {}) as Record<string, Record<string, unknown>>).flatMap(([pid, x]) => (parseSub(x) ? [[pid, parseSub(x)!]] : []))) as Record<string, CodeSub>,
  );

/** A program sent and judged: kept as the student's last for the problem (the most ever passed, and solved, kept). */
export const sendCode = (uid: string, pid: string, code: string, passed: number, total: number, before: CodeSub | undefined) =>
  set(ref(db, `codeSubs/${uid}/${pid}`), {
    code: code.slice(0, MAX_CODE),
    at: serverTimestamp(),
    passed,
    total,
    best: Math.max(passed, before?.best ?? 0),
    solved: passed === total || before?.solved ? true : null,
  });
