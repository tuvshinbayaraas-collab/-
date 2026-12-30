import {Check, ChevronRight, Flame} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import Empty from '../components/Empty';
import {loadKatex} from '../components/katexLoad';
import {AyanNote} from '../components/Ayan';
import {ClassGoalNote} from '../components/ClassGoal';
import NextUp from '../components/NextUp';
import PageHeader from '../components/PageHeader';
import {InactiveNote, LockedNote} from '../components/Notices';
import {celebrated, ResultCard} from '../components/Perfect';
import {MistakeItem, mistakeExists, useLastSeen} from '../components/Practice';
import {ProblemView} from '../components/TopicParts';
import {loadDaily, pickDaily, saveDaily, type Daily as Today} from '../lib/daily';
import {useKeys} from '../lib/keys';
import {addMistakes, isDue, useMistakes} from '../lib/mistakes';
import {wantPush} from '../lib/pushBar';
import {isStudent, useSession} from '../lib/session';
import {dayKey, doneToday, liveStreak, nextRest, practised, rested, useStats} from '../lib/stats';
import {problemNo, useProgress, useTopics, verdict} from '../lib/topics';
import Loading from '../components/Loading';

// Problems are sure to be shown here: KaTeX starts downloading with the page.
void loadKatex();

/**
 * /daily: five problems a day (lib/daily picks them), one on the screen at a time. The numbers above say which are done
 * and go to any of them; done, the next one is a tap away, and one that won't come can wait («Дараа бодох»). Finishing
 * them all keeps the streak going: what it earned and what to do next stand under the last one.
 */
