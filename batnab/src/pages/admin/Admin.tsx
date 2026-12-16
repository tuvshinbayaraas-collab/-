import {BarChart3, BookOpen, Bot, CalendarClock, ClipboardList, Code2, Footprints, KeyRound, Library, MessageCircleQuestion, PlayCircle, Printer, Settings2, Users} from 'lucide-react';
import {useEffect, useMemo, useRef} from 'react';
import {CenterNote, LockedNote} from '../../components/Notices';
import {Link, useLocation} from '../../lib/router';
import {useAgentTasks} from '../../lib/agents';
import {useAllQuestions} from '../../lib/classroom';
import {usePickedClass} from '../../lib/classes';
import {useSession} from '../../lib/session';
import {ClassBar, forClass} from './Classes';
import {useAdminData} from './data';
import {useClassWorkFix} from './classWork';
import AgentTab from './AgentTab';
import BankTab from './BankTab';
import VideoTab from './VideoTab';
import CodeTab from './CodeTab';
import Exams from './Exams';
import Keys from './Keys';
import LessonsTab from './LessonsTab';
import Overview from './Overview';
import QuestionsTab from './QuestionsTab';
import Report from './Report';
import SettingsTab from './SettingsTab';
import StudentDetail from './StudentDetail';
import TasksTab from './TasksTab';
import Students from './Students';
import TopicEditor from './TopicEditor';
import TopicsTab from './TopicsTab';
import Loading from '../../components/Loading';
import {kickOnOpen} from '../../lib/pushKick';

const TABS = [
  {id: 'overview', label: 'Анализ', icon: BarChart3},
  {id: 'exams', label: 'Шалгалт', icon: CalendarClock},
  {id: 'students', label: 'Сурагчид', icon: Users},
  {id: 'topics', label: 'Сэдэв', icon: BookOpen},
  {id: 'bank', label: 'Бодлого', icon: Library},
  {id: 'video', label: 'Видео', icon: PlayCircle},
  {id: 'lessons', label: 'Хичээл', icon: Footprints},
  {id: 'code', label: 'C++', icon: Code2},
  {id: 'tasks', label: 'Даалгавар', icon: ClipboardList},
  {id: 'questions', label: 'Асуулт', icon: MessageCircleQuestion},
  {id: 'keys', label: 'Түлхүүр', icon: KeyRound},
  {id: 'agent', label: 'Agent', icon: Bot},
  {id: 'settings', label: 'Тохиргоо', icon: Settings2},
] as const;

/** The teacher's dashboard: /admin?tab=…, /admin/student/{uid}, /admin/topic/{id}, /admin/report. Everything shows the class picked at the top. */
export default function Admin({student, topic, report}: {student?: string; topic?: string; report?: boolean}) {
  const session = useSession();
  const {query} = useLocation();
  const {data: all, error} = useAdminData();
  // The class leaders' «started / done» put right from the real answers (./classWork).
  useClassWorkFix(all);
  useEffect(kickOnOpen, []);
  const picked = usePickedClass();
  const data = useMemo(() => (all ? forClass(all, picked) : null), [all, picked]);
  // On a phone the tabs scroll sideways: keep the open one in view.
  const nav = useRef<HTMLElement>(null);
  const where = `${query.get('tab')}/${student}/${topic}/${report}`;
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current=page]');
    const box = nav.current;
    if (el && box && (el.offsetLeft < box.scrollLeft || el.offsetLeft + el.offsetWidth > box.scrollLeft + box.clientWidth)) box.scrollTo({left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2});
  }, [where, session.admin]);
  const questions = useAllQuestions();
  const unanswered = (questions ?? []).filter((q) => !q.reply && data?.students.some((s) => s.uid === q.uid)).length;
  // The agents' work waiting for the teacher's say.
  const toDecide = (useAgentTasks(session.admin) ?? []).filter((t) => t.status === 'review').length;

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote title="Багшийн самбар" text="Багшийн бүртгэлээр нэвтэрнэ үү." />;
  if (!session.admin) return <CenterNote title="Энэ хуудсыг зөвхөн багш харна" />;

  const tab = TABS.find((t) => t.id === query.get('tab'))?.id ?? 'overview';
  return (
    <div className="mx-auto max-w-5xl py-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <h1 className="flex-auto text-xl font-bold sm:text-2xl">Багшийн самбар</h1>
        {!report && (
          <Link href="/admin/report" className="flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-1.5 text-sm font-medium text-neutral-300 hover:bg-neutral-800">
            <Printer size={15} /> Тайлан
          </Link>
        )}
      </div>
      <div className="print:hidden">{all && <ClassBar data={all} picked={picked} />}</div>
      <nav ref={nav} className="relative -mx-4 mt-3 flex overflow-x-auto border-b border-neutral-800 px-4 [scrollbar-width:none] sm:mx-0 sm:gap-1 sm:px-0 print:hidden">
        {TABS.map((t) => {
          const active = !report && (student ? 'students' : topic ? 'topics' : tab) === t.id;
          return (
            <Link
              key={t.id}
              href={`/admin?tab=${t.id}`}
              aria-current={active ? 'page' : undefined}
              className={`relative -mb-px flex min-w-[4.25rem] shrink-0 flex-col items-center gap-1 border-b-2 px-2 py-2 text-xs font-medium sm:min-w-0 sm:flex-row sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm ${active ? 'border-blue-500 text-neutral-50' : 'border-transparent text-neutral-400 hover:text-neutral-200'}`}
            >
              <t.icon size={18} className="sm:h-4 sm:w-4" /> {t.label}
              {t.id === 'questions' && unanswered > 0 && (
                <span className="absolute right-1 top-1 min-w-4 rounded-full bg-sky-500 px-1 text-center text-[10px] font-bold leading-4 text-black sm:static sm:ml-0.5">{unanswered}</span>
              )}
              {t.id === 'agent' && toDecide > 0 && (
                <span className="absolute right-1 top-1 min-w-4 rounded-full bg-amber-400 px-1 text-center text-[10px] font-bold leading-4 text-black sm:static sm:ml-0.5">{toDecide}</span>
              )}
            </Link>
          );
        })}
      </nav>
      {error && <p className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">Өгөгдөл уншихад алдаа гарлаа: {error}</p>}
      <div className="mt-5">
        {!data || !all ? (
          <Loading small />
        ) : student ? (
          <StudentDetail uid={student} data={all} />
        ) : report ? (
          <Report data={data} picked={picked} />
        ) : topic ? (
          <TopicEditor id={topic} data={data} />
        ) : tab === 'tasks' ? (
          <TasksTab data={data} picked={picked} />
        ) : tab === 'questions' ? (
          <QuestionsTab data={data} />
        ) : tab === 'topics' ? (
          <TopicsTab data={data} />
        ) : tab === 'exams' ? (
          <Exams data={data} test={query.get('test') ?? undefined} />
        ) : tab === 'students' ? (
          <Students data={data} all={all} picked={picked} />
        ) : tab === 'keys' ? (
          <Keys data={data} initial={query.get('test') ?? undefined} />
        ) : tab === 'bank' ? (
          <BankTab />
        ) : tab === 'video' ? (
          <VideoTab />
        ) : tab === 'lessons' ? (
          <LessonsTab data={data} />
        ) : tab === 'code' ? (
          <CodeTab data={data} />
        ) : tab === 'agent' ? (
          <AgentTab />
        ) : tab === 'settings' ? (
          <SettingsTab data={data} />
        ) : (
          <Overview data={data} test={query.get('test') ?? undefined} />
        )}
      </div>
    </div>
  );
}
