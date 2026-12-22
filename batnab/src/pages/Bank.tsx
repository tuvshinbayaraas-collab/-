import {ChevronDown, ChevronLeft, ChevronRight, Flame, Library, Target, TrendingUp} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {InactiveNote, LockedNote} from '../components/Notices';
import SolveCard from '../components/SolveCard';
import Loading from '../components/Loading';
import {answerBank, bankKey, examGrid, pathTo, VARIANTS, useBankAnswers, useFolderProblems, useProblemsOf, usePublishedFolders, useStatsOf, within, type BankAnswer, type BankFolder, type BankProblem} from '../lib/bank';
import {DAILY, dailyPick, recentFolders, weekDays} from '../lib/bankStudy';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession} from '../lib/session';
import {doneToday, practised, useStats} from '../lib/stats';
import {problemNos, verdict} from '../lib/topics';
import {BankPath, FolderButton} from './admin/BankParts';

/** Problems shown at once (a big folder is shown in parts, its pictures loaded as they come). */
const PART = 20;
const go = (fid: string) => navigate(fid ? `/bank?folder=${encodeURIComponent(fid)}` : '/bank');
const label = (folders: BankFolder[], fid: string) =>
  pathTo(folders, fid)
    .map((f) => f.name)
    .join(' › ');

/** Said when a problem is answered before the database has answered the session (see useSend). */
const WAIT = 'Холбогдож байна. Хэдэн секундын дараа дахин дарна уу.';
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/**
 * What stands in the place of a list that is still on its way: pulsing boxes (no sentence that could be wrong, no «…»),
 * and after a while a word on what may be wrong.
 */
function Waiting({boxes = 3, tall = false}: {boxes?: number; tall?: boolean}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" data-waiting>
      <span className="sr-only">Ачаалж байна</span>
      <div aria-hidden className="space-y-2">
        {Array.from({length: boxes}, (_, i) => (
          <div key={i} className={`animate-pulse rounded-2xl bg-neutral-900 motion-reduce:animate-none ${tall ? 'h-40' : 'h-14'}`} />
        ))}
      </div>
      {slow && (
        <p className="mt-3 text-sm text-neutral-300">
          Удаж байна. Интернэтээ шалгаарай. Хариулт, дүн устахгүй.{' '}
          <button type="button" onClick={() => location.reload()} className="hit font-semibold text-blue-400 underline">
            Дахин оролдох
          </button>
        </p>
      )}
    </div>
  );
}

/**
 * Answers are written only once the database has answered the session (session.live): before it the profile here is what
 * this phone kept. Gives each problem its `send` (for SolveCard); not live, it says so, and the pick stays.
 */
function useSend(uid: string | null) {
  const {live} = useSession();
  return (p: BankProblem) => (a: string) => (live && uid ? answerBank(uid, p, a) : Promise.reject(new Error(WAIT)));
}

/**
 * How many of these answered problems are right, once their right answers are read: null until then, and null too when
 * none of them has a right answer yet (then «0 зөв» would say something it doesn't know).
 */
function useRight(ps: BankProblem[], answers: Record<string, BankAnswer>) {
  const done = ps.filter((p) => answers[p.id]);
  const sig = done.map((p) => `${p.folder}/${p.id}`).join(',');
  const [right, setRight] = useState<{sig: string; n: number | null} | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all(done.map((p) => bankKey(p).then((k) => (k ? (verdict(answers[p.id].a, k) ? 1 : 0) : null)))).then((r) => {
      const keyed = r.filter((x) => x !== null);
      if (live) setRight({sig, n: keyed.length ? keyed.reduce<number>((a, b) => a + b, 0) : null});
    });
    return () => {
      live = false;
    };
    // Once per set of answered problems.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return right?.sig === sig ? right.n : null;
}

/**
 * /bank «Бодлогын сан»: the folders of problems the teacher has published, folders in folders, and their problems to
 * solve: a choice, a written answer or a part-2 problem's cells, checked against the right answer (read only once
 * answered, as in a topic). On top, a student's ten problems for today and their progress (one folded line); a folder of
 * ЭЕШ years is shown as a table of years and variants. `?daily=1`: today's ten. The heading shows from the saved session at
 * once, and pulses stand in for what is still coming. Answers and the streak are written only once the session is live.
 */
