import {ChevronLeft, ChevronRight, Flame, Library, Target, TrendingUp} from 'lucide-react';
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
 * answered, as in a topic). On top, a student's ten problems for today and their progress; a folder of ЭЕШ years is
 * shown as a table of years and variants. `?daily=1`: today's ten.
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
  const mine = answers ?? {};
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:py-6" data-student-bank>
      <header className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
          <Library size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">Бодлогын сан</h1>
          <p className="text-sm text-neutral-400">
            {session.admin ? 'Сурагчид ингэж харна: зөвхөн нийтэлсэн хавтсууд. Засах бол багшийн самбарын «Бодлого» хэсэгт орно.' : 'Багшийн нийтэлсэн бодлогууд. Хүссэнээ сонгоод бодоорой.'}
          </p>
        </div>
      </header>
      {!folders ? (
        <Loading small />
      ) : daily ? (
        student ? (
          <Daily uid={session.user.uid} folders={folders} problems={problems} answers={answers} />
        ) : (
          <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">Өнөөдрийн 10 бодлогыг сурагч бүр өөрөөр нь авна.</p>
        )
      ) : at && !folder ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">
          Энэ хавтас олдсонгүй.{' '}
          <button type="button" onClick={() => go('')} className="text-blue-400 underline">
            Сан руу буцах
          </button>
        </p>
      ) : !folders.length ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Багш одоогоор бодлого нийтлээгүй байна.</p>
      ) : (
        <>
          {!at && student && <DailyCard uid={session.user.uid} problems={problems} answers={answers} />}
          {!at && student && <Progress folders={folders} problems={problems} answers={answers} />}
          <BankPath folders={folders} at={at} onGo={go} top="Бодлогын сан" />
          {folder && <h2 className="text-xl font-semibold">{folder.name}</h2>}
          {grid && <ExamTable grid={grid} problems={problems} answers={mine} student={student} />}
          {(grid ? grid.rest : kids).length > 0 && (
            <section className="space-y-2" aria-label="Хавтсууд">
              <div className="grid gap-2 sm:grid-cols-2">
                {(grid ? grid.rest : kids).map((f) => (
                  <FolderButton key={f.id} f={f} folders={within(folders, f.id).length} onOpen={() => go(f.id)} />
                ))}
              </div>
            </section>
          )}
          {folder && <FolderProblems folder={folder} uid={student ? session.user.uid : null} answers={mine} empty={!kids.length} />}
        </>
      )}
    </div>
  );
}

/**
 * All of today's ten done (wherever they were solved: here or in their folders): the day counts for the daily streak,
 * once, if nothing else counted it yet.
 */
function useCountDay(uid: string, today: BankProblem[] | null, all: boolean) {
  const stats = useStats(uid);
  const counted = useRef(false);
  useEffect(() => {
    if (all && today && stats && !doneToday(stats) && !counted.current) {
      counted.current = true;
      void practised(stats, today.length).catch(() => {});
    }
  }, [all, stats, today]);
}

