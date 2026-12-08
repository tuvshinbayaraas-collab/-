// «Алхамт хичээл»: a short lesson that teaches by asking (Brilliant's way: a question first, then why). The teacher
// writes it as steps; a student goes through them one at a time, answers each, and sees why straight away (for a wrong
// choice: why that one is wrong), tries again, and goes on. A step can show a graph, or have the student move a graph
// with sliders until it fits. The answers are in the lesson itself: it is for learning, nothing is graded.
//   lessonList/{lid} = {title, note?, topic? (a topic to practise after), at, order?, n (steps), published? (true)}:
//                      students read the published ones
//   lessons/{lid}/steps/{0…} = Step (below): students read a published lesson's
//   lessonDone/{uid}/{lid} = {step (where they are), first (steps right at the first try), miss? ("2,5": the steps
//                      missed at the first try, from 0), done? (when first finished), at}: the student's own
import {equalTo, get, onValue, orderByChild, push, query, ref, remove, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import type {Curve} from '../games/graphs';
import {db} from './firebase';
import {useLive} from './live';

export type StepKind = 'read' | 'choice' | 'number' | 'slide';
export type GraphKind = 'line' | 'parabola' | 'abs';
export interface Shape {
  kind: GraphKind;
  a: number;
  h: number;
  k: number;
}
export interface Choice {
  t: string;
  ok?: boolean;
  /** Why this one is wrong (or, for the right one, nothing: the step's `why` says it). */
  why?: string;
}
export interface Step {
  kind: StepKind;
  /** What comes before the question: a sentence or two, a picture in words. */
  text?: string;
  /** A graph shown with the step. */
  fig?: Shape;
  ask?: string;
  choices?: Choice[];
  /** number: the answer ("3", "-2,5", "3/4"; or a short text, matched without spaces or case). */
  answer?: string;
  /** slide: the graph to move (from `start`) until it is `goal`, moving the parts in `vary` ("a", "hk", …). */
  start?: Shape;
  goal?: Shape;
  vary?: string;
  /** Why the answer is what it is: shown once it is answered. */
  why?: string;
}
export interface LessonInfo {
  id: string;
  title: string;
  note: string;
  topic: string;
  at: number;
  order: number;
  n: number;
  published: boolean;
}
export interface Done {
  step: number;
  first: number;
  miss: number[];
  done: number;
  at: number;
}

export const MAX_TITLE = 80;
export const MAX_NOTE = 300;
export const MAX_STEPS = 30;
export const MAX_TEXT = 3000;
export const MAX_ASK = 600;
export const MAX_WHY = 2000;
export const MAX_CHOICE = 300;
export const MAX_CHOICE_WHY = 1000;
export const MAX_CHOICES = 6;
export const MAX_ANSWER = 40;
const ID = /^[A-Za-z0-9_-]{1,40}$/;

/** What each part of a graph is called, and how far its slider goes. */
export const PARTS: Record<GraphKind, Partial<Record<'a' | 'h' | 'k', {name: string; min: number; max: number; step: number}>>> = {
  line: {a: {name: 'Налалт', min: -3, max: 3, step: 0.5}, h: {name: 'y тэнхлэгтэй огтлолцох цэг', min: -5, max: 5, step: 1}},
  parabola: {a: {name: 'Өргөн, чиглэл', min: -2, max: 2, step: 0.5}, h: {name: 'Баруун, зүүн', min: -5, max: 5, step: 1}, k: {name: 'Дээш, доош', min: -5, max: 5, step: 1}},
  abs: {a: {name: 'Өргөн, чиглэл', min: -2, max: 2, step: 0.5}, h: {name: 'Баруун, зүүн', min: -5, max: 5, step: 1}, k: {name: 'Дээш, доош', min: -5, max: 5, step: 1}},
};
export const GRAPH_NAMES: Record<GraphKind, string> = {line: 'Шулуун', parabola: 'Парабол', abs: 'Модуль'};
export const curveOf = (s: Shape): Curve => ({kind: s.kind, a: s.a, h: s.h, k: s.kind === 'line' ? 0 : s.k});
/** A shape's parts kept to their sliders (a never 0: a flat parabola is no parabola). */
export function fitShape(s: Shape): Shape {
  const out = {...s};
  for (const p of ['a', 'h', 'k'] as const) {
    const r = PARTS[s.kind][p];
    if (!r) {
      out[p] = 0;
      continue;
    }
    const v = Math.round(out[p] / r.step) * r.step;
    out[p] = Math.min(r.max, Math.max(r.min, Number.isFinite(v) ? v : 0));
  }
  if (out.kind !== 'line' && out.a === 0) out.a = 1;
  return out;
}
const dec = (n: number) => String(Math.abs(n)).replace('.', ',');
/** A shape's equation, as $math$ ("$y = 2(x - 1)^2 + 3$"). */
export function formula(s: Shape) {
  const lead = (a: number, body: string) => (a === 1 ? body : a === -1 ? `-${body}` : `${a < 0 ? '-' : ''}${dec(a)}${body}`);
  const plus = (b: number) => (b > 0 ? ` + ${dec(b)}` : b < 0 ? ` - ${dec(b)}` : '');
  const inner = (h: number) => (h === 0 ? 'x' : h > 0 ? `x - ${dec(h)}` : `x + ${dec(h)}`);
  if (s.kind === 'line') return s.a === 0 ? `$y = ${s.h < 0 ? '-' : ''}${dec(s.h)}$` : `$y = ${lead(s.a, 'x')}${plus(s.h)}$`;
  if (s.kind === 'parabola') return `$y = ${lead(s.a, s.h === 0 ? 'x^2' : `(${inner(s.h)})^2`)}${plus(s.k)}$`;
  return `$y = ${lead(s.a, `\\lvert ${inner(s.h)} \\rvert`)}${plus(s.k)}$`;
}
/** The parts of `have` that are not yet `want`'s (their names). */
export const offParts = (have: Shape, want: Shape, vary: string) =>
  (['a', 'h', 'k'] as const).filter((p) => vary.includes(p) && PARTS[have.kind][p] && Math.abs(have[p] - want[p]) > 1e-9).map((p) => PARTS[have.kind][p]!.name);
export const sameShape = (p: Shape, q: Shape) => p.kind === q.kind && Math.abs(p.a - q.a) < 1e-9 && Math.abs(p.h - q.h) < 1e-9 && (p.kind === 'line' || Math.abs(p.k - q.k) < 1e-9);

/** A number as typed ("-2,5", "3/4", "1 1/2" not: one number), or null. */
export function numberOf(s: string): number | null {
  const t = s.trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '.');
  const frac = t.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (frac) return +frac[2] ? +frac[1] / +frac[2] : null;
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? +t : null;
}
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '.');
/** Whether a typed answer is the step's: the same number, or the same text without spaces or case. */
export function isRight(typed: string, answer: string) {
  const a = numberOf(answer), b = numberOf(typed);
  if (a !== null) return b !== null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
  return plain(typed) === plain(answer) && plain(answer) !== '';
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.entries(v as object).sort(([a], [b]) => +a - +b).map(([, x]) => x) : []);
function shapeOf(v: unknown): Shape | undefined {
  const x = v as Record<string, unknown> | null;
  if (!x || (x.kind !== 'line' && x.kind !== 'parabola' && x.kind !== 'abs')) return undefined;
  return fitShape({kind: x.kind, a: num(x.a), h: num(x.h), k: num(x.k)});
}

