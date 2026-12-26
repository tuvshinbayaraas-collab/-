import {ArrowLeft, ArrowRight, BookOpen, CalendarCheck, Crown, Flame, Loader2, Play as PlayIcon, RotateCcw, Timer, Trash2, Trophy, Volume2, VolumeX} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import MathText from '../components/MathText';
import {loadKatex} from '../components/katexLoad';
import RollUp, {Rolling} from '../components/RollUp';
import GamePicture from '../components/GamePicture';
import TopThree from '../components/TopThree';
import {useClasses} from '../lib/classes';
import {
  bestHere,
  classTotals,
  dailyRng,
  finishTry,
  liveStreak,
  removeScore,
  saveScore,
  standing,
  startTry,
  thisRound,
  useDailyBoard,
  useGameBoard,
  useGameStats,
  useMyScore,
  useStreak,
  useTry,
  untilMedals,
  type GameId,
  type GameInfo,
  type Score,
} from '../lib/games';
import type {Rng} from '../lib/rand';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {setSoundOn, sfx, soundOn, unlock} from '../lib/sfx';

/** A slip, for the review at the end. */
export interface Miss {
  /** The problem, as text or with $…$ (MathText). */
  q: string;
  /** What was answered, if anything. */
  your?: string;
  /** The right answer. */
  right: string;
  /** The quick way, or the rule it breaks. */
  why?: string;
  /** A picture to go with it (the graph). */
  fig?: ReactNode;
  /** The problem as its game keeps it, to be given again (`Play.queue`). */
  item?: unknown;
}

/** What a game is given while it is played. */
export interface Play {
  /** Points for a right answer (shown flying up). */
  add: (points: number) => void;
  /** Seconds off the clock for a wrong one. */
  penalty: (seconds: number) => void;
  /** A slip, for the review. */
  miss: (m: Miss) => void;
  /** The day's challenge: the source of the i-th problem, the same for everyone (and levels go by count, not ladder). */
  rngAt?: (i: number) => Rng;
  /** Where the game's ladder starts (games/adapt). */
  start: number;
  /** The highest level reached so far: the next game starts a level below it. */
  reached: (level: number) => void;
  /** Called as the time runs out (24: the four on the table go into the review with a way). */
  onEnd: (f: () => void) => void;
  /** Practice: no clock, no points, and a slip waits until its explanation has been read. */
  free: boolean;
  /** The problems to give in practice, one after another (the slips of the game just played), instead of new ones. */
  queue?: unknown[];
  /** A problem answered: the next one (`f`) comes in `ms`, or, after a slip in practice, when they go on. */
  then: (good: boolean, ms: number, f: () => void) => void;
}

/** A duel (lib/duels): the rival's problems, one go, the score seen live, how it stands instead of the boards. */
export interface DuelPlay {
  /** The source of the i-th problem, the same as the rival's. */
  rngAt: (i: number) => Rng;
  /** The go begins (the rules let it once): false when refused. */
  begin: () => Promise<boolean>;
  /** The score so far. */
  score: (s: number) => void;
  /** The time is up. */
  end: (s: number) => Promise<void>;
  /** Before the start, under the rules: who it is against (and turning it down). */
  intro: ReactNode;
  /** Under the clock while playing: the rival's score, live. */
  rival: (mine: number) => ReactNode;
  /** After the end: how it stands. */
  after: ReactNode;
}

/** The games whose problems are formulas: the clock waits for KaTeX. */
const MATH_GAMES = ['graph', 'tf', 'ees'];

type Phase = 'ready' | 'prep' | 'count' | 'play' | 'done';

/**
 * Around every game: how it is played and the bests before it starts, a 3-2-1, the clock and the score while it runs
 * (a wrong answer takes seconds off), and at the end the score with the slips and their right answers, saved as the
 * student's best this week (on the class board unless they keep scores off boards) or, in the day's challenge (`day`),
 * as the day's one try, or in a duel (`duel`) as the student's one go against a classmate. The teacher plays without
 * saving. «Цаггүй дасгал» (and «Алдсанаа дахин бодох» after a game) is the same game with no clock and nothing saved.
 * The game itself is `children`, made anew for each go.
 */
