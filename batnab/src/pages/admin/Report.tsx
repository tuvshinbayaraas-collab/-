import {ArrowLeft, Eye, EyeOff, Printer} from 'lucide-react';
import {useState} from 'react';
import {useAllQuestions} from '../../lib/classroom';
import {useClasses} from '../../lib/classes';
import {percent} from '../../lib/keys';
import {forClass} from '../../lib/live';
import {formatDate} from '../../lib/results';
import {Link, useLocation} from '../../lib/router';
import {useAllMarks, useAllProgress, useTopics} from '../../lib/topics';
import {TESTS} from '../../tests';
import {gradeOf, mean, useAllDays, useAllHistory, type AdminData} from './data';
import {cell, OneTaskReport, TasksReport} from './TaskReport';
import {useTaskRows} from './taskRows';
import {pctOf, topicScores, useAllTopicKeys} from './WeakTopics';
import ClassScreen from './ClassScreen';
import ParentSheets from './ParentSheets';
import Loading from '../../components/Loading';

const NAMELESS = 'batnab.report.nameless';
const wasNameless = () => {
  try {
    return sessionStorage.getItem(NAMELESS) === '1';
  } catch {
    return false;
  }
};
/** The students as «Сурагч 01», «Сурагч 02»: in the order of their uids (random), so that the alphabet doesn't tell who is who. */
const nameless = (data: AdminData): AdminData => ({
  ...data,
  students: [...data.students].sort((a, b) => (a.uid < b.uid ? -1 : 1)).map((s, i) => ({...s, profile: {...s.profile, name: `Сурагч ${String(i + 1).padStart(2, '0')}`}})),
});

/**
 * /admin/report: the picked class to print or save as PDF. «Ерөнхий» has this week's tests, topics, assignments and the trend
 * on one page; «Даалгавар» (?view=tasks, one of them ?task={id}) who did which assignment (./TaskReport); «Эцэг эхэд»
 * (?view=parents) each student's own sheet (./ParentSheets); «Том дэлгэцэд» (?view=screen) the class as a whole, for a room
 * (./ClassScreen). «Нэр нуух» is for the class's tables on a screen before the
 * parents: nobody's name is on them, on paper either, till it is pressed again (kept for this tab, so a reload shows none).
 */
export default function Report({data, all, picked}: {data: AdminData; all: AdminData; picked: string}) {
  const {query} = useLocation();
  const classes = useClasses();
  const [hidden, setHidden] = useState(wasNameless);
  const shown = hidden ? nameless(data) : data;
  const hide = () => {
    setHidden(!hidden);
    try {
      sessionStorage.setItem(NAMELESS, hidden ? '0' : '1');
    } catch {
      // private window: only until the page is left
    }
  };
  const name = classes?.find((c) => c.id === picked)?.name ?? '';
  const task = query.get('task');
  const tasks = !!task || query.get('view') === 'tasks';
  const parents = !task && query.get('view') === 'parents';
  const screen = !task && query.get('view') === 'screen';
  const tab = (on: boolean) => `flex min-h-11 items-center rounded-full px-4 text-sm font-medium ${on ? 'bg-blue-500 text-black' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`;
  return (
    <div className="space-y-5 print:space-y-3 print:text-black">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <nav aria-label="Тайлан" className="flex flex-wrap gap-2">
          <Link href="/admin/report" aria-current={tasks || parents || screen ? undefined : 'page'} className={tab(!tasks && !parents && !screen)}>
            Ерөнхий
          </Link>
          <Link href="/admin/report?view=tasks" aria-current={tasks ? (task ? 'true' : 'page') : undefined} className={tab(tasks)}>
            Даалгавар
          </Link>
          <Link href="/admin/report?view=parents" aria-current={parents ? 'page' : undefined} className={tab(parents)}>
            Эцэг эхэд
          </Link>
          <Link href="/admin/report?view=screen" aria-current={screen ? 'page' : undefined} className={tab(screen)}>
            Том дэлгэцэд
          </Link>
        </nav>
        <div className="ml-auto flex flex-wrap gap-2">
          {!parents && !screen && (
            <button type="button" onClick={hide} className={`${tab(hidden)} gap-2`} data-nameless>
              {hidden ? <Eye size={16} /> : <EyeOff size={16} />} {hidden ? 'Нэр харуулах' : 'Нэр нуух'}
            </button>
          )}
          <button type="button" onClick={() => print()} className="flex min-h-11 items-center gap-2 rounded-full bg-neutral-900 px-4 text-sm font-medium text-neutral-200 hover:bg-neutral-800">
            <Printer size={16} /> Хэвлэх / PDF
          </button>
        </div>
      </div>
      {task ? (
        <>
          <Link href="/admin/report?view=tasks" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200 print:hidden">
            <ArrowLeft size={16} /> Бүх даалгавар
          </Link>
          <OneTaskReport data={shown} picked={picked} name={name} id={task} />
        </>
      ) : parents ? (
        <ParentSheets data={data} everyone={all} />
      ) : screen ? (
        <ClassScreen data={data} name={name} />
      ) : tasks ? (
        <TasksReport data={shown} picked={picked} name={name} />
      ) : (
        <ClassReport data={shown} name={name} />
      )}
    </div>
  );
}

