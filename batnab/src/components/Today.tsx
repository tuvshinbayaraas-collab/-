import {BadgeCheck, CheckCircle2, ChevronRight, ClipboardList, Flame, Megaphone, MessageCircleQuestion, NotebookPen, X, Zap} from 'lucide-react';
import {useState} from 'react';
import {useAnnouncements, useMyQuestions} from '../lib/classroom';
import {dailyLeft, SIZE} from '../lib/daily';
import {NOTE_DAYS, useClassNotes, useHelpQueue, waitingHelp} from '../lib/lead';
import {forClass} from '../lib/live';
import {liveOn, useLiveQuiz} from '../lib/liveQuiz';
import {dueCount, useMistakes} from '../lib/mistakes';
import {usePrefs} from '../lib/prefs';
import {useWide} from '../lib/wide';
import {AyanCard} from './Ayan';
import ClassGoal from './ClassGoal';
import ClassPolls from './ClassPolls';
import Polls from './Polls';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {doneToday, liveStreak, rested, useStats} from '../lib/stats';
import {dueLeft, nextTask, toDo, useTasksSeen, type Task} from '../lib/tasks';
import {dayLabel, useNow} from '../lib/time';
import {useTopics} from '../lib/topics';

const DAY = 86_400_000;
const HIDDEN = 'batnab.announcements.hidden';
const hiddenIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN) ?? '[]');
  } catch {
    return [];
  }
};

/**
 * The top of a student's home page: notes from the teacher, polls, assignments, today's practice, the notebook, answers.
 * `examOn`: an exam is running, so it is the page's main thing and nothing here is.
 */
export default function Today({uid, classId, examOn}: {uid: string; classId?: string; examOn?: boolean}) {
  const now = useNow(60_000);
  const announcements = useAnnouncements();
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
  const tasks = useTasksSeen(uid, classId);
  return (
    <div className="mt-4 space-y-3">
      {liveNow && (
        <Link href="/live" className={`flex flex-wrap items-center gap-3 ${examOn ? 'card' : 'card-main'}`}>
          <Zap size={24} className="shrink-0 text-neutral-300" />
          <span className="min-w-0 flex-1">
            <span className="type-section block">Live тэмцээн эхэллээ!</span>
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
            <span className="type-sub block">{toHelp > 0 ? `${toHelp} асуулт тайлбар хүлээж байна` : 'Сануулга, зарлал, асуултад туслах'}</span>
          </span>
          {toHelp > 0 && <span className="min-w-6 rounded-full bg-blue-500 px-1.5 text-center text-xs font-bold leading-6 text-black">{toHelp}</span>}
          <ChevronRight size={18} className="shrink-0 text-neutral-500" />
        </Link>
      )}

      <Polls uid={uid} classId={classId} />
      <ClassPolls uid={uid} classId={classId} />

      {tasks && <TasksLine tasks={tasks} />}

      <DailyCard uid={uid} classId={classId} quiet={examOn || !!liveNow} />
      {!examOn && <AyanCard uid={uid} />}

      {/* On a computer they're down the side of the page, with their names (Home). */}
      {!wide && <Shortcuts uid={uid} full={prefs.fullCards} />}
    </div>
  );
}

/**
 * The homework in one small line: the one due first and straight to it (the menu's «Даалгавар», with how many are left,
 * has them all), and how many are past their time. Every one done: that, until their time is over; none given: nothing.
 */
function TasksLine({tasks}: {tasks: Task[]}) {
  const now = useNow(60_000);
  const left = toDo(tasks, now);
  const task = nextTask(tasks, now);
  const over = left.filter((t) => t.over && t !== task).length;
  if (!task && !tasks.some((t) => t.due > now)) return null;
  return (
    <Link href={task?.href ?? '/tasks'} className="card flex items-center gap-3 hover:bg-neutral-800" data-home-tasks={left.length}>
      {task ? <ClipboardList size={22} className="shrink-0 text-neutral-400" /> : <CheckCircle2 size={22} className="shrink-0 text-green-400" />}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{task?.title ?? 'Даалгавар'}</span>
        <span className="type-sub block">
          {task ? (
            <>
              Даалгавар: <span className={task.over ? 'text-red-400' : ''}>{dueLeft(task.due, now).toLowerCase()}</span>
              {over > 0 && !task.over && <span className="text-red-400">, {over} нь хэтэрсэн</span>}
            </>
          ) : (
            'Бүгдийг нь хийсэн'
          )}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-neutral-500" />
    </Link>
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
  // Begun on this device: how many are left, and on from there.
  const left = done ? 0 : dailyLeft(uid);
  const say = done
    ? `Өнөөдөр хийсэн.${goal ? ' Ангидаа 1 өдөр нэмсэн.' : ''}`
    : left
      ? `${left} бодлого үлдсэн`
      : rested(stats)
        ? 'Өчигдөр амарсан. Өнөөдөр хийвэл streak үргэлжилнэ.'
        : `${SIZE} бодлого`;
  return (
    <section aria-labelledby="daily-card" className={main ? 'card-main' : 'card'} data-today={done ? 'done' : 'todo'}>
      {/* (The button beside the name where it fits, under it on a narrow phone.) */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="max-w-full flex-auto">
          <div className="flex flex-wrap items-center gap-x-3">
            <h2 id="daily-card" className="type-section flex items-center gap-2">
              {done && <CheckCircle2 size={20} className="shrink-0 text-green-400" />}
              Өдрийн дасгал
            </h2>
            {streak > 0 && (
              <span className="flex items-center gap-1 text-base font-bold tabular-nums text-orange-300">
                <Flame size={18} aria-hidden /> <span className="sr-only">Streak </span>
                {streak}
              </span>
            )}
          </div>
          <p className="type-sub mt-0.5">{say}</p>
        </div>
        {!done && (
          <Link href="/daily" className={`btn press ml-auto ${main ? 'btn-main' : 'btn-quiet'}`}>
            {left ? 'Үргэлжлүүлэх' : 'Эхлэх'}
            <ChevronRight size={18} />
          </Link>
        )}
      </div>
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