export default function GameShell({game, day, duel, children}: {game: GameInfo; day?: number; duel?: DuelPlay; children: (play: Play) => ReactNode}) {
  const session = useSession();
  const uid = session.user?.uid;
  const admin = session.admin;
  const daily = day !== undefined;
  const student = !!session.profile && !admin;
  const stats = useGameStats(student && !duel ? uid : undefined, game.id);
  const myClass = admin ? undefined : session.profile?.class;
  // (The class's own scores; everyone's are read only when asked for, in Board.)
  const classBoard = useGameBoard(game.id, !!uid && !daily && !duel && !!myClass, {cls: myClass ?? ''});
  const mine = useMyScore(game.id, student && !daily && !duel ? uid : undefined) ?? 0;
  const tried = useTry(daily && student ? uid : undefined, day ?? 0);
  const streak = useStreak(daily && student ? uid : undefined);
  const lbOff = !!session.profile?.prefs?.lbOff;

  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [end, setEnd] = useState(0);
  const [go, setGo] = useState(0);
  const [flash, setFlash] = useState<{text: string; good: boolean; n: number} | null>(null);
  const [result, setResult] = useState<{saved: boolean; record?: boolean; error?: string} | null>(null);
  const [counted, setCounted] = useState(false);
  const [misses, setMisses] = useState<Miss[]>([]);
  // Practice: with the slips to give again, or with new problems.
  const [free, setFree] = useState<{queue?: unknown[]} | null>(null);
  const [tally, setTally] = useState({right: 0, wrong: 0, level: 1});
  /** A slip in practice, waiting to be read. */
  const [held, setHeld] = useState<{miss: Miss; go: () => void} | null>(null);
  const [beat, setBeat] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const missesRef = useRef<Miss[]>([]);
  const endHooks = useRef<(() => void)[]>([]);
  const topRef = useRef(1);
  const bestRef = useRef(0);
  const startRef = useRef(1);
  const beatRef = useRef(false);
  const left = useRef(false);
  const tallyRef = useRef({right: 0, wrong: 0});
  const lastMiss = useRef<Miss | null>(null);
  /** Which game this is: what was on its way when one ended doesn't reach the next. */
  const run = useRef(0);
  const endedAt = useRef(0);
  useEffect(() => {
    left.current = false;
    return () => void (left.current = true);
  }, []);

  const best = Math.max(stats?.best ?? 0, bestHere(uid, game.id));
  const startLevel = daily || duel ? 1 : (stats?.lv ?? 1);
  // A student's numbers come before the start: where the ladder begins, whether today's try is taken.
  const loading = student && !duel && (stats === null || (daily && (tried === null || streak === null)));
  // A wait that goes on is explained, with a way to try again (the game never starts on a record not yet read).
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [loading]);
  const counts = daily && student && tried === false;
  const math = MATH_GAMES.includes(game.id);
  useEffect(() => {
    if (math) void loadKatex();
  }, [math]);

  const finish = () => {
    run.current++;
    endedAt.current = Date.now();
    if (!free) for (const f of endHooks.current) f();
    setMisses([...missesRef.current]);
    setTally({...tallyRef.current, level: topRef.current});
    setHeld(null);
    setPhase('done');
    sfx.end();
    const s = scoreRef.current;
    setResult(null);
    if (free) return;
    if (!session.profile || admin) return setResult({saved: false});
    if (duel)
      return void duel.end(s).then(
        () => setResult({saved: true}),
        (e) => setResult({saved: false, error: (e as Error).message}),
      );
    if (daily) {
      if (!counted) return setResult({saved: false});
      return void finishTry(day!, game.id, s, session.profile, streak).then(
        () => setResult({saved: true}),
        (e) => setResult({saved: false, error: (e as Error).message}),
      );
    }
    saveScore(game.id, s, session.profile, mine, {lv: Math.max(1, topRef.current - 1), best}).then(
      (record) => setResult({saved: true, record}),
      (e) => setResult({saved: false, error: (e as Error).message}),
    );
  };

  // 3, 2, 1: then the clock starts.
  useEffect(() => {
    if (phase !== 'count') return;
    const t = setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        sfx.tick();
        return;
      }
      sfx.go();
      setEnd(Date.now() + game.seconds * 1000);
      setGo((n) => n + 1);
      setPhase('play');
    }, 1000);
    return () => clearTimeout(t);
  }, [phase, count, game.seconds]);

  const start = async (practice: {queue?: unknown[]} | null = null) => {
    // A tap meant for the game that has just run out doesn't begin another before the score is seen.
    if (Date.now() - endedAt.current < 900) return;
    unlock();
    run.current++;
    setFree(practice);
    setHeld(null);
    tallyRef.current = {right: 0, wrong: 0};
    setTally({right: 0, wrong: 0, level: startLevel});
    scoreRef.current = 0;
    setScore(0);
    setFlash(null);
    setResult(null);
    setBeat(false);
    beatRef.current = false;
    missesRef.current = [];
    endHooks.current = [];
    topRef.current = startRef.current = startLevel;
    bestRef.current = best;
    // Before the day's try or a duel's go is taken: a timed game never starts on formulas not yet drawn.
    if (math) {
      setPhase('prep');
      const here = await Promise.race([loadKatex(), new Promise<boolean>((r) => setTimeout(() => r(false), 15000))]);
      if (left.current) return; // gone to another page meanwhile: nothing is taken
      if (!here) {
        setPhase('ready');
        setResult({saved: false, error: 'Эхлүүлж чадсангүй. Интернэтээ шалгаад хуудсаа дахин ачаалаарай.'});
        return;
      }
    }
    if (practice) {
      setCounted(false);
      setGo((n) => n + 1);
      return setPhase('play');
    }
    let yes = false;
    if (counts) {
      setPhase('prep');
      yes = await Promise.race([startTry(day!, game.id), new Promise<boolean>((r) => setTimeout(() => r(false), 8000))]);
    }
    // A duel's go is set down first; without it there is no game.
    if (duel && student) {
      setPhase('prep');
      if (!(await Promise.race([duel.begin(), new Promise<boolean>((r) => setTimeout(() => r(false), 15000))]))) {
        setPhase('ready');
        setResult({saved: false, error: 'Эхлүүлж чадсангүй. Интернэтээ шалгаад дахин оролдоорой.'});
        return;
      }
    }
    setCounted(yes);
    setCount(3);
    setPhase('count');
    sfx.tick();
  };

  const play: Play = {
    add: (points) => {
      if (free) return sfx.right();
      scoreRef.current += points;
      setScore(scoreRef.current);
      setFlash({text: `+${points}`, good: true, n: Date.now()});
      if (duel && student) duel.score(scoreRef.current);
      if (!daily && !duel && bestRef.current > 0 && scoreRef.current > bestRef.current && !beatRef.current) {
        beatRef.current = true;
        setBeat(true);
        sfx.record();
      } else sfx.right();
    },
    penalty: (seconds) => {
      if (free) return sfx.wrong();
      setEnd((e) => e - seconds * 1000);
      setFlash({text: `−${seconds} с`, good: false, n: Date.now()});
      sfx.wrong();
    },
    miss: (m) => {
      lastMiss.current = m;
      if (missesRef.current.length < 40) missesRef.current.push(m);
    },
    rngAt: free ? undefined : duel ? duel.rngAt : daily ? dailyRng(day!, game.id) : undefined,
    free: !!free,
    queue: free?.queue,
    then: (good, ms, f) => {
      const t = tallyRef.current;
      tallyRef.current = good ? {...t, right: t.right + 1} : {...t, wrong: t.wrong + 1};
      if (free) setTally((x) => ({...x, ...tallyRef.current}));
      const last = !!free?.queue && t.right + t.wrong + 1 >= free.queue.length;
      const id = run.current;
      const go = () => {
        if (run.current !== id) return;
        setHeld(null);
        if (last) finish();
        else f();
      };
      if (!good && free && lastMiss.current) setHeld({miss: lastMiss.current, go});
      else setTimeout(go, ms);
    },
    start: startLevel,
    reached: (level) => {
      topRef.current = Math.max(topRef.current, level);
    },
    onEnd: (f) => {
      endHooks.current.push(f);
    },
  };
  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
    if (!sound) unlock();
  };
  const practised = phase === 'done' && !!free;
  const personal = phase === 'done' && !free && !daily && !duel && student && score > bestRef.current && bestRef.current > 0;
  const shownBest = Math.max(best, phase === 'done' && student && !daily ? score : 0);
  const round = Math.max(mine, phase === 'done' && result?.saved && !lbOff ? score : 0);
  const again = misses.flatMap((m) => (m.item === undefined ? [] : [m.item]));
  // How the student stands in the class with the score just saved.
  const stood = phase === 'done' && !free && !daily && !duel && student && !lbOff && !!result?.saved && score > 0 && classBoard ? standing(classBoard, uid, Math.max(mine, score)) : null;

  return (
    <div className="mx-auto max-w-xl py-4 sm:py-6" data-game={game.id}>
      {phase !== 'ready' && phase !== 'done' && <h1 className="sr-only">{game.title}</h1>}
      <div className="flex items-center gap-2">
        <Link href="/games" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
          <ArrowLeft size={16} /> Тоглоом
        </Link>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          aria-label="Дуу, чичиргээ"
          title={sound ? 'Дуу, чичиргээг унтраах' : 'Дуу, чичиргээг асаах'}
          className="-my-1.5 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>

      {phase === 'play' && free ? (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1" data-practice>
            <span className="text-sm font-semibold text-neutral-200">
              {free.queue ? `${Math.min(tally.right + tally.wrong + (held ? 0 : 1), free.queue.length)} / ${free.queue.length}` : 'Цаггүй дасгал'}
            </span>
            <span className="text-sm tabular-nums text-neutral-400" role="status" data-practice-tally>
              {tally.right} зөв{tally.wrong > 0 && `, ${tally.wrong} алдсан`}
            </span>
            <button type="button" onClick={finish} className="btn btn-quiet ml-auto">
              Дуусгах
            </button>
          </div>
          <div className={`mt-3 ${held ? 'pb-56' : ''}`} key={go}>
            {children(play)}
          </div>
          {held && <Slip {...held} />}
        </>
      ) : phase === 'play' ? (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Clock end={end} seconds={game.seconds} onOut={finish} />
            <span className="relative min-w-16 text-right text-lg font-bold tabular-nums" data-game-score>
              <Rolling value={score} />
              {flash && (
                <span key={flash.n} className={`pointer-events-none absolute -top-5 right-0 animate-[float-up_.9s_var(--ease-out)_forwards] text-sm font-semibold ${flash.good ? 'text-green-300' : 'text-red-300'}`}>
                  {flash.text}
                </span>
              )}
            </span>
          </div>
          {duel
            ? duel.rival(score)
            : !daily &&
              bestRef.current > 0 && (
                <p className={`mt-1 text-right text-xs ${beat ? 'font-semibold text-amber-300' : 'text-neutral-500'}`} data-goal>
                  {beat ? 'Рекордоо эвдлээ!' : `Рекорд: ${bestRef.current}`}
                </p>
              )}
          <div className="mt-4" key={go}>
            {children(play)}
          </div>
        </>
      ) : phase === 'count' || phase === 'prep' ? (
        <section className="mt-3 flex h-64 animate-[fade-in_.2s_var(--ease-out)] flex-col items-center justify-center rounded-2xl bg-neutral-900" aria-live="assertive" data-countdown>
          <p className="text-sm text-neutral-400">{game.title}</p>
          {phase === 'prep' ? (
            <p className="mt-3 flex items-center gap-2 text-neutral-300">
              <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> Бэлдэж байна…
            </p>
          ) : (
            <p key={count} className="text-8xl font-extrabold tabular-nums motion-safe:animate-[pop-in_.4s_var(--ease-out)]">
              {count}
            </p>
          )}
        </section>
      ) : (
        <section className={`mt-3 animate-[rise-in_.35s_var(--ease-out)] rounded-2xl bg-neutral-900 text-center ${duel ? 'p-[min(1rem,4vw)]' : 'p-[min(1.25rem,4vw)]'}`}>
          <GamePicture game={game.id} className={`mx-auto ${duel ? 'h-16 w-16' : 'h-24 w-24'}`} />
          {daily && <p className="mt-2 text-xs font-semibold text-neutral-300">Өнөөдрийн сорил</p>}
          {duel && <p className="mt-2 text-xs font-semibold text-neutral-300">Duel</p>}
          <h1 className="mt-1 text-2xl font-bold">{game.title}</h1>
          {phase === 'done' ? (
            <>
              {/* (A duel's score is in its standing, beside the rival's.) */}
              {!duel && !free && (
                <>
                  <p className="mt-3 text-sm text-neutral-400">Оноо</p>
                  <p className="text-5xl font-extrabold tabular-nums" data-final-score>
                    <RollUp to={score} />
                  </p>
                </>
              )}
              {free ? (
                <p className="mt-3 text-lg font-semibold text-neutral-100" data-tally>
                  {tally.right + tally.wrong ? `${tally.right + tally.wrong} бодлогоос ${tally.right} зөв` : 'Бодлого бодоогүй'}
                </p>
              ) : (
                tally.right + tally.wrong > 0 && (
                  <p className="mt-2 text-sm text-neutral-300" data-tally>
                    {tally.right} {game.id === 'g24' ? 'бодсон' : 'зөв'}
                    {tally.wrong > 0 && `, ${tally.wrong} ${game.id === 'g24' ? 'алгассан' : 'алдсан'}`}
                    {!daily && !duel && tally.level > startRef.current && ` · ${tally.level}-р түвшинд хүрсэн`}
                  </p>
                )
              )}
              {stood && stood.others > 0 && (
                <p className="mt-2 text-sm font-medium text-blue-200" data-standing>
                  {stood.next ? `Ангидаа ${stood.place}-р байр. Өмнөх нь ${stood.next.name}, ${stood.next.s} оноо.` : 'Ангидаа тэргүүлж байна.'}
                </p>
              )}
              {(personal || result?.record) && (
                <p className="mx-auto mt-3 flex w-fit animate-[pop-in_.5s_var(--ease-out)_.35s_both] items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-200" data-record>
                  <Crown size={15} /> {personal ? 'Рекордоо эвдлээ!' : '14 хоногийн шинэ рекорд!'}
                </p>
              )}
              {daily && student && !free && (
                <p className="mt-3 text-sm text-neutral-300" data-daily-note>
                  {counted ? (
                    <>
                      Өнөөдрийнх тоологдлоо.{' '}
                      {result?.saved && (
                        <span className="inline-flex items-center gap-1 font-semibold text-orange-300">
                          <Flame size={14} /> {liveStreak(streak, day) || 1} өдөр дараалан
                        </span>
                      )}
                    </>
                  ) : (
                    'Энэ удаагийнх тоологдохгүй.'
                  )}
                </p>
              )}
              {student && lbOff && !free && !duel && (!daily || counted) && (
                <p className="mt-3 text-sm text-neutral-400">
                  Оноогоо нуусан байна.{' '} <Link href="/settings" className="hit text-blue-400 hover:underline"> Тохиргоо </Link>
                </p>
              )}
              {result?.error && <p className="mt-3 text-sm text-red-400">Оноог хадгалж чадсангүй: {result.error}</p>}
              {admin && !free && <p className="mt-3 text-sm text-neutral-400">Багшийн оноо жагсаалтад орохгүй.</p>}
              {!misses.length && (free ? tally.right > 0 : score > 0) && <p className="mt-3 text-sm text-green-300">Нэг ч алдаагүй!</p>}
              {duel?.after}
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-neutral-400">{game.short}</p>
              <ul className="mx-auto mt-4 max-w-sm space-y-1.5 text-left text-sm text-neutral-300">
                {game.rules.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="text-blue-300" aria-hidden>
                      •
                    </span>
                    {r}
                  </li>
                ))}
                {daily && (
                  <li className="flex gap-2">
                    <span className="text-amber-300" aria-hidden>
                      •
                    </span>
                    Бүх хүнд ижил бодлого гарна. Эхний оролдлого л тоологдоно.
                  </li>
                )}
              </ul>
              {duel?.intro}
              {result?.error && <p className="mt-3 text-sm text-red-400">{result.error}</p>}
            </>
          )}
          {duel ? null : daily ? (
            student &&
            tried &&
            phase === 'ready' && (
              <p className="mt-4 text-sm text-neutral-400" data-tried>
                <CalendarCheck size={14} className="-mt-0.5 mr-1 inline text-green-400" />
                {tried.s !== undefined ? `Өнөөдөр ${tried.s} оноо авсан.` : 'Өнөөдөр нэг тоглосон.'} Дахин тоглосон нь тоологдохгүй.
              </p>
            )
          ) : practised ? null : (
            (round > 0 || shownBest > 0) && (
              <p className="mt-4 text-sm text-neutral-400">
                {round > 0 && (
                  <>
                    Энэ 14 хоногт: <b className="text-neutral-100">{round}</b>
                  </>
                )}
                {shownBest > 0 && `${round > 0 ? ' · ' : ''}Рекорд: ${shownBest}`}
              </p>
            )
          )}
          {!(duel && phase === 'done') && (
            <button
              type="button"
              onClick={() => void start()}
              disabled={loading}
              className="btn btn-main press flex w-fit mx-auto mt-4 max-w-full"
              autoFocus
            >
              {loading ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : phase === 'done' && !practised ? <RotateCcw size={18} /> : <PlayIcon size={18} />}{' '}
              {loading ? 'Ачаалж байна…' : practised ? 'Цагтай тоглох' : phase === 'done' ? 'Дахин тоглох' : daily && student && !counts ? 'Дасгал хийх' : 'Эхлэх'}
            </button>
          )}
          {!daily && !duel && !loading && (
            <>
              <button type="button" onClick={() => void start({})} className="btn btn-quiet mx-auto mt-2" data-free>
                <BookOpen size={16} aria-hidden /> Цаггүй дасгал
              </button>
              {phase === 'ready' && <p className="mt-1 text-xs text-neutral-400">Оноогүй. Алдвал тайлбар нь гарна.</p>}
            </>
          )}
          {loading && slow && (
            <p className="mt-3 text-sm text-neutral-400" role="status" data-game-slow>
              Удаж байна. Интернэтээ шалгаарай.{' '}
              <button type="button" onClick={() => location.reload()} className="font-semibold text-blue-400 hover:underline">
                Дахин оролдох
              </button>
            </p>
          )}
        </section>
      )}

      {phase === 'done' && <Review items={misses} onAgain={again.length && !duel ? () => void start({queue: again}) : undefined} />}
      {(phase === 'ready' || phase === 'done') && !duel && (
        <Board
          game={game.id}
          day={day}
          me={uid}
          myClass={myClass}
          title={daily ? 'Өнөөдрийн шилдэг' : 'Энэ 14 хоногийн шилдэг'}
          remove={admin ? (e) => removeScore(daily ? `gameDaily/${day}/${e.uid}` : `gameScores/${thisRound()}/${game.id}/${e.uid}`) : undefined}
        />
      )}
    </div>
  );
}

