import {BookOpen, CheckCircle2, ChevronDown, School} from 'lucide-react';
import {useState} from 'react';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import Track from '../components/Track';
import {useClasses} from '../lib/classes';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {forClassOf, useDone, useProgress, useTopicsSeen, type Topic} from '../lib/topics';
import Loading from '../components/Loading';

/**
 * /topics: the lessons and problems the teacher has opened for the student's class (the teacher sees drafts too), one
 * short row each like the home page's: those under way first, then the ones not begun (the newest first in each), the
 * finished ones folded away at the end (the teacher: all of them, in their own order). «Дэлгэрэнгүй» opens every row's
 * intro and what it holds. The page shows its frame and the list's loading note at once; the order comes from how many
 * were done when last seen on this device, a row's count, bar and «Шинэ» when the student's answers do (until then no
 * «Шинэ», which would be wrong for a topic already begun). Nothing here writes, and nothing is loaded lazily.
 */
export default function Topics() {
  const session = useSession();
  const topics = useTopicsSeen();
  const uid = session.user && !session.admin ? session.user.uid : undefined;
  const progress = useProgress(uid);
  const counts = useDone(uid, topics, progress);
  const classes = useClasses();
  const [more, setMore] = useState(false);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Сэдвүүдийг үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;

  // (A student's first time on a device: the order isn't known before the answers, so the list waits for them.)
  const shown = session.admin || counts ? topics?.filter((t) => session.admin || forClassOf(t, session.profile?.class)) : undefined;
  // Every problem can be done (one without a right answer goes to the teacher to check).
  const doneIn = (t: Topic) => Math.min(counts?.[t.id] ?? 0, t.problems.length);
  const isDone = (t: Topic) => !session.admin && t.problems.length > 0 && doneIn(t) === t.problems.length;
  const finished = shown?.filter(isDone) ?? [];
  const open = session.admin
    ? (shown ?? [])
    : (shown ?? [])
        .filter((t) => !isDone(t))
        .reverse()
        .sort((a, b) => Number(doneIn(b) > 0) - Number(doneIn(a) > 0));
  const myClass = classes?.find((c) => c.id === session.profile?.class)?.name;
  const row = (t: Topic) => {
    const total = t.problems.length;
    const done = doneIn(t);
    // The teacher has no answers to wait for (useProgress gives `{}`); a student's come after the topics.
    const known = progress !== null || done > 0;
    const pics = t.lesson.filter((b) => b.t === 'img').length;
    const videos = t.lesson.filter((b) => b.t === 'vid').length + t.problems.filter((p) => p.vid).length;
    const answers = !session.admin && known && total > 0;
    const finished = answers && done === total;
    return (
      <li key={t.id} className="flex min-w-0">
        <Link href={`/topics/${t.id}`} className="row min-w-0 flex-1 flex-wrap gap-y-1 px-1 hover:bg-neutral-900">
          {finished ? <CheckCircle2 size={18} className="shrink-0 text-green-400" aria-hidden /> : <BookOpen size={18} className="shrink-0 text-neutral-400" aria-hidden />}
          {/* A long title wraps onto more lines by whole words (the count goes under it with big text): never cut
              short with «…». `max-w-full`: a word longer than the row breaks instead of sticking out. */}
          <div className="max-w-full flex-1">
            <p className="font-semibold leading-snug break-words">
              {/* (A space, not a margin: a badge on its own line starts at the edge.) */}
              {t.title}{' '}
              {!t.published && <span className="mr-1 inline-block rounded-full bg-neutral-800 px-2 py-0.5 align-middle text-xs font-medium text-neutral-300">Ноорог</span>}
              {answers && !done && <span className="inline-block rounded-full bg-blue-500/15 px-2 py-0.5 align-middle text-xs font-medium text-blue-300">Шинэ</span>}
            </p>
            {answers && done > 0 && done < total && <Track value={done} total={total} className="mt-1" />}
            {more && (
              <>
                {t.intro && <p className="type-sub mt-1 [overflow-wrap:anywhere]">{t.intro}</p>}
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-400">
                  {t.lesson.length > 0 && <span>Хичээл{pics > 0 && ` · ${pics} зураг`}</span>}
                  {(session.admin || !answers || done > 0) && <span>{total} бодлого</span>}
                  {pics === 0 && t.problems.some((p) => p.img) && <span>зурагтай</span>}
                  {videos > 0 && <span>{videos} видео</span>}
                </p>
              </>
            )}
          </div>
          {session.admin ? (
            <span className="type-sub shrink-0 tabular-nums">{total} бодлого</span>
          ) : total > 0 ? (
            known ? (
              // (Not begun: how many there are, which «0/8» doesn't say.)
              <span className="type-sub shrink-0 tabular-nums">{done ? `${done}/${total}` : `${total} бодлого`}</span>
            ) : (
              <span className="h-4 w-8 shrink-0 animate-pulse rounded bg-neutral-800" aria-hidden />
            )
          ) : null}
        </Link>
      </li>
    );
  };
  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6" data-topics>
      <PageHeader
        title="Сэдвүүд"
        side={
          <>
            {!session.admin && myClass && (
              <span className="type-sub flex items-center gap-1.5">
                <School size={15} aria-hidden /> {myClass}
              </span>
            )}
            {!!shown?.length && (
              <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="btn btn-quiet">
                Дэлгэрэнгүй <ChevronDown size={16} className={`transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            )}
          </>
        }
      />
      {session.admin && <p className="type-sub mt-1">Сурагчид ингэж харна. Засах бол багшийн самбарын Сэдэв хэсэгт орно.</p>}

      {!shown ? (
        <Loading small what="Сэдвүүдийг ачаалж байна…" />
      ) : !shown.length ? (
        <p className="card type-sub mt-4 text-center">Багш одоогоор сэдэв оруулаагүй байна.</p>
      ) : (
        <>
          {open.length > 0 ? (
            <ul className="rows mt-3 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6" data-topics-list>
              {open.map(row)}
            </ul>
          ) : (
            <p className="card type-sub mt-4 flex items-center gap-2">
              <CheckCircle2 size={18} className="shrink-0 text-green-400" aria-hidden /> Бүх сэдвийн бодлогыг бодсон.
            </p>
          )}
          {finished.length > 0 && (
            <details className="group mt-6" data-topics-done>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                <h2 className="type-section">Хийсэн</h2>
                <span className="type-sub tabular-nums">{finished.length}</span>
                <ChevronDown size={18} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="rows grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6">{finished.map(row)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