export default function Daily() {
  const session = useSession();
  const uid = isStudent(session) ? session.user!.uid : undefined;
  const mistakes = useMistakes(uid);
  const topics = useTopics();
  const progress = useProgress(uid);
  const stats = useStats(uid);
  const find = useLastSeen(mistakes);
  const day = dayKey();
  const [saved, setSaved] = useState<Today | null>(null);
  const [best, setBest] = useState(false);
  // The one on the screen (null: every one was done before this visit), and those shown so far: they stay on the page,
  // hidden, so an answer begun is still there on coming back to it.
  const [at, setAt] = useState<number | null>();
  const [shown, setShown] = useState<number[]>([]);
  const steps = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  // Today's set, picked once (and kept on this device for the day).
  useEffect(() => {
    if (!uid || !mistakes || !topics || !progress || saved) return;
    const stored = loadDaily(uid, day);
    if (stored) return setSaved(stored);
    const v = {items: pickDaily(uid, session.profile?.class, mistakes, topics, progress, day), done: []};
    saveDaily(uid, v, day);
    setSaved(v);
  }, [uid, mistakes, topics, progress, saved, day, session.profile?.class]);

  const testIds = useMemo(() => [...new Set((mistakes ?? []).filter((m) => m.s === 't').map((m) => m.t))], [mistakes]);
  const keys = useKeys(testIds);
  const markDone = (item: string) => {
    // Saved here, not in the updater: it must stick even when the page is already left.
    if (uid) {
      const stored = loadDaily(uid, day);
      if (stored && !stored.done.includes(item)) saveDaily(uid, {...stored, done: [...stored.done, item]}, day);
    }
    setSaved((v) => (!v || v.done.includes(item) ? v : {...v, done: [...v.done, item]}));
  };

  const ready = !!saved && !!topics && !!mistakes && !!progress;
  const items = saved?.items ?? [];
  /** What an item is now (once `ready`): the noted mistake, or the topic's problem and its answer; null when it is gone. */
  const itemOf = (item: string) => {
    const rest = item.slice(2);
    if (item[0] === 'm') {
      const m = find(rest);
      return m && mistakeExists(m, topics!) ? {m} : null;
    }
    const [tid, pid] = rest.split('/');
    const t = topics!.find((x) => x.id === tid);
    const p = t?.problems.find((x) => x.id === pid);
    // (Solving again: its right answer taken off since, it can't be checked.)
    return t && p && (item[0] !== 'a' || p.k) ? {t, p, first: progress![tid]?.[pid]} : null;
  };
  // Done here, or somewhere else since today's set was picked (on the notebook's page, the topic's, another device), or
  // gone: the set can still be finished.
  const isDone = (item: string) => {
    if (saved!.done.includes(item)) return true;
    const x = itemOf(item);
    return !x || (x.m ? !isDue(x.m) : item[0] === 'n' && !!x.first);
  };
  useEffect(() => {
    if (ready) for (const item of items) if (!saved.done.includes(item) && isDone(item)) markDone(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, mistakes, topics, progress]);
  const todo = ready ? items.flatMap((x, i) => (isDone(x) ? [] : [i])) : [];
  if (ready && at === undefined) setAt(todo[0] ?? null);
  // The next one to do after this one, then from the start (-1: none but this one).
  const others = todo.filter((i) => i !== at);
  const next = others.find((i) => i > (at ?? -1)) ?? others[0] ?? -1;
  const go = (i: number) => {
    flushSync(() => {
      if (typeof at === 'number') setShown((s) => (s.includes(at) ? s : [...s, at]));
      setAt(i);
    });
    card.current?.focus({preventScroll: true});
    // (Only when the numbers have gone by: a short problem stays where it is.)
    steps.current?.scrollIntoView({block: 'nearest'});
  };

  // All done: the streak moves on (once a day).
  const counted = useRef(false);
  const finished = !!saved && saved.items.length > 0 && saved.items.every((i) => saved.done.includes(i));
  useEffect(() => {
    if (!finished || !session.live || !stats || counted.current || doneToday(stats)) return;
    counted.current = true;
    practised(stats, saved!.items.length).catch(() => {});
  }, [finished, session.live, stats, saved]);

  // The result has come into view and stayed a moment: a reason to ask about tomorrow's reminder (components/PushAsk).
  const [result, setResult] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!result) return;
    let [t, there] = [0, false];
    const seen = new IntersectionObserver(
      ([e]) => {
        clearTimeout(t);
        there = e.intersectionRatio >= 0.5;
        // (Not under the confetti: once it has come down.)
        if (there) t = window.setTimeout(() => void celebrated().then(() => there && wantPush('daily')), 1500);
      },
      {threshold: 0.5},
    );
    seen.observe(result);
    return () => ((there = false), clearTimeout(t), seen.disconnect());
  }, [result]);

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote />;
  if (!uid) return session.admin ? <p className="py-24 text-center text-neutral-400">Энэ хуудас сурагчдынх.</p> : <InactiveNote blocked={!!session.profile?.disabled} />;
  const streak = liveStreak(stats);
  const total = items.length;
  const doneCount = ready ? total - todo.length : 0;
  return (
    <div className="mx-auto max-w-3xl py-4">
      <PageHeader
        title="Өдрийн дасгал"
        side={
          <>
            {streak > 0 && (
              <button type="button" onClick={() => setBest((v) => !v)} aria-expanded={best} aria-label={`Streak ${streak} өдөр. Дэлгэрэнгүй`} className="hit flex items-center gap-1 text-xl font-bold tabular-nums text-orange-300">
                <Flame size={20} /> {streak}
              </button>
            )}
            {ready && total > 0 && (
              <span className="type-sub tabular-nums">
                {doneCount}/{total}
              </span>
            )}
          </>
        }
      />
      {best && stats && (
        <p className="mt-2 text-sm text-neutral-300">
          Хамгийн урт нь {stats.best ?? 0} өдөр. Долоо хоногт нэг өдөр амарч болно{nextRest(stats) ? ` (дараагийнх ${nextRest(stats)!.slice(5).replace('-', '.')})` : ''}.
        </p>
      )}
      {ready && total > 0 && doneCount === 0 && rested(stats) && <p className="type-sub mt-1">Өчигдөр амарсан. Өнөөдөр хийвэл streak үргэлжилнэ.</p>}

      {!ready ? (
        <Loading small what="Бодлогуудыг ачаалж байна…" />
      ) : !total ? (
        <Empty href="/" go="Тест өгөх">
          Өнөөдөр дасгал алга.
        </Empty>
      ) : (
        <>
          {total > 1 && (
            <div ref={steps} role="group" aria-label={`Өнөөдрийн бодлогууд: нийт ${total}, хийсэн ${doneCount}`} className="mt-3 grid max-w-md scroll-mt-17 gap-1.5" style={{gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`}} data-daily-steps>
              {items.map((item, i) => {
                const done = isDone(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => go(i)}
                    aria-current={i === at ? 'step' : undefined}
                    aria-label={`${i + 1}-р бодлого${done ? ', хийсэн' : ''}`}
                    className={`press flex h-11 items-center justify-center rounded-lg text-sm font-semibold tabular-nums ${done ? 'bg-green-500/20 text-green-200' : i === at ? 'bg-blue-500/20 text-blue-100' : 'bg-neutral-800 text-neutral-300'} ${i === at ? 'ring-2 ring-blue-500' : done ? 'ring-1 ring-green-500/40' : ''}`}
                  >
                    {done ? <Check size={18} aria-hidden /> : i + 1}
                  </button>
                );
              })}
            </div>
          )}
          <div ref={card} tabIndex={-1} className="mt-4 outline-none">
            {items.map((item, i) => {
              // (The next one is made ready out of sight, its picture too.)
              if (i !== at && i !== next && !shown.includes(i)) return null;
              const x = itemOf(item);
              if (!x) return null;
              if (x.m)
                return (
                  <div key={item} hidden={i !== at}>
                    <MistakeItem m={x.m} topics={topics} testKey={x.m.s === 't' ? keys[x.m.t] : undefined} stats={stats} onDone={() => markDone(item)} />
                  </div>
                );
              const {t, p, first} = x;
              const label = `${t.title} · ${problemNo(t.problems, t.problems.indexOf(p))}-р бодлого`;
              return (
                <ol key={item} hidden={i !== at}>
                  {item[0] === 'n' ? (
                    <ProblemView
                      tid={t.id}
                      p={p}
                      num={i + 1}
                      heading={label}
                      first={first}
                      ask={label}
                      onOutcome={(o, now) => {
                        markDone(item);
                        if (verdict(o.a, o.key, null) === false) addMistakes([{s: 'p', t: t.id, q: p.id}], mistakes, !now).catch(() => {});
                      }}
                    />
                  ) : (
                    <ProblemView tid={t.id} p={p} num={i + 1} heading={label} ask={label} review={() => markDone(item)} />
                  )}
                </ol>
              );
            })}
          </div>
          {typeof at === 'number' && next >= 0 && (
            <div className="mt-4">
              {isDone(items[at]) ? (
                <button type="button" onClick={() => go(next)} className="btn btn-main press w-full sm:w-auto" data-next>
                  Дараагийн бодлого <ChevronRight size={18} />
                </button>
              ) : (
                <button type="button" onClick={() => go(next)} className="btn btn-text press -ml-4" data-later>
                  Дараа бодох
                </button>
              )}
            </div>
          )}
          {finished ? (
            <div className="mt-4 space-y-3" data-daily-end>
              <div ref={setResult}>
                <ResultCard perfect="exam" id={`daily-${uid}-${day}`}>
                  <p className="text-lg font-bold">Өнөөдрийнх дууслаа. Маргааш шинэ нь гарна.</p>
                  <ClassGoalNote uid={uid} cls={session.profile?.class} />
                  <AyanNote uid={uid} day />
                </ResultCard>
              </div>
              <NextUp uid={uid} not="/daily" />
            </div>
          ) : (
            <ClassGoalNote uid={uid} cls={session.profile?.class} />
          )}
        </>
      )}
    </div>
  );
}
