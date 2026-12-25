import {BookMarked, BookOpen, Check, ChevronRight, FlaskConical, GraduationCap, Lock, LogIn, School, Timer, Trophy} from 'lucide-react';
import AppNudge from '../components/AppNudge';
import {LogoMark} from '../components/Logo';
import PageHeader from '../components/PageHeader';
import Track from '../components/Track';
import {InactiveNote, loginHref} from '../components/Notices';
import Today, {Shortcuts} from '../components/Today';
import Loading from '../components/Loading';
import {inProgress} from '../lib/attempt';
import {useClasses} from '../lib/classes';
import {useOffline} from '../lib/connection';
import {examState, useExamAnswer, useExams, type Exam} from '../lib/exams';
import {grade, percent, useKeys, type Grade} from '../lib/keys';
import {useMyResults} from '../lib/results';
import {Link} from '../lib/router';
import {isStudent, likely, shownName, useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {clock, dayLabel, span, useNow} from '../lib/time';
import {forClassOf, useDone, useProgress, useTopicsSeen, type Topic} from '../lib/topics';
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
  // A running exam not handed in yet is the page's main thing (then nothing above it is). Two may run at once. While
  // its answer is still loading no card is main, so the filled button isn't given and then taken back.
  const running = student ? myExams.filter(([, e]) => examState(e, now) === 'active').slice(0, 2) : [];
  const answers = [
    useExamAnswer(running[0]?.[0] ?? '', running[0] && session.user?.uid),
    useExamAnswer(running[1]?.[0] ?? '', running[1] && session.user?.uid),
  ];
  const open = running.findIndex((_, i) => !answers[i]?.done);
  const mainExam = open >= 0 && answers[open] !== undefined ? running[open][0] : undefined;
  // Those running and not handed in stand at the top of the page; the others (coming up, handed in, over) further down.
  const first = running.filter((_, i) => !answers[i]?.done);
  const later = myExams.filter((x) => !first.some(([test]) => test === x[0]));

  if (session.ready && session.user && !session.admin && !student) return <InactiveNote blocked={!!session.profile?.disabled} />;

  const examCard = ([test, e]: [string, Exam]) => <ExamCard key={test} test={test} exam={e} uid={session.user!.uid} now={now} main={test === mainExam} />;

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
        className={`card group flex min-w-0 flex-col items-start gap-2 p-3 hover:bg-neutral-800 sm:flex-row sm:items-center sm:gap-4 sm:p-4`}
      >
        <div className="w-full min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold">
            {t.title}
            {!session.user && trial?.id === t.id && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs font-medium text-neutral-200">Туршилт</span>}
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
          {review.length > 0 && <p className="mt-0.5 text-sm text-neutral-300">Давтах: {review.map((r) => r.name).join(', ')}</p>}
        </div>
        <span className="flex max-w-full flex-wrap items-center gap-1 text-sm font-medium text-blue-400">
          {locked && <Lock size={14} />}
          {action} {!locked && <ChevronRight size={16} />}
        </span>
      </Link>
    );
  };
  /** A student's test as a small tile: its name, and its best score or what a tap does. */
  const testTile = (t: (typeof TESTS)[number]) => {
    const mine = (results ?? []).filter((r) => r.test === t.id);
    const top = bestOf(t.id);
    const going = inProgress(owner, t.id, t.count);
    const done = !going && mine.length > 0 && settings?.retakes === false;
    const exam = exams[t.id];
    const examOn = !!exam && examState(exam, now) !== 'ended';
    const state = examOn ? 'Шалгалт' : going ? 'Дуусгах' : top ? `${percent(top.g)}%` : mine.length ? 'Өгсөн' : '';
    return (
      <Link
        key={t.id}
        href={done && !examOn ? `/review/${t.id}/${mine[0].id}` : `/test/${t.id}`}
        aria-label={state ? `${t.title}: ${state}` : t.title}
        className="card flex min-h-12 flex-wrap items-center justify-between gap-x-2 px-3 py-2 hover:bg-neutral-800"
      >
        <span className="type-section">{t.title.replace(/^Тест\s*/, '')}</span>
        {state && <span className={`text-sm ${examOn || going ? 'font-medium text-blue-400' : 'tabular-nums text-neutral-300'}`}>{state}</span>}
      </Link>
    );
  };
  // This week's tests and the best of each (the side of a student's page on a computer).
  const week = [...new Set((results ?? []).filter((r) => r.at >= weekStart(now)).map((r) => r.test))].filter((id) => testInfo(id));

  return (
    <div className="mx-auto max-w-3xl py-4 lg:max-w-6xl">
      {/* Opened without the internet: the account's details never come, nor the tests; the books downloaded here do. */}
      {session.user && !session.live && offline && (
        <Link href="/books" className="card mb-4 flex items-center gap-3 hover:bg-neutral-800" data-home-offline>
          <BookMarked size={24} className="shrink-0 text-neutral-400" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Татсан ном</span>
            <span className="block text-sm text-neutral-300">Интернэтгүй ч уншина.</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-neutral-400" />
        </Link>
      )}
      {greet ? (
        <PageHeader
          title={`Сайн уу${session.profile ? `, ${shownName(session.profile)}` : ''}!`}
          side={
            myClass && (
              <span className="type-sub flex items-center gap-1.5">
                <School size={16} /> {myClass}
              </span>
            )
          }
        />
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
            {first.length > 0 && (
              <section className="mt-4" data-exam-now>
                <h2 className="sr-only">Явж байгаа шалгалт</h2>
                <div className="grid gap-3 sm:grid-cols-2">{first.map(examCard)}</div>
              </section>
            )}
            {student && <Today uid={session.user!.uid} classId={session.profile?.class} examOn={open >= 0} />}
            {student && session.admin && (
              <Link href="/admin" className="card mt-3 flex items-center gap-3 hover:bg-neutral-800">
                <GraduationCap size={22} className="text-neutral-400" />
                <span className="flex-1 font-semibold">Багшийн самбар</span>
                <ChevronRight size={18} />
              </Link>
            )}

            {student && later.length > 0 && (
              <section className="mt-6">
                <h2 className="type-section mb-2">Шалгалт</h2>
                <div className="grid gap-3 sm:grid-cols-2">{later.map(examCard)}</div>
              </section>
            )}

            {student ? (
              <>
                {/* (Above the tests: what students open the most.) */}
                <TopicsSection classId={session.profile?.class} uid={session.user!.uid} />
                {/* A student's tests: small tiles, each with its best score or what to do (the details are in the test
                    and «Миний дүн»). Columns by the text's size, so big text gets fewer, wider ones. */}
                <section className="mt-6" data-home-tests>
                  <h2 className="type-section mb-2">Тестүүд</h2>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">{TESTS.map(testTile)}</div>
                </section>
              </>
            ) : (
              /* Without the side column (a guest, the teacher) the three tests stand side by side on a computer. */
              <div className="mt-8 space-y-6 lg:grid lg:grid-cols-3 lg:gap-6 lg:space-y-0">
                {groups.map((g) => (
                  <section key={g}>
                    <h2 className="type-section mb-2">Тест {g}</h2>
                    {/* Its A and B side by side, on a phone too: the list half as long. */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-1">{TESTS.filter((t) => t.group === g).map(testCards)}</div>
                  </section>
                ))}
              </div>
            )}
          </div>

          {student && wide && (
            <aside className="sticky top-20 mt-4 space-y-3" aria-label="Миний долоо хоног">
              {(!session.admin || week.length > 0) && (
                <section className="card">
                  <h2 className="type-section flex items-center justify-between">
                    Энэ долоо хоног
                    <Link href="/results" className="hit text-sm font-medium text-blue-400 hover:underline">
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
                    <p className="mt-3 text-sm text-neutral-400">Тест өгвөл шилдэг дүн энд гарна.</p>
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
        <h1 className="type-title max-sm:text-[min(1.5rem,11vw)] sm:mt-3 sm:text-4xl">Математикийн тест</h1>
        <p className="type-body mt-2 text-neutral-300 sm:mt-3">Тест бүр 30 бодлого. Оноо, алдсан бодлого шууд гарна.</p>
        <div className="mt-5 flex flex-wrap gap-2.5 sm:mt-6 sm:gap-3">
          {guest && (
            <>
              <Link href="/login" className="btn btn-main press">
                <LogIn size={18} /> Нэвтрэх
              </Link>
              {trial && (
                <Link href={`/test/${trial.id}`} className="btn btn-quiet press">
                  <FlaskConical size={18} /> Туршилтаар өгөх
                </Link>
              )}
            </>
          )}
          {admin && (
            <Link href="/admin" className="btn btn-main press">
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

/** Up to three of the student's class's topics (the ones under way first, then the newest), with how far they've got. */
function TopicsSection({classId, uid}: {classId?: string; uid: string}) {
  const topics = useTopicsSeen();
  const progress = useProgress(uid);
  const counts = useDone(uid, topics, progress);
  const all = (topics ?? []).filter((t) => forClassOf(t, classId));
  // (The first time on a device the order isn't known before the answers: nothing until then, rather than a list that moves.)
  if (!all.length || !counts) return null;
  const doneIn = (t: Topic) => Math.min(counts[t.id] ?? 0, t.problems.length);
  // Under way, then not started, then finished; the newest first in each.
  const rank = (t: Topic) => {
    const d = doneIn(t);
    return d > 0 && d < t.problems.length ? 0 : d === 0 ? 1 : 2;
  };
  const shown = all
    .map((t, i) => ({t, i}))
    .sort((a, b) => rank(a.t) - rank(b.t) || b.i - a.i)
    .slice(0, 3)
    .map((x) => x.t);
  return (
    <section className="mt-6" data-home-topics>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="type-section">Сэдвүүд</h2>
        {all.length > shown.length && (
          <Link href="/topics" className="hit text-sm text-blue-400 hover:underline">
            Бүгд ({all.length})
          </Link>
        )}
      </div>
      <div className="rows grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6">
        {shown.map((t) => {
          const done = doneIn(t);
          const total = t.problems.length;
          return (
            <Link key={t.id} href={`/topics/${t.id}`} className="row flex-wrap gap-y-1 px-1 hover:bg-neutral-900">
              <BookOpen size={18} className="shrink-0 text-neutral-400" />
              {/* A long title wraps onto more lines by whole words (the count goes under it with big text): never cut
                  short with «…». */}
              <div className="flex-1">
                <p className="font-semibold leading-snug break-words">{t.title}</p>
                {done > 0 && done < total && <Track value={done} total={total} className="mt-1" />}
              </div>
              {/* (Before the answers have come 0 may be wrong: begun on another device.) */}
              {progress || done > 0 ? (
                <span className="type-sub shrink-0 tabular-nums">
                  {done}/{total}
                </span>
              ) : (
                <span className="h-4 w-8 shrink-0 animate-pulse rounded bg-neutral-800" aria-hidden />
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** One scheduled exam on the student's home page: when it is, how long until it starts or ends, and their result. */
function ExamCard({test, exam, uid, now, main}: {test: string; exam: Exam; uid: string; now: number; main: boolean}) {
  const info = testInfo(test)!;
  const state = examState(exam, now);
  const mine = useExamAnswer(test, uid);
  const keys = useKeys(state === 'ended' && mine ? [test] : []);
  const g = state === 'ended' && mine ? grade(mine.answers, keys[test], info.count) : null;

  const body =
    state === 'upcoming' ? (
      <p className="text-sm text-neutral-400">Эхлэхэд {span(exam.start - now)}</p>
    ) : state === 'active' ? (
      <p className="text-sm font-medium text-neutral-100">{mine?.done ? 'Өгсөн. Дүн шалгалтын дараа гарна' : `Явж байна • ${span(exam.end - now)} үлдлээ`}</p>
    ) : (
      <p className="text-sm text-neutral-400">Дууссан • {!mine ? 'өгөөгүй' : g ? `дүн ${g.score}/${g.total} (${percent(g)}%)` : keys[test] === undefined ? '…' : 'дүн удахгүй гарна'}</p>
    );

  const enter = state === 'active' && !mine?.done;
  return (
    <Link href={state === 'ended' ? (mine ? `/review/${test}/exam` : `/test/${test}`) : `/test/${test}`} className={`flex flex-wrap items-center gap-x-4 gap-y-3 ${main ? 'card-main' : 'card hover:bg-neutral-800'}`}>
      <Timer size={22} className="shrink-0 text-neutral-400" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{info.title}</p>
        <p className="text-sm text-neutral-300">
          {dayLabel(exam.start)} {clock(exam.start)}–{clock(exam.end)}
        </p>
        {body}
      </div>
      {enter ? <span className={`btn ${main ? 'btn-main' : 'btn-quiet'}`}>Эхлэх</span> : <span className="text-sm font-medium text-blue-400">{state === 'ended' && mine ? 'Дүн' : ''}</span>}
    </Link>
  );
}
