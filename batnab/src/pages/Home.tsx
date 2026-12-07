import {BookMarked, BookOpen, Check, ChevronRight, FlaskConical, GraduationCap, Library, Lock, LogIn, PlayCircle, School, Target, Timer, Trophy} from 'lucide-react';
import {useEffect} from 'react';
import AppNudge from '../components/AppNudge';
import {LogoMark} from '../components/Logo';
import {InactiveNote, loginHref} from '../components/Notices';
import Today, {Shortcuts} from '../components/Today';
import Loading from '../components/Loading';
import {inProgress} from '../lib/attempt';
import {useBankAnswers, usePublishedFolders} from '../lib/bank';
import {DAILY, keptDaily} from '../lib/bankStudy';
import {doneToday, practised, useStats} from '../lib/stats';
import {usePublishedVideoFolders} from '../lib/videos';
import {useClasses} from '../lib/classes';
import {useOffline} from '../lib/connection';
import {examState, useExamAnswer, useExams, type Exam} from '../lib/exams';
import {grade, percent, useKeys, type Grade} from '../lib/keys';
import {useMyResults} from '../lib/results';
import {Link} from '../lib/router';
import {isStudent, likely, shownName, useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {clock, dayLabel, span, useNow} from '../lib/time';
import {forClassOf, useProgress, useTopics} from '../lib/topics';
import {skillStats, toReview} from '../lib/skills';
import {weekStart} from '../lib/week';
import {useWide} from '../lib/wide';
import {TESTS, testInfo} from '../tests';

export default function Home() {
  const session = useSession();
  const settings = useSettings();
  const results = useMyResults();
  const student = isStudent(session);
  // The greeting held while the account loads (this device had a student last), so nothing jumps when it comes.
  const seems = likely(session);
  const greet = student || seems.student;
  const classes = useClasses();
  const wide = useWide();
  const offline = useOffline();
  const myClass = classes?.find((c) => c.id === session.profile?.class)?.name;
  const keys = useKeys(student && results ? results.map((r) => r.test) : []);
  const groups = [...new Set(TESTS.map((t) => t.group))];
  const owner = session.user?.uid ?? 'guest';
  const trial = settings?.trial ? testInfo(settings.trial) : undefined;
  const exams = useExams() ?? {};
  const soon = Object.values(exams).some((e) => e.end > Date.now() - 60_000);
  const now = useNow(soon ? 1000 : 60_000);
  // Exams a student should see: coming up, running, or finished this week.
  const myExams = Object.entries(exams)
    .filter(([test, e]) => testInfo(test) && e.end >= weekStart(now))
    .sort((a, b) => a[1].start - b[1].start);

  if (session.ready && session.user && !session.admin && !student) return <InactiveNote blocked={!!session.profile?.disabled} />;

  /** The best attempt at a test (its grade and answers). */
  const bestOf = (id: string) =>
    (results ?? [])
      .filter((r) => r.test === id)
      .map((r) => ({answers: r.answers, g: grade(r.answers, keys[id], testInfo(id)!.count)}))
      .reduce<{answers: string; g: Grade} | null>((b, x) => (x.g && (!b || percent(x.g) > percent(b.g)) ? {answers: x.answers, g: x.g} : b), null);
  const best = (id: string) => bestOf(id)?.g ?? null;

  const testCards = (t: (typeof TESTS)[number]) => {
    const locked = session.ready && !session.user && trial?.id !== t.id;
    const mine = (results ?? []).filter((r) => r.test === t.id);
    const top = bestOf(t.id);
    // What the best attempt says to go over (the weakest topics with mistakes).
    const review = top ? toReview(skillStats([{test: t.id, answers: top.answers, key: keys[t.id]}])) : [];
    const going = inProgress(owner, t.id, t.count);
    const done = !going && mine.length > 0 && student && settings?.retakes === false;
    const exam = exams[t.id];
    const examOn = !!exam && student && examState(exam, now) !== 'ended';
    const action = locked ? 'Нэвтэрч өгнө' : examOn ? 'Шалгалт' : going ? 'Үргэлжлүүлэх' : done ? 'Хариултаа харах' : mine.length ? 'Дахин өгөх' : 'Эхлэх';
    return (
      <Link
        key={t.id}
        href={locked ? loginHref(`/test/${t.id}`) : done && !examOn ? `/review/${t.id}/${mine[0].id}` : `/test/${t.id}`}
        className={`group flex min-w-0 flex-col items-start gap-2 rounded-2xl bg-neutral-900 p-3 hover:bg-neutral-800 sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${locked ? 'opacity-70' : ''}`}
      >
        <div className="w-full min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold">
            {t.title}
            {!session.user && trial?.id === t.id && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">Туршилт</span>}
            {examOn && (
              <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-300">
                Шалгалт {dayLabel(exam.start)} {clock(exam.start)}
              </span>
            )}
          </p>
          <p className="text-sm text-neutral-400">
            {t.count} бодлого
            {mine.length > 0 && ` • ${mine.length} удаа өгсөн`}
            {top && ` • Шилдэг: ${top.g.score}/${top.g.total} (${percent(top.g)}%)`}
          </p>
          {review.length > 0 && <p className="mt-0.5 line-clamp-2 text-xs text-amber-200/90">Давтах: {review.map((r) => r.name).join(', ')}</p>}
        </div>
        <span className="flex items-center gap-1 text-sm font-medium text-blue-400">
          {locked && <Lock size={14} />}
          {action} {!locked && <ChevronRight size={16} />}
        </span>
      </Link>
    );
  };
  // This week's tests and the best of each (the side of a student's page on a computer).
  const week = [...new Set((results ?? []).filter((r) => r.at >= weekStart(now)).map((r) => r.test))].filter((id) => testInfo(id));

  return (
    <div className="mx-auto max-w-3xl py-6 lg:max-w-6xl">
      {/* Opened without the internet: the account's details never come, nor the tests; the books downloaded here do. */}
      {session.user && !session.ready && offline && (
        <Link href="/books" className="mb-5 flex items-center gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 hover:bg-blue-500/15" data-home-offline>
          <BookMarked size={24} className="shrink-0 text-blue-300" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Татсан ном</span>
            <span className="block text-sm text-neutral-300">Интернэтгүй ч уншина.</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-neutral-400" />
        </Link>
      )}
      {greet ? (
        <section className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-gradient-to-br from-blue-600/20 via-blue-500/5 to-transparent px-5 py-5 sm:px-7 sm:py-6">
          <MathMarks className="hidden sm:block" />
          <h1 className="relative truncate text-2xl font-bold sm:text-3xl">Сайн уу{session.profile ? `, ${shownName(session.profile)}` : ''}!</h1>
          {/* One line, whatever it says, so nothing under it moves when it fills in. */}
          <p className="relative mt-1 flex min-h-5 items-center gap-3 whitespace-nowrap text-sm text-neutral-400">
            {myClass && (
              <span className="flex shrink-0 items-center gap-1.5">
                <School size={15} /> {myClass}
              </span>
            )}
            {session.ready && !session.admin && <span className="min-w-0 truncate">{week.length ? `Энэ долоо хоногт ${week.length} тест өгсөн` : 'Энэ долоо хоногт тест өгөөгүй'}</span>}
          </p>
        </section>
      ) : (
        <Hero trial={trial ? {id: trial.id} : undefined} guest={session.ready && !session.user} admin={session.admin} />
      )}
      {/* A phone without the app yet (an iPhone above all, which never offers it itself): the app offered. */}
      {greet && !seems.admin && <AppNudge />}

      {/* While a student's account loads, only this; the page comes in under it whole instead of shoving the tests down. */}
      {greet && !session.ready ? (
        <Loading small />
      ) : (
        <div className={greet ? 'lg:mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8' : ''}>
          <div className="min-w-0">
            {student && <Today uid={session.user!.uid} classId={session.profile?.class} />}
            {student && session.admin && (
              <Link href="/admin" className="mt-5 flex items-center gap-3 rounded-2xl bg-blue-500/10 p-4 text-blue-300 hover:bg-blue-500/15">
                <GraduationCap size={22} />
                <span className="flex-1 font-semibold">Багшийн самбар</span>
                <ChevronRight size={18} />
              </Link>
            )}

            {student && myExams.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-400">Шалгалт</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {myExams.map(([test, e]) => (
                    <ExamCard key={test} test={test} exam={e} uid={session.user!.uid} now={now} />
                  ))}
                </div>
              </section>
            )}

            {/* Without the side column (a guest, the teacher) the three tests stand side by side on a computer. */}
            <div className={`mt-8 space-y-6 ${student ? '' : 'lg:grid lg:grid-cols-3 lg:gap-6 lg:space-y-0'}`}>
              {groups.map((g) => (
                <section key={g}>
                  <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-400">Тест {g}</h2>
                  {/* Its A and B side by side, on a phone too: the list half as long. */}
                  <div className={`grid grid-cols-2 gap-2 sm:gap-3 ${student ? '' : 'lg:grid-cols-1'}`}>{TESTS.filter((t) => t.group === g).map(testCards)}</div>
                </section>
              ))}
            </div>
            {student && (
              <div className="mt-6">
                <TopicsSection classId={session.profile?.class} uid={session.user!.uid} />
                <BankSection uid={session.admin ? null : session.user!.uid} />
                <VideoSection />
              </div>
            )}
          </div>

          {student && wide && (
            <aside className="sticky top-20 mt-5 space-y-3" aria-label="Миний долоо хоног">
              {(!session.admin || week.length > 0) && (
                <section className="rounded-2xl bg-neutral-900 p-4">
                  <h2 className="flex items-center justify-between text-sm font-semibold uppercase tracking-wide text-neutral-400">
                    Энэ долоо хоног
                    <Link href="/results" className="text-xs font-medium normal-case tracking-normal text-blue-400 hover:underline">
                      Миний дүн
                    </Link>
                  </h2>
                  {week.length ? (
                    <ul className="mt-3 space-y-3">
                      {week.map((id) => {
                        const g = best(id);
                        const p = g ? percent(g) : null;
                        return (
                          <li key={id}>
                            <p className="flex justify-between text-sm">
                              <span className="font-medium">{testInfo(id)!.title}</span>
                              <span className="tabular-nums text-neutral-300">{p === null ? '—' : `${p}%`}</span>
                            </p>
                            <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-neutral-800">
                              <span className="bar block h-full rounded-full bg-blue-500" style={{transform: `translateX(${(p ?? 0) - 100}%)`}} />
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-neutral-400">Тест өгсний дараа шилдэг дүн энд гарна.</p>
                  )}
                </section>
              )}
              <Shortcuts uid={session.user!.uid} stack />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The top of the page for a guest (sign in, or try the trial test) and the teacher (their dashboard): the name, what
 * the site is, and on a computer a sample question beside it.
 */
function Hero({trial, guest, admin}: {trial?: {id: string}; guest: boolean; admin: boolean}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-gradient-to-br from-blue-600/25 via-blue-500/10 to-transparent px-5 py-6 sm:px-8 sm:py-9 lg:px-10 lg:py-12">
      <MathMarks className="hidden sm:block" />
      <div className="relative max-w-xl">
        <p className="hidden items-center gap-2 text-sm font-semibold text-blue-200 sm:flex">
          <LogoMark size={22} /> Batnab
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight sm:mt-3 sm:text-4xl">Математикийн тест</h1>
        <p className="mt-2 text-neutral-300 sm:mt-3">Тест бүр 30 бодлоготой. Дуусгамагц оноо, алдсан бодлогоо харна.</p>
        <div className="mt-5 flex flex-wrap gap-2.5 sm:mt-6 sm:gap-3">
          {guest && (
            <>
              <Link href="/login" className="flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2 font-semibold sm:px-5 text-black hover:bg-blue-400">
                <LogIn size={18} /> Нэвтрэх
              </Link>
              {trial && (
                <Link href={`/test/${trial.id}`} className="flex items-center gap-2 rounded-full border border-neutral-700 bg-page/40 px-4 py-2 font-medium sm:px-5 text-blue-400 hover:bg-blue-500/10">
                  <FlaskConical size={18} /> Туршилтаар өгөх
                </Link>
              )}
            </>
          )}
          {admin && (
            <Link href="/admin" className="flex items-center gap-2 rounded-full bg-blue-500 px-5 py-2 font-semibold text-black hover:bg-blue-400">
              <GraduationCap size={18} /> Багшийн самбар
            </Link>
          )}
        </div>
      </div>
      <SampleQuestion />
    </section>
  );
}

/** A question card as the tests show one, the right answer picked: a picture of the site, on a computer only. */
function SampleQuestion() {
  const choices: [string, string, boolean][] = [
    ['А', '10', false],
    ['Б', '13', true],
    ['В', '25', false],
    ['Г', '7', false],
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute right-10 top-1/2 hidden w-80 -translate-y-1/2 rotate-[-3deg] select-none lg:block xl:right-16">
      <div className="absolute -right-4 -top-5 z-10 flex items-center gap-1.5 rounded-full bg-[var(--color-gold)] px-3 py-1 text-sm font-bold text-black shadow-lg">
        <Trophy size={15} /> 29/30
      </div>
      <div className="rounded-2xl bg-neutral-900 p-5 shadow-2xl ring-1 ring-neutral-700/60">
        <p className="text-xs font-medium text-neutral-500">12-р бодлого</p>
        <p className="mt-1 text-xl font-semibold">√16 + 3² = ?</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {choices.map(([l, v, on]) => (
            <span key={l} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${on ? 'border-green-500 bg-green-500/15' : 'border-neutral-700'}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${on ? 'bg-green-500 text-black' : 'bg-neutral-800'}`}>{on ? <Check size={14} /> : l}</span>
              {v}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Faint maths signs over a banner's corner: the site's own pattern. */
function MathMarks({className = ''}: {className?: string}) {
  const marks: [string, string][] = [
    ['√', 'right-[6%] top-[8%] text-6xl'],
    ['π', 'right-[22%] bottom-[6%] text-5xl'],
    ['∑', 'right-[38%] top-[10%] text-4xl'],
    ['∫', 'right-[12%] bottom-[14%] text-5xl'],
    ['x²', 'right-[30%] top-[46%] text-3xl'],
  ];
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 select-none font-serif text-blue-300/10 ${className}`}>
      {marks.map(([m, at]) => (
        <span key={m} className={`absolute ${at}`}>
          {m}
        </span>
      ))}
    </div>
  );
}

/** The newest topics opened for the student's class, with how far they've got. */
function TopicsSection({classId, uid}: {classId?: string; uid: string}) {
  const topics = useTopics();
  const progress = useProgress(uid);
  const shown = (topics ?? []).filter((t) => forClassOf(t, classId));
  if (!shown.length) return null;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">Сэдвүүд</h2>
        {shown.length > 4 && (
          <Link href="/topics" className="text-sm text-blue-400 hover:underline">
            Бүгд ({shown.length})
          </Link>
        )}
      </div>
      {/* grid-cols-1: the column fits the screen (otherwise a long title, kept on one line, widens the page). */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shown
          .slice(-4)
          .reverse()
          .map((t) => {
            const done = t.problems.filter((p) => progress?.[t.id]?.[p.id]).length;
            // Problems without a right answer can't be done (they're worked out on one's own).
            const total = t.problems.length;
            return (
              <Link key={t.id} href={`/topics/${t.id}`} className="@container flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800 sm:gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <BookOpen size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  {/* A long title takes two lines (then «…»), the whole card's width. */}
                  <p className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{t.title}</p>
                  <p className="text-sm text-neutral-400">
                    {t.problems.length} бодлого{done > 0 && ` • ${done} бодсон`}
                  </p>
                  {done > 0 && done < total && (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-neutral-800">
                      <div className="bar h-full rounded-full bg-violet-400" style={{transform: `translateX(${((done / total) * 100) - 100}%)`}} />
                    </div>
                  )}
                </div>
                {/* What a tap does, in words only on a card wide enough (by the card, not the screen: «Үргэлжлүүлэх» on a
                    narrow one leaves the title no room); else the arrow, with the numbers and the bar. */}
                <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-blue-400">
                  <span className="hidden @[22rem]:inline">{done === 0 ? 'Эхлэх' : done < total ? 'Үргэлжлүүлэх' : 'Харах'}</span>
                  <ChevronRight size={16} />
                </span>
              </Link>
            );
          })}
      </div>
    </section>
  );
}

/** The problem bank's folders the teacher has published (shown only when there are some), each opening in «Бодлогын сан». */
function BankSection({uid}: {uid: string | null}) {
  const folders = usePublishedFolders();
  const answers = useBankAnswers(uid);
  const top = (folders ?? []).filter((f) => !f.parent);
  // Today's ten as last worked out on this phone (in the bank): how many are done, without reading the bank here.
  const kept = uid ? keptDaily(uid) : null;
  const done = kept && answers ? kept.filter((id) => answers[id]).length : 0;
  // Today's ten finished in their folders: the day counted here too (as in the bank), once.
  const stats = useStats(uid ?? undefined);
  const finished = !!kept?.length && done === kept.length;
  useEffect(() => {
    if (finished && stats && !doneToday(stats)) void practised(stats, kept!.length).catch(() => {});
    // Once it is finished (and the streak read).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, !!stats]);
  if (!top.length) return null;
  return (
    <section className="mt-6" data-home-bank>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">Бодлогын сан</h2>
        {top.length > 4 && (
          <Link href="/bank" className="text-sm text-blue-400 hover:underline">
            Бүгд ({top.length})
          </Link>
        )}
      </div>
      {uid && (
        <Link href="/bank?daily=1" className="mb-3 flex items-center gap-3 rounded-2xl bg-blue-500/10 p-4 hover:bg-blue-500/15 sm:gap-4" data-home-daily={kept ? `${done}/${kept.length}` : ''}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300">
            <Target size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold leading-snug">Өнөөдрийн {DAILY} бодлого</p>
            <p className="text-sm text-neutral-400">{kept?.length ? (done === kept.length ? 'Өнөөдрийнхөө бодлогыг бодож дууслаа' : `${done}/${kept.length} бодсон`) : 'Сангаас өдөр бүр шинэ бодлого'}</p>
          </div>
          <ChevronRight size={16} className="shrink-0 text-blue-400" />
        </Link>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {top.slice(0, 4).map((f) => {
          const inner = folders!.filter((x) => x.parent === f.id).length;
          return (
            <Link key={f.id} href={`/bank?folder=${encodeURIComponent(f.id)}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800 sm:gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                <Library size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{f.name}</p>
                <p className="text-sm text-neutral-400">{inner ? `${inner} хавтас` : 'Бодлого бодох'}</p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-blue-400" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** The teacher's published video folders (shown only when there are some), each opening in «Видео хичээл». */
function VideoSection() {
  const folders = usePublishedVideoFolders();
  if (!folders?.length) return null;
  return (
    <section className="mt-6" data-home-videos>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">Видео хичээл</h2>
        {folders.length > 4 && (
          <Link href="/videos" className="text-sm text-blue-400 hover:underline">
            Бүгд ({folders.length})
          </Link>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {folders.slice(0, 4).map((f) => (
          <Link key={f.id} href={`/videos?folder=${encodeURIComponent(f.id)}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800 sm:gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
              <PlayCircle size={20} />
            </span>
            <p className="line-clamp-2 min-w-0 flex-1 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{f.name}</p>
            <ChevronRight size={16} className="shrink-0 text-blue-400" />
          </Link>
        ))}
      </div>
    </section>
  );
}

/** One scheduled exam on the student's home page: when it is, how long until it starts or ends, and their result. */
function ExamCard({test, exam, uid, now}: {test: string; exam: Exam; uid: string; now: number}) {
  const info = testInfo(test)!;
  const state = examState(exam, now);
  const mine = useExamAnswer(test, uid);
  const keys = useKeys(state === 'ended' && mine ? [test] : []);
  const g = state === 'ended' && mine ? grade(mine.answers, keys[test], info.count) : null;

  const body =
    state === 'upcoming' ? (
      <p className="text-sm text-neutral-400">Эхлэхэд {span(exam.start - now)}</p>
    ) : state === 'active' ? (
      <p className="text-sm font-medium text-green-400">{mine?.done ? 'Өгсөн. Дүн шалгалтын дараа гарна' : `Явагдаж байна • ${span(exam.end - now)} үлдлээ`}</p>
    ) : (
      <p className="text-sm text-neutral-400">Дууссан • {!mine ? 'өгөөгүй' : g ? `таны дүн ${g.score}/${g.total} (${percent(g)}%)` : keys[test] === undefined ? '…' : 'дүн удахгүй гарна'}</p>
    );

  return (
    <Link
      href={state === 'ended' ? (mine ? `/review/${test}/exam` : `/test/${test}`) : `/test/${test}`}
      className={`flex items-center gap-4 rounded-2xl p-4 ${state === 'active' && !mine?.done ? 'bg-blue-500/15 ring-1 ring-blue-500/50 hover:bg-blue-500/20' : 'bg-neutral-900 hover:bg-neutral-800'}`}
    >
      <Timer size={22} className="shrink-0 text-neutral-400" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{info.title}</p>
        <p className="text-sm text-neutral-300">
          {dayLabel(exam.start)} {clock(exam.start)}–{clock(exam.end)}
        </p>
        {body}
      </div>
      <span className="text-sm font-medium text-blue-400">{state === 'active' && !mine?.done ? 'Эхлэх' : state === 'ended' && mine ? 'Дүн' : ''}</span>
    </Link>
  );
}
