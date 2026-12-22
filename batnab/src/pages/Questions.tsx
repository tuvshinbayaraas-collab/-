import {ChevronDown, Trash2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {InactiveNote, LockedNote} from '../components/Notices';
import AskedProblem, {problemHref} from '../components/AskedProblem';
import {Rich} from '../components/TopicParts';
import {deleteQuestion, markSeen, useMyQuestions, type Question} from '../lib/classroom';
import {formatDate, useMyResults} from '../lib/results';
import {Link} from '../lib/router';
import {isStudent, useSession} from '../lib/session';
import Loading from '../components/Loading';

const WAIT = 'Холбогдож байна. Хэдэн секундын дараа дахин дарна уу.';
/** When something last happened to a question: asked, explained or answered. */
const latest = (q: Question) => Math.max(q.at, q.reply?.at ?? 0, q.peer?.at ?? 0);

/** The problem asked about, folded; loaded (a test's too) only once opened. */
function Problem({ctx, href}: {ctx: Question['ctx']; href: string | null}) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="group mt-3" onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-neutral-400 hover:text-neutral-200 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={16} aria-hidden className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" /> Бодлого харах
      </summary>
      {opened && <AskedProblem ctx={ctx} href={href} />}
    </details>
  );
}

/**
 * /questions: the student's questions to the teacher and the answers, the freshest first, each with the problem it is
 * about folded away; opening the page marks answers as read. A question can be taken back while unanswered, deleted once
 * answered. Nothing is written before the database has answered (session.live).
 */
export default function Questions() {
  const session = useSession();
  const uid = isStudent(session) ? session.user!.uid : undefined;
  const questions = useMyQuestions(uid);
  const results = useMyResults();
  // The question whose button was pressed too early.
  const [early, setEarly] = useState<string | null>(null);
  useEffect(() => {
    if (!session.live) return;
    for (const q of questions ?? []) if ((q.reply || q.peer) && !q.seen) markSeen(q.uid, q.id).catch(() => {});
  }, [questions, session.live]);
  const remove = (q: Question, ask: string) => {
    if (!session.live) return setEarly(q.id);
    if (confirm(ask)) deleteQuestion(q).catch(() => {});
  };

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Асуултаа харахын тулд нэвтэрнэ үү." />;
  if (!uid)
    return session.admin ? (
      <p className="py-24 text-center text-neutral-400">Сурагчдын асуулт багшийн самбарын «Асуулт» хэсэгт байна.</p>
    ) : (
      <InactiveNote blocked={!!session.profile?.disabled} />
    );

  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6">
      <h1 className="text-2xl font-bold">Миний асуултууд</h1>
      {!questions ? (
        <Loading small what="Асуултуудыг ачаалж байна…" />
      ) : !questions.length ? (
        <p className="mt-4 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Бодлогын доорх «Багшаас асуух» товчоор асуугаарай.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {[...questions]
            .sort((a, b) => latest(b) - latest(a))
            .map((q) => {
              const href = problemHref(q.ctx, results);
              return (
                <li key={q.id} className={`rounded-2xl bg-neutral-900 p-4 ${(q.reply || q.peer) && !q.seen ? 'ring-1 ring-sky-400/50' : ''}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    {href ? (
                      <Link href={href} className="hit min-w-0 flex-[1_1_12rem] text-sm font-medium text-blue-300 [overflow-wrap:anywhere] hover:underline">
                        {q.ctx.label}
                      </Link>
                    ) : (
                      <span className="min-w-0 flex-[1_1_12rem] text-sm font-medium text-neutral-300 [overflow-wrap:anywhere]">{q.ctx.label}</span>
                    )}
                    <span className="text-xs text-neutral-500">{formatDate(q.at)}</span>
                  </div>
                  {q.ctx.q !== undefined && <Problem ctx={q.ctx} href={href} />}
                  <Rich text={q.text} className="mt-1 text-neutral-100" />
                  {q.peer && (
                    <div className="mt-3 rounded-xl bg-teal-500/10 p-3">
                      <p className="text-xs font-semibold text-teal-300">
                        Ангийн дарга {q.peer.name}-ийн тайлбар · {formatDate(q.peer.at)}
                      </p>
                      <Rich text={q.peer.text} className="mt-1 text-sm text-neutral-100" />
                    </div>
                  )}
                  {q.reply || q.peer ? (
                    <div className={q.reply ? 'mt-3 rounded-xl bg-sky-500/10 p-3' : 'mt-1'}>
                      {q.reply && (
                        <>
                          <p className="text-xs font-semibold text-sky-300">Багшийн хариу · {formatDate(q.reply.at)}</p>
                          <Rich text={q.reply.text} className="mt-1 text-sm text-neutral-100" />
                        </>
                      )}
                      <div className={`flex justify-end ${q.reply ? '-mb-2' : ''}`}>
                        <button
                          onClick={() => remove(q, 'Энэ асуулт, хариуг нь устгах уу?')}
                          className="flex min-h-11 items-center gap-1 rounded-full px-3 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-red-300"
                        >
                          <Trash2 size={13} /> Устгах
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2">
                      <span className="text-sm text-neutral-500">
                        Хариу хүлээж байна
                        {q.help ? ' (ангийн дарга ч тайлбарлаж болно)' : ''}
                      </span>
                      <button
                        onClick={() => remove(q, 'Энэ асуултыг буцааж авах уу?')}
                        className="ml-auto flex min-h-11 items-center gap-1 whitespace-nowrap rounded-full px-3 text-xs text-neutral-400 hover:bg-neutral-800"
                      >
                        <Trash2 size={13} /> Буцааж авах
                      </button>
                    </div>
                  )}
                  {!session.live && early === q.id && (
                    <p role="status" className="mt-2 text-sm text-amber-300">
                      {WAIT}
                    </p>
                  )}
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
