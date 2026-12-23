// The report's «Даалгавар» (/admin/report?view=tasks): who did which assignment, the students down and the assignments across,
// as the report has the tests. One of them opened (?task={id}): each student's, with the score and the day. Both print.
import {ArrowRight, Check, X} from 'lucide-react';
import type {ReactNode} from 'react';
import Loading from '../../components/Loading';
import {useAssignments, type Assignment} from '../../lib/classroom';
import type {History} from '../../lib/history';
import {useLive} from '../../lib/live';
import {formatDate, type Result} from '../../lib/results';
import {Link} from '../../lib/router';
import {assignmentFor, assignmentState, assignmentTitle, beforeReset, KEEP_DAYS} from '../../lib/tasks';
import {clock, dayLabel, useNow} from '../../lib/time';
import {useAllMarks, useAllProgress, useTopics} from '../../lib/topics';
import {weekOf} from '../../lib/week';
import {gradeOf, type AdminData, type Student} from './data';
import {pctOf, topicScores} from './WeakTopics';

const DAY = 86_400_000;
export const cell = 'border border-neutral-700 px-2 py-1.5 print:border-neutral-400 print:py-0.5';
const head = 'bg-neutral-900 text-left print:bg-neutral-100';

type State = 'done' | 'late' | 'part' | 'short' | 'not' | 'wait';
export type Row = ReturnType<typeof assignmentState> & {student: Student; state: State};
export interface TaskRows {
  a: Assignment;
  title: string;
  /** Its time is over. */
  over: boolean;
  rows: Row[];
}
/** In the order they are listed under an assignment: who still has to do it comes first. */
const STATES: State[] = ['not', 'short', 'wait', 'part', 'late', 'done'];
export const WORDS: Record<State, string> = {not: 'Хийгээгүй', wait: 'Хараахан хийгээгүй', short: 'Дутуу', part: 'Эхэлсэн', late: 'Хоцорч хийсэн', done: 'Хийсэн'};
export const isDone = (r: Row) => r.state === 'done' || r.state === 'late';

/**
 * The assignments still open or over within the last month (as the students' own list), each with the students it is for: those
 * due nearest to today first (one open until summer comes last). Null while loading.
 */
export function useTaskRows(data: AdminData): TaskRows[] | null {
  const now = useNow(60_000);
  const assignments = useAssignments();
  const topics = useTopics();
  const progress = useAllProgress();
  // (A test done before Saturday's reset is only in the history.)
  const need = !!assignments?.some((a) => beforeReset(a, now));
  const history = useLive(need ? 'history' : null, (v) => (v ?? {}) as Record<string, History>);
  if (!assignments || !topics || !progress || (need && !history)) return null;
  const students = data.students.filter((s) => !s.profile.disabled);
  const results = new Map<string, Result[]>();
  for (const r of data.results) (results.get(r.uid) ?? results.set(r.uid, []).get(r.uid)!).push(r);
  return assignments
    .filter((a) => a.due > now - KEEP_DAYS * DAY)
    .sort((a, b) => Math.abs(a.due - now) - Math.abs(b.due - now))
    .map((a) => ({
      a,
      title: assignmentTitle(a, topics),
      over: a.due < now,
      rows: students
        .filter((s) => assignmentFor(a, topics, s.profile.class))
        .map((student): Row => {
          const st = assignmentState(a, topics, progress[student.uid], results.get(student.uid) ?? [], history?.[student.uid]);
          return {...st, student, state: st.done ? (st.late ? 'late' : 'done') : st.count ? (a.due < now ? 'short' : 'part') : a.due < now ? 'not' : 'wait'};
        }),
    }))
    .filter((t) => t.rows.length);
}

/** How far through a topic's problems: thin, under the numbers. */
export function Bar({row}: {row: Row}) {
  return (
    <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-neutral-800 [print-color-adjust:exact] print:bg-neutral-300">
      <span className={`block h-full rounded-full ${row.state === 'short' ? 'bg-red-400' : 'bg-[#3987e5]'}`} style={{width: `${row.total ? (row.count / row.total) * 100 : 0}%`}} />
    </span>
  );
}

