import {BadgeCheck, CheckCircle2, ChevronRight, ClipboardList, Flame, Megaphone, MessageCircleQuestion, NotebookPen, X, Zap} from 'lucide-react';
import {useState} from 'react';
import {useAnnouncements, useAssignments, useMyQuestions, type Assignment} from '../lib/classroom';
import {NOTE_DAYS, useClassNotes, useHelpQueue, waitingHelp} from '../lib/lead';
import {forClass} from '../lib/live';
import {liveOn, useLiveQuiz} from '../lib/liveQuiz';
import {dueCount, useMistakes} from '../lib/mistakes';
import {usePrefs} from '../lib/prefs';
import {useWide} from '../lib/wide';
import ClassGoal from './ClassGoal';
import ClassPolls from './ClassPolls';
import Polls from './Polls';
import {useMyResults} from '../lib/results';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {doneToday, liveStreak, useStats} from '../lib/stats';
import {dayLabel, useNow} from '../lib/time';
import {forClassOf, useProgress, useTopics, type Progress, type Topic} from '../lib/topics';
import {testInfo} from '../tests';

const DAY = 86_400_000;
const HIDDEN = 'batnab.announcements.hidden';
const hiddenIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN) ?? '[]');
  } catch {
    return [];
  }
};

/** "2 өдөр үлдсэн", "5 цаг үлдсэн", "Хугацаа хэтэрсэн". */
export function dueLeft(due: number, now: number) {
  const ms = due - now;
  if (ms < 0) return 'Хугацаа хэтэрсэн';
  if (ms >= DAY) return `${Math.floor(ms / DAY)} өдөр үлдсэн`;
  if (ms >= 3600_000) return `${Math.floor(ms / 3600_000)} цаг үлдсэн`;
  return `${Math.max(1, Math.round(ms / 60_000))} мин үлдсэн`;
}

/** How far a student is with an assignment: done (and when), or how many problems so far. */
export function assignmentState(a: Assignment, topics: Topic[] | null, progress: Progress | null | undefined, results: {test: string; at: number}[]) {
  if (a.kind === 'test') {
    const at = results.filter((r) => r.test === a.ref && r.at >= a.createdAt).map((r) => r.at);
    return {done: at.length > 0, late: at.length > 0 && Math.min(...at) > a.due, count: 0, total: 0};
  }
  const t = topics?.find((x) => x.id === a.ref);
  const ps = t?.problems ?? [];
  const mine = progress?.[a.ref] ?? {};
  const answered = ps.filter((p) => mine[p.id]);
  const last = Math.max(0, ...answered.map((p) => mine[p.id].at));
  const done = ps.length > 0 && answered.length === ps.length;
  return {done, late: done && last > a.due, count: answered.length, total: ps.length};
}

export const assignmentTitle = (a: Assignment, topics: Topic[] | null) => (a.kind === 'test' ? (testInfo(a.ref)?.title ?? a.ref) : (topics?.find((t) => t.id === a.ref)?.title ?? 'Устгагдсан сэдэв'));

/** Whether a student of `classId` is shown an assignment: for their class, and its test or topic is there for them to open. */
export const assignmentFor = (a: Assignment, topics: Topic[], classId: string | undefined) =>
  forClass(a.classes, classId) && (a.kind === 'test' ? !!testInfo(a.ref) : topics.some((t) => t.id === a.ref && forClassOf(t, classId)));

/**
 * The top of a student's home page: notes from the teacher, polls, assignments, today's practice, the notebook, answers.
 * `examOn`: an exam is running, so it is the page's main thing and nothing here is.
 */
