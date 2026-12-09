import {ArrowLeft, BookOpen, ChevronDown, ListChecks, Pencil, RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState, type MouseEvent} from 'react';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {isPerfect, PerfectTitle, ResultCard} from '../components/Perfect';
import {ProblemView, Rich, TopicPicture} from '../components/TopicParts';
import {TopicBuddy, type TopicTalk} from '../components/FloatBuddy';
import {buddyFor, usePrefs} from '../lib/prefs';
import VideoEmbed from '../components/VideoEmbed';
import {addMistakes, useMistakes} from '../lib/mistakes';
import {focusOn} from '../lib/focus';
import {Link, navigate, useLocation} from '../lib/router';
import {useAllQuestions} from '../lib/classroom';
import {askedOf, problemStats, StatBody, StatHead} from './admin/ProblemStats';
import {useClasses, usePickedClass} from '../lib/classes';
import {useLive} from '../lib/live';
import {useSession, type Profile} from '../lib/session';
import {topicTimeKey, useTimeOn} from '../lib/timeOn';
import {forClassOf, problemNo, readKey, useAllMarks, useAllProgress, useMarks, useProgress, useRounds, useTopics, verdict, type Problem, type Topic} from '../lib/topics';
import Loading from '../components/Loading';

/** How a problem went in one time at the topic. */
type State = 'right' | 'wrong' | 'wait' | 'free' | 'todo';