/**
 * The time left: seconds and a bar. Its own clock ticks ten times a second, so only this redraws and not the game. The
 * bar is slid by transform (the GPU moves it) and glides between ticks; a penalty jumps it quickly.
 */
function Clock({end, seconds, onOut}: {end: number; seconds: number; onOut: () => void}) {
  const [now, setNow] = useState(() => Date.now());
  const out = useRef(onOut);
  const fired = useRef(false);
  useEffect(() => {
    out.current = onOut;
  });
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, end - now);
  useEffect(() => {
    if (left > 0 || fired.current) return;
    fired.current = true;
    out.current();
  }, [left]);
  const low = left < 10_000;
  return (
    <>
      <span className="flex min-w-[3.25rem] items-center gap-1.5 text-lg font-bold tabular-nums" aria-label="Үлдсэн хугацаа">
        <Timer size={18} className={low ? 'text-red-400' : 'text-neutral-400'} />
        {Math.ceil(left / 1000)}
      </span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <span
          className={`block h-full rounded-full [transition:transform_100ms_linear,background-color_300ms_ease] ${low ? 'bg-red-500' : 'bg-blue-500'}`}
          style={{transform: `translateX(${(left / (seconds * 1000) - 1) * 100}%)`}}
          data-time-bar
        />
      </span>
    </>
  );
}

