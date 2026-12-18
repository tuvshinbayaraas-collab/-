import {BookOpen, CheckCircle2, ChevronDown, School} from 'lucide-react';
import {useState} from 'react';
import {InactiveNote, LockedNote} from '../components/Notices';
import {useClasses} from '../lib/classes';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {forClassOf, useProgress, useTopics} from '../lib/topics';
import Loading from '../components/Loading';

/**
 * /topics: the lessons and problems the teacher has opened for the student's class (the teacher sees drafts too), one
 * short row each like the home page's. «Дэлгэрэнгүй» opens every row's intro and what it holds. The page shows its frame
 * and the list's loading note at once; a row's count, bar and «Шинэ» come when the student's answers do (until then no
 * «Шинэ», which would be wrong for a topic already begun). Nothing here writes, and nothing is loaded lazily.
 */
export default function Topics() {
  const session = useSession();
  const topics = useTopics();
  const progress = useProgress(session.user && !session.admin ? session.user.uid : undefined);
  const classes = useClasses();
  const [more, setMore] = useState(false);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Сэдвүүдийг үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;

  const shown = topics?.filter((t) => session.admin || forClassOf(t, session.profile?.class));
  const myClass = classes?.find((c) => c.id === session.profile?.class)?.name;
  // The teacher has no answers to wait for (useProgress gives `{}`); a student's come after the topics.
  const known = progress !== null;
  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6" data-topics>
      <header>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 grow text-xl font-bold sm:text-2xl">Сэдвүүд</h1>
          {!session.admin && myClass && (
            <span className="flex items-center gap-1.5 text-sm text-neutral-400">
              <School size={15} /> {myClass}
            </span>
          )}
          {!!shown?.length && (
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="hit flex items-center gap-1 text-sm text-blue-400 hover:underline">
              Дэлгэрэнгүй <ChevronDown size={16} className={`transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden />
            </button>
          )}
        </div>
        {session.admin && <p className="mt-1 text-sm text-neutral-400">Сурагчид ингэж харна. Засах бол багшийн самбарын Сэдэв хэсэгт орно.</p>}
      </header>

      {!shown ? (
        <Loading small what="Сэдвүүдийг ачаалж байна…" />
      ) : !shown.length ? (
        <p className="mt-8 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Багш одоогоор сэдэв оруулаагүй байна.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2" data-topics-list>
          {shown.map((t) => {
            // Every problem can be done (one without a right answer goes to the teacher to check).
            const mine = progress?.[t.id] ?? {};
            const done = t.problems.filter((p) => mine[p.id]).length;
            const total = t.problems.length;
            const pics = t.lesson.filter((b) => b.t === 'img').length;
            const videos = t.lesson.filter((b) => b.t === 'vid').length + t.problems.filter((p) => p.vid).length;
            const answers = !session.admin && known && total > 0;
            const finished = answers && done === total;
            return (
              <li key={t.id} className="flex min-w-0">
                <Link href={`/topics/${t.id}`} className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
                  {finished ? <CheckCircle2 size={18} className="shrink-0 text-green-400" aria-hidden /> : <BookOpen size={18} className="shrink-0 text-violet-300" aria-hidden />}
                  {/* A long title wraps onto more lines by whole words (the count goes under it with big text): never cut
                      short with «…». `max-w-full`: a word longer than the row breaks instead of sticking out. */}
                  <div className="max-w-full flex-1">
                    <p className="font-semibold leading-snug break-words">
                      {t.title}
                      {!t.published && <span className="ml-2 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 align-middle text-xs font-medium text-amber-300">Ноорог</span>}
                      {answers && !done && <span className="ml-2 inline-block rounded-full bg-blue-500/15 px-2 py-0.5 align-middle text-xs font-medium text-blue-300">Шинэ</span>}
                    </p>
                    {answers && done > 0 && done < total && (
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-neutral-800">
                        <div className="bar h-full rounded-full bg-violet-400" style={{transform: `translateX(${(done / total) * 100 - 100}%)`}} />
                      </div>
                    )}
                    {more && (
                      <>
                        {t.intro && <p className="mt-1 text-sm text-neutral-400 [overflow-wrap:anywhere]">{t.intro}</p>}
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
                          {t.lesson.length > 0 && <span>Хичээл{pics > 0 && ` · ${pics} зураг`}</span>}
                          <span>{total} бодлого</span>
                          {pics === 0 && t.problems.some((p) => p.img) && <span>зурагтай</span>}
                          {videos > 0 && <span>{videos} видео</span>}
                        </p>
                      </>
                    )}
                  </div>
                  {session.admin ? (
                    <span className="shrink-0 text-sm tabular-nums text-neutral-400">{total} бодлого</span>
                  ) : total > 0 ? (
                    known ? (
                      <span className="shrink-0 text-sm tabular-nums text-neutral-400">
                        {done}/{total}
                      </span>
                    ) : (
                      <span className="h-4 w-8 shrink-0 animate-pulse rounded bg-neutral-800" aria-hidden />
                    )
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
