import {useEffect, useMemo, useRef, useState} from 'react';
import {ClassGoalNote} from '../components/ClassGoal';
import {InactiveNote, LockedNote} from '../components/Notices';
import {ResultCard} from '../components/Perfect';
import {MistakeItem, mistakeExists, useLastSeen} from '../components/Practice';
import {ProblemView} from '../components/TopicParts';
import {useKeys} from '../lib/keys';
import {addMistakes, isDue, useMistakes} from '../lib/mistakes';
import {Link} from '../lib/router';
import {isStudent, useSession} from '../lib/session';
import {dayKey, doneToday, liveStreak, practised, useStats} from '../lib/stats';
import {forClassOf, problemNo, useProgress, useTopics, verdict} from '../lib/topics';
import Loading from '../components/Loading';

const SIZE = 5;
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
 * /daily: five problems a day — first those due in the mistakes notebook, then topic problems not yet solved, then
 * solved ones again. Finishing them keeps the 🔥 streak going.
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

  // Today's set, picked once (and kept on this device for the day).
  useEffect(() => {
    if (!uid || !mistakes || !topics || !progress || saved) return;
    const k = storeKey(uid, day);
    const stored = load(k);
    if (stored) return setSaved(stored);
    const mine = topics.filter((t) => forClassOf(t, session.profile?.class));
    const due = mistakes.filter((m) => isDue(m) && mistakeExists(m, topics)).sort((a, b) => a.next - b.next);
    const items = due.slice(0, SIZE).map((m) => `m:${m.id}`);
    const fresh = mine.flatMap((t) => t.problems.filter((p) => p.k && !progress[t.id]?.[p.id]).map((p) => `n:${t.id}/${p.id}`));
    items.push(...fresh.slice(0, SIZE - items.length));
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

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Өдрийн дасгал хийхийн тулд нэвтэрнэ үү." />;
  if (!uid) return session.admin ? <p className="py-24 text-center text-neutral-400">Өдрийн дасгал сурагчдад зориулагдсан.</p> : <InactiveNote blocked={!!session.profile?.disabled} />;
  const ready = !!saved && !!topics && !!mistakes && !!progress;
  const streak = liveStreak(stats);
  const total = saved?.items.length ?? 0;
  const doneCount = saved?.done.length ?? 0;
  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6">
      <header>
        <div className="flex flex-wrap items-center gap-x-3">
          <h1 className="min-w-0 grow text-xl font-bold sm:text-2xl">Өдрийн дасгал</h1>
          {stats && (
            <button type="button" onClick={() => setBest((v) => !v)} aria-expanded={best} aria-label={`Цуваа ${streak} өдөр. Дэлгэрэнгүй`} className="hit flex items-center text-xl font-extrabold tabular-nums text-orange-300">
              🔥 {streak}
            </button>
          )}
          {total > 0 && (
            <span className="text-sm tabular-nums text-neutral-400">
              {doneCount}/{total}
            </span>
          )}
        </div>
        {total > 0 && (
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-800">
            <div className="bar h-full rounded-full bg-orange-400" style={{transform: `translateX(${(doneCount / total) * 100 - 100}%)`}} />
          </div>
        )}
        {best && stats && <p className="mt-2 text-sm text-neutral-300">Хамгийн их: {stats.best ?? 0} өдөр</p>}
        {total > 0 && doneCount === 0 && <p className="mt-2 text-sm text-neutral-400">Өдөр бүр {SIZE} бодлого. Дуусгавал 🔥 нэмэгдэнэ.</p>}
      </header>

      {!ready ? (
        <Loading small what="Бодлогуудыг ачаалж байна…" />
      ) : !saved.items.length ? (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-8 text-center text-neutral-400">
          Өнөөдөр дасгал алга. Сэдэв нээгдээгүй, алдааны дэвтэр хоосон.{' '}
          <Link href="/" className="hit text-blue-400 hover:underline">
            Тест өгөх
          </Link>
        </div>
      ) : (
        <>
          {finished && (
            <ResultCard perfect="exam" id={`daily-${uid}-${day}`} className="mt-4">
              <p className="text-lg font-bold">Өнөөдрийн дасгал дууслаа. Маргааш дахиад ирээрэй.</p>
              <ClassGoalNote uid={uid} cls={session.profile?.class} />
            </ResultCard>
          )}
          <div className="mt-4 space-y-5">
            {saved.items.map((item, i) => {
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
                    onOutcome={(o) => {
                      markDone(item);
                      if (verdict(o.a, o.key, null) === false) addMistakes([{s: 'p', t: tid, q: pid}], mistakes).catch(() => {});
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
          {!finished && <ClassGoalNote uid={uid} cls={session.profile?.class} />}
        </>
      )}
    </div>
  );
}

const Skip = ({onSkip}: {onSkip: () => void}) => {
  useEffect(onSkip, [onSkip]);
  return null;
};