export function parseStep(v: unknown): Step | null {
  const x = v as Record<string, unknown> | null;
  if (!x || (x.kind !== 'read' && x.kind !== 'choice' && x.kind !== 'number' && x.kind !== 'slide')) return null;
  const s: Step = {kind: x.kind};
  if (str(x.text, MAX_TEXT)) s.text = str(x.text, MAX_TEXT);
  if (str(x.ask, MAX_ASK)) s.ask = str(x.ask, MAX_ASK);
  if (str(x.why, MAX_WHY)) s.why = str(x.why, MAX_WHY);
  const fig = shapeOf(x.fig);
  if (fig) s.fig = fig;
  if (x.kind === 'choice') {
    s.choices = asList(x.choices)
      .slice(0, MAX_CHOICES)
      .flatMap((c) => {
        const o = c as Record<string, unknown> | null;
        if (!o || !str(o.t, MAX_CHOICE)) return [];
        return [{t: str(o.t, MAX_CHOICE), ...(o.ok === true ? {ok: true} : {}), ...(str(o.why, MAX_CHOICE_WHY) ? {why: str(o.why, MAX_CHOICE_WHY)} : {})}];
      });
  }
  if (x.kind === 'number') s.answer = str(x.answer, MAX_ANSWER);
  if (x.kind === 'slide') {
    s.start = shapeOf(x.start);
    s.goal = shapeOf(x.goal);
    s.vary = typeof x.vary === 'string' ? x.vary.replace(/[^ahk]/g, '') : '';
  }
  return s;
}

