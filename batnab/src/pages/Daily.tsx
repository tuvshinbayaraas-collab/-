import {ChevronDown, Flame} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import Empty from '../components/Empty';
import {loadKatex} from '../components/katexLoad';
import {AyanNote} from '../components/Ayan';
import {ClassGoalNote} from '../components/ClassGoal';
import NextUp from '../components/NextUp';
import PageHeader from '../components/PageHeader';
import Track from '../components/Track';
import {InactiveNote, LockedNote} from '../components/Notices';
import {celebrated, ResultCard} from '../components/Perfect';
import {MistakeItem, mistakeExists, useLastSeen} from '../components/Practice';
import {ProblemView} from '../components/TopicParts';
import {useKeys} from '../lib/keys';
import {addMistakes, isDue, useMistakes} from '../lib/mistakes';
import {wantPush} from '../lib/pushBar';
import {isStudent, useSession} from '../lib/session';
import {dayKey, doneToday, liveStreak, nextRest, practised, rested, useStats} from '../lib/stats';
import {forClassOf, problemNo, useProgress, useTopics, verdict} from '../lib/topics';
import Loading from '../components/Loading';

// Problems are sure to be shown here: KaTeX starts downloading with the page.
void loadKatex();

const SIZE = 5;
/** At most so many of them from the notebook, while there are new ones: one with many mistakes gets on with the topics too. */
const DUE = 3;
type Saved = {items: string[]; done: string[]};
const storeKey = (uid: string, day: string) => `batnab.daily.${uid}.${day}`;
const load = (k: string): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null');
  } catch {
    return null;
  }
};
const save = (k: string, v: Saved) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // storage blocked: today's set is picked again on the next visit
  }
};
/** The same shuffle all day long, different each day. */
function shuffle<T>(xs: T[], seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * /daily: five problems a day — up to three of those due in the mistakes notebook, then topic problems not yet solved
 * (none left: more from the notebook, then solved ones again). Finishing them keeps the streak going. Those done before this visit are folded away, so the next one
 * is at the top; finished, what it earned and what to do next stand under the last one.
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
  const [saved, setSaved] = useState<Saved | null>(null);
  const [best, setBest] = useState(false);
  const [came, setCame] = useState<string[] | null>(null);
  if (saved && !came) setCame(saved.done);
  const [all, setAll] = useState(false);

  // Today's set, picked once (and kept on this device for the day).
  useEffect(() => {
    if (!uid || !mistakes || !topics || !progress || saved) return;
    const k = storeKey(uid, day);
    const stored = load(k);
    if (stored) return setSaved(stored);
    const mine = topics.filter((t) => forClassOf(t, session.profile?.class));
    const due = mistakes.filter((m) => isDue(m) && mistakeExists(m, topics)).sort((a, b) => a.next - b.next);
    const items = due.slice(0, DUE).map((m) => `m:${m.id}`);
    const fresh = mine.flatMap((t) => t.problems.filter((p) => p.k && !progress[t.id]?.[p.id]).map((p) => `n:${t.id}/${p.id}`));
    items.push(...fresh.slice(0, SIZE - items.length));
    items.push(...due.slice(DUE, DUE + SIZE - items.length).map((m) => `m:${m.id}`));
    const again = shuffle(
      mine.flatMap((t) => t.problems.filter((p) => p.k && progress[t.id]?.[p.id]).map((p) => `a:${t.id}/${p.id}`)),
      uid + day,
    );
    items.push(...again.slice(0, SIZE - items.length));
    const v = {items, done: []};
    save(k, v);
    setSaved(v);
  }, [uid, mistakes, topics, progress, saved, day, session.profile?.class]);

  const testIds = useMemo(() => [...new Set((mistakes ?? []).filter((m) => m.s === 't').map((m) => m.t))], [mistakes]);
  const keys = useKeys(testIds);
  const markDone = (item: string) => {
    // Saved here, not in the updater: it must stick even when the page is already left.
    if (uid) {
      const k = storeKey(uid, day);
      const stored = load(k);
      if (stored && !stored.done.includes(item)) save(k, {...stored, done: [...stored.done, item]});
    }
    setSaved((v) => (!v || v.done.includes(item) ? v : {...v, done: [...v.done, item]}));
  };

  // Done somewhere else since today's set was picked (on the notebook's page, the topic's, another device): counted
  // here too, so the set can still be finished.
  useEffect(() => {
    if (!saved || !mistakes || !progress) return;
    for (const item of saved.items) {
      if (saved.done.includes(item)) continue;
      const rest = item.slice(2);
      const [tid, pid] = rest.split('/');
      const m = item[0] === 'm' ? mistakes.find((x) => x.id === rest) : undefined;
      if ((m && !isDue(m)) || (item[0] === 'n' && progress[tid]?.[pid])) markDone(item);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, mistakes, progress]);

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
  const ready = !!saved && !!topics && !!mistakes && !!progress;
  const streak = liveStreak(stats);
  const total = saved?.items.length ?? 0;
  const doneCount = saved?.done.length ?? 0;
  const before = came ? (saved?.items ?? []).filter((x) => came.includes(x)) : [];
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
            {total > 0 && (
              <span className="type-sub tabular-nums">
                {doneCount}/{total}
              </span>
            )}
          </>
        }
      />
      {total > 0 && <Track value={doneCount} total={total} tone="orange" label="Өнөөдрийн дасгалын явц" />}
      {best && stats && (
        <p className="mt-2 text-sm text-neutral-300">
          Хамгийн урт нь {stats.best ?? 0} өдөр. Долоо хоногт нэг өдөр амарч болно{nextRest(stats) ? ` (дараагийнх ${nextRest(stats)!.slice(5).replace('-', '.')})` : ''}.
        </p>
      )}
      {total > 0 && doneCount === 0 && <p className="type-sub mt-2">{rested(stats) ? 'Өчигдөр амарсан. ' : ''}Өнөөдөр {total} бодлого.</p>}

      {!ready ? (
        <Loading small what="Бодлогуудыг ачаалж байна…" />
      ) : !saved.items.length ? (
        <Empty href="/" go="Тест өгөх">
          Өнөөдөр дасгал алга.
        </Empty>
      ) : (
        <>
          {before.length > 0 && (
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="hit flex items-center gap-1 text-sm font-medium text-blue-400" data-answered>
                Хийсэн {before.length} бодлого <ChevronDown size={16} className={`transition-transform ${all ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            </div>
          )}
          <div className="mt-4 space-y-5">
            {saved.items.map((item, i) => {
              if (!all && before.includes(item)) return null;
              const [kind, rest] = [item[0], item.slice(2)];
              if (kind === 'm') {
                const m = find(rest);
                if (!m || !mistakeExists(m, topics)) return saved.done.includes(item) ? null : <Skip key={item} onSkip={() => markDone(item)} />;
                return <MistakeItem key={item} m={m} topics={topics} testKey={m.s === 't' ? keys[m.t] : undefined} stats={stats} onDone={() => markDone(item)} />;
              }
              const [tid, pid] = rest.split('/');
              const t = topics.find((x) => x.id === tid);
              const p = t?.problems.find((x) => x.id === pid);
              // Gone, or (solving again) its right answer taken off since: can't be checked, so it can be skipped.
              if (!t || !p || (kind === 'a' && !p.k)) return saved.done.includes(item) ? null : <Skip key={item} onSkip={() => markDone(item)} />;
              const label = `${t.title} · ${problemNo(t.problems, t.problems.indexOf(p))}-р бодлого`;
              return kind === 'n' ? (
                <ol key={item}>
                  <ProblemView
                    tid={tid}
                    p={p}
                    num={i + 1}
                    heading={label}
                    first={progress[tid]?.[pid]}
                    ask={label}
                    onOutcome={(o, now) => {
                      markDone(item);
                      if (verdict(o.a, o.key, null) === false) addMistakes([{s: 'p', t: tid, q: pid}], mistakes, !now).catch(() => {});
                    }}
                  />
                </ol>
              ) : (
                <ol key={item}>
                  <ProblemView tid={tid} p={p} num={i + 1} heading={label} ask={label} review={() => markDone(item)} />
                </ol>
              );
            })}
          </div>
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

const Skip = ({onSkip}: {onSkip: () => void}) => {
  useEffect(onSkip, [onSkip]);
  return null;
};