export default function Bank() {
  const session = useSession();
  const q = useLocation().query;
  const at = q.get('folder') ?? '';
  const daily = q.get('daily') === '1';
  const ok = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  const student = ok && !session.admin;
  const folders = usePublishedFolders(ok);
  const answers = useBankAnswers(student ? session.user!.uid : null);
  const folder = folders?.find((f) => f.id === at);
  const grid = folders ? examGrid(folders, at) : null;
  // Every open folder's problems, where they are needed: today's ten and the progress (at the top), a table's counts.
  const need = folders && (daily || grid || (!at && student));
  const problems = useProblemsOf(need ? folders.map((f) => f.id) : null);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Бодлогын санг үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  const kids = folders?.filter((f) => f.parent === at) ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-3 py-4 sm:py-6" data-student-bank>
      <header>
        <h1 className="flex items-center gap-2 text-xl font-bold leading-tight">
          <Library size={20} className="shrink-0 text-amber-300" aria-hidden /> Бодлогын сан
        </h1>
        {session.admin && <p className="mt-1 text-sm text-neutral-400">Сурагчид нийтэлсэн хавтсуудыг л харна. Засахдаа багшийн самбарын «Бодлого» хэсэгт орно.</p>}
      </header>
      {!folders ? (
        <Waiting />
      ) : daily ? (
        student ? (
          <Daily uid={session.user.uid} folders={folders} problems={problems} answers={answers} />
        ) : (
          <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">Өнөөдрийн {DAILY} бодлогыг сурагч бүр өөрөөр нь авна.</p>
        )
      ) : at && !folder ? (
        <div className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">
          <p>Энэ хавтас олдсонгүй.</p>
          <button type="button" onClick={() => go('')} className="mt-2 inline-flex min-h-11 items-center rounded-full px-4 text-blue-400 underline">
            Сан руу буцах
          </button>
        </div>
      ) : !folders.length ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Багш одоогоор бодлого нийтлээгүй байна.</p>
      ) : (
        <>
          {!at && student && <DailyCard uid={session.user.uid} problems={problems} answers={answers} />}
          {!at && student && <Progress folders={folders} problems={problems} answers={answers} />}
          {at && <BankPath folders={folders} at={at} onGo={go} top="Бодлогын сан" />}
          {folder && <h2 className="sr-only">{folder.name}</h2>}
          {grid && <ExamTable grid={grid} problems={problems} answers={answers} student={student} />}
          {(grid ? grid.rest : kids).length > 0 && (
            <section className="space-y-2" aria-label="Хавтсууд">
              <div className="grid gap-2 sm:grid-cols-2">
                {(grid ? grid.rest : kids).map((f) => (
                  <FolderButton key={f.id} f={f} folders={within(folders, f.id).length} onOpen={() => go(f.id)} />
                ))}
              </div>
            </section>
          )}
          {folder && <FolderProblems folder={folder} uid={student ? session.user.uid : null} answers={answers} empty={!kids.length} />}
        </>
      )}
    </div>
  );
}

/**
 * All of today's ten done (wherever they were solved: here or in their folders): the day counts for the daily streak,
 * once, if nothing else counted it yet. Written only once the session is live (the streak read here is the database's).
 */
function useCountDay(uid: string, today: BankProblem[] | null, all: boolean) {
  const stats = useStats(uid);
  const {live} = useSession();
  const counted = useRef(false);
  useEffect(() => {
    if (all && live && today && stats && !doneToday(stats) && !counted.current) {
      counted.current = true;
      void practised(stats, today.length).catch(() => {});
    }
  }, [all, live, stats, today]);
}