/** Whether a student can do the step: a question with an answer they can give (a reading step always). */
export function stepReady(s: Step): string | null {
  if (s.kind === 'read') return s.text?.trim() ? null : 'Бичвэр хоосон байна.';
  // A graph to move says what to do by itself (the player's line under the sliders); a question needs its question.
  if (!s.ask?.trim() && s.kind !== 'slide') return 'Асуулт бичээгүй байна.';
  if (s.kind === 'choice') {
    const c = s.choices ?? [];
    if (c.length < 2) return 'Дор хаяж хоёр сонголт хэрэгтэй.';
    if (c.filter((x) => x.ok).length !== 1) return 'Нэг зөв сонголт тэмдэглээрэй.';
  }
  if (s.kind === 'number' && !s.answer?.trim()) return 'Зөв хариултыг бичээгүй байна.';
  if (s.kind === 'slide') {
    if (!s.start || !s.goal || s.start.kind !== s.goal.kind) return 'Графикийн эхлэл, зорилгыг тохируулаагүй байна.';
    if (!s.vary) return 'Сурагч аль хэсгийг хөдөлгөхийг сонгоорой.';
    if (sameShape(s.start, s.goal)) return 'Эхлэл зорилготойгоо ижил байна.';
    const fixed = (['a', 'h', 'k'] as const).filter((p) => PARTS[s.start!.kind][p] && !s.vary!.includes(p));
    if (fixed.some((p) => Math.abs(s.start![p] - s.goal![p]) > 1e-9)) return 'Сурагчийн хөдөлгөхгүй хэсэг эхлэл, зорилго хоёрт ижил байх ёстой.';
  }
  return null;
}

const parseInfo = (id: string, v: unknown): LessonInfo | null => {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x.title !== 'string') return null;
  return {id, title: x.title, note: str(x.note, MAX_NOTE), topic: typeof x.topic === 'string' && ID.test(x.topic) ? x.topic : '', at: num(x.at), order: typeof x.order === 'number' ? x.order : num(x.at), n: num(x.n), published: x.published === true};
};
const parseList = (v: unknown) =>
  Object.entries((v ?? {}) as Record<string, unknown>)
    .flatMap(([id, x]) => parseInfo(id, x) ?? [])
    .sort((a, b) => a.order - b.order || a.at - b.at || (a.id < b.id ? -1 : 1));
const parseSteps = (v: unknown) => asList((v as Record<string, unknown> | null)?.steps).flatMap((s) => parseStep(s) ?? []);
function parseDone(v: unknown): Done | null {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x.step !== 'number') return null;
  const miss = typeof x.miss === 'string' && x.miss ? x.miss.split(',').map(Number).filter((n) => Number.isInteger(n)) : [];
  return {step: x.step, first: num(x.first), miss, done: num(x.done), at: num(x.at)};
}

/** Every lesson (the teacher's). */
export const useLessonList = (on = true) => useLive(on ? 'lessonList' : null, parseList);

/** The lessons open to students. */
export function usePublishedLessons(on = true) {
  const [state, setState] = useState<LessonInfo[] | null>(null);
  useEffect(() => {
    if (!on) return;
    return onValue(
      query(ref(db, 'lessonList'), orderByChild('published'), equalTo(true)),
      (s) => setState(parseList(s.val())),
      () => setState([]),
    );
  }, [on]);
  return state;
}

