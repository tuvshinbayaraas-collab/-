import {Award, ChevronDown} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {useMyQuestions} from '../lib/classroom';
import {useStats as useWordStats} from '../lib/english';
import {useEssays} from '../lib/essay';
import {grade, useKeys} from '../lib/keys';
import {useHistory} from '../lib/history';
import {useMedals} from '../lib/medals';
import {useLive} from '../lib/live';
import {useMyResults, type Result} from '../lib/results';
import {openedKeys} from '../lib/ayan';
import {badges, MEDAL_BADGES, useStats, type BadgeFacts} from '../lib/stats';
import {readKey, useMarks, useProgress, useTopics, verdict} from '../lib/topics';
import {testInfo} from '../tests';
import {isPerfect} from './Perfect';

/** What a student's badges are worked out from (their own data, or any student's for the teacher). */
export function useBadgeFacts(uid: string | undefined, results: Result[] | null, keys: Record<string, string | null | undefined>): BadgeFacts | null {
  const history = useHistory(uid);
  const stats = useStats(uid);
  const progress = useProgress(uid);
  const topics = useTopics();
  const marks = useMarks(uid);
  const medals = useMedals(uid, true);
  const questions = useMyQuestions(uid);
  const words = useWordStats(uid);
  const essays = useEssays(uid);
  const [master, setMaster] = useState(false);

  // Every problem answered (those the teacher checks too).
  const done = (topics ?? []).filter((t) => t.problems.length > 0 && t.problems.every((p) => progress?.[t.id]?.[p.id]));
  const doneSig = done.map((t) => t.id).join(',');
  // "Сэдвийн мастер": every first answer right in a finished topic, by the key (readable once answered) or the
  // teacher's mark.
  useEffect(() => {
    if (!marks) return;
    let live = true;
    (async () => {
      for (const t of done) {
        const ok = await Promise.all(
          t.problems.map(async (p) => verdict(progress?.[t.id]?.[p.id]?.a, p.k ? await readKey(t.id, p.id).catch(() => null) : null, marks[t.id]?.[p.id]) === true),
        );
        if (ok.every(Boolean)) return live && setMaster(true);
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneSig, marks]);

  if (!history || !stats || !progress || !topics || !results || !marks || !words || !essays) return null;
  const weeks = Object.keys(history).length + (results.length ? 1 : 0);
  const perfect =
    results.some((r) => isPerfect(grade(r.answers, keys[r.test], testInfo(r.test)?.count ?? 30))) ||
    Object.values(history).some((w) => Object.entries(w).some(([t, v]) => typeof v.score === 'number' && v.score === v.total && v.total === testInfo(t)?.count));
  return {
    tests: results.length + Object.values(history).reduce((a, w) => a + Object.keys(w).length, 0),
    perfect,
    topicsDone: done.length,
    topicMaster: master,
    bestStreak: stats.best,
    learned: stats.learned,
    medals: medals?.length ?? 0,
    asked: (questions?.length ?? 0) > 0,
    weeks,
    words: words.stats?.learned ?? 0,
    essays: {w50: essays.w50?.status === 'ok', w250: essays.w250?.status === 'ok', w1000: essays.w1000?.status === 'ok'},
    wordMedals: (medals ?? []).filter((m) => m.english).length,
    wordGold: (medals ?? []).some((m) => m.english && m.place === 1),
    season: openedKeys(stats.ayan),
  };
}

/**
 * The signed-in student's badges, as ids: `all` every one earned (shown, and published on their profile), `open` the
 * ones that count for a title or for opening a frame or banner — «medal» only once a medal (a test's, a game's or an
 * English season's) is awarded to them, the English season ones once such a medal is, as the rules check that (a
 * finished week's medal can show before the teacher's page has awarded it) — and the steps of a season (lib/ayan).
 * Null while loading.
 */
export function useEarned(uid: string | undefined): {all: string[]; open: Set<string>} | null {
  const results = useMyResults();
  const keys = useKeys(results ? results.map((r) => r.test) : []);
  const facts = useBadgeFacts(uid, results, keys);
  const fromTests = useLive(uid ? `medals/${uid}` : null, (v) => !!v && Object.keys(v as object).length > 0);
  const fromGames = useLive(uid ? `gameMedals/${uid}` : null, (v) => !!v && Object.keys(v as object).length > 0);
  const fromWords = useLive(uid ? `englishMedals/${uid}` : null, (v) => !!v && Object.keys(v as object).length > 0);
  const loading = fromTests === null || fromGames === null || fromWords === null;
  const any = !!(fromTests || fromGames || fromWords);
  const english = !!fromWords;
  const sig = facts
    ? badges(facts)
        .flatMap((b) => (b.earned ? [b.id] : []))
        .join(',')
    : null;
  const season = facts?.season.join(',') ?? '';
  return useMemo(() => {
    if (sig === null || loading) return null;
    const all = sig ? sig.split(',') : [];
    const given = {any, english};
    return {all, open: new Set([...all.filter((id) => !(id in MEDAL_BADGES) || given[MEDAL_BADGES[id as keyof typeof MEDAL_BADGES]]), ...(season ? season.split(',') : [])])};
  }, [sig, loading, any, english, season]);
}

const OPEN_KEY = 'batnab.badges.open';
const PREVIEW = 4;

/** The badges, folded by default (the earned ones peek out): earned ones in colour, the rest grey with what it takes. */
export function BadgeGrid({facts, title = 'Амжилтууд'}: {facts: BadgeFacts; title?: string}) {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(OPEN_KEY, open ? '0' : '1');
    } catch {
      // storage blocked: folded again next time
    }
  };
  const list = badges(facts);
  const earned = list.filter((b) => b.earned);
  return (
    <section className="rounded-2xl bg-neutral-900">
      <h2>
        <button onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-2 rounded-2xl p-5 text-left font-semibold hover:bg-neutral-800/40">
          <Award size={18} className="shrink-0 text-amber-300" />
          <span className="flex-auto">
            {title}{' '}
            <span className="text-sm font-normal text-neutral-500">
              {earned.length}/{list.length}
            </span>
          </span>
          {!open && earned.length > 0 && (
            <span className="flex min-w-0 flex-wrap items-center justify-end gap-0.5 text-lg" aria-hidden>
              {earned.slice(0, PREVIEW).map((b) => (
                <span key={b.id}>{b.icon}</span>
              ))}
              {earned.length > PREVIEW && <span className="ml-1 text-xs font-normal text-neutral-400">+{earned.length - PREVIEW}</span>}
            </span>
          )}
          <ChevronDown size={18} className={`shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      {open && (
        <ul className="grid grid-cols-3 gap-3 px-5 pb-5 sm:grid-cols-4">
          {list.map((b) => (
            <li key={b.id} title={b.hint} className={`flex flex-col items-center rounded-xl p-2 text-center ${b.earned ? 'bg-amber-500/10' : 'opacity-45'}`}>
              <span className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl ${b.earned ? 'bg-amber-500/20' : 'bg-neutral-800 grayscale'}`} aria-hidden>
                {b.icon}
              </span>
              <span className="mt-1.5 text-xs font-semibold leading-tight">{b.name}</span>
              <span className="mt-0.5 text-[10px] leading-tight text-neutral-500">{b.earned ? 'Авсан' : b.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