/** Today's ten: how many are done, and the way in. One line. */
function DailyCard({uid, problems, answers}: {uid: string; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null}) {
  const today = problems && answers ? dailyPick(uid, Object.values(problems).flat(), answers) : null;
  const none = !!problems && !Object.values(problems).some((ps) => ps.length);
  const done = today && answers ? today.filter((p) => answers[p.id]).length : 0;
  const all = !!today?.length && done === today.length;
  useCountDay(uid, today, all);
  return (
    <Link
      href="/bank?daily=1"
      className={`flex min-h-14 items-center gap-3 rounded-2xl p-3 ${all ? 'bg-green-500/10 hover:bg-green-500/15' : 'bg-blue-500/10 hover:bg-blue-500/15'}`}
      data-daily-card={today ? `${done}/${today.length}` : ''}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${all ? 'bg-green-500/20 text-green-300' : 'bg-blue-500/20 text-blue-300'}`}>
        <Target size={20} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Өнөөдрийн {DAILY} бодлого</span>
        {today && (!today.length || all) && (
          <span className="block text-sm text-neutral-400">{!today.length ? (none ? 'Одоогоор бодлого алга.' : 'Бүх бодлогыг бодсон байна.') : 'Бодож дууслаа. Маргааш шинэ бодлого гарна.'}</span>
        )}
      </span>
      {!today ? (
        <Pulse className="h-5 w-14 shrink-0" />
      ) : (
        !!today.length && (
          <span className="shrink-0 text-right">
            <span className="block text-lg font-bold tabular-nums">
              {done}/{today.length}
            </span>
            <span className="flex items-center justify-end gap-0.5 text-xs font-medium text-blue-300">
              <span className="sr-only sm:not-sr-only">{all ? 'Харах' : done ? 'Үргэлжлүүлэх' : 'Бодох'}</span> <ChevronRight size={16} aria-hidden />
            </span>
          </span>
        )
      )}
    </Link>
  );
}

/** /bank?daily=1: today's ten, each with the folder it is from; done, the day counts for the streak. */
function Daily({uid, folders, problems, answers}: {uid: string; folders: BankFolder[]; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null}) {
  const today = problems && answers ? dailyPick(uid, Object.values(problems).flat(), answers) : null;
  const none = !!problems && !Object.values(problems).some((ps) => ps.length);
  const done = today && answers ? today.filter((p) => answers[p.id]) : [];
  const right = useRight(done, answers ?? {});
  const all = !!today?.length && done.length === today.length;
  const classes = useStatsOf(today ? today.map((p) => p.folder) : null);
  const send = useSend(uid);
  useCountDay(uid, today, all);
  return (
    <section className="space-y-3" aria-label={`Өнөөдрийн ${DAILY} бодлого`} data-daily>
      <Link href="/bank" className="hit inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} aria-hidden /> Бодлогын сан
      </Link>
      <div className={`rounded-2xl p-4 ${all ? 'bg-green-500/10' : 'bg-neutral-900'}`}>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Target size={20} className="shrink-0 text-blue-300" aria-hidden /> Өнөөдрийн {DAILY} бодлого
        </h2>
        <p className="mt-1 text-sm text-neutral-300" data-daily-progress>
          {!today ? (
            <Pulse className="h-4 w-24" />
          ) : !today.length ? (
            none ? (
              'Багш одоогоор бодлого нийтлээгүй байна.'
            ) : (
              'Бүх бодлогыг бодсон байна. Багш шинэ бодлого нэмэхийг хүлээгээрэй.'
            )
          ) : (
            `${done.length}/${today.length} бодсон${right !== null && done.length ? ` · ${right} зөв` : ''}`
          )}
        </p>
        {!!today?.length && (
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
            <span className="bar block h-full rounded-full bg-blue-500" style={{transform: `translateX(${((done.length / today.length) * 100) - 100}%)`}} />
          </span>
        )}
        {all && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-green-300" role="status">
            <Flame size={16} className="shrink-0 text-orange-300" aria-hidden /> Бодож дууслаа. Маргааш шинэ {DAILY} бодлого гарна.
          </p>
        )}
      </div>
      {!today || !answers ? (
        <Waiting boxes={2} tall />
      ) : (
        <ol className="space-y-3">
          {today.map((p, i) => (
            <SolveCard
              key={p.id}
              p={p}
              num={i + 1}
              from={`${label(folders, p.folder)}${p.no ? ` · ${p.no}-р бодлого` : ''}`}
              uid={uid}
              answer={answers[p.id]}
              send={send(p)}
              readKey={() => bankKey(p)}
              stat={classes?.[p.folder]?.[p.id]}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * «Миний ахиц»: one line (the week's problems, and all of them), opening to the days of this week solved on and the
 * folders worked in last (done, right, of how many).
 */
function Progress({folders, problems, answers}: {folders: BankFolder[]; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null}) {
  if (!answers) return null;
  const days = weekDays(answers);
  const week = days.reduce((a, d) => a + d.n, 0);
  const total = Object.keys(answers).length;
  const recent = problems ? recentFolders(problems, answers) : [];
  if (!total) return null;
  return (
    <section data-bank-progress-card>
      <h2 className="sr-only">Миний ахиц</h2>
      <details className="group rounded-2xl bg-neutral-900 px-4">
        <summary className="hit flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 text-sm [&::-webkit-details-marker]:hidden">
          <TrendingUp size={18} className="shrink-0 text-green-300" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="font-semibold">
              Энэ долоо хоногт <span data-week>{week}</span> бодлого
            </span>{' '}
            <span className="whitespace-nowrap text-neutral-400">
              · Нийт <span data-total>{total}</span>
            </span>
          </span>
          <span className="sr-only">Дэлгэрэнгүй</span>
          <ChevronDown size={18} aria-hidden className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="pb-4">
          <ol className="grid grid-cols-7 gap-1.5" aria-label="Энэ долоо хоног">
            {days.map((d) => (
              <li key={d.day} className="flex flex-col items-center gap-1" data-day={d.day} data-n={d.n}>
                <span className={`text-xs ${d.today ? 'font-bold text-neutral-100' : 'text-neutral-400'}`}>{d.name}</span>
                <span
                  className={`flex h-9 w-full max-w-11 items-center justify-center rounded-lg text-sm font-semibold tabular-nums ${d.n ? 'bg-green-500 text-black' : d.later ? 'bg-neutral-800/40 text-neutral-600' : 'bg-neutral-800 text-neutral-500'} ${d.today ? 'ring-2 ring-blue-400' : ''}`}
                  title={d.n ? `${d.n} бодлого` : 'Бодоогүй'}
                >
                  {d.n || ''}
                  <span className="sr-only">{d.n ? `${d.n} бодлого` : 'бодоогүй'}</span>
                </span>
              </li>
            ))}
          </ol>
          {(!problems || recent.length > 0) && <h3 className="mt-3 text-xs font-semibold text-neutral-300">Сүүлд бодсон</h3>}
          {!problems ? (
            <Pulse className="mt-2 block h-12 w-full" />
          ) : (
            recent.length > 0 && (
              <ul className="mt-2 space-y-2">
                {recent.map((f) => (
                  <RecentFolder key={f.fid} name={label(folders, f.fid)} fid={f.fid} problems={f.problems} answers={answers} />
                ))}
              </ul>
            )
          )}
        </div>
      </details>
    </section>
  );
}

function RecentFolder({name, fid, problems, answers}: {name: string; fid: string; problems: BankProblem[]; answers: Record<string, BankAnswer>}) {
  const done = problems.filter((p) => answers[p.id]);
  const right = useRight(done, answers);
  return (
    <li>
      <button type="button" onClick={() => go(fid)} className="block min-h-11 w-full rounded-xl bg-neutral-800/50 px-3 py-2 text-left hover:bg-neutral-800" data-recent={fid}>
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{name}</span>
          <span className="shrink-0 tabular-nums text-neutral-300">
            {done.length}/{problems.length}
            {right !== null && <span className="text-green-300"> · {right} зөв</span>}
          </span>
        </span>
        <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
          <span className="h-full bg-green-500" style={{width: `${problems.length ? ((right ?? 0) / problems.length) * 100 : 0}%`}} />
          <span className="h-full bg-blue-500/60" style={{width: `${problems.length ? ((done.length - (right ?? 0)) / problems.length) * 100 : 0}%`}} />
        </span>
      </button>
    </li>
  );
}

/** ЭЕШ variants as a table: a year a row, a variant a column, each cell what of it is done. */
function ExamTable({grid, problems, answers, student}: {grid: NonNullable<ReturnType<typeof examGrid>>; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null; student: boolean}) {
  return (
    <section aria-label="Он, хувилбар" data-exam-table>
      <table className="w-full table-fixed border-separate border-spacing-1.5 text-sm">
        <thead>
          <tr>
            <th scope="col" className="w-16 text-left text-xs font-semibold text-neutral-400 sm:w-20">
              Он
            </th>
            {grid.columns.map((v) => (
              <th key={v} scope="col" className="text-xs font-semibold text-neutral-400">
                {VARIANTS[v]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((r) => (
            <tr key={r.year}>
              <th scope="row" className="text-left font-semibold tabular-nums text-neutral-200">
                {r.folder ? (
                  <button type="button" onClick={() => go(r.folder!.id)} className="flex h-14 w-full items-center text-left text-blue-300 hover:text-blue-200">
                    {r.year}
                  </button>
                ) : (
                  r.year
                )}
              </th>
              {grid.columns.map((v) => {
                const c = r.cells.find((x) => x.v === v);
                const l = VARIANTS[v];
                if (!c) return <td key={v} className="rounded-xl bg-neutral-900/40" aria-label="Байхгүй" />;
                // A student's counts need their answers too, or «0/5» would be said of what is only not yet known.
                const ps = student && !answers ? undefined : problems?.[c.folder.id];
                const done = ps && answers ? ps.filter((p) => answers[p.id]).length : 0;
                const all = !!ps?.length && done === ps.length;
                return (
                  <td key={v} className="p-0">
                    <button
                      type="button"
                      onClick={() => go(c.folder.id)}
                      title={c.folder.name}
                      aria-label={`${r.year} он, ${l} хувилбар${ps ? (student ? `: ${done}/${ps.length} бодсон` : `: ${ps.length} бодлого`) : ''}`}
                      className={`hit flex h-14 w-full flex-col items-center justify-center rounded-xl px-1 hover:bg-neutral-700 ${all ? 'bg-green-500/15 ring-1 ring-green-500/50' : done ? 'bg-blue-500/15' : 'bg-neutral-800'}`}
                      data-variant={`${r.year}${l}`}
                    >
                      <span className="text-base font-bold">{l}</span>
                      <span className="text-[11px] tabular-nums text-neutral-400">{ps ? (student ? `${done}/${ps.length}` : ps.length) : <Pulse className="h-3 w-8" />}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function FolderProblems({folder, uid, answers, empty}: {folder: BankFolder; uid: string | null; answers: Record<string, BankAnswer> | null; empty: boolean}) {
  const list = useFolderProblems(folder.id);
  const classes = useStatsOf(uid ? [folder.id] : null);
  const send = useSend(uid);
  const [shown, setShown] = useState(PART);
  // A student's problems wait for their answers too, or an answered problem would show as open for a moment.
  if (!list || (uid && !answers)) return <Waiting boxes={2} tall />;
  if (!list.length) return empty ? <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">Энэ хавтсанд бодлого алга.</p> : null;
  const mine = answers ?? {};
  const done = list.filter((p) => mine[p.id]).length;
  const nos = problemNos(list);
  return (
    <section className="space-y-3" aria-label="Бодлогууд">
      <p className="text-sm text-neutral-400" data-bank-progress>
        {list.length} бодлого{uid ? ` · ${done} бодсон` : ''}
      </p>
      <ol className="space-y-3">
        {list.slice(0, shown).map((p, i) => (
          <SolveCard key={p.id} p={p} num={nos[i]} uid={uid} answer={mine[p.id]} send={send(p)} readKey={() => bankKey(p)} stat={classes?.[folder.id]?.[p.id]} />
        ))}
      </ol>
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PART)} className="min-h-11 w-full rounded-2xl bg-neutral-900 py-3 text-sm font-medium text-blue-300 hover:bg-neutral-800" data-more>
          Цааш үзэх ({list.length - shown} бодлого үлдсэн)
        </button>
      )}
    </section>
  );
}
