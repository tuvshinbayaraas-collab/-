import {ArrowDown, ArrowLeft, BookOpen, ChevronDown, ListChecks, NotebookPen, Pencil, RotateCcw} from 'lucide-react';
import {lazy, Suspense, useEffect, useRef, useState, type MouseEvent} from 'react';
import {flushSync} from 'react-dom';
import {loadKatex} from '../components/katexLoad';
import {AyanNote} from '../components/Ayan';
import NextUp from '../components/NextUp';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {isPerfect, PerfectTitle, ResultCard} from '../components/Perfect';
import {ProblemView, Rich, TopicPicture} from '../components/TopicParts';
import type {TopicTalk} from '../components/FloatBuddy';
import {buddyFor, usePrefs} from '../lib/prefs';
import VideoEmbed from '../components/VideoEmbed';
import {addMistakes, useMistakes} from '../lib/mistakes';
import {focusOn} from '../lib/focus';
import {Link, navigate, useLocation} from '../lib/router';
import {useAllQuestions, useAssignments} from '../lib/classroom';
import {askedOf, problemStats, StatBody, StatHead} from './admin/ProblemStats';
import {useClasses, usePickedClass} from '../lib/classes';
import {forClass, useLive} from '../lib/live';
import {useSession, type Profile} from '../lib/session';
import {dueLeft} from '../lib/tasks';
import {topicTimeKey, useTimeOn} from '../lib/timeOn';
import {forClassOf, problemNo, readKey, useAllMarks, useAllProgress, useDone, useMarks, useProgress, useRounds, useTopics, verdict, type Problem, type Topic} from '../lib/topics';
import Loading from '../components/Loading';
import {useAllUsers} from '../lib/students';

// Problems are sure to be shown here: KaTeX starts downloading with the page.
void loadKatex();

// Бодоо comes after the page is on screen (its code and what it reads are not needed to read or solve a problem).
const TopicBuddy = lazy(() => import('../components/FloatBuddy').then((m) => ({default: m.TopicBuddy})));

/** How a problem went in one time at the topic. */
type State = 'right' | 'wrong' | 'wait' | 'free' | 'todo';

/**
 * /topics/{id}: the lesson, then the problems one under another, with a map of them beside (on a phone, above): how
 * each went, a tap goes to it. Every problem answered, the score; then the topic can be done again from the start
 * (time 2, 3…, kept apart: the first time is the one that counts), each time's score kept. The page's frame shows at
 * once, the title and the lesson with the topics, the map and the problems with the student's answers.
 *
 * Come back to a topic under way, and it goes on from there: the lesson and the problems answered before are folded away
 * (not drawn, so their pictures aren't loaded either) and the next problem is on the first screen. The last problem
 * answered, the score and what to do next stand right under the problems.
 */
