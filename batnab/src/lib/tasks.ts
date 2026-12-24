// The assignments (lib/classroom: what the teacher gave, by when) as they stand for one student: done, how far, how long left.
// The home page's line, the menu's number and «Даалгавар» (/tasks) count them the same way, here.
import {useEffect, useMemo} from 'react';
import {useAssignments, type Assignment} from './classroom';
import {useHistory, type History} from './history';
import {forClass} from './live';
import {useMyResults} from './results';
import {useNow} from './time';
import {forClassOf, useProgress, useTopics, type Progress, type Topic} from './topics';
import {WEEK, weekOf, weekStart} from './week';
import {testInfo} from '../tests';

const DAY = 86_400_000;
/** How long after its time one not done still asks for attention (the home page, the number in the menu). */
export const LATE_DAYS = 3;
/** How long «Даалгавар» keeps an assignment after its time. */
export const KEEP_DAYS = 30;

/** "2 өдөр үлдсэн", "5 цаг үлдсэн", "Хугацаа хэтэрсэн". */
export function dueLeft(due: number, now: number) {
  const ms = due - now;
  if (ms < 0) return 'Хугацаа хэтэрсэн';
  if (ms >= DAY) return `${Math.floor(ms / DAY)} өдөр үлдсэн`;
  if (ms >= 3600_000) return `${Math.floor(ms / 3600_000)} цаг үлдсэн`;
  return `${Math.max(1, Math.round(ms / 60_000))} мин үлдсэн`;
}

/**
 * How far a student is with an assignment: done (and when: `at`, null when only the week is known), or how many problems so far. `results` are this week's tests
 * only; one done before Saturday's reset is in `history` (its week, not its hour, so it is late only if the whole week was).
 */
export function assignmentState(a: Assignment, topics: Topic[] | null, progress: Progress | null | undefined, results: {test: string; at: number}[], history?: History | null) {
  if (a.kind === 'test') {
    const at = results.filter((r) => r.test === a.ref && r.at >= a.createdAt).map((r) => r.at);
    const weeks = Object.keys(history ?? {})
      .map(Number)
      .filter((w) => w >= weekOf(a.createdAt) && !!history![w]?.[a.ref]);
    const done = at.length > 0 || weeks.length > 0;
    return {done, late: done && Math.min(...at, ...weeks) > a.due, at: at.length && !weeks.length ? Math.min(...at) : null, count: 0, total: 0};
  }
  const t = topics?.find((x) => x.id === a.ref);
  const ps = t?.problems ?? [];
  const mine = progress?.[a.ref] ?? {};
  const answered = ps.filter((p) => mine[p.id]);
  const last = Math.max(0, ...answered.map((p) => mine[p.id].at));
  const done = ps.length > 0 && answered.length === ps.length;
  return {done, late: done && last > a.due, at: done ? last : null, count: answered.length, total: ps.length};
}

/** Whether how a student did it may be only in the history: a test given before this week began. */
export const beforeReset = (a: Assignment, now = Date.now()) => a.kind === 'test' && a.createdAt < weekStart(now) && a.due > now - KEEP_DAYS * DAY - WEEK;

export const assignmentTitle = (a: Assignment, topics: Topic[] | null) => (a.kind === 'test' ? (testInfo(a.ref)?.title ?? a.ref) : (topics?.find((t) => t.id === a.ref)?.title ?? 'Устгагдсан сэдэв'));

/** Whether a student of `classId` is shown an assignment: for their class, and its test or topic is there for them to open. */
export const assignmentFor = (a: Assignment, topics: Topic[], classId: string | undefined) =>
  forClass(a.classes, classId) && (a.kind === 'test' ? !!testInfo(a.ref) : topics.some((t) => t.id === a.ref && forClassOf(t, classId)));

/** The history, only when an assignment needs it ({} when none does; null while loading). */
export function useTaskHistory(uid: string | undefined, assignments: Assignment[] | null): History | null {
  const need = !!uid && !!assignments?.some((a) => beforeReset(a));
  const history = useHistory(need ? uid : undefined);
  return need ? history : assignments && {};
}

export interface Task {
  id: string;
  kind: 'topic' | 'test';
  title: string;
  href: string;
  due: number;
  done: boolean;
  /** Done after its time. */
  late: boolean;
  /** Not done, and its time is over. */
  over: boolean;
  /** When it was done (null: not yet, or only the week is known). */
  at?: number | null;
  /** A topic's problems answered, of all. */
  count: number;
  total: number;
}

/** The student's assignments of the last month, the soonest first; null until everything they're counted from is in. */
export function useTasks(uid: string | undefined, classId: string | undefined): Task[] | null {
  const now = useNow(60_000);
  const assignments = useAssignments();
  const topics = useTopics();
  const progress = useProgress(uid);
  const results = useMyResults();
  const history = useTaskHistory(uid, assignments);
  if (!uid || !assignments || !topics || !progress || !results || !history) return null;
  return assignments
    .filter((a) => a.due > now - KEEP_DAYS * DAY && assignmentFor(a, topics, classId))
    .map((a) => {
      const s = assignmentState(a, topics, progress, results, history);
      return {id: a.id, kind: a.kind, title: assignmentTitle(a, topics), href: a.kind === 'test' ? `/test/${a.ref}` : `/topics/${a.ref}`, due: a.due, ...s, over: !s.done && a.due < now};
    });
}

/** Those still asking to be done: not the ones long past their time. */
export const toDo = (tasks: Task[], now = Date.now()) => tasks.filter((t) => !t.done && t.due > now - LATE_DAYS * DAY);

/** The one to do now: due first of those whose time isn't over, else the one that ran out first. `not`: the page one is on. */
export function nextTask(tasks: Task[], now = Date.now(), not?: string): Task | undefined {
  const left = toDo(tasks, now).filter((t) => t.href !== not);
  return left.find((t) => !t.over) ?? left[0];
}

// The assignments as this device last saw them: the home page's line, the menu's number and «Даалгавар» are there before
// the database answers, and nothing moves down when it does.
const SEEN = 'batnab.tasks';
function tasksSeen(uid: string, classId: string | undefined, now = Date.now()): Task[] | null {
  try {
    const s = JSON.parse(localStorage.getItem(SEEN) ?? 'null') as {uid?: unknown; cls?: unknown; tasks?: Task[]} | null;
    if (s?.uid !== uid || s.cls !== (classId ?? '') || !Array.isArray(s.tasks)) return null;
    return s.tasks.filter((t) => t.due > now - KEEP_DAYS * DAY).map((t) => ({...t, over: !t.done && t.due < now}));
  } catch {
    return null;
  }
}

/** As useTasks, but what this device last saw until the database answers: for showing only. */
export function useTasksSeen(uid: string | undefined, classId: string | undefined): Task[] | null {
  const tasks = useTasks(uid, classId);
  const early = useMemo(() => (uid ? tasksSeen(uid, classId) : null), [uid, classId]);
  const text = uid && tasks ? JSON.stringify({uid, cls: classId ?? '', tasks}) : '';
  useEffect(() => {
    try {
      if (text) localStorage.setItem(SEEN, text);
    } catch {
      // (No room or not allowed: they come with the answers, as before.)
    }
  }, [text]);
  return tasks ?? early;
}