/** A lesson's steps (null while loading; [] when there are none or it may not be read). */
export const useLessonSteps = (lid: string | null) => useLive(lid ? `lessons/${lid}` : null, parseSteps);

/** Where a student is in each lesson: lesson id → Done. */
export const useMyLessons = (uid: string | null) =>
  useLive(uid ? `lessonDone/${uid}` : null, (v) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).flatMap(([lid, x]) => (parseDone(x) ? [[lid, parseDone(x)!]] : []))) as Record<string, Done>);

/** Everyone's (the teacher's): uid → lesson id → Done. */
export const useAllLessonDone = (on = true) =>
  useLive(on ? 'lessonDone' : null, (v) =>
    Object.fromEntries(Object.entries((v ?? {}) as Record<string, Record<string, unknown>>).map(([uid, ls]) => [uid, Object.fromEntries(Object.entries(ls ?? {}).flatMap(([lid, x]) => (parseDone(x) ? [[lid, parseDone(x)!]] : [])))])) as Record<string, Record<string, Done>>,
  );

// ---- the student's

/**
 * Saves where the student is: `step` steps done, how many at the first try, which missed at the first try. Only the
 * first time through counts; going through again only moves `step` (and keeps the first results).
 */
export function saveDone(uid: string, lid: string, prev: Done | undefined, step: number, first: number, miss: number[], finished: boolean) {
  const again = !!prev?.done;
  const row: Record<string, unknown> = {step, at: serverTimestamp()};
  if (again) Object.assign(row, {first: prev!.first, miss: prev!.miss.join(','), done: prev!.done});
  else Object.assign(row, {first, miss: miss.join(','), ...(finished ? {done: serverTimestamp()} : {})});
  if (!row.miss) delete row.miss;
  return set(ref(db, `lessonDone/${uid}/${lid}`), row);
}

// ---- the teacher's

export async function addLesson(title: string) {
  const id = push(ref(db, 'lessonList')).key!;
  await set(ref(db, `lessonList/${id}`), {title: title.trim().slice(0, MAX_TITLE), at: serverTimestamp(), order: Date.now(), n: 0});
  return id;
}

/** Writes a step as the database keeps it (nothing empty). */
export function stepRow(s: Step): Record<string, unknown> {
  const row: Record<string, unknown> = {kind: s.kind};
  if (s.text?.trim()) row.text = s.text.trim().slice(0, MAX_TEXT);
  if (s.ask?.trim() && s.kind !== 'read') row.ask = s.ask.trim().slice(0, MAX_ASK);
  if (s.why?.trim() && s.kind !== 'read') row.why = s.why.trim().slice(0, MAX_WHY);
  if (s.fig && s.kind !== 'slide') row.fig = fitShape(s.fig);
  if (s.kind === 'choice')
    row.choices = (s.choices ?? [])
      .filter((c) => c.t.trim())
      .slice(0, MAX_CHOICES)
      .map((c) => ({t: c.t.trim().slice(0, MAX_CHOICE), ...(c.ok ? {ok: true} : {}), ...(c.why?.trim() && !c.ok ? {why: c.why.trim().slice(0, MAX_CHOICE_WHY)} : {})}));
  if (s.kind === 'number' && s.answer?.trim()) row.answer = s.answer.trim().slice(0, MAX_ANSWER);
  if (s.kind === 'slide') {
    if (s.start) row.start = fitShape(s.start);
    if (s.goal) row.goal = fitShape({...s.goal, kind: s.start?.kind ?? s.goal.kind});
    row.vary = (s.vary ?? '').replace(/[^ahk]/g, '');
  }
  return row;
}

/** Saves a lesson's title, note, topic and all its steps at once (the step count with them). */
export function saveLesson(lid: string, info: {title: string; note: string; topic: string}, steps: Step[]) {
  const list = steps.slice(0, MAX_STEPS);
  return update(ref(db), {
    [`lessonList/${lid}/title`]: info.title.trim().slice(0, MAX_TITLE) || 'Нэргүй хичээл',
    [`lessonList/${lid}/note`]: info.note.trim().slice(0, MAX_NOTE) || null,
    [`lessonList/${lid}/topic`]: ID.test(info.topic) ? info.topic : null,
    [`lessonList/${lid}/n`]: list.length,
    [`lessons/${lid}/steps`]: list.length ? list.map(stepRow) : null,
  });
}

