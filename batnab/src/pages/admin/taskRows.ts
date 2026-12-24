// Who has done which assignment: for the report (./TaskReport, ./ParentSheets, ./ClassScreen) and the dashboard's first page (./NowList).
import {useAssignments, type Assignment} from '../../lib/classroom';
import type {History} from '../../lib/history';
import {useLive} from '../../lib/live';
import type {Result} from '../../lib/results';
import {assignmentFor, assignmentState, assignmentTitle, beforeReset, KEEP_DAYS} from '../../lib/tasks';
import {useNow} from '../../lib/time';
import {useAllProgress, useTopics} from '../../lib/topics';
import type {AdminData, Student} from './data';

const DAY = 86_400_000;

export type State = 'done' | 'late' | 'part' | 'short' | 'not' | 'wait';
export type Row = ReturnType<typeof assignmentState> & {student: Student; state: State};
export interface TaskRows {
  a: Assignment;
  title: string;
  /** Its time is over. */
  over: boolean;
  rows: Row[];
}
export const isDone = (r: Row) => r.state === 'done' || r.state === 'late';

/**
 * The assignments still open or over within the last month (as the students' own list), each with the students it is for: those
 * due nearest to today first (one open until summer comes last). `few`: only that many, and over no more than so many days
 * ago. Null while loading.
 */
export function useTaskRows(data: AdminData, few?: {most: number; days: number}): TaskRows[] | null {
  const now = useNow(60_000);
  const assignments = useAssignments();
  const topics = useTopics();
  const progress = useAllProgress();
  const students = data.students.filter((s) => !s.profile.disabled);
  const given =
    assignments &&
    topics &&
    assignments
      .filter((a) => a.due > now - (few?.days ?? KEEP_DAYS) * DAY)
      .sort((a, b) => Math.abs(a.due - now) - Math.abs(b.due - now))
      .map((a) => ({a, whose: students.filter((s) => assignmentFor(a, topics, s.profile.class))}))
      .filter((x) => x.whose.length)
      .slice(0, few?.most);
  // (A test done before Saturday's reset is only in the history: everyone's, read only when one of these is such a test.)
  const need = !!given?.some(({a}) => beforeReset(a, now));
  const history = useLive(need ? 'history' : null, (v) => (v ?? {}) as Record<string, History>);
  if (!given || !progress || (need && !history)) return null;
  const results = new Map<string, Result[]>();
  for (const r of data.results) (results.get(r.uid) ?? results.set(r.uid, []).get(r.uid)!).push(r);
  return given.map(({a, whose}) => ({
    a,
    title: assignmentTitle(a, topics),
    over: a.due < now,
    rows: whose.map((student): Row => {
      const st = assignmentState(a, topics, progress[student.uid], results.get(student.uid) ?? [], history?.[student.uid]);
      return {...st, student, state: st.done ? (st.late ? 'late' : 'done') : st.count ? (a.due < now ? 'short' : 'part') : a.due < now ? 'not' : 'wait'};
    }),
  }));
}