/** A student's assignment in the table: a mark, or how many problems so far. */
function Mark({row}: {row: Row}) {
  if (row.state === 'part' || row.state === 'short')
    return (
      <span role="img" aria-label={`${WORDS[row.state]}: ${row.total} бодлогоос ${row.count}`} className="mx-auto block w-14">
        {row.count}/{row.total}
        <Bar row={row} />
        {row.state === 'short' && <span className="block text-xs leading-tight text-red-300 print:text-red-800">дутуу</span>}
      </span>
    );
  if (row.state === 'wait') return <span role="img" aria-label={WORDS.wait} className="mx-auto block h-1.5 w-1.5 rounded-full bg-neutral-500 [print-color-adjust:exact]" />;
  if (row.state === 'not') return <X size={18} role="img" aria-label={WORDS.not} className="mx-auto text-red-400 print:text-red-700" />;
  return (
    <>
      <Check size={18} strokeWidth={2.5} role="img" aria-label={WORDS[row.state]} className="mx-auto text-green-400 print:text-green-700" />
      {row.state === 'late' && (
        <span aria-hidden="true" className="block text-xs leading-tight text-amber-300 print:text-amber-800">
          хоцорсон
        </span>
      )}
    </>
  );
}

/** A wide table in its own sideways scroll, reached with the keyboard too. */
function Scroll({label, children}: {label: string; children: ReactNode}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-blue-400 print:overflow-visible">
      {children}
    </div>
  );
}

/** The problems of the topics given, answered of all: "54/200". */
function solved(rows: Row[]) {
  const all = rows.reduce((n, r) => n + r.total, 0);
  return all ? `${rows.reduce((n, r) => n + r.count, 0)}/${all}` : '—';
}

const of = (picked: string, name: string) => (picked ? `${name} ангийн` : 'Бүх ангийн');

/**
 * The paper's width upright and on its side, in px. A table wider than that (its names on one line, no word of a title broken) is
 * printed smaller, or its last columns would be cut at the edge; one that would be too small to read upright, on the side.
 */
const [UPRIGHT, SIDEWAYS] = [688, 1032];