export default function Today({uid, classId, examOn}: {uid: string; classId?: string; examOn?: boolean}) {
  const now = useNow(60_000);
  const announcements = useAnnouncements();
  const assignments = useAssignments();
  const topics = useTopics();
  const progress = useProgress(uid);
  const myResults = useMyResults();
  const results = myResults ?? [];
  const [hidden, setHidden] = useState(hiddenIds);
  const prefs = usePrefs();
  const live = useLiveQuiz();
  const wide = useWide();

  const notes = (announcements ?? []).filter((a) => forClass(a.classes, classId) && a.at > now - 21 * DAY && !hidden.includes(a.id)).slice(0, 3);
  // The class leader's notes (a week), hidden here as the teacher's are.
  const classNotes = (useClassNotes(classId) ?? []).filter((n) => n.at > now - NOTE_DAYS * DAY && !hidden.includes(`cn:${n.nid}:${n.at}`));
  const lead = useSession().profile?.lead === true && !!classId;
  const settings = useSettings();
  const helpOn = lead && settings?.leadHelp !== false;
  const queue = useHelpQueue(classId, helpOn);
  // Classmates' questions no leader has explained yet (not one's own).
  const toHelp = waitingHelp(queue, uid, now).length;
  const tasks = (assignments ?? []).filter((a) => a.due > now - 3 * DAY && !!topics && assignmentFor(a, topics, classId));
  const hide = (id: string) => {
    const next = [...hidden, id].slice(-50);
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN, JSON.stringify(next));
    } catch {
      // storage blocked: it shows again next time
    }
  };

  const liveNow = liveOn(live, now) && forClass(live.classes, classId) ? live : null;
  return (
    <div className="mt-4 space-y-3">
      {liveNow && (
        <Link href="/live" className={`flex flex-wrap items-center gap-3 ${examOn ? 'card' : 'card-main'}`}>
          <Zap size={24} className="shrink-0 text-neutral-300" />
          <span className="min-w-0 flex-1">
            <span className="type-section block">Шууд тэмцээн эхэллээ!</span>
            <span className="type-sub block break-words">{liveNow.title}</span>
          </span>
          <span className={`btn ${examOn ? 'btn-quiet' : 'btn-main'}`}>
            Нэгдэх <ChevronRight size={18} />
          </span>
        </Link>
      )}
      {notes.map((a) => (
        <div key={a.id} className="card flex gap-3">
          <Megaphone size={20} className="mt-0.5 shrink-0 text-neutral-400" />
          <div className="min-w-0 flex-1">
            <p className="type-sub font-semibold">Багшийн зарлал · {dayLabel(a.at)}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-100 break-words">{a.text}</p>
          </div>
          <button onClick={() => hide(a.id)} aria-label="Нуух" className="hit -mr-1 -mt-1 h-fit rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800">
            <X size={16} />
          </button>
        </div>
      ))}

      {classNotes.map((n) => (
        <div key={n.nid} className="card flex gap-3">
          <BadgeCheck size={20} className="mt-0.5 shrink-0 text-neutral-400" />
          <div className="min-w-0 flex-1">
            <p className="type-sub font-semibold">
              Ангийн дарга {n.name} · {dayLabel(n.at)}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-100 break-words">{n.text}</p>
          </div>
          <button onClick={() => hide(`cn:${n.nid}:${n.at}`)} aria-label="Нуух" className="hit -mr-1 -mt-1 h-fit rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800">
            <X size={16} />
          </button>
        </div>
      ))}

      {lead && (
        <Link href={toHelp > 0 ? '/lead?tab=help' : '/lead'} className="card flex items-center gap-3 hover:bg-neutral-800">
          <BadgeCheck size={22} className="shrink-0 text-neutral-400" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Ангийн даргын самбар</span>
            <span className="type-sub block">{toHelp > 0 ? `${toHelp} асуулт таны тайлбарыг хүлээж байна` : 'Сануулга, зарлал, ангийнхандаа туслах, бодлогын алдаа'}</span>
          </span>
          {toHelp > 0 && <span className="min-w-6 rounded-full bg-blue-500 px-1.5 text-center text-xs font-bold leading-6 text-black">{toHelp}</span>}
          <ChevronRight size={18} className="shrink-0 text-neutral-500" />
        </Link>
      )}

      <Polls uid={uid} classId={classId} />
      <ClassPolls uid={uid} classId={classId} />

      {tasks.length > 0 && (
        <section className="card">
          <h2 className="type-section flex items-center gap-2">
            <ClipboardList size={18} className="text-neutral-400" /> Даалгавар
          </h2>
          <ul className="mt-2 divide-y divide-neutral-800">
            {tasks.map((a) => {
              const st = assignmentState(a, topics, progress, results);
              const over = !st.done && a.due < now;
              return (
                <li key={a.id}>
                  <Link href={a.kind === 'test' ? `/test/${a.ref}` : `/topics/${a.ref}`} className="flex items-center gap-3 py-2.5">
                    {st.done ? (
                      <CheckCircle2 size={20} className="shrink-0 text-green-400" />
                    ) : (
                      <span className={`h-5 w-5 shrink-0 rounded-full border-2 ${over ? 'border-red-400' : 'border-neutral-600'}`} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={`block font-medium break-words ${st.done ? 'text-neutral-400 line-through decoration-neutral-600' : ''}`}>
                        {a.kind === 'test' ? 'Тест: ' : 'Сэдэв: '}
                        {assignmentTitle(a, topics)}
                      </span>
                      <span className={`block text-sm ${over ? 'text-red-400' : 'text-neutral-400'}`}>
                        {st.done ? (st.late ? 'Хоцорч хийсэн' : 'Хийсэн') : dueLeft(a.due, now)}
                        {!st.done && a.kind === 'topic' && st.total > 0 && ` · ${st.count}/${st.total}`}
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <DailyCard uid={uid} classId={classId} quiet={examOn || !!liveNow} />

      {/* On a computer they're down the side of the page, with their names (Home). */}
      {!wide && <Shortcuts uid={uid} full={prefs.fullCards} />}
    </div>
  );
}

/**
 * «Өдрийн дасгал»: the one thing to do each day, and under it the class's week of it (ClassGoal). Until it is done it
 * is the page's main card with the filled button, unless something running now is (`quiet`: an exam, a live quiz).
 */
function DailyCard({uid, classId, quiet}: {uid: string; classId?: string; quiet?: boolean}) {
  const stats = useStats(uid);
  const settings = useSettings();
  const streak = liveStreak(stats);
  const done = doneToday(stats);
  const goal = !!classId && !!settings?.classGoal;
  const main = !done && !quiet;
  return (
    <section aria-labelledby="daily-card" className={main ? 'card-main' : 'card'} data-today={done ? 'done' : 'todo'}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="daily-card" className="type-section flex items-center gap-2">
          {done && <CheckCircle2 size={20} className="shrink-0 text-green-400" />}
          Өдрийн дасгал
        </h2>
        {streak > 0 && (
          <span className="flex items-center gap-1 text-base font-bold tabular-nums text-orange-300">
            <Flame size={18} aria-hidden /> <span className="sr-only">Цуваа </span>
            {streak}
          </span>
        )}
      </div>
      <p className="type-sub mt-0.5">{done ? (goal ? 'Өнөөдөр хийсэн. Ангидаа 1 өдөр нэмсэн.' : 'Өнөөдөр хийсэн.') : goal ? 'Хийвэл ангидаа +1 өдөр' : 'Өдөр бүр хэдэн бодлого'}</p>
      {!done && (
        <Link href="/daily" className={`btn press mt-3 w-full ${main ? 'btn-main' : 'btn-quiet'}`}>
          Эхлэх
          <ChevronRight size={18} />
        </Link>
      )}
      {goal && <ClassGoal uid={uid} cls={classId} />}
    </section>
  );
}

/** The notebook and the questions, each with what's waiting there. */
function useShortcuts(uid: string) {
  const mistakes = useMistakes(uid);
  const topics = useTopics();
  const questions = useMyQuestions(uid);
  // As many as the notebook lists today (one taken off by the teacher since isn't counted).
  const due = dueCount(mistakes, topics);
  const replies = (questions ?? []).filter((q) => q.reply && !q.seen).length;
  return [
    {
      href: '/mistakes',
      icon: NotebookPen,
      title: 'Алдааны дэвтэр',
      text: due ? `${due} бодлого давтах` : 'Өнөөдөр давтах зүйл алга',
      badge: due,
    },
    {
      href: '/questions',
      icon: MessageCircleQuestion,
      title: 'Асуултууд',
      text: replies ? `Багш ${replies} асуултад хариулсан` : 'Багшаас асуух',
      badge: replies,
    },
  ];
}

/**
 * The notebook and the questions: the icon and the name (a number when there is something to do), or with what waits
 * there too (`full`, the "Тохиргоо" choice, and always down the side on a computer: `stack`).
 */
export function Shortcuts({uid, full, stack, className = ''}: {uid: string; full?: boolean; stack?: boolean; className?: string}) {
  const cards = useShortcuts(uid);
  if (full || stack)
    return (
      <div className={`grid gap-3 ${stack ? '' : 'sm:grid-cols-3'} ${className}`}>
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card flex items-center gap-3 hover:bg-neutral-800">
            <c.icon size={22} className={`shrink-0 ${c.badge > 0 ? 'text-neutral-100' : 'text-neutral-500'}`} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{c.title}</span>
              <span className="type-sub block">{c.text}</span>
            </span>
            {stack && c.badge > 0 && <span className="min-w-6 rounded-full bg-blue-500 px-1.5 text-center text-xs font-bold leading-6 text-black">{c.badge}</span>}
          </Link>
        ))}
      </div>
    );
  return (
    <div className={`grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3 ${className}`}>
      {cards.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          title={`${c.title}: ${c.text}`}
          aria-label={`${c.title}: ${c.text}`}
          className="card flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-3 hover:bg-neutral-800"
        >
          {/* The number sits on the sign it counts. */}
          <span className="relative">
            <c.icon size={22} className={c.badge > 0 ? 'text-neutral-100' : 'text-neutral-500'} />
            {c.badge > 0 && <span className="absolute -top-2 left-5 min-w-5 rounded-full bg-blue-500 px-1.5 text-center text-xs font-bold leading-5 text-black ring-2 ring-neutral-900">{c.badge}</span>}
          </span>
          {/* The name under the sign: a sign alone doesn't say where it goes. */}
          <span className="max-w-full text-center text-sm text-neutral-300">{c.title}</span>
        </Link>
      ))}
    </div>
  );
}