/** Today's ten: how many are done, and the way in. */
function DailyCard({uid, problems, answers}: {uid: string; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null}) {
  const today = problems && answers ? dailyPick(uid, Object.values(problems).flat(), answers) : null;
  const done = today && answers ? today.filter((p) => answers[p.id]).length : 0;
  const all = !!today?.length && done === today.length;
  useCountDay(uid, today, all);
  return (
    <Link
      href="/bank?daily=1"
      className={`flex items-center gap-3 rounded-2xl p-4 sm:gap-4 ${all ? 'bg-green-500/10 hover:bg-green-500/15' : 'bg-blue-500/10 hover:bg-blue-500/15'}`}
      data-daily-card={today ? `${done}/${today.length}` : ''}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${all ? 'bg-green-500/20 text-green-300' : 'bg-blue-500/20 text-blue-300'}`}>
        <Target size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Өнөөдрийн {DAILY} бодлого</span>
        <span className="block text-sm text-neutral-400">
          {!today
            ? 'Бэлдэж байна…'
            : !today.length
              ? 'Бүх бодлогыг бодсон байна. Багш шинэ бодлого нэмэхийг хүлээгээрэй.'
              : all
                ? 'Өнөөдрийнхөө бодлогыг бодож дууслаа. Маргааш шинэ бодлого гарна.'
                : 'Өдөр бүр сангаас шинэ бодлого. Бүгдийг нь бодвол 🔥 цуваа нэмэгдэнэ.'}
        </span>
      </span>
      {!!today?.length && (
        <span className="shrink-0 text-right">
          <span className="block text-lg font-bold tabular-nums">
            {done}/{today.length}
          </span>
          <span className="flex items-center justify-end gap-0.5 text-xs font-medium text-blue-300">
            <span className="sr-only sm:not-sr-only">{all ? 'Харах' : done ? 'Үргэлжлүүлэх' : 'Бодох'}</span> <ChevronRight size={16} />
          </span>
        </span>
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
  useCountDay(uid, today, all);
  if (!today || !answers) return <Loading small />;
  return (
    <section className="space-y-3" aria-label={`Өнөөдрийн ${DAILY} бодлого`} data-daily>
      <Link href="/bank" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} /> Бодлогын сан
      </Link>
      <div className={`rounded-2xl p-4 ${all ? 'bg-green-500/10' : 'bg-neutral-900'}`}>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Target size={20} className="text-blue-300" /> Өнөөдрийн {DAILY} бодлого
        </h2>
        <p className="mt-1 text-sm text-neutral-300" data-daily-progress>
          {!today.length
            ? none
              ? 'Багш одоогоор бодлого нийтлээгүй байна.'
              : 'Бүх бодлогыг бодсон байна. Багш шинэ бодлого нэмэхийг хүлээгээрэй.'
            : `${done.length}/${today.length} бодсон${right !== null && done.length ? ` · ${right} зөв` : ''}`}
        </p>
        {!!today.length && (
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
            <span className="bar block h-full rounded-full bg-blue-500" style={{transform: `translateX(${((done.length / today.length) * 100) - 100}%)`}} />
          </span>
        )}
        {all && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-green-300" role="status">
            <Flame size={16} className="text-orange-300" /> Өнөөдрийнхөө бодлогыг бодож дууслаа. Маргааш шинэ {DAILY} бодлого гарна.
          </p>
        )}
      </div>
      <ol className="space-y-3">
        {today.map((p, i) => (
          <SolveCard
            key={p.id}
            p={p}
            num={i + 1}
            from={`${label(folders, p.folder)}${p.no ? ` · ${p.no}-р бодлого` : ''}`}
            uid={uid}
            answer={answers[p.id]}
            send={(a) => answerBank(uid, p, a)}
            readKey={() => bankKey(p)}
            stat={classes?.[p.folder]?.[p.id]}
          />
        ))}
      </ol>
    </section>
  );
}

/** «Миний ахиц»: the days of this week solved on, and the folders worked in last (done, right, of how many). */
function Progress({folders, problems, answers}: {folders: BankFolder[]; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer> | null}) {
  if (!answers) return null;
  const days = weekDays(answers);
  const week = days.reduce((a, d) => a + d.n, 0);
  const total = Object.keys(answers).length;
  const recent = problems ? recentFolders(problems, answers) : [];
  if (!total) return null;
  return (
    <section className="rounded-2xl bg-neutral-900 p-4" aria-label="Миний ахиц" data-bank-progress-card>
      <h2 className="flex items-center gap-2 font-semibold">
        <TrendingUp size={18} className="text-green-300" /> Миний ахиц
      </h2>
      <ol className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Энэ долоо хоног">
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
      <p className="mt-2 text-sm text-neutral-400">
        Энэ долоо хоногт <span className="font-semibold text-neutral-200">{week}</span> бодлого бодсон · Нийт {total}
      </p>
      {recent.length > 0 && (
        <ul className="mt-3 space-y-2">
          <li className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Сүүлд бодсон</li>
          {recent.map((f) => (
            <RecentFolder key={f.fid} name={label(folders, f.fid)} fid={f.fid} problems={f.problems} answers={answers} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentFolder({name, fid, problems, answers}: {name: string; fid: string; problems: BankProblem[]; answers: Record<string, BankAnswer>}) {
  const done = problems.filter((p) => answers[p.id]);
  const right = useRight(done, answers);
  return (
    <li>
      <button type="button" onClick={() => go(fid)} className="block w-full rounded-xl bg-neutral-800/50 px-3 py-2 text-left hover:bg-neutral-800" data-recent={fid}>
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 truncate font-medium">{name}</span>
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
function ExamTable({grid, problems, answers, student}: {grid: NonNullable<ReturnType<typeof examGrid>>; problems: Record<string, BankProblem[]> | null; answers: Record<string, BankAnswer>; student: boolean}) {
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
                  <button type="button" onClick={() => go(r.folder!.id)} className="hover:text-blue-300">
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
                const ps = problems?.[c.folder.id];
                const done = ps ? ps.filter((p) => answers[p.id]).length : 0;
                const all = !!ps?.length && done === ps.length;
                return (
                  <td key={v} className="p-0">
                    <button
                      type="button"
                      onClick={() => go(c.folder.id)}
                      title={c.folder.name}
                      aria-label={`${r.year} он, ${l} хувилбар${ps ? (student ? `: ${done}/${ps.length} бодсон` : `: ${ps.length} бодлого`) : ''}`}
                      className={`flex h-14 w-full flex-col items-center justify-center rounded-xl px-1 hover:bg-neutral-700 ${all ? 'bg-green-500/15 ring-1 ring-green-500/50' : done ? 'bg-blue-500/15' : 'bg-neutral-800'}`}
                      data-variant={`${r.year}${l}`}
                    >
                      <span className="text-base font-bold">{l}</span>
                      <span className="text-[11px] tabular-nums text-neutral-400">{ps ? (student ? `${done}/${ps.length}` : ps.length) : '…'}</span>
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

function FolderProblems({folder, uid, answers, empty}: {folder: BankFolder; uid: string | null; answers: Record<string, BankAnswer>; empty: boolean}) {
  const list = useFolderProblems(folder.id);
  const classes = useStatsOf(uid ? [folder.id] : null);
  const [shown, setShown] = useState(PART);
  if (!list) return <Loading small />;
  if (!list.length) return empty ? <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">Энэ хавтсанд бодлого алга.</p> : null;
  const done = list.filter((p) => answers[p.id]).length;
  const nos = problemNos(list);
  return (
    <section className="space-y-3" aria-label="Бодлогууд">
      <p className="text-sm text-neutral-400" data-bank-progress>
        {list.length} бодлого{uid ? ` · ${done} бодсон` : ''}
      </p>
      <ol className="space-y-3">
        {list.slice(0, shown).map((p, i) => (
          <SolveCard key={p.id} p={p} num={nos[i]} uid={uid} answer={answers[p.id]} send={(a) => answerBank(uid!, p, a)} readKey={() => bankKey(p)} stat={classes?.[folder.id]?.[p.id]} />
        ))}
      </ol>
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PART)} className="w-full rounded-2xl bg-neutral-900 py-3 text-sm font-medium text-blue-300 hover:bg-neutral-800" data-more>
          Цааш үзэх ({list.length - shown} бодлого үлдсэн)
        </button>
      )}
    </section>
  );
}