/** Everyone's, all the assignments at once. */
export function TasksReport({data, picked, name}: {data: AdminData; picked: string; name: string}) {
  const tasks = useTaskRows(data);
  if (!tasks) return <Loading small />;
  const students = data.students.filter((s) => !s.profile.disabled);
  const over = tasks.filter((t) => t.over).length;
  // (A test has no problems counted one by one here.)
  const counted = tasks.some((t) => t.rows.some((r) => r.total));
  const longest = (words: string[]) => Math.max(0, ...words.map((w) => w.length));
  const wide = longest(students.map((s) => s.profile.name)) * 7.6 + 190 + tasks.reduce((n, t) => n + Math.max(75, longest(t.title.split(/\s+/)) * 7.9 + 18), 0);
  const side = UPRIGHT / wide < 0.72;
  return (
    <section data-task-report className="space-y-4">
      {wide > UPRIGHT && <style media="print">{`${side ? '@page {size: A4 landscape; margin: 12mm}' : ''} [data-task-report] {zoom: ${Math.floor(Math.min(1, (side ? SIDEWAYS : UPRIGHT) / wide) * 100) / 100}}`}</style>}
      <header>
        <h2 className="text-2xl font-bold">{of(picked, name)} даалгавар</h2>
        <p className="text-sm text-neutral-400 print:text-neutral-600">
          {formatDate(Date.now())} · {students.length} сурагч · {tasks.length} даалгавар{over > 0 && ` (хугацаа нь дууссан: ${over})`}
        </p>
      </header>
      {!tasks.length ? (
        <p className="text-neutral-400">
          Энэ хугацаанд даалгавар өгөөгүй байна.{' '}
          <Link href="/admin?tab=tasks" className="hit text-blue-300">
            Даалгавар өгөх
          </Link>
        </p>
      ) : (
        <>
          <Scroll label="Хэн аль даалгаврыг хийсэн">
            <table className="w-full border-collapse text-sm">
              <thead className={head}>
                <tr>
                  <th scope="col" className={`${cell} sticky left-0 z-10 bg-neutral-900 align-bottom print:static print:bg-neutral-100`}>
                    Сурагч
                  </th>
                  <th scope="col" className={`${cell} text-center align-bottom`}>
                    Дуусгасан
                  </th>
                  {counted && (
                    <th scope="col" className={`${cell} text-center align-bottom`}>
                      Бодсон бодлого
                    </th>
                  )}
                  {tasks.map(({a, title, over, rows}) => (
                    <th key={a.id} scope="col" className={`${cell} min-w-24 max-w-40 text-center print:min-w-0 align-bottom font-normal`}>
                      <Link href={`/admin/report?task=${a.id}`} className="hit block font-semibold text-blue-300 [overflow-wrap:anywhere] hover:underline print:text-black print:[overflow-wrap:break-word]">
                        {title}
                      </Link>
                      <span className="block text-xs text-neutral-400 print:text-neutral-600">{dayLabel(a.due)} {over ? 'дууссан' : 'хүртэл'}</span>
                      <span className="block text-xs tabular-nums text-neutral-300 print:text-neutral-600">
                        {rows.filter(isDone).length}/{rows.length} хийсэн
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const mine = tasks.map((t) => t.rows.find((r) => r.student.uid === s.uid));
                  const given = mine.filter((r) => r !== undefined);
                  return (
                    <tr key={s.uid} className="break-inside-avoid">
                      <th scope="row" className={`${cell} sticky left-0 z-10 max-w-40 bg-page text-left font-normal print:static print:max-w-none print:whitespace-nowrap print:bg-white`}>
                        {s.profile.name}
                      </th>
                      <td className={`${cell} text-center tabular-nums`}>{given.length ? `${given.filter(isDone).length}/${given.length}` : '—'}</td>
                      {counted && <td className={`${cell} text-center tabular-nums`}>{solved(given)}</td>}
                      {mine.map((r, i) => (
                        <td key={tasks[i].a.id} className={`${cell} text-center tabular-nums`}>
                          {r && <Mark row={r} />}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-400 print:text-neutral-600">
            <li className="flex items-center gap-1.5">
              <Check size={15} strokeWidth={2.5} className="text-green-400 print:text-green-700" /> хийсэн
            </li>
            <li className="flex items-center gap-1.5">
              <X size={15} className="text-red-400 print:text-red-700" /> хийгээгүй, хугацаа нь өнгөрсөн
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-neutral-500 [print-color-adjust:exact]" /> хийгээгүй, хугацаа нь болоогүй
            </li>
            <li>3/8: 8 бодлогоос 3-ыг бодсон (зөв, бурууг тоолоогүй)</li>
            <li>хоосон: өгөөгүй даалгавар</li>
          </ul>
        </>
      )}
    </section>
  );
}

/** One assignment, student by student. */
export function OneTaskReport({data, picked, name, id}: {data: AdminData; picked: string; name: string; id: string}) {
  const tasks = useTaskRows(data);
  const topics = useTopics();
  const progress = useAllProgress();
  const task = tasks?.find((t) => t.a.id === id);
  const a = task?.a;
  const topic = a?.kind === 'topic' ? topics?.find((t) => t.id === a.ref) : undefined;
  const keys = useLive(topic ? `topicKeys/${topic.id}` : null, (v) => (v ?? {}) as Record<string, string>);
  const marks = useAllMarks(!!topic);
  const history = useLive(a && beforeReset(a) ? 'history' : null, (v) => (v ?? {}) as Record<string, History>);
  if (!tasks || !progress || (topic && (!keys || !marks))) return <Loading small />;
  if (!task || !a)
    return (
      <p className="text-neutral-400" data-one-task>
        {picked ? `${name} ангид энэ даалгаврыг өгөөгүй байна.` : 'Энэ даалгавар алга. Устгасан, эсвэл хугацаа нь дуусаад удсан байна.'}
      </p>
    );
  const {rows} = task;
  const right = topic && topicScores(rows.map((r) => r.student), [topic], progress, {[topic.id]: keys!}, marks!)[0]?.by;
  /** Right answers, of how many: a topic's first answers; a test's best attempt since it was given. */
  const score = (uid: string): [number, number] | null => {
    if (topic) {
      const v = right?.get(uid);
      return v ? [v[1], v[0]] : null;
    }
    const all = [
      ...data.results.flatMap((r) => {
        const g = r.uid === uid && r.test === a.ref && r.at >= a.createdAt ? gradeOf(r, data.keys) : null;
        return g ? [g] : [];
      }),
      ...Object.entries(history?.[uid] ?? {}).flatMap(([w, tests]) => {
        const x = Number(w) >= weekOf(a.createdAt) ? tests?.[a.ref] : undefined;
        return x && typeof x.score === 'number' ? [{score: x.score, total: x.total}] : [];
      }),
    ].filter((g) => g.total);
    const best = all.sort((x, y) => y.score / y.total - x.score / x.total)[0];
    return best ? [best.score, best.total] : null;
  };
  const sorted = [...rows].sort((x, y) => STATES.indexOf(x.state) - STATES.indexOf(y.state) || x.student.profile.name.localeCompare(y.student.profile.name, 'mn'));
  const n = (s: State) => rows.filter((r) => r.state === s).length;
  const sum = [`${n('done') + n('late')} хийсэн${n('late') ? ` (${n('late')} нь хоцорсон)` : ''}`, n('part') && `${n('part')} эхэлсэн`, n('short') && `${n('short')} дутуу`, `${n('not') + n('wait')} хийгээгүй`].filter(Boolean).join(', ');
  return (
    <section data-one-task className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold [overflow-wrap:anywhere]">{task.title}</h2>
        <p className="text-sm text-neutral-400 print:text-neutral-600">
          {formatDate(Date.now())} · {picked ? name : 'Бүх анги'} · хугацаа нь {dayLabel(a.due)} {clock(a.due)}
        </p>
        <p className="mt-2 text-sm">{sum}</p>
        <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-neutral-800 print:hidden">
          <div className="h-full rounded-full bg-[#3987e5]" style={{width: `${(rows.filter(isDone).length / rows.length) * 100}%`}} />
        </div>
      </header>
      <Scroll label="Сурагч бүрээр">
        <table className="w-full border-collapse text-sm">
          <thead className={head}>
            <tr>
              <th scope="col" className={cell}>
                Сурагч
              </th>
              <th scope="col" className={cell}>
                Хийсэн эсэх
              </th>
              <th scope="col" className={`${cell} text-center`}>
                Зөв
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => {
              const g = score(r.student.uid);
              return (
                <tr key={r.student.uid} className="break-inside-avoid">
                  <th scope="row" className={`${cell} text-left font-normal`}>
                    {r.student.profile.name}
                  </th>
                  <td className={cell}>
                    <span className={r.state === 'not' || r.state === 'short' ? 'text-red-300 print:text-red-800' : r.state === 'late' ? 'text-amber-300 print:text-amber-800' : r.state === 'done' ? 'text-green-300 print:text-green-800' : ''}>{WORDS[r.state]}</span>
                    <span className="text-neutral-400 print:text-neutral-600">
                      {(r.state === 'part' || r.state === 'short') && `, ${r.count}/${r.total} бодсон`}
                      {isDone(r) && r.at !== null && `, ${dayLabel(r.at)} ${clock(r.at)}`}
                    </span>
                  </td>
                  <td className={`${cell} text-center tabular-nums`}>{g ? `${pctOf(g[0], g[1])}% (${g[0]}/${g[1]})` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Scroll>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm print:hidden">
        <Link href={topic ? `/admin/topic/${topic.id}?results` : `/admin?tab=overview&test=${a.ref}`} className="hit inline-flex items-center gap-1 text-blue-300">
          Бодлого бүрээр нь харах <ArrowRight size={16} />
        </Link>
      </p>
      <p className="text-xs text-neutral-400 print:text-neutral-600">{topic ? 'Зөв: эхний хариултаар, шалгагдсан бодлогоос.' : 'Зөв: даалгавар өгснөөс хойших шилдэг оролдлого.'}</p>
    </section>
  );
}