function ClassReport({data, name}: {data: AdminData; name: string}) {
  const topics = useTopics();
  const progress = useAllProgress();
  const keys = useAllTopicKeys();
  const marks = useAllMarks();
  const tasks = useTaskRows(data);
  const history = useAllHistory();
  const stats = useAllDays();
  const questions = useAllQuestions();
  if (!topics || !progress || !keys || !marks || !tasks || !history || !stats) return <Loading small />;

  const students = data.students.filter((s) => !s.profile.disabled);
  const scores = topicScores(students, topics, progress, keys, marks).filter((s) => s.judged);
  const work = new Map(students.map((s) => [s.uid, tasks.flatMap((t) => t.rows.filter((r) => r.student.uid === s.uid))]));
  const best = (uid: string, test: string) => {
    const ps = data.results.filter((r) => r.uid === uid && r.test === test).flatMap((r) => (gradeOf(r, data.keys) ? [percent(gradeOf(r, data.keys)!)] : []));
    return ps.length ? Math.max(...ps) : null;
  };
  // (Only the tests someone took this week: a column of dashes says nothing.)
  const taken = TESTS.filter((t) => students.some((s) => best(s.uid, t.id) !== null));
  const trend = (uid: string) => {
    const weeks = Object.entries(history[uid] ?? {})
      .sort(([a], [b]) => Number(a) - Number(b))
      .slice(-4)
      .map(([, w]) => mean(Object.values(w).flatMap((v) => (typeof v.score === 'number' ? [(v.score / v.total) * 100] : []))));
    return weeks.filter((x): x is number => x !== null);
  };
  const fmt = (x: number | null) => (x === null ? '—' : `${Math.round(x)}%`);
  // How many of these students asked the teacher about a problem of each topic (those it is for, as its «Үр дүн»).
  const askers = new Map<string, Set<string>>();
  const byUid = new Map(students.map((s) => [s.uid, s]));
  for (const q of questions ?? []) if (q.ctx.s === 'p' && byUid.has(q.uid)) (askers.get(q.ctx.t) ?? askers.set(q.ctx.t, new Set()).get(q.ctx.t)!).add(q.uid);
  const asked = (t: {id: string; classes?: Record<string, true>}) => [...(askers.get(t.id) ?? [])].filter((uid) => forClass(t.classes, byUid.get(uid)!.profile.class)).length;

  return (
    <>
      <header>
        <h2 className="text-2xl font-bold">{name ? `${name} ангийн` : 'Бүх ангийн'} тайлан</h2>
        <p className="text-sm text-neutral-400 print:text-neutral-600">
          {formatDate(Date.now())} · {students.length} сурагч{!taken.length && ' · энэ долоо хоногт тест өгөөгүй'}
        </p>
      </header>

      <div role="region" aria-label="Сурагч бүрийн дүн" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-blue-400 print:overflow-visible">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-neutral-900 text-left print:bg-neutral-100">
            <tr>
              <th className={`${cell} sticky left-0 z-10 bg-neutral-900 print:static print:bg-neutral-100`}>Сурагч</th>
              {taken.map((t) => (
                <th key={t.id} className={`${cell} text-center`}>
                  {t.title.replace('Тест ', '')}
                </th>
              ))}
              <th className={`${cell} text-center`}>Сэдэв (зөв)</th>
              <th className={`${cell} text-center`}>Даалгавар</th>
              <th className={`${cell} whitespace-nowrap text-center`}>Ахиц (4 д.х.)</th>
              <th className={`${cell} text-center`}>🔥</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const mine = scores.reduce((acc, t) => {
                const v = t.by.get(s.uid);
                return v ? [acc[0] + v[0], acc[1] + v[1]] : acc;
              }, [0, 0]);
              const given = work.get(s.uid)!;
              const tr = trend(s.uid);
              return (
                <tr key={s.uid}>
                  <th scope="row" className={`${cell} sticky left-0 z-10 max-w-40 bg-page text-left font-normal print:static print:max-w-none print:whitespace-nowrap print:bg-white`}>
                    {s.profile.name}
                  </th>
                  {taken.map((t) => (
                    <td key={t.id} className={`${cell} text-center tabular-nums`}>
                      {fmt(best(s.uid, t.id))}
                    </td>
                  ))}
                  <td className={`${cell} whitespace-nowrap text-center tabular-nums`}>{mine[0] ? `${pctOf(mine[1], mine[0])}% (${mine[0]})` : '—'}</td>
                  <td className={`${cell} text-center tabular-nums`}>{given.length ? `${given.filter((r) => r.done).length}/${given.length}` : '—'}</td>
                  <td className={`${cell} whitespace-nowrap text-center tabular-nums`}>{tr.length ? tr.map((x) => Math.round(x)).join(' → ') : '—'}</td>
                  <td className={`${cell} text-center tabular-nums`}>{stats[s.uid]?.best ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {scores.length > 0 && (
        <section>
          <h3 className="mb-1 font-semibold">Сэдвүүд (ангийн эхний хариултын зөв хувь)</h3>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {[...scores]
              .sort((a, b) => a.right / a.judged - b.right / b.judged)
              .map((t) => (
                <li key={t.topic.id} className="border-b border-neutral-800 print:border-neutral-300">
                  {/* Its problems one by one (the most missed first), to go over in class. */}
                  <Link href={`/admin/topic/${t.topic.id}?results`} className="flex items-center justify-between gap-3 py-1 hover:text-blue-300">
                    <span>{t.topic.title}</span>
                    <span className="tabular-nums print:shrink-0 print:whitespace-nowrap">
                      {pctOf(t.right, t.judged)}% · {t.started} бодсон
                      {asked(t.topic) ? ` · ${asked(t.topic)} асуусан` : ''}
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-neutral-500 print:text-neutral-600">
        {taken.length > 0 && 'Тест нь энэ долоо хоногийн шилдэг оролдлого. '}Даалгавар нь сүүлийн 30 хоногт өгснөөс хийсэн нь. Ахиц нь сүүлийн 4 долоо хоногийн дундаж хувь. 🔥 нь өдрийн дасгалын хамгийн урт цуваа.
      </p>
    </>
  );
}