/** What was answered, what is right, and the way to it. */
function Answers({m}: {m: Miss}) {
  return (
    <>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        {m.your !== undefined && (
          <span className="text-red-300">
            Чиний хариу: <MathText text={m.your} />
          </span>
        )}
        <span className="text-green-300">
          {m.your === undefined ? 'Арга нь' : 'Зөв нь'}: <MathText text={m.right} />
        </span>
      </p>
      {m.why && (
        <p className="mt-1 text-sm leading-relaxed text-neutral-300">
          <MathText text={m.why} />
        </p>
      )}
    </>
  );
}

/** A slip in practice: read as long as it takes, over the answers (which are done with), then on. */
function Slip({miss, go}: {miss: Miss; go: () => void}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[70dvh] max-w-xl animate-[rise-in_.2s_var(--ease-out)] overflow-y-auto rounded-t-2xl border border-b-0 border-neutral-700 bg-neutral-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl" role="region" aria-label="Тайлбар" data-slip>
      <div role="status">
        <Answers m={miss} />
      </div>
      <button type="button" onClick={go} autoFocus className="btn btn-main mt-3 min-h-12 w-full text-base">
        Цааш <ArrowRight size={18} aria-hidden />
      </button>
    </div>
  );
}

/** The slips of the game just played, each with its right answer and how to get there; `onAgain`: those problems once more. */
function Review({items, onAgain}: {items: Miss[]; onAgain?: () => void}) {
  if (!items.length) return null;
  return (
    <section className="mt-4 animate-[rise-in_.35s_var(--ease-out)_.1s_both] rounded-2xl bg-neutral-900 p-4">
      {onAgain && (
        <button type="button" onClick={onAgain} className="btn btn-quiet mb-2 w-full" data-again>
          <RotateCcw size={16} aria-hidden /> Алдсанаа дахин бодох
        </button>
      )}
      <details open={items.length <= 6} data-review>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Алдсан бодлогууд ({items.length})</summary>
        <ul className="mt-3 space-y-2.5">
          {items.map((m, i) => (
            <li key={i} className="rounded-xl bg-neutral-800/60 p-3">
              <div className="text-base">
                <MathText text={m.q} />
              </div>
              {m.fig && <div className="mt-2 flex justify-center text-neutral-200">{m.fig}</div>}
              <Answers m={m} />
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

type View = 'class' | 'all' | 'classes';

/**
 * The best in the game: the student's class, everyone, or the classes by their ten best; the first three with their
 * pictures, the student's own place under the list when not near the top. Everyone's scores are read only once they are asked for. The teacher can take one off.
 */
function Board({game, day, me, myClass, title, remove}: {game: GameId; day?: number; me?: string; myClass?: string; title: string; remove?: (e: Score) => Promise<unknown>}) {
  const classes = useClasses();
  const [view, setView] = useState<View>(myClass ? 'class' : 'all');
  const [busy, setBusy] = useState<string | null>(null);
  const daily = day !== undefined;
  const cls = view === 'class' ? myClass : undefined;
  const week = useGameBoard(game, !!me && !daily, cls ? {cls} : undefined);
  const today = useDailyBoard(day ?? 0, game, !!me && daily, cls);
  const board = daily ? today : week;
  // What a medal takes just now: more than the third of everyone has.
  const top = useGameBoard(game, !!me && !daily, {top: 3});
  const third = top && top.length === 3 && !top.some((e) => e.uid === me) ? top[2].s : 0;
  const note = daily ? 'Маргааш шинэ сорил гарна' : `${third ? `Медаль авахад ${third + 1} оноо хэрэгтэй.` : 'Эхний гурав медаль авна.'} ${untilMedals()} үлдлээ`;
  const list = board ?? [];
  const shown = list.slice(0, 10);
  const mine = list.findIndex((e) => e.uid === me);
  const className = (id?: string) => classes?.find((c) => c.id === id)?.name ?? '';
  const tabs: [View, string][] = [...(myClass ? ([['class', 'Миний анги']] as [View, string][]) : []), ['all', 'Бүгд'], ['classes', 'Ангиуд']];
  const drop = (e: Score, className: string) =>
    remove && (
      <button
        type="button"
        disabled={busy === e.uid}
        onClick={() => {
          if (!confirm(`${e.name}-ийн оноог жагсаалтаас устгах уу?`)) return;
          setBusy(e.uid);
          remove(e)
            .catch((err) => alert((err as Error).message))
            .finally(() => setBusy(null));
        }}
        aria-label={`${e.name}-ийн оноог устгах`}
        className={`hit rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-400 ${className}`}
      >
        <Trash2 size={15} />
      </button>
    );
  const row = (e: Score, i: number) => (
    <li key={e.uid} className={`flex items-center gap-3 px-4 py-2.5 ${e.uid === me ? 'bg-blue-500/10' : ''}`}>
      <span className={`w-6 text-center font-bold tabular-nums ${i === 0 ? 'text-amber-300' : i < 3 ? 'text-neutral-200' : 'text-neutral-500'}`}>{i + 1}</span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {e.name}
        {e.uid === me && <span className="ml-1.5 rounded-full bg-blue-500/20 px-1.5 py-px text-[10px] font-semibold text-blue-200">Чи</span>}
        {view === 'all' && e.cls && <span className="ml-1.5 text-xs text-neutral-500">{className(e.cls)}</span>}
      </span>
      <span className="font-semibold tabular-nums">{e.s}</span>
      {drop(e, '-mr-1')}
    </li>
  );
  const totals = view === 'classes' ? classTotals(board ?? []) : [];
  return (
    <section className="mt-4 overflow-hidden rounded-2xl bg-neutral-900" data-game-board>
      <h2 className="flex items-center gap-2 px-4 pt-4 font-semibold">
        <Trophy size={17} className="text-amber-300" /> {title}
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-1">
        <p className="text-xs text-neutral-500">{note}</p>
        <div className="seg seg-sm" role="tablist" aria-label="Хэнийг харах">
          {tabs.map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {board === null ? (
        <p className="px-4 py-4 text-sm text-neutral-400">Ачаалж байна…</p>
      ) : view === 'classes' ? (
        totals.length ? (
          <>
            <ol className="mt-2 divide-y divide-neutral-800" data-class-board>
              {totals.map((c, i) => (
                <li key={c.cls} className={`flex items-center gap-3 px-4 py-2.5 ${c.cls === myClass ? 'bg-blue-500/10' : ''}`}>
                  <span className={`w-6 text-center font-bold tabular-nums ${i === 0 ? 'text-amber-300' : 'text-neutral-500'}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {className(c.cls) || 'Анги'}
                    <span className="ml-1.5 text-xs text-neutral-500">{c.players} хүн</span>
                  </span>
                  <span className="font-semibold tabular-nums">{c.total}</span>
                </li>
              ))}
            </ol>
            <p className="px-4 pb-3 pt-1 text-xs text-neutral-500">Анги бүрийн шилдэг 10 хүний нийлбэр.</p>
          </>
        ) : (
          <p className="px-4 py-4 text-sm text-neutral-400">Одоогоор тоглосон анги алга.</p>
        )
      ) : shown.length ? (
        <>
          <TopThree top={shown.map((e) => ({uid: e.uid, name: e.name, s: e.s, sub: view === 'all' && className(e.cls)}))} me={me} aside={remove && ((i) => drop(shown[i], ''))} />
          {shown.length > 3 && (
            <ol className="mt-1 divide-y divide-neutral-800 border-t border-neutral-800" start={4}>
              {shown.slice(3).map((e, i) => row(e, i + 3))}
              {mine >= 10 && row(list[mine], mine)}
            </ol>
          )}
        </>
      ) : (
        <p className="px-4 py-4 text-sm text-neutral-400">{view === 'class' ? 'Ангиас чинь тоглосон хүн алга.' : 'Одоогоор хэн ч тоглоогүй.'}</p>
      )}
    </section>
  );
}