export const publishLesson = (lid: string, on: boolean) => set(ref(db, `lessonList/${lid}/published`), on ? true : null);

/** Swaps two lessons' places in the list. */
export const swapLessons = (a: LessonInfo, b: LessonInfo) => update(ref(db), {[`lessonList/${a.id}/order`]: b.order, [`lessonList/${b.id}/order`]: a.order === b.order ? a.order + 1 : a.order});

/** Removes a lesson, its steps and everyone's place in it (read first, so each student's own row goes). */
export async function deleteLesson(lid: string) {
  const all = (await get(ref(db, 'lessonDone'))).val() as Record<string, Record<string, unknown>> | null;
  const gone: Record<string, null> = {[`lessonList/${lid}`]: null, [`lessons/${lid}`]: null};
  for (const [uid, ls] of Object.entries(all ?? {})) if (ls && lid in ls) gone[`lessonDone/${uid}/${lid}`] = null;
  await update(ref(db), gone);
}

/** Clears one student's place in a lesson (the teacher lets them start over as if new). */
export const clearDone = (uid: string, lid: string) => remove(ref(db, `lessonDone/${uid}/${lid}`));

/** A lesson read from a file (the teacher's «Файлаас оруулах»): ready to add as it is. */
export interface FileLesson {
  title: string;
  note: string;
  /** Words to find the topic by (in its title: «Нэгж 3»), or ''. */
  topicTitle: string;
  published: boolean;
  steps: Step[];
}

/**
 * Reads a lessons file: {app: 'batnab-lessons', lessons: [{title, note?, topicTitle?, published?, steps: [Step…]}]}.
 * Throws with what is wrong (which lesson, which step), so nothing half-made is added.
 */
export function parseLessonFile(text: string): FileLesson[] {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw new Error('Файл JSON биш байна.');
  }
  const x = v as Record<string, unknown> | null;
  if (!x || x.app !== 'batnab-lessons' || !Array.isArray(x.lessons)) throw new Error('Энэ файл алхамт хичээлийн файл биш байна.');
  if (!x.lessons.length) throw new Error('Файлд хичээл алга.');
  return x.lessons.map((l: unknown, i: number) => {
    const o = l as Record<string, unknown> | null;
    const title = str(o?.title, MAX_TITLE).trim();
    if (!title) throw new Error(`${i + 1}-р хичээлд нэр алга.`);
    const raw = asList(o?.steps);
    if (!raw.length) throw new Error(`«${title}»: алхам алга.`);
    if (raw.length > MAX_STEPS) throw new Error(`«${title}»: ${MAX_STEPS}-аас олон алхамтай.`);
    const steps = raw.map((r, k) => {
      const s = parseStep(r);
      const bad = s ? stepReady(s) : 'Алхмын төрөл буруу.';
      if (bad || !s) throw new Error(`«${title}», ${k + 1}-р алхам: ${bad}`);
      return s;
    });
    return {title, note: str(o?.note, MAX_NOTE).trim(), topicTitle: str(o?.topicTitle, MAX_TITLE).trim(), published: o?.published === true, steps};
  });
}

/** Adds the lessons at the end of the list, each with its steps, all in one write. `topics`: lesson index → topic id. */
export async function importLessons(items: FileLesson[], topics: Record<number, string>, after: number) {
  const all: Record<string, unknown> = {};
  items.forEach((l, i) => {
    const id = push(ref(db, 'lessonList')).key!;
    all[`lessonList/${id}`] = {
      title: l.title,
      ...(l.note ? {note: l.note} : {}),
      ...(topics[i] && ID.test(topics[i]) ? {topic: topics[i]} : {}),
      at: serverTimestamp(),
      order: after + i + 1,
      n: l.steps.length,
      ...(l.published ? {published: true} : {}),
    };
    all[`lessons/${id}/steps`] = l.steps.map(stepRow);
  });
  await update(ref(db), all);
}