/**
 * /topics/{id}: the lesson, then the problems one under another, with a map of them beside (on a phone, above): how
 * each went, a tap goes to it. Every problem answered, the score; then the topic can be done again from the start
 * (time 2, 3…, kept apart: the first time is the one that counts), each time's score kept.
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
  const list = useRef<HTMLOListElement>(null);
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
  useTimeOn(student && open && current === 1 ? `timeOn/${session.user!.uid}/${topicTimeKey(id)}` : null, () => {
    const kids = list.current ? [...list.current.children] : [];
    return (t0?.problems ?? []).map((p, i) => ({el: kids[i] ?? null, key: p.id, open: !!progress && !progress[id]?.[p.id]}));
  });
  // Opened at one problem (?p=…, e.g. from a question about it): brought into view and lit up, once it is on screen.
  const {query} = useLocation();
  const focus = query.get('p');
  // The teacher's «алдаатай нь» (?missed): only the problems someone got wrong, the most missed first.
  const misses = useMisses(t0, !!session.admin && query.has('missed'));
  const focused = useRef<string | null>(null);
  const loaded = !!topics && !!progress && !!marks && (!uid || !!rounds) && (!session.admin || !query.has('missed') || !!misses);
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

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Сэдвийг үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!topics || !progress || !marks || (uid && !rounds) || !loaded) return <Loading />;

  const t = t0;
  if (!t || (!session.admin && !forClassOf(t, session.profile?.class)))
    return (
      <CenterNote title="Сэдэв олдсонгүй">
        <Link href="/topics" className="text-blue-400 hover:underline">
          Бүх сэдэв
        </Link>
      </CenterNote>
    );

  const marked = marks[t.id] ?? {};
  // Each time's answers: the first's in topicProgress, the later ones' in topicRounds.
  const answersOf = (n: number) => (n === 1 ? (progress[t.id] ?? {}) : (rounds?.[String(n)] ?? {}));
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
  const restart = () => {
    setNext(last + 1);
    setView(null);
    setTimeout(() => list.current?.scrollIntoView({behavior: 'smooth', block: 'start'}), 50);
  };
  const jump = (i: number) => (list.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const map = !session.admin && total > 0;
  const buddyOn = student && !!uid && buddyFor(session) && !prefs.buddyOff && !prefs.buddyTopicOff && total > 0;
  // The teacher came from the topic's results to show this problem to the class: back there, to the same problem.
  const back = session.admin && query.get('from') === 'results' ? `/admin/topic/${t.id}?results${focus ? `=${encodeURIComponent(focus)}` : ''}` : null;
  const shown = misses ? misses.shown.map((x) => ({p: x.stat.p, i: x.i, miss: x})) : t.problems.map((p, i) => ({p, i, miss: null}));
  // Straight from there: one step back (so the phone's back button doesn't come here again); opened some other way: there.
  const backOne = (e: MouseEvent) => {
    if ((history.state as {fromResults?: boolean} | null)?.fromResults) {
      e.preventDefault();
      history.back();
    }
  };

  return (
    <div className={`mx-auto max-w-3xl py-4 sm:py-6 ${map ? 'lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-8' : ''}`}>
      <div className="min-w-0 lg:col-start-1">
        <Link href={back ?? '/topics'} onClick={back ? backOne : undefined} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
          <ArrowLeft size={16} /> {back ? 'Үр дүн рүү буцах' : 'Сэдвүүд'}
        </Link>
        {back && (
          <Link href={back} onClick={backOne} className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 z-30 flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-semibold text-black shadow-lg shadow-black/40 hover:bg-blue-400 print:hidden">
            <ArrowLeft size={16} /> Буцах
          </Link>
        )}
        <header className="mt-3">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
            {t.title}
            {!t.published && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">Ноорог</span>}
          </h1>
          {t.intro && <p className="mt-1 text-neutral-400">{t.intro}</p>}
          {misses && (
            <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-200">
              Алдаатай {misses.shown.length} бодлого, их алдсан нь эхэндээ · {misses.cls || 'Бүх анги'}, {misses.students} сурагч
            </p>
          )}
          {session.admin && (
            <Link href={`/admin/topic/${t.id}`} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-800 px-4 py-1.5 text-sm font-medium hover:bg-neutral-700">
              <Pencil size={15} /> Засах
            </Link>
          )}
        </header>

        {t.lesson.length > 0 && !misses && (
          <section className="mt-6 rounded-2xl bg-neutral-900 p-4 sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-violet-300">
              <BookOpen size={16} /> Хичээл
            </h2>
            <div className="mt-3 space-y-4">
              {t.lesson.map((b, i) =>
                b.t === 'text' ? <Rich key={i} text={b.text} className="text-[15px] text-neutral-100" /> : b.t === 'img' ? <TopicPicture key={i} tid={t.id} iid={b.img} className="w-full" /> : <VideoEmbed key={i} link={b.url} title="Видео хичээл" />,
              )}
            </div>
          </section>
        )}
      </div>

      {map && (
        <aside className="mt-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <TopicMap
            problems={t.problems}
            stateOf={(p) => stateOf(current, p)}
            title={label(current)}
            done={now.done}
            right={now.right}
            wait={now.wait}
            complete={complete}
            first={firstTime}
            best={best}
            times={times}
            current={current}
            onPick={(n) => setView(n === Math.max(last, next ?? 1) ? null : n)}
            onJump={jump}
            onRestart={complete && current === Math.max(last, next ?? 1) ? restart : undefined}
          />
        </aside>
      )}

      <div className="min-w-0 lg:col-start-1">
        {misses && !misses.shown.length && <p className="mt-6 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Одоогоор алдсан бодлого алга.</p>}
        {shown.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <ListChecks size={18} /> {misses ? 'Алдаатай бодлого' : 'Бодлого'}
                {current > 1 && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-200">{label(current)}</span>}
              </h2>
              {/* (How far, and the score: in the map.) Answers the teacher has yet to check, said here. */}
              {!session.admin && now.wait > 0 && current === 1 && <span className="text-sm text-violet-300">{now.wait} нь багш шалгаж байна</span>}
            </div>
            {complete && !session.admin && (current > 1 || now.wait === 0) && (
              <ResultCard perfect={isPerfect(grade) ? 'test' : null} id={`topic-${t.id}-${current}`} className="mb-4">
                {isPerfect(grade) && <PerfectTitle kind="test" />}
                <p className="text-lg font-semibold">{current === 1 ? 'Бүх бодлогыг бодлоо!' : `${current} дахь удаагаа бүгдийг бодлоо!`}</p>
                <p className="text-sm text-neutral-400">
                  {current === 1
                    ? `Эхний удаад ${now.right}/${total} зөв. Алдсан бодлогоо «Дахин бодох» товчоор дахин бодож болно.`
                    : `Энэ удаа ${now.right}/${total} зөв. Дүнд эхний удаагийнх буюу ${firstTime.right}/${total} орно.`}
                </p>
                {current === Math.max(last, next ?? 1) && (
                  <button type="button" onClick={restart} className="mt-3 flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400">
                    <RotateCcw size={15} /> Дахин эхнээс нь бодох
                  </button>
                )}
              </ResultCard>
            )}
            <ol ref={list} className="space-y-4 [&>li]:scroll-mt-20">
              {shown.map(({p, i, miss}) => (
                <ProblemView
                  key={`${current}/${p.id}`}
                  tid={t.id}
                  p={p}
                  num={problemNo(t.problems, i)}
                  first={mine[p.id]}
                  mark={current === 1 ? marked[p.id] : undefined}
                  round={current > 1 ? current : undefined}
                  teacher={session.admin}
                  ask={`${t.title} · ${problemNo(t.problems, i)}-р бодлого`}
                  note={
                    miss && (
                      <div className="mt-4 space-y-3 border-t border-neutral-800 pt-3">
                        <StatHead x={miss.stat} />
                        <StatBody x={miss.stat} keyed={misses?.keys[p.id]} asked={misses?.asked[p.id]} go={navigate} fold />
                      </div>
                    )
                  }
                  onOutcome={(o) => {
                    setKeys((m) => (m[p.id] === o.key ? m : {...m, [p.id]: o.key}));
                    // A wrong first answer goes into the mistakes notebook (once): wrong by the teacher's mark, else the key.
                    if (current === 1 && !session.admin && mistakes && o.key !== null && verdict(o.a, o.key, marked[p.id]) === false) addMistakes([{s: 'p', t: t.id, q: p.id}], mistakes).catch(() => {});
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
              ))}
            </ol>
          </section>
        )}
        {!t.lesson.length && !t.problems.length && <p className="mt-8 rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Энэ сэдэвт одоогоор агуулга алга.</p>}
      </div>
      {buddyOn && <TopicBuddy key={t.id} uid={uid} left={total - now.done} total={total} api={buddy} />}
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

/** The map beside the problems: each problem by its number, how it went this time; the score; the times done. */
function TopicMap(props: {
  problems: Problem[];
  stateOf: (p: Problem) => State;
  title: string;
  done: number;
  right: number;
  wait: number;
  complete: boolean;
  first: {done: number; right: number};
  best: {n: number; right: number} | null;
  times: {n: number; done: number; right: number}[];
  current: number;
  onPick: (n: number) => void;
  onJump: (i: number) => void;
  onRestart?: () => void;
}) {
  const {problems, stateOf, title, done, right, wait, complete, first, best, times, current, onPick, onJump, onRestart} = props;
  const [shut, setShut] = useState(false);
  const total = problems.length;
  const pct = total ? Math.round((right / total) * 100) : 0;
  return (
    <div className="rounded-2xl bg-neutral-900 p-4">
      <button type="button" onClick={() => setShut(!shut)} aria-expanded={!shut} className="flex w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-neutral-300">Задаргаа · {title}</span>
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
          {/* The first time (the one that counts) and the best time done again (none yet: empty). */}
          <dl className="mt-3 divide-y divide-neutral-700/60 rounded-xl bg-neutral-800/60 text-sm">
            <div className="flex items-baseline justify-between gap-3 px-3 py-1.5">
              <dt className="text-neutral-400">Эхний удаа</dt>
              <dd className={`tabular-nums ${first.done === total ? 'font-semibold' : 'text-neutral-500'}`}>{first.done === total ? `${first.right}/${total}` : 'бодож байна'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 px-3 py-1.5">
              <dt className="text-neutral-400">Дахин бодсон шилдэг</dt>
              <dd className={`tabular-nums ${best ? 'font-semibold' : 'text-neutral-500'}`} title={best ? `${best.n} дахь удаа` : 'Дахин бодоогүй'}>
                {best ? `${best.right}/${total}` : '—'}
              </dd>
            </div>
          </dl>
          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1.5" role="list" aria-label="Бодлогууд">
            {problems.map((p, i) => {
              const s = stateOf(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="listitem"
                  onClick={() => onJump(i)}
                  title={`${problemNo(problems, i)}-р бодлого: ${s === 'right' ? 'зөв' : s === 'wrong' ? 'буруу' : s === 'wait' ? 'шалгагдаж байна' : s === 'free' ? 'бодсон (шалгахгүй)' : 'бодоогүй'}`}
                  className={`h-9 rounded-lg text-sm font-semibold tabular-nums hover:brightness-125 ${STATE[s]}`}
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
                    className={`rounded-full px-2.5 py-1 text-xs tabular-nums ${x.n === current ? 'bg-neutral-100 text-neutral-900' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
                  >
                    {x.n === 1 ? '1-р' : `${x.n}-р`}: {x.done < total ? `${x.done}/${total} бодож байна` : `${x.right}/${total}`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-neutral-500">Багшид эхний удаагийн дүн харагдана.</p>
            </div>
          )}
          {onRestart && (
            <button type="button" onClick={onRestart} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-neutral-800 px-4 py-2 text-sm font-medium hover:bg-neutral-700">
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
  const users = useLive(on ? 'users' : null, (v) => (v ?? {}) as Record<string, Profile | null>);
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
