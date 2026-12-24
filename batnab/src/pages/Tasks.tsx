import {BookOpen, CheckCircle2, ChevronDown, ChevronRight, ListChecks} from 'lucide-react';
import {useState} from 'react';
import Empty from '../components/Empty';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import Track from '../components/Track';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {dueLeft, useTasksSeen, type Task} from '../lib/tasks';
import {clock, dayLabel, useNow} from '../lib/time';

const FULL = 'batnab.tasks.full';
const DAY = 86_400_000;

/**
 * /tasks: what the teacher gave the student's class to do. A line each (the name and how long is left); «Дэлгэрэнгүй»
 * (kept on this device) adds the day it is due and how far they are. To do first, then those whose time is over, and the
 * ones done folded away.
 */
export default function Tasks() {
  const session = useSession();
  const now = useNow(60_000);
  const tasks = useTasksSeen(session.user?.uid, session.profile?.class);
  const [full, setFull] = useState(() => {
    try {
      return localStorage.getItem(FULL) === '1';
    } catch {
      return false;
    }
  });
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;

  const turn = () => {
    setFull(!full);
    try {
      localStorage.setItem(FULL, full ? '0' : '1');
    } catch {
      // storage blocked: for this visit only
    }
  };
  const todo = tasks?.filter((t) => !t.done && !t.over) ?? [];
  const over = tasks?.filter((t) => t.over).reverse() ?? [];
  const done = tasks?.filter((t) => t.done).reverse() ?? [];
  const list = (ts: Task[]) => (
    <ul className="rows">
      {ts.map((t) => (
        <Row key={t.id} t={t} now={now} full={full} />
      ))}
    </ul>
  );
  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6" data-tasks>
      <PageHeader
        title="Даалгавар"
        side={
          !!tasks?.length && (
            <button type="button" onClick={turn} aria-expanded={full} className="btn btn-quiet">
              Дэлгэрэнгүй <ChevronDown size={16} className={`transition-transform ${full ? 'rotate-180' : ''}`} aria-hidden />
            </button>
          )
        }
      />
      {session.admin && (
        <p className="type-sub mt-1">
          Сурагчид ингэж харна.{' '}
          <Link href="/admin?tab=tasks" className="hit text-blue-400 hover:underline">
            Даалгавар өгөх
          </Link>
        </p>
      )}
      {!tasks ? (
        <Loading small what="Даалгавруудыг ачаалж байна…" />
      ) : !tasks.length ? (
        session.admin ? <Empty>Одоогоор даалгавар алга.</Empty> : <Empty href="/daily" go="Өдрийн дасгал">Багш даалгавар өгөхөөр энд гарна.</Empty>
      ) : (
        <div className="mt-3 space-y-7">
          {todo.length > 0 ? list(todo) : <p className="card type-sub flex items-center gap-2"><CheckCircle2 size={18} className="shrink-0 text-green-400" /> {over.length ? 'Шинэ даалгавар алга.' : 'Бүгдийг нь хийсэн байна.'}</p>}
          {over.length > 0 && (
            <section>
              <h2 className="type-section">Хугацаа нь өнгөрсөн</h2>
              <p className="type-sub mb-1">Одоо хийвэл «Хоцорч хийсэн» гэж гарна.</p>
              {list(over)}
            </section>
          )}
          {done.length > 0 && (
            <details className="group" data-tasks-done>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                <h2 className="type-section">Хийсэн</h2>
                <span className="type-sub tabular-nums">{done.length}</span>
                <ChevronDown size={18} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              {list(done)}
            </details>
          )}
        </div>
      )}
    </div>
  );
}

/** One assignment: a line, or with the day it is due and how far they are (`full`). */
function Row({t, now, full}: {t: Task; now: number; full: boolean}) {
  const soon = !t.done && !t.over && t.due - now < DAY;
  const Icon = t.done ? CheckCircle2 : t.kind === 'test' ? ListChecks : BookOpen;
  const left = t.done ? (t.late ? 'Хоцорч хийсэн' : full ? 'Хийсэн' : '') : t.over ? (full ? 'Хийгээгүй' : dayLabel(t.due)) : dueLeft(t.due, now);
  return (
    <li className="flex min-w-0">
      <Link href={t.href} className="row min-w-0 flex-1 px-1 hover:bg-neutral-900">
        <Icon size={18} className={`shrink-0 ${t.done ? 'text-green-400' : 'text-neutral-400'}`} aria-hidden />
        <span className="min-w-0 flex-1">
          {/* A short name has the rest beside it, a long one under it. */}
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className={`max-w-full flex-auto font-semibold leading-snug break-words ${t.done ? 'text-neutral-300' : ''}`}>{t.title}</span>
            {!full && !t.done && t.count > 0 && (
              <span className="type-sub shrink-0 tabular-nums">
                {t.count}/{t.total}
                <span className="sr-only"> бодсон</span>
              </span>
            )}
            {left && <span className={`shrink-0 text-sm ${soon ? 'font-semibold text-amber-300' : t.over ? 'text-red-400' : 'text-neutral-300'}`}>{left}</span>}
          </span>
          {full && (
            <>
              <span className="type-sub mt-0.5 block">
                {dayLabel(t.due)} {clock(t.due)} хүртэл
                {t.kind === 'topic' && <span className="block">{t.total} бодлогоос {t.count} бодсон</span>}
              </span>
              {t.kind === 'topic' && !t.done && t.count > 0 && <Track value={t.count} total={t.total} className="mt-1.5" />}
            </>
          )}
        </span>
        <ChevronRight size={16} className="shrink-0 text-neutral-500" aria-hidden />
      </Link>
    </li>
  );
}
