import {BarChart3, BookOpen, Bot, CalendarClock, ClipboardList, Code2, Footprints, KeyRound, Library, MessageCircleQuestion, PlayCircle, Printer, Settings2, Users} from 'lucide-react';
import {lazy, Suspense, useEffect, useMemo, useRef} from 'react';
import {CenterNote, LockedNote} from '../../components/Notices';
import {Link, useLocation} from '../../lib/router';
import {useAgentTasks} from '../../lib/agents';
import {useAllQuestions} from '../../lib/classroom';
import {usePickedClass} from '../../lib/classes';
import {useSession} from '../../lib/session';
import {ClassBar, forClass} from './Classes';
import {useAdminData} from './data';
import {useClassWorkFix} from './classWork';
import {NewDevice} from './SignIns';
import Loading from '../../components/Loading';
import {kickOnOpen} from '../../lib/pushKick';

// Each part of the dashboard comes down when it is opened (a tab's from the moment it is pointed at).
const PARTS = {
  overview: () => import('./Overview'),
  exams: () => import('./Exams'),
  students: () => import('./Students'),
  topics: () => import('./TopicsTab'),
  bank: () => import('./BankTab'),
  video: () => import('./VideoTab'),
  lessons: () => import('./LessonsTab'),
  code: () => import('./CodeTab'),
  tasks: () => import('./TasksTab'),
  questions: () => import('./QuestionsTab'),
  keys: () => import('./Keys'),
  agent: () => import('./AgentTab'),
  settings: () => import('./SettingsTab'),
  student: () => import('./StudentDetail'),
  topic: () => import('./TopicEditor'),
  report: () => import('./Report'),
};
const Overview = lazy(PARTS.overview);
const Exams = lazy(PARTS.exams);
const Students = lazy(PARTS.students);
const TopicsTab = lazy(PARTS.topics);
const BankTab = lazy(PARTS.bank);
const VideoTab = lazy(PARTS.video);
const LessonsTab = lazy(PARTS.lessons);
const CodeTab = lazy(PARTS.code);
const TasksTab = lazy(PARTS.tasks);
const QuestionsTab = lazy(PARTS.questions);
const Keys = lazy(PARTS.keys);
const AgentTab = lazy(PARTS.agent);
const SettingsTab = lazy(PARTS.settings);
const StudentDetail = lazy(PARTS.student);
const TopicEditor = lazy(PARTS.topic);
const Report = lazy(PARTS.report);
const fetchPart = (id: keyof typeof PARTS) => void PARTS[id]().catch(() => {});

// (In the order they are used: on a phone the first five are in sight.)
const TABS = [
  {id: 'overview', label: 'Анализ', icon: BarChart3},
  {id: 'tasks', label: 'Даалгавар', icon: ClipboardList},
  {id: 'questions', label: 'Асуулт', icon: MessageCircleQuestion},
  {id: 'students', label: 'Сурагчид', icon: Users},
  {id: 'topics', label: 'Сэдэв', icon: BookOpen},
  {id: 'bank', label: 'Бодлого', icon: Library},
  {id: 'exams', label: 'Шалгалт', icon: CalendarClock},
  {id: 'video', label: 'Видео', icon: PlayCircle},
  {id: 'lessons', label: 'Хичээл', icon: Footprints},
  {id: 'code', label: 'C++', icon: Code2},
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
  // The part's code comes alongside the students' data, not after it.
  const tab = TABS.find((t) => t.id === query.get('tab'))?.id ?? 'overview';
  const part = student ? 'student' : report ? 'report' : topic ? 'topic' : tab;
  useEffect(() => {
    if (session.admin) fetchPart(part);
  }, [session.admin, part]);
  const questions = useAllQuestions();
  const unanswered = (questions ?? []).filter((q) => !q.reply && data?.students.some((s) => s.uid === q.uid)).length;
  // The agents' work waiting for the teacher's say.
  const toDecide = (useAgentTasks(session.admin) ?? []).filter((t) => t.status === 'review').length;

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote title="Багшийн самбар" text="Багшийн бүртгэлээр нэвтэрнэ үү." />;
  if (!session.admin) return <CenterNote title="Энэ хуудсыг зөвхөн багш харна" />;

  return (
    <div className="mx-auto max-w-5xl py-4 print:max-w-none print:py-0" data-teacher>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <h1 className="flex-auto text-xl font-bold sm:text-2xl">Багшийн самбар</h1>
        {!report && (
          <Link href="/admin/report" className="hit flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-1.5 text-sm font-medium text-neutral-300 hover:bg-neutral-800">
            <Printer size={15} /> Тайлан
          </Link>
        )}
      </div>
      <NewDevice />
      <div className="print:hidden">{all && <ClassBar data={all} picked={picked} />}</div>
      <nav ref={nav} className="relative -mx-4 mt-3 flex overflow-x-auto border-b border-neutral-800 px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-x-1 sm:px-0 print:hidden">
        {TABS.map((t) => {
          const active = !report && (student ? 'students' : topic ? 'topics' : tab) === t.id;
          return (
            <Link
              key={t.id}
              href={`/admin?tab=${t.id}`}
              onPointerEnter={() => fetchPart(t.id)}
              onFocus={() => fetchPart(t.id)}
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
      <div className="mt-5 print:mt-0">
        <Suspense fallback={<Loading small />}>
          {!data || !all ? (
            <Loading small />
          ) : student ? (
            <StudentDetail uid={student} data={all} />
          ) : report ? (
            <Report data={data} all={all} picked={picked} />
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
        </Suspense>
      </div>
    </div>
  );
}
