import {ChevronRight, ClipboardCheck, MessageCircleQuestion, TriangleAlert} from 'lucide-react';
import {useClasses, usePickedClass} from '../../lib/classes';
import {useAllQuestions} from '../../lib/classroom';
import {useAllReports} from '../../lib/lead';
import {Link} from '../../lib/router';
import {dueLeft} from '../../lib/tasks';
import {dayLabel, useNow} from '../../lib/time';
import {useAllMarks, useAllProgress, useAllTopicKeys, useTopics} from '../../lib/topics';
import type {AdminData} from './data';
import {Meter} from './Overview';
import {isDone, useTaskRows} from './taskRows';
import {waitingIn} from './waiting';

/** The homework shown: so many, those over no more than so many days ago. */
const FEW = {most: 3, days: 3};

/**
 * What the teacher opens the dashboard for, first on it, each a tap from where it is done: questions without a reply,
 * answers to check, mistakes the class leaders found, and the homework nearest its time with how many have done it (those
 * to come, and those that ended in the last three days). It reads what the bell reads anyway: nothing more is downloaded.
 */
export default function NowList({data}: {data: AdminData}) {
  const now = useNow(60_000);
  const classes = useClasses();
  const picked = usePickedClass();
  const tasks = useTaskRows(data, FEW);
  const questions = useAllQuestions();
  const topics = useTopics();
  const progress = useAllProgress();
  const marks = useAllMarks();
  const keys = useAllTopicKeys();
  const reports = useAllReports();
  if (!tasks || !questions || !topics || !progress || !marks || !keys) return <div className="h-72 animate-pulse rounded-2xl bg-neutral-900" aria-hidden />;

  const students = data.students.filter((s) => !s.profile.disabled);
  const mine = new Set(students.map((s) => s.uid));
  const unanswered = questions.filter((q) => !q.reply && mine.has(q.uid)).length;
  const check = topics.map((t) => ({t, n: waitingIn(t, students, progress, marks, keys[t.id] ?? {})})).filter((x) => x.n > 0);
  const found = (reports ?? []).filter((r) => !r.done && mine.has(r.uid)).length;
  const asks = [
    {n: unanswered, icon: MessageCircleQuestion, tone: 'text-blue-300', href: '/admin?tab=questions', text: 'асуулт хариулаагүй байна'},
    {
      n: check.reduce((a, x) => a + x.n, 0),
      icon: ClipboardCheck,
      tone: 'text-violet-300',
      href: check.length === 1 ? `/admin/topic/${check[0].t.id}?check` : '/admin?tab=topics',
      text: 'хариулт шалгаагүй байна',
      where: check.length === 1 ? check[0].t.title : `${check.length} сэдэвт`,
    },
    {n: found, icon: TriangleAlert, tone: 'text-amber-300', href: '/admin?tab=tasks&reports', text: 'алдаа мэдээлсэн', where: 'Ангийн даргаас'},
  ].filter((x) => x.n > 0);

  return (
    <>
      {asks.length > 0 && (
        <ul className="divide-y divide-neutral-800 rounded-2xl bg-neutral-900 px-4" aria-label="Хариулах, шалгах" data-asks={asks.length}>
          {asks.map((x) => (
            <li key={x.href}>
              <Link href={x.href} className="flex flex-wrap min-h-12 items-center gap-3 py-2 font-medium hover:underline">
                <x.icon size={18} className={`shrink-0 ${x.tone}`} aria-hidden />
                <span className="row-words [overflow-wrap:anywhere]">
                  {x.n} {x.text}
                  {x.where && <span className="type-sub block font-normal">{x.where}</span>}
                </span>
                <ChevronRight size={16} className="shrink-0 text-neutral-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="now-tasks" data-now-tasks={tasks.length}>
        <div className="flex flex-wrap items-center gap-x-3">
          <h2 id="now-tasks" className="flex-auto font-semibold">
            Даалгавар
          </h2>
          <Link href="/admin/report?view=tasks" className="hit text-sm font-medium text-blue-400 hover:underline">
            Бүх даалгавар
          </Link>
        </div>
        {tasks.length ? (
          <ul className="rows mt-2">
            {tasks.map(({a, title, over, rows}) => {
              const done = rows.filter(isDone).length;
              const names = picked || !a.classes ? '' : (classes ?? []).filter((c) => a.classes?.[c.id]).map((c) => c.name).join(', ');
              return (
                <li key={a.id}>
                  <Link href={`/admin/report?task=${a.id}`} className="row flex-wrap px-1 hover:bg-neutral-900">
                    <span className="row-words">
                      <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{title}</span>
                      <span className="type-sub flex flex-wrap gap-x-3">
                        <span className="tabular-nums text-neutral-200">
                          {rows.length} сурагчаас {done} хийсэн
                        </span>
                        <span>{over ? `${dayLabel(a.due)} дууссан` : dueLeft(a.due, now)}</span>
                        {names && <span>{names}</span>}
                      </span>
                      <span className="mt-1.5 block">
                        <Meter value={(done / rows.length) * 100} label={`${done}/${rows.length} хийсэн`} />
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-neutral-500" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="type-sub mt-1">
            Одоо явж байгаа даалгавар алга.{' '}
            <Link href="/admin?tab=tasks" className="hit text-blue-400 hover:underline">
              Даалгавар өгөх
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