export default function TopicView({id}: {id: string}) {
  const session = useSession();
  const uid = session.user && !session.admin ? session.user.uid : undefined;
  const topics = useTopics();
  const progress = useProgress(uid);
  const marks = useMarks(uid);
  const rounds = useRounds(uid, id);
  // The right answers, as each problem's outcome brings them (or read for the times not on screen).
  const [keys, setKeys] = useState<Record<string, string | null>>({});
  // A time begun here with nothing answered yet, and a time picked to look back at.
  const [next, setNext] = useState<number | null>(null);
  const [view, setView] = useState<number | null>(null);
  const mistakes = useMistakes(uid);
  // Given as an assignment and not over yet: by when, beside the title (the bell reads the assignments on every page).
  const assignments = useAssignments();
  const list = useRef<HTMLOListElement>(null);
  const lesson = useRef<HTMLElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // Бодоо in a corner while a student solves (not the teacher): if it is open to them, unless turned off (everywhere, or
  // on topics).
  const prefs = usePrefs();
  const buddy = useRef<TopicTalk | null>(null);
  const t0 = topics?.find((x) => x.id === id);
  const last = Math.max(1, ...Object.keys(rounds ?? {}).map(Number).filter((n) => n > 1));
  const current = view ?? Math.max(last, next ?? 1);
  // How long they spend here, and on each problem until it is answered, the first time: for the teacher only (lib/timeOn).
  const student = !!session.user && !session.admin && !!session.profile && !session.profile.disabled;
  const open = !!t0 && forClassOf(t0, session.profile?.class);
  // Only once the session is confirmed (`live`), not from the profile this device kept.
  useTimeOn(student && open && current === 1 && session.live ? `timeOn/${session.user!.uid}/${topicTimeKey(id)}` : null, () => {
    const kids = list.current ? [...list.current.children] : [];
    return (t0?.problems ?? []).map((p, i) => ({el: kids[i] ?? null, key: p.id, open: !!progress && !progress[id]?.[p.id]}));
  });
  // Opened at one problem (?p=…, e.g. from a question about it): brought into view and lit up, once it is on screen.
  const {query} = useLocation();
  const focus = query.get('p');
  // The teacher's «алдаатай нь» (?missed): only the problems someone got wrong, the most missed first.
  const missed = !!session.admin && query.has('missed');
  const misses = useMisses(t0, missed);
  const focused = useRef<string | null>(null);
  const loaded = !!topics && !!progress && !!marks && (!uid || !!rounds) && (!missed || !!misses);
  // The problems answered (this time) before this visit; the ones answered now stay in sight.
  const [came, setCame] = useState<{time: number; done: string[]} | null>(null);
  const saved = (current === 1 ? progress?.[id] : rounds?.[String(current)]) ?? {};
  const had = uid && loaded && t0 ? t0.problems.filter((p) => saved[p.id]).map((p) => p.id) : null;
  if (had && came?.time !== current) setCame({time: current, done: had});
  const before = (came?.time === current && came.done) || [];
  // Under way: those are folded, until opened (one from the map, or all of them).
  const isUnderWay = (n: number) => n > 0 && n < (t0?.problems.length ?? 0);
  const underWay = isUnderWay(before.length);
  const [opened, setOpened] = useState<{time: number; all?: boolean; ids: string[]}>({time: 1, ids: []});
  const out = opened.time === current ? opened : {time: current, ids: [] as string[]};
  // The lesson of a topic under way is folded too: as this device last saw it, when the answers aren't here yet. Settled
  // at first sight, then only by a tap: nothing folds by itself while it is being read.
  const counts = useDone(uid, topics, progress);
  const [reading, setReading] = useState<boolean | null>(null);
  if (session.ready && t0 && reading === null) setReading(!isUnderWay(had?.length ?? counts?.[id] ?? 0));
  const lessonShut = reading === false;
  const isFolded = (pid: string) => underWay && !out.all && pid !== focus && before.includes(pid) && !out.ids.includes(pid);
  useEffect(() => {
    if (!loaded || !focus || focused.current === focus || !t0) return;
    const el = list.current?.children[(misses ? misses.shown.map((x) => x.stat.p) : t0.problems).findIndex((p) => p.id === focus)];
    if (!(el instanceof HTMLElement)) return;
    focused.current = focus;
    focusOn(el);
  });
  // Keys of the problems answered the first time (readable since), for the times whose problems aren't on screen.
  const firstDone = Object.keys(progress?.[id] ?? {}).sort().join(',');
  useEffect(() => {
    if (!uid) return;
    let live = true;
    for (const pid of firstDone.split(',').filter(Boolean))
      if (!(pid in keys))
        readKey(id, pid).then(
          (k) => live && setKeys((m) => (m[pid] === k ? m : {...m, [pid]: k})),
          () => {},
        );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, id, firstDone]);
  // One of those folded turned out wrong (the teacher gave the right answer since): into the mistakes notebook, as a
  // problem on screen puts itself there.
  const missedBefore = current === 1 && mistakes && loaded ? before.filter((pid) => isFolded(pid) && typeof keys[pid] === 'string' && verdict(progress?.[id]?.[pid]?.a ?? '', keys[pid], marks?.[id]?.[pid]) === false).join(',') : '';
  useEffect(() => {
    if (missedBefore) addMistakes(missedBefore.split(',').map((q) => ({s: 'p' as const, t: id, q})), mistakes, true).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missedBefore]);

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Сэдвийг үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;

  // The teacher came from the topic's results to show this problem to the class: back there, to the same problem.
  const back = session.admin && query.get('from') === 'results' ? `/admin/topic/${id}?results${focus ? `=${encodeURIComponent(focus)}` : ''}` : null;
  // Straight from there: one step back (so the phone's back button doesn't come here again); opened some other way: there.
  const backOne = (e: MouseEvent) => {
    if ((history.state as {fromResults?: boolean} | null)?.fromResults) {
      e.preventDefault();
      history.back();
    }
  };
  const top = (
    <>
      <Link href={back ?? '/topics'} onClick={back ? backOne : undefined} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
        <ArrowLeft size={16} /> {back ? 'Үр дүн рүү буцах' : 'Сэдвүүд'}
      </Link>
      {back && (
        <Link href={back} onClick={backOne} className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 z-30 flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-semibold text-black shadow-lg shadow-black/40 hover:bg-blue-400 print:hidden">
          <ArrowLeft size={16} /> Буцах
        </Link>
      )}
    </>
  );
  // The frame is on screen before the database answers; the title and the lesson come with the topics.
  if (!topics)
    return (
      <div className="mx-auto max-w-3xl py-4 sm:py-6" data-topic>
        {top}
        <Loading small what="Сэдвийг ачаалж байна…" />
      </div>
    );

  const t = t0;
  if (!t || (!session.admin && !forClassOf(t, session.profile?.class)))
    return (
      <CenterNote title="Сэдэв олдсонгүй">
        <Link href="/topics" className="text-blue-400 hover:underline">
          Бүх сэдэв
        </Link>
      </CenterNote>
    );

  // The student's answers, once they are in: the map, the counts and the problems wait for them (not counted from none).
  const have = loaded && progress && marks ? {progress, marks} : null;
  const marked = have?.marks[t.id] ?? {};
  // Each time's answers: the first's in topicProgress, the later ones' in topicRounds.
  const answersOf = (n: number) => (n === 1 ? (have?.progress[t.id] ?? {}) : (rounds?.[String(n)] ?? {}));
  // Every problem counts: one without a right answer is checked by the teacher the first time (until then it waits);
  // the later times, it isn't checked.
  const stateOf = (n: number, p: Problem): State => {
    const a = answersOf(n)[p.id];
    if (!a) return 'todo';
    if (!(p.id in keys)) return 'wait';
    const v = verdict(a.a, keys[p.id], n === 1 ? marked[p.id] : null);
    // No right answer: the teacher checks it the first time; later, nobody does.
    return v === true ? 'right' : v === false ? 'wrong' : n === 1 ? 'wait' : 'free';
  };
  const tally = (n: number) => {
    const s = t.problems.map((p) => stateOf(n, p));
    return {done: s.filter((x) => x !== 'todo').length, right: s.filter((x) => x === 'right').length, wait: s.filter((x) => x === 'wait').length};
  };
  const total = t.problems.length;
  const now = tally(current);
  const complete = total > 0 && now.done === total;
  // The scores of the times done (and the one under way).
  const times = Array.from({length: Math.max(last, next ?? 1)}, (_, i) => ({n: i + 1, ...tally(i + 1)}));
  const firstTime = times[0];
  // The best of the times done again (all their problems answered); none: empty.
  const again = times.filter((x) => x.n > 1 && x.done === total);
  const best = again.length ? again.reduce((a, x) => (x.right > a.right ? x : a)) : null;
  const grade = {score: now.right, total, count: total};
  const mine = answersOf(current);
  const label = (n: number) => (n === 1 ? 'Эхний удаа' : `${n} дахь удаа`);
  const latest = Math.max(last, next ?? 1);
  const restart = () => {
    setNext(last + 1);
    setView(null);
    setTimeout(() => list.current?.scrollIntoView({behavior: 'smooth', block: 'start'}), 50);
  };
  const jump = (i: number) => {
    const pid = t.problems[i]?.id;
    if (pid && isFolded(pid)) flushSync(() => setOpened({...out, ids: [...out.ids, pid]}));
    (list.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const map = !session.admin && total > 0;
  const task = student ? assignments?.find((a) => a.kind === 'topic' && a.ref === t.id && a.due > Date.now() && forClass(a.classes, session.profile?.class)) : undefined;
  // The next problem not answered this time, after the `i`-th one (then from the start): -1 when none is left.
  const nextTodo = (i = -1) => {
    const order = t.problems.map((_, k) => (k + i + 1) % total);
    return order.find((k) => k !== i && !answersOf(current)[t.problems[k].id]) ?? -1;
  };
  const upNext = have && map ? nextTodo() : -1;
  // Бодоо's hello counts the problems left, so it waits for the answers too.
  const buddyOn = !!have && student && !!uid && buddyFor(session) && !prefs.buddyOff && !prefs.buddyTopicOff && total > 0;
  // Every problem answered this time: the card says the score and offers the time again (while the teacher still has
  // answers to check the first time, the map does).
  const card = complete && !session.admin && (current > 1 || now.wait === 0);
  // Finished on this visit: the card stands under the problems, where the last one was answered (once the right answers
  // are in: one the teacher checks has none).
  const finished = complete && !!uid && came?.time === current && before.length < total;
  const settled = finished && t.problems.every((p) => p.id in keys);
  const wrong = total - now.right - now.wait;
  const folded = t.problems.filter((p) => isFolded(p.id)).length;
  const foldable = underWay ? before.filter((pid) => pid !== focus).length : 0;
  const shown = misses ? misses.shown.map((x) => ({p: x.stat.p, i: x.i, miss: x})) : t.problems.map((p, i) => ({p, i, miss: null}));

  return (
    <div className={`mx-auto max-w-3xl py-4 sm:py-6 ${map ? 'lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-8' : ''}`} data-topic>
      <div className="min-w-0 lg:col-start-1">
        {top}
        <header className="mt-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="type-title min-w-0 grow [overflow-wrap:anywhere]">
              {t.title}
              {!t.published && <span className="ml-2 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 align-middle text-xs font-medium text-amber-300">Ноорог</span>}
            </h1>
            {have && task && !complete && <span className={`text-sm font-medium ${task.due - Date.now() < 86_400_000 ? 'text-amber-300' : 'text-neutral-300'}`}>Даалгавар: {dueLeft(task.due, Date.now()).toLowerCase()}</span>}
          </div>
          {t.intro && <p className="mt-1 text-sm text-neutral-400">{t.intro}</p>}
          {/* The lesson stands above the problems: one tap past it, to the problem they are at. */}
          {map && t.lesson.length > 0 && !lessonShut && (
            <button type="button" onClick={() => (upNext < 0 ? work.current?.scrollIntoView({behavior: 'smooth', block: 'start'}) : jump(upNext))} className="btn btn-quiet press mt-3" data-to-problems>
              <ArrowDown size={17} /> {upNext >= 0 && now.done > 0 ? `Үргэлжлүүлэх: ${problemNo(t.problems, upNext)}-р бодлого` : 'Бодлого руу очих'}
            </button>
          )}
          {misses && (
            <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-200">
              Алдаатай {misses.shown.length} бодлого, их алдсан нь эхэндээ · {misses.cls || 'Бүх анги'}, {misses.students} сурагч
            </p>
          )}
          {session.admin && (
            <Link href={`/admin/topic/${t.id}`} className="hit mt-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-800 px-4 py-1.5 text-sm font-medium hover:bg-neutral-700">
              <Pencil size={15} /> Засах
            </Link>
          )}
        </header>

        {t.lesson.length > 0 && !missed && (
          <section ref={lesson} className="mt-6 scroll-mt-20 rounded-2xl bg-neutral-900 p-4 sm:p-6">
            <h2 className="text-sm font-semibold text-violet-300">
              <button type="button" onClick={() => setReading(lessonShut)} aria-expanded={!lessonShut} className="hit flex w-full items-center gap-2 text-left">
                <BookOpen size={16} /> Хичээл
                <ChevronDown size={18} className={`ml-auto shrink-0 text-neutral-500 transition-transform ${lessonShut ? '' : 'rotate-180'}`} aria-hidden />
              </button>
            </h2>
            {!lessonShut && (
              <div className="mt-3 space-y-4">
                {t.lesson.map((b, i) =>
                  b.t === 'text' ? <Rich key={i} text={b.text} className="text-[15px] text-neutral-100" /> : b.t === 'img' ? <TopicPicture key={i} tid={t.id} iid={b.img} className="w-full" /> : <VideoEmbed key={i} link={b.url} title="Видео хичээл" />,
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {map && have && (
        <aside className="mt-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <TopicMap
            problems={t.problems}
            stateOf={(p) => stateOf(current, p)}
            title={latest > 1 ? label(current) : ''}
            done={now.done}
            right={now.right}
            wait={now.wait}
            complete={complete}
            best={best}
            times={times}
            current={current}
            onPick={(n) => setView(n === latest ? null : n)}
            onJump={jump}
            onRestart={complete && current === latest && !card ? restart : undefined}
          />
        </aside>
      )}

      <div ref={work} className="min-w-0 scroll-mt-16 lg:col-start-1">
        {!have && (total > 0 || missed) && <Loading small what="Бодлогуудыг ачаалж байна…" />}
        {have && misses && !misses.shown.length && <p className="mt-6 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Одоогоор алдсан бодлого алга.</p>}
        {have && shown.length > 0 && (
          <section className="mt-6">
            <div className="mb-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <ListChecks size={18} /> {misses ? 'Алдаатай бодлого' : 'Бодлого'}
                  {current > 1 && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-200">{label(current)}</span>}
                </h2>
                {/* (How far, and the score: in the map.) Answers the teacher has yet to check, said here. */}
                {!session.admin && now.wait > 0 && current === 1 && <span className="text-sm text-violet-300">{now.wait} нь багш шалгаж байна</span>}
                {foldable > 0 && (
                  <button type="button" onClick={() => setOpened({...out, ids: [], all: folded > 0})} aria-expanded={!folded} className="hit ml-auto flex items-center gap-1 text-sm font-medium text-blue-400" data-answered>
                    Бодсон {foldable} бодлого <ChevronDown size={16} className={`transition-transform ${folded ? '' : 'rotate-180'}`} aria-hidden />
                  </button>
                )}
                {map && t.lesson.length > 0 && !lessonShut && (
                  <button type="button" onClick={() => lesson.current?.scrollIntoView({behavior: 'smooth', block: 'start'})} className="hit ml-auto text-sm font-medium text-blue-400 hover:underline">
                    Хичээл рүү буцах
                  </button>
                )}
              </div>
              {/* What becomes of the answer, said once (not under every problem) until the first one is in. */}
              {!session.admin && now.done === 0 && <p className="mt-1 text-xs text-neutral-500">{current === 1 ? 'Эхний хариулт багшид харагдана.' : `${current} дахь удаагийн хариулт хадгалагдана.`}</p>}
            </div>
            {card && !finished && (
              <ResultCard perfect={isPerfect(grade) ? 'test' : null} id={`topic-${t.id}-${current}`} className="mb-4">
                {isPerfect(grade) && <PerfectTitle kind="test" />}
                <p className="text-lg font-semibold">{current === 1 ? 'Бүх бодлогыг бодлоо!' : `${current} дахь удаагаа бүгдийг бодлоо!`}</p>
                <p className="text-sm text-neutral-400">
                  {current === 1 ? `Эхний удаад ${now.right}/${total} зөв.` : `Энэ удаа ${now.right}/${total} зөв. Дүнд эхний удаагийнх ${firstTime.right}/${total} орно.`}
                </p>
                {current === latest && (
                  <button type="button" onClick={restart} className="hit mt-3 flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400">
                    <RotateCcw size={15} /> Дахин эхнээс нь бодох
                  </button>
                )}
              </ResultCard>
            )}
            <ol ref={list} className="space-y-4 [&>li]:scroll-mt-20">
              {shown.map(({p, i, miss}) =>
                // (Hidden, not left out: the places in the list are counted by problem.)
                isFolded(p.id) ? (
                  <li key={`${current}/${p.id}`} hidden />
                ) : (
                  <ProblemView
                    key={`${current}/${p.id}`}
                    tid={t.id}
                    p={p}
                    num={problemNo(t.problems, i)}
                    first={mine[p.id]}
                    mark={current === 1 ? marked[p.id] : undefined}
                    round={current > 1 ? current : undefined}
                    teacher={session.admin}
                    quiet
                    onNext={map && nextTodo(i) >= 0 ? () => jump(nextTodo(i)) : settled ? () => end.current?.scrollIntoView({behavior: 'smooth', block: 'center'}) : undefined}
                    nextLabel={settled ? 'Дүнгээ харах' : undefined}
                    ask={`${t.title} · ${problemNo(t.problems, i)}-р бодлого`}
                    note={
                      miss && (
                        <div className="mt-4 space-y-3 border-t border-neutral-800 pt-3">
                          <StatHead x={miss.stat} />
                          <StatBody x={miss.stat} keyed={misses?.keys[p.id]} asked={misses?.asked[p.id]} go={navigate} fold />
                        </div>
                      )
                    }
                    onOutcome={(o, now) => {
                      setKeys((m) => (m[p.id] === o.key ? m : {...m, [p.id]: o.key}));
                      // A wrong first answer goes into the mistakes notebook (once): wrong by the teacher's mark, else the key.
                      if (current === 1 && !session.admin && mistakes && o.key !== null && verdict(o.a, o.key, marked[p.id]) === false) addMistakes([{s: 'p', t: t.id, q: p.id}], mistakes, !now).catch(() => {});
                    }}
                    onTry={
                      buddyOn
                        ? (r) => {
                            // `now` is from before this answer: the last problem answered ends this time at the topic.
                            const end = !r.practice && now.done + 1 >= total ? {all: now.right + (r.ok ? 1 : 0) === total, wait: current === 1 && now.wait + (r.ok === null ? 1 : 0) > 0} : null;
                            buddy.current?.tried(p.id, r.ok, r.practice, end, current > 1);
                          }
                        : undefined
                    }
                  />
                ),
              )}
            </ol>
            {settled && uid && (
              <div ref={end} className="mt-4 space-y-3" data-topic-end>
                <ResultCard perfect={isPerfect(grade) ? 'test' : null} id={`topic-${t.id}-${current}`}>
                  {isPerfect(grade) && <PerfectTitle kind="test" />}
                  <p className="text-lg font-semibold">{current === 1 ? 'Бүх бодлогыг бодлоо!' : `${current} дахь удаагаа бүгдийг бодлоо!`}</p>
                  <p className="text-sm text-neutral-400">
                    {current === 1 ? `${total} бодлогоос ${now.right} зөв.` : `Энэ удаа ${now.right}/${total} зөв. Дүнд эхний удаагийнх ${firstTime.right}/${total} орно.`}
                    {current === 1 && now.wait > 0 && ` ${now.wait} нь багш шалгаж байна.`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {current === 1 && wrong > 0 && (
                      <Link href="/mistakes" className="btn btn-quiet press">
                        <NotebookPen size={16} /> Алдсан {wrong} бодлогоо давтах
                      </Link>
                    )}
                    <button type="button" onClick={restart} className="btn btn-quiet press">
                      <RotateCcw size={15} /> Дахин эхнээс нь бодох
                    </button>
                  </div>
                  {current === 1 && <AyanNote uid={uid} classId={session.profile?.class} href={`/topics/${t.id}`} />}
                </ResultCard>
                <NextUp uid={uid} not={`/topics/${t.id}`} />
              </div>
            )}
          </section>
        )}
        {!t.lesson.length && !t.problems.length && <p className="mt-8 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Энэ сэдэвт одоогоор агуулга алга.</p>}
      </div>
      {buddyOn && (
        <Suspense fallback={null}>
          <TopicBuddy key={t.id} uid={uid} left={total - now.done} total={total} api={buddy} />
        </Suspense>
      )}
    </div>
  );
}

const STATE: Record<State, string> = {
  right: 'bg-green-500/20 text-green-200 ring-1 ring-green-500/40',
  wrong: 'bg-red-500/20 text-red-200 ring-1 ring-red-500/40',
  wait: 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40',
  free: 'bg-neutral-700 text-neutral-200 ring-1 ring-neutral-500',
  todo: 'bg-neutral-800 text-neutral-400',
};

/**
 * The map beside the problems (on a phone, above): each problem by its number, how it went this time; the score; the
 * times done. On a phone it starts folded to one line (how far and how many right), a tap opens it; from lg, where it
 * stays beside the problems, it starts open.
 */
function TopicMap(props: {
  problems: Problem[];
  stateOf: (p: Problem) => State;
  title: string;
  done: number;
  right: number;
  wait: number;
  complete: boolean;
  best: {n: number; right: number} | null;
  times: {n: number; done: number; right: number}[];
  current: number;
  onPick: (n: number) => void;
  onJump: (i: number) => void;
  onRestart?: () => void;
}) {
  const {problems, stateOf, title, done, right, wait, complete, best, times, current, onPick, onJump, onRestart} = props;
  // 64rem is Tailwind's `lg` (in rem, so a bigger text size moves it the same way).
  const [shut, setShut] = useState(() => typeof matchMedia === 'function' && !matchMedia('(min-width: 64rem)').matches);
  const total = problems.length;
  const pct = total ? Math.round((right / total) * 100) : 0;
  return (
    <div className="rounded-2xl bg-neutral-900 p-4">
      <button type="button" onClick={() => setShut(!shut)} aria-expanded={!shut} className="flex min-h-11 w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-neutral-300">Бодлогууд{title && ` · ${title}`}</span>
          <span className="mt-0.5 block font-semibold">
            {complete ? (
              <>
                Дүн: {right}/{total} зөв <span className="text-sm font-normal text-neutral-400">({pct}%)</span>
              </>
            ) : (
              `${done}/${total} бодсон${done ? ` · ${right} зөв` : ''}`
            )}
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-neutral-500 transition-transform ${shut ? '' : 'rotate-180'}`} />
      </button>
      {!shut && (
        <>
          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5" role="list" aria-label="Бодлогууд">
            {problems.map((p, i) => {
              const s = stateOf(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="listitem"
                  onClick={() => onJump(i)}
                  title={`${problemNo(problems, i)}-р бодлого: ${s === 'right' ? 'зөв' : s === 'wrong' ? 'буруу' : s === 'wait' ? 'шалгагдаж байна' : s === 'free' ? 'бодсон (шалгахгүй)' : 'бодоогүй'}`}
                  className={`h-11 rounded-lg text-sm font-semibold tabular-nums hover:brightness-125 ${STATE[s]}`}
                >
                  {problemNo(problems, i)}
                </button>
              );
            })}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-neutral-500">
            <span className="text-green-300">■ зөв</span>
            <span className="text-red-300">■ буруу</span>
            {wait > 0 && <span className="text-violet-300">■ шалгагдаж байна</span>}
            <span>■ бодоогүй</span>
          </p>
          {/* Only once the topic is done again: each time's score (the first one is the one that counts), the best of the later ones. */}
          {times.length > 1 && (
            <div className="mt-3 border-t border-neutral-800 pt-3">
              <p className="text-xs font-semibold text-neutral-400">Бодсон удаа</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {times.map((x) => (
                  <button
                    key={x.n}
                    type="button"
                    onClick={() => onPick(x.n)}
                    aria-pressed={x.n === current}
                    className={`flex min-h-11 items-center rounded-full px-3 text-xs tabular-nums ${x.n === current ? 'bg-neutral-100 text-neutral-900' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
                  >
                    {x.n === 1 ? '1-р' : `${x.n}-р`}: {x.done < total ? `${x.done}/${total} бодож байна` : `${x.right}/${total}`}
                  </button>
                ))}
              </div>
              {best && (
                <p className="mt-2 text-sm text-neutral-300">
                  Дахин бодсон шилдэг: <span className="font-semibold tabular-nums">{best.right}/{total}</span>
                </p>
              )}
              <p className="mt-1.5 text-[11px] text-neutral-500">Багшид эхний удаагийн дүн харагдана.</p>
            </div>
          )}
          {onRestart && (
            <button type="button" onClick={onRestart} className="hit mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-neutral-800 px-4 py-2 text-sm font-medium hover:bg-neutral-700">
              <RotateCcw size={15} /> Дахин эхнээс нь бодох
            </button>
          )}
        </>
      )}
    </div>
  );
}

/**
 * The teacher's «алдаатай нь»: how each problem's first answers went among the students the topic is for (of the class
 * picked on the dashboard; not the closed accounts), as in the topic's results, and the problems someone got wrong, the
 * most wrong first (then the larger share wrong, then in order). Null while loading, or when not asked for.
 */
function useMisses(t: Topic | undefined, on: boolean) {
  const users = useAllUsers(on);
  const admins = useLive(on ? 'admins' : null, (v) => (v ?? {}) as Record<string, unknown>);
  const keys = useLive(on && t ? `topicKeys/${t.id}` : null, (v) => (v ?? {}) as Record<string, string>);
  const progress = useAllProgress(on);
  const marks = useAllMarks(on);
  const questions = useAllQuestions(on);
  const classes = useClasses();
  const picked = usePickedClass();
  if (!on || !t || !users || !admins || !keys || !progress || !marks || !questions || !classes) return null;
  const forTopic = (c: string | undefined) => !t.classes || !Object.keys(t.classes).length || (!!c && !!t.classes[c]);
  const students = Object.entries(users)
    .filter(([uid, u]) => !admins[uid] && !!u && typeof u.username === 'string' && !u.disabled && (!picked || u.class === picked) && forTopic(u.class))
    .map(([uid, profile]) => ({uid, profile: profile!}));
  const first = (uid: string, pid: string) => {
    const a = progress[uid]?.[t.id]?.[pid];
    return a ? {a: a.a, v: verdict(a.a, keys[pid], marks[uid]?.[t.id]?.[pid])} : undefined;
  };
  const shown = problemStats(t, students, first)
    .map((stat, i) => ({stat, i}))
    .filter((x) => x.stat.wrong > 0)
    .sort((a, b) => b.stat.wrong - a.stat.wrong || b.stat.wrong / (b.stat.wrong + b.stat.right) - a.stat.wrong / (a.stat.wrong + a.stat.right) || a.i - b.i);
  return {shown, keys, asked: askedOf(questions, t.id, students), students: students.length, cls: picked ? (classes.find((c) => c.id === picked)?.name ?? '') : ''};
}
