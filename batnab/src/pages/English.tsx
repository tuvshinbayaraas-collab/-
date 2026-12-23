import {Archive, ArchiveRestore, ArrowLeft, BarChart3, Check, ChevronRight, ClipboardCopy, ClipboardPaste, ExternalLink, Download, Eye, EyeOff, Flame, Languages, Layers, ListPlus, Pencil, Plus, RotateCcw, Search, Settings2, Shuffle, Snail, Sparkles, Trash2, Trophy, Volume2, X} from 'lucide-react';
import {lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode} from 'react';
import Loading from '../components/Loading';
import {WordMedalArt} from '../components/MedalBadge';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import Sheet from '../components/Sheet';
import Switch from '../components/Switch';
import WordPacks, {PacksOffer} from '../components/WordPacks';
import {useClasses} from '../lib/classes';
import {
  addSet,
  addWords,
  archiveSet,
  deleteSet,
  deleteWord,
  download,
  dropGone,
  fixCount,
  loadPool,
  pruneKept,
  noteText,
  ownerOf,
  publishSet,
  record,
  renameSet,
  saveAims,
  saveStats,
  saveWord,
  seenIn,
  totalsOf,
  useAllStats,
  useClassSets,
  useDays,
  useLearn,
  useMySets,
  useSetWords,
  useStats,
  wordsCsv,
  type Stats,
  type WordSet,
} from '../lib/english';
import {
  after,
  bestStreak,
  checkTyped,
  sameOrder,
  dateOf,
  FRESH,
  forecast,
  GOALS,
  gradeOf,
  growth,
  hardWords,
  isDue,
  kindsOf,
  levelOf,
  makeQuestion,
  MAX_EN,
  MAX_EX,
  MAX_MN,
  MAX_TITLE,
  MATURE,
  MAX_WORDS,
  aiPrompt,
  levelFor,
  type AiKind,
  MILESTONES,
  norm,
  pairUp,
  parseList,
  pickToday,
  pickWords,
  streak,
  tidy,
  today,
  type DayLog,
  type Grade,
  type Mode,
  type PoolWord,
  type Question,
  type Seen,
  type Word,
} from '../lib/englishQuiz';
import {nextLevel, useEssays} from '../lib/essay';
import {letBack, matured, putEntry, SEASON, SEASON_ANCHOR, seasonLabel, seasonOf, seasonScore, seasonStart, takeOff, useBoard, useMyEntry, type BoardEntry} from '../lib/englishBoard';
import {publicName} from '../lib/leaderboard';
import {translate, translateAll, translateUrl, type Lang, type Translation} from '../lib/translate';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {sfx} from '../lib/sfx';
import {serverNow} from '../lib/time';
import {canSpeak, speak, useEnglishVoice} from '../lib/speech';

type Learn = Record<string, Record<string, Seen>>;
const WordReview = lazy(() => import('../components/WordReview'));
const EssayPage = lazy(() => import('./EnglishEssay'));
/** Today by the server's clock (in the device's time zone): a phone set to the wrong date doesn't upset the schedule. */
const dayNow = () => today(serverNow());
type Days = Record<number, DayLog>;
const seenOf = (learn: Learn, w: {set: string; id: string}) => learn[w.set]?.[w.id];
/** The notes' words not yet asked, from how many each has and how many are known (no words needed). */
const unseenIn = (sets: WordSet[], learn: Learn) => sets.reduce((a, s) => a + Math.max(0, s.n - Object.keys(learn[s.id] ?? {}).length), 0);
/** The words missed often, as records (no words needed). */
const isHard = (x: Seen) => x.w >= 2 && x.w * 3 >= x.r + x.w;
const setHref = (sid: string) => `/english?s=${encodeURIComponent(sid)}`;
/** Today's session takes at most this many due words at a time («Үргэлжлүүлэх» for more). */
const TODAY_CAP = 50;
/** New words already started today (they count against the day's new words). */
const startedToday = (learn: Learn, day: number) => Object.values(learn).reduce((a, ws) => a + Object.values(ws).filter((s) => s.f === day).length, 0);

/**
 * /english «Англи хэл»: notes of English words with their Mongolian meaning (one's own, and the teacher's for the
 * class), gone over with spaced repetition for as long as one keeps learning: today's session (the words due and a
 * few new ones a day), quizzes at random, cards, and the progress over the years.
 */
export default function English() {
  const session = useSession();
  const q = useLocation().query;
  const admin = !!session.admin;
  const ok = session.ready && !!session.user && (admin || (!!session.profile && !session.profile.disabled));
  const uid = ok ? session.user!.uid : null;
  const mine = useMySets(ok && !admin ? uid : null);
  const cls = useClassSets(admin, ok);
  const learn = useLearn(uid);
  const days = useDays(uid);
  const own = useStats(uid);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Англи үгээ тэмдэглэж, quiz хийхийн тулд нэвтэрнэ үү." />;
  if (!admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if ((!admin && !mine) || !cls || !learn || !days || !own || !uid) return <Loading />;
  const sets = [...(mine ?? []), ...cls];
  const name = admin ? 'Багш' : session.profile?.name || session.profile?.username || '';
  const aims = {goal: own.stats?.goal ?? GOALS[0], fresh: own.stats?.fresh ?? FRESH[0]};
  const keep = !admin && (
    <>
      <KeepStats uid={uid} name={name} cls={session.profile?.class} sets={sets} learn={learn} days={days} stored={own.stats} />
      {session.profile && <KeepBoard uid={uid} profile={session.profile} sets={sets} learn={learn} days={days} />}
    </>
  );
  const play = q.get('play');
  const sid = q.get('s');
  if (play === 'quiz' || play === 'cards' || play === 'today') {
    const ids = (q.get('sets') ?? '').split(',').filter(Boolean);
    const back = ids.length === 1 ? setHref(ids[0]) : '/english';
    return (
      <div className="mx-auto max-w-xl py-2 sm:py-4" data-english-play={play}>
        {keep}
        <Play key={q.toString()} uid={uid} q={q} sets={sets} learn={learn} aims={aims} back={back} />
      </div>
    );
  }
  if (q.get('essay') && !admin)
    return (
      <>
        {keep}
        <Suspense fallback={<Loading />}>
          <EssayPage uid={uid} sets={sets} learn={learn} goal={q.get('essay') ?? ''} />
        </Suspense>
      </>
    );
  if (sid) {
    const s = sets.find((x) => x.id === sid);
    if (!s)
      return (
        <CenterNote title="Тэмдэглэл олдсонгүй">
          <Link href="/english?tab=notes" className="text-blue-400 hover:underline">
            Бүх тэмдэглэл рүү буцах
          </Link>
        </CenterNote>
      );
    return (
      <>
        {keep}
        <SetView uid={uid} admin={admin} set={s} sets={sets} learn={learn} />
      </>
    );
  }
  return (
    <>
      {keep}
      <Home uid={uid} admin={admin} name={name} mine={mine ?? []} cls={cls} learn={learn} days={days} aims={aims} asked={q.get('v') === 'progress' ? 'progress' : q.get('tab')} />
    </>
  );
}

/**
 * A quiz or cards: the words needed come down first (only the notes they're in, and those kept on the device whose
 * words haven't changed don't come down at all), then the play. Which notes: today's work — those with words due and
 * the first ones with new words; the hard words — those with them; else the notes chosen.
 */
function Play({uid, q, sets, learn, aims, back}: {uid: string; q: URLSearchParams; sets: WordSet[]; learn: Learn; aims: {goal: number; fresh: number}; back: string}) {
  const play = q.get('play');
  const ids = (q.get('sets') ?? '').split(',').filter(Boolean);
  const n = Number(q.get('n')) || 0;
  const mode = (['mix', 'pick', 'type', 'listen'] as const).find((m) => m === q.get('m')) ?? 'mix';
  const hard = q.get('hard') === '1';
  const [loaded, setLoaded] = useState<{words: PoolWord[]; others: PoolWord[]} | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    const day = dayNow();
    let need: WordSet[];
    if (play === 'today') {
      const due = sets.filter((s) => Object.values(learn[s.id] ?? {}).some((x) => isDue(x, day)));
      let left = Math.max(0, aims.fresh - startedToday(learn, day));
      const fresh: WordSet[] = [];
      for (const s of sets.filter((x) => !x.archived)) {
        if (left <= 0) break;
        const u = Math.max(0, s.n - Object.keys(learn[s.id] ?? {}).length);
        if (u > 0) {
          fresh.push(s);
          left -= u;
        }
      }
      need = sets.filter((s) => due.includes(s) || fresh.includes(s));
    } else if (hard) need = sets.filter((s) => Object.values(learn[s.id] ?? {}).some(isHard));
    else need = ids.length ? sets.filter((s) => ids.includes(s.id)) : sets;
    (async () => {
      const words = await loadPool(uid, need);
      // A few words only: another note's give the wrong choices, so there are still four to choose from.
      const rest = sets.filter((s) => !need.includes(s) && s.n > 0);
      const others = words.length < 8 && rest.length ? await loadPool(uid, rest.slice(0, 1)) : [];
      if (!on) return;
      setLoaded({words, others});
      dropGone(uid, need, words, learn).catch(() => {});
    })().catch(() => on && setFailed(true));
    return () => {
      on = false;
    };
    // Read once, as the play starts (what's answered meanwhile doesn't load anything again).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (failed)
    return (
      <CenterNote title="Үгсийг ачаалж чадсангүй">
        <p>Интернэтээ шалгаад дахин оролдоно уу.</p>
        <Link href={back} className="mt-3 inline-block text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!loaded) return <Loading what="Үгсийг ачаалж байна…" />;
  const pool = loaded.words;
  const active = pool.filter((w) => !sets.find((s) => s.id === w.set)?.archived);
  const next =
    play === 'today'
      ? (l: Learn) => pickToday(pool, (w) => seenOf(l, w), dayNow(), aims.fresh - startedToday(l, dayNow()), TODAY_CAP, Math.random, active)
      : hard
        ? (l: Learn) => hardWords(pool, (w) => seenOf(l, w)).slice(0, n || undefined)
        : (l: Learn) => pickWords(pool, (w) => seenOf(l, w), n || pool.length, dayNow(), Math.random, q.get('due') === '1');
  return play === 'cards' ? (
    <Cards uid={uid} words={pickWords(pool, (w) => seenOf(learn, w), pool.length, dayNow())} learn={learn} back={back} />
  ) : (
    <Quiz uid={uid} everyWord={[...pool, ...loaded.others]} learn={learn} mode={mode} back={back} next={next} today={play === 'today'} />
  );
}

/**
 * Keeps the user's totals (for the teacher's table) and today's started / learned counts (for the growth chart) as
 * they are now: written a moment after they change, not when they're already so.
 */
function KeepStats({uid, name, cls, sets, learn, days, stored}: {uid: string; name: string; cls?: string; sets: WordSet[]; learn: Learn; days: Days; stored: Stats | null}) {
  const day = dayNow();
  const t = {name: name.slice(0, 80), ...(cls ? {cls: cls.slice(0, 40)} : {}), ...totalsOf(sets, learn, days), streak: streak(days, day), best: bestStreak(days)};
  const logToday = (days[day]?.n ?? 0) > 0 && (days[day].s !== t.started || days[day].k !== t.learned);
  // Nothing known at all while some was before: most likely a read that failed, not the truth; not written over.
  const doubtful = !Object.keys(learn).length && (stored?.started ?? 0) > 0;
  const same = doubtful || (!!stored && !logToday && stored.cls === t.cls && (Object.keys(t) as (keyof typeof t)[]).every((k) => stored[k] === t[k]));
  const key = JSON.stringify([t, logToday]);
  useEffect(() => {
    if (same) return;
    const timer = setTimeout(() => saveStats(uid, t, day, logToday).catch(() => {}), 1500);
    return () => clearTimeout(timer);
    // `key` holds everything written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, same]);
  return null;
}

/**
 * The student's place on the season's board kept up to date (lib/englishBoard): the words memorized this season, all
 * memorized, the name the boards show. Only with words in a note of their own (the rules check that too), and not
 * while they keep scores off boards. Read only then: their own entry, a few bytes.
 */
function KeepBoard({uid, profile, sets, learn, days}: {uid: string; profile: Profile; sets: WordSet[]; learn: Learn; days: Days}) {
  const season = seasonStart();
  const s = seasonScore(days, season);
  const on = !profile.prefs?.lbOff && s >= 1 && sets.some((x) => x.mine && x.n > 0);
  const kept = useMyEntry(uid, season, on);
  const w = seenIn(sets, learn).filter((x) => x.i >= MATURE).length;
  const want = {s: Math.max(s, kept?.entry?.s ?? 0), w, name: publicName(profile), ...(profile.class ? {cls: profile.class} : {})};
  const e = kept?.entry;
  const same = !on || !kept || kept.out || (!!e && e.s === want.s && e.w === want.w && e.name === want.name && (e.cls ?? '') === (want.cls ?? ''));
  const key = JSON.stringify([season, want]);
  useEffect(() => {
    if (same) return;
    const timer = setTimeout(() => putEntry(uid, season, want).catch(() => {}), 1500);
    return () => clearTimeout(timer);
    // `key` holds everything written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, same]);
  return null;
}

/** The word said aloud (where the device can speak). */
function Say({text, size = 18, className = ''}: {text: string; size?: number; className?: string}) {
  if (!canSpeak()) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      aria-label={`«${text}» сонсох`}
      className={`hit shrink-0 rounded-full p-1.5 text-sky-300 hover:bg-sky-500/15 ${className}`}
    >
      <Volume2 size={size} />
    </button>
  );
}

/** How many of a note's words are learned (a few weeks apart or more), due, new. */
function countsOf(s: WordSet, learn: Learn, day: number) {
  let learned = 0;
  let due = 0;
  const known = Object.values(learn[s.id] ?? {});
  for (const x of known) {
    const l = levelOf(x);
    if (l === 'learned' || l === 'mastered') learned++;
    if (isDue(x, day)) due++;
  }
  return {learned, due, fresh: Math.max(0, s.n - known.length)};
}

type Tab = 'today' | 'notes' | 'progress' | 'class' | 'board';

/**
 * The English page in tabs, each with one thing to do: a student's «Өнөөдөр» (today's work), «Тэмдэглэл» (the notes),
 * «Ахиц» (the progress); the teacher's «Ангийн үгс» and «Сурагчид». Someone with no words yet starts on the notes.
 */
function Home({uid, admin, name, mine, cls, learn, days, aims, asked}: {uid: string; admin: boolean; name: string; mine: WordSet[]; cls: WordSet[]; learn: Learn; days: Days; aims: {goal: number; fresh: number}; asked: string | null}) {
  const day = dayNow();
  const all = [...mine, ...cls];
  const words = all.reduce((a, s) => a + s.n, 0);
  const tabs: [Tab, string, ReactNode][] = admin
    ? [
        ['notes', 'Ангийн үгс', <ListPlus key="n" size={16} />],
        ['class', 'Сурагчид', <BarChart3 key="c" size={16} />],
        ['board', 'Тэмцээн', <Trophy key="b" size={16} />],
      ]
    : [
        ['today', 'Өнөөдөр', <RotateCcw key="t" size={16} />],
        ['notes', 'Тэмдэглэл', <Layers key="n" size={16} />],
        ['progress', 'Ахиц', <BarChart3 key="p" size={16} />],
        ['board', 'Тэмцээн', <Trophy key="b" size={16} />],
      ];
  // Where one lands, kept for the visit: adding one's first words (the packs) doesn't move one off «Тэмдэглэл».
  const [landing] = useState<Tab>(admin || !words ? 'notes' : 'today');
  const tab: Tab = tabs.find(([t]) => t === asked)?.[0] ?? landing;
  // Words kept on the device for notes since deleted let go.
  const ids = all.map((s) => s.id).join();
  useEffect(() => {
    pruneKept(uid, all).catch(() => {});
    // `ids` stands for the notes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4 sm:py-6" data-english data-english-tab={tab}>
      <header className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
          <Languages size={22} />
        </span>
        <h1 className="text-2xl font-bold">Англи хэл</h1>
      </header>
      <nav className="flex gap-1 rounded-full bg-neutral-900 p-1" aria-label="Англи хэлний хэсгүүд">
        {tabs.map(([id, label, icon]) => (
          <Link
            key={id}
            href={`/english?tab=${id}`}
            aria-current={tab === id ? 'page' : undefined}
            className={`flex min-h-11 min-w-0 flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1.5 py-2 text-[13px] font-medium sm:flex-1 sm:px-3 sm:text-sm ${tab === id ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
            data-english-tab-link={id}
          >
            <span className="hidden sm:inline">{icon}</span> <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
      {tab === 'today' ? (
        <Today uid={uid} admin={admin} name={name} all={all} learn={learn} days={days} aims={aims} />
      ) : tab === 'progress' ? (
        <>
          <Progress sets={all} learn={learn} days={days} />
          {!admin && words > 0 && (
            <Suspense fallback={null}>
              <WordReview uid={uid} />
            </Suspense>
          )}
          {words > 0 && <ExportAll uid={uid} sets={all} learn={learn} />}
        </>
      ) : tab === 'class' ? (
        <>
          <TeacherTable uid={uid} />
        </>
      ) : tab === 'board' ? (
        <Board uid={uid} admin={admin} mine={mine} days={days} />
      ) : (
        <Notes uid={uid} admin={admin} mine={mine} cls={cls} learn={learn} words={words} />
      )}
    </div>
  );
}

/** «Өнөөдөр»: today's work in one button, how far the day's goal is, a quiz of one's own choosing, the hard words. */
function Today({uid, admin, name, all, learn, days, aims}: {uid: string; admin: boolean; name: string; all: WordSet[]; learn: Learn; days: Days; aims: {goal: number; fresh: number}}) {
  const day = dayNow();
  const known = seenIn(all, learn);
  const words = all.reduce((a, s) => a + s.n, 0);
  const due = known.filter((x) => isDue(x, day)).length;
  const freshLeft = Math.max(0, aims.fresh - startedToday(learn, day));
  const newNow = Math.min(freshLeft, unseenIn(all.filter((s) => !s.archived), learn));
  const todayN = Math.min(due, TODAY_CAP) + newNow;
  const hard = known.filter(isHard).length;
  const done = days[day]?.n ?? 0;
  const run = streak(days, day);
  const tomorrow = forecast(known, day, 2)[1];
  const [setup, setSetup] = useState(false);
  const [aimsOpen, setAimsOpen] = useState(false);
  const [ai, setAi] = useState(false);
  const offer = !admin && <PacksOffer uid={uid} have={all} />;
  if (!words)
    return (
      <>
        {offer}
        <section className="rounded-2xl bg-neutral-900 p-5 text-center" data-today-empty>
          <p className="font-semibold">Эхлээд үгээ бичээрэй</p>
          <p className="mt-1 text-sm text-neutral-400">Үгээ нэмбэл энд өдөр бүрийн давталт гарна.</p>
          <Link href="/english?tab=notes" className="mt-4 inline-flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400">
            <Plus size={16} /> Тэмдэглэл үүсгэх
          </Link>
        </section>
      </>
    );
  // The offer first in both, so adding the first words doesn't close its sheet.
  return (
    <>
      {offer}
      <section className="rounded-2xl bg-neutral-900 p-4" aria-label="Өнөөдөр" data-today>
        {todayN > 0 ? (
          <Link href="/english?play=today" className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 font-semibold text-black hover:bg-sky-400" data-review>
            <RotateCcw size={18} /> Өнөөдрийн давталт · {todayN} үг
          </Link>
        ) : (
          <p className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300" data-today-done>
            <Check size={16} /> Өнөөдрийнхөө давталтыг хийсэн.{tomorrow > 0 && <span className="text-neutral-400"> Маргааш {tomorrow} үг.</span>}
          </p>
        )}
        <p className="mt-2 text-center text-sm text-neutral-400">
          Давтах <b className="text-neutral-200" data-due>{due}</b> · Шинэ <b className="text-neutral-200" data-new-now>{newNow}</b>
        </p>
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
            <span data-today-count>
              Өнөөдөр {Math.min(done, aims.goal)} / {aims.goal} хариулт{done >= aims.goal ? ' ✓' : ''}
            </span>
            <span className="flex items-center gap-2">
              {run > 0 && (
                <span className="flex items-center gap-1 text-amber-300" data-streak={run}>
                  <Flame size={14} /> {run} өдөр
                </span>
              )}
              <button type="button" onClick={() => setAimsOpen(true)} aria-label="Өдрийн зорилго тохируулах" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800" data-aims-open>
                <Settings2 size={16} />
              </button>
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Өнөөдрийн зорилго" aria-valuemin={0} aria-valuemax={aims.goal} aria-valuenow={Math.min(done, aims.goal)}>
            <div className={`h-full rounded-full ${done >= aims.goal ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{width: `${Math.min(100, (done / aims.goal) * 100)}%`}} />
          </div>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setSetup(true)} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700" data-quiz-open>
          <Shuffle size={16} /> Өөрөө сонгож quiz хийх
        </button>
        {hard > 0 && (
          <Link href="/english?play=quiz&hard=1&n=20" className="flex items-center gap-1.5 rounded-full bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/15" data-hard>
            Хэцүү үгс ({hard})
          </Link>
        )}
        {known.length > 0 && (
          <button type="button" onClick={() => setAi(true)} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700" data-ai-open>
            <Sparkles size={16} /> AI-тай дасгал
          </button>
        )}
      </div>
      <EssayCard uid={uid} learned={totalsOf(all, learn, {}).learned} />
      {ai && <AiPractice uid={uid} sets={all} learn={learn} onClose={() => setAi(false)} />}
      {setup && <QuizSetup sets={all} picked={[]} onClose={() => setSetup(false)} />}
      {aimsOpen && <AimsSheet uid={uid} name={name} aims={aims} onClose={() => setAimsOpen(false)} />}
    </>
  );
}

/**
 * A word title's essay, once its words are learned (lib/essay LEVELS: 50, 250, 1000): to write it, or how Claude
 * answered. Nothing before the words are learned, nor once every level's essay is through.
 */
function EssayCard({uid, learned}: {uid: string; learned: number}) {
  const essays = useEssays(uid);
  const next = essays && nextLevel(essays, learned);
  if (!next || !next.due) return null;
  const {level, essay} = next;
  const state = !essay ? 'бичих цаг боллоо' : essay.status === 'back' ? 'Claude буцаасан, засна' : 'Claude шалгаж байна';
  return (
    <Link href={`/english?essay=${level.goal}`} className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 hover:bg-amber-500/15" data-essay-card={level.goal}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-xl" aria-hidden>
        ✍️
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">«{level.name}» цол: зохион бичлэг</span>
        <span className="block text-sm text-neutral-300">
          {level.at} үг сурлаа · {state}
        </span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-neutral-500" />
    </Link>
  );
}

/**
 * «AI-тай дасгал»: a prompt to paste into Claude or another AI chat, built from the user's own words (the ones missed
 * most, then those being learned, ten at most) at the level their learned words come to (lib/englishQuiz aiPrompt).
 * Nothing is sent from here: the user copies it and opens the chat themselves.
 */
function AiPractice({uid, sets, learn, onClose}: {uid: string; sets: WordSet[]; learn: Learn; onClose: () => void}) {
  const [kind, setKind] = useState<AiKind>('write');
  const [words, setWords] = useState<PoolWord[] | null>(null);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const box = useRef<HTMLTextAreaElement>(null);
  const t = totalsOf(sets, learn, {});
  useEffect(() => {
    let live = true;
    // The ones missed most first, then those still being learned (soonest due first).
    const picks: {set: string; id: string; k: number}[] = [];
    for (const s of sets)
      for (const [id, x] of Object.entries(learn[s.id] ?? {})) {
        if (isHard(x)) picks.push({set: s.id, id, k: -1000 - x.w});
        else if (levelOf(x) === 'learning') picks.push({set: s.id, id, k: x.d});
      }
    const chosen = picks.sort((a, b) => a.k - b.k).slice(0, 10);
    const need = sets.filter((s) => chosen.some((c) => c.set === s.id));
    loadPool(uid, need)
      .then((pool) => {
        if (!live) return;
        const byKey = new Map(pool.map((w) => [`${w.set}/${w.id}`, w]));
        setWords(chosen.flatMap((c) => byKey.get(`${c.set}/${c.id}`) ?? []));
      })
      .catch(() => live && setWords([]));
    return () => {
      live = false;
    };
    // Picked once, as the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const prompt = words?.length ? aiPrompt(kind, words, levelFor(t.learned)) : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied('yes');
    } catch {
      box.current?.select();
      setCopied('no');
    }
  };
  return (
    <Sheet title="AI-тай дасгал" sub="Доорх бичвэрийг хуулаад Claude эсвэл өөр AI чатад буулгана." onClose={onClose}>
      <div className="space-y-3 pb-2" data-ai>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['write', 'Өгүүлбэр бичих'],
              ['read', 'Унших'],
              ['talk', 'Ярилцах'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => (setKind(k), setCopied(''))}
              aria-pressed={kind === k}
              className={`rounded-full border px-3 py-1.5 text-sm ${kind === k ? 'border-sky-400 bg-sky-500/15 text-sky-100' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
              data-ai-kind={k}
            >
              {label}
            </button>
          ))}
        </div>
        {words === null ? (
          <p className="text-sm text-neutral-400">Үгсийг ачаалж байна…</p>
        ) : !words.length ? (
          <p className="text-sm text-neutral-400">Эхлээд хэдэн үг давтаарай. Давтаж буй үгсээр чинь дасгал бэлдэнэ.</p>
        ) : (
          <>
            <p className="text-xs text-neutral-400">
              {words.length} үг, хамгийн их алдсан болон одоо сурч буй үгс чинь. Түвшин ойролцоогоор {levelFor(t.learned)}.
            </p>
            <textarea ref={box} readOnly value={prompt} rows={9} aria-label="AI-д өгөх бичвэр" className="w-full rounded-xl bg-neutral-950 px-3 py-2 font-mono text-xs leading-relaxed outline-none ring-1 ring-neutral-800" data-ai-prompt />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={copy} className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400" data-ai-copy>
                <ClipboardCopy size={16} /> {copied === 'yes' ? 'Хуулсан' : 'Хуулах'}
              </button>
              <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-sky-300 hover:bg-sky-500/10" data-ai-claude>
                Claude нээх <ExternalLink size={12} className="opacity-70" />
              </a>
            </div>
            {copied === 'no' && <p className="text-xs text-amber-300">Хуулж чадсангүй. Бичвэрийг сонгосон, удаан дараад хуулна уу.</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** «Тэмдэглэл» (the teacher's «Ангийн үгс»): find a word, one's notes and the teacher's lists, the archive. */
function Notes({uid, admin, mine, cls, learn, words}: {uid: string; admin: boolean; mine: WordSet[]; cls: WordSet[]; learn: Learn; words: number}) {
  const day = dayNow();
  const all = [...mine, ...cls];
  return (
    <div className="space-y-6">
      {words > 0 && <WordSearch uid={uid} sets={all} learn={learn} />}
      {admin ? <WordPacks uid={uid} admin have={cls} /> : <PacksOffer uid={uid} have={all} quiet={<WordPacks uid={uid} admin={false} have={all} />} />}
      {!admin && (
        <SetList title="Миний тэмдэглэл" sets={mine.filter((s) => !s.archived)} learn={learn} day={day} add={(t) => addSet({mine: true, uid}, t)} empty="Тэмдэглэл алга. Нэр өгөөд үүсгэ (жишээ нь «Unit 1»)." />
      )}
      {(admin || cls.length > 0) && (
        <SetList
          title={admin ? 'Ангийн үгс' : 'Багшийн үгс'}
          sets={cls}
          learn={learn}
          day={day}
          admin={admin}
          add={admin ? (t) => addSet({mine: false}, t, Date.now()) : undefined}
          empty="Жагсаалт алга. Нэр өгөөд үүсгэ, үгээ нэмээд нийтэл."
        />
      )}
      {mine.some((s) => s.archived) && (
        <details className="group" data-archive>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-neutral-400 hover:text-neutral-200">
            <Archive size={16} /> Архив ({mine.filter((s) => s.archived).length}) <ChevronRight size={14} className="transition-transform group-open:rotate-90" />
          </summary>
          <p className="mb-2 mt-1 text-xs text-neutral-500">Эндхийн үгс давталтад орсоор байна, шинэ үг нь гарахгүй.</p>
          <SetList title="Архивласан" sets={mine.filter((s) => s.archived)} learn={learn} day={day} empty="" />
        </details>
      )}
    </div>
  );
}

/** Every word to a spreadsheet file: the words come down (or from the device) when asked for. */
function ExportAll({uid, sets, learn}: {uid: string; sets: WordSet[]; learn: Learn}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const go = async () => {
    setBusy(true);
    setErr(false);
    try {
      const words = await loadPool(uid, sets);
      download(`batnab-english-${dateOf(dayNow())}.csv`, wordsCsv(sets, words, learn, dateOf), 'text/csv;charset=utf-8');
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <button type="button" disabled={busy} onClick={go} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-neutral-400 hover:bg-neutral-800 disabled:opacity-60" data-export>
        <Download size={15} /> {busy ? 'Бэлдэж байна…' : 'Бүх үгээ татаж авах (Excel)'}
      </button>
      {err && <p className="px-2.5 text-sm text-red-400">Татаж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.</p>}
    </div>
  );
}

/** Any word in any note, by its English or its meaning (the words come down once the search starts). */
function WordSearch({uid, sets, learn}: {uid: string; sets: WordSet[]; learn: Learn}) {
  const [text, setText] = useState('');
  const [words, setWords] = useState<PoolWord[] | null>(null);
  const [err, setErr] = useState(false);
  const asked = useRef(false);
  const t = text.trim().toLowerCase();
  // The notes' versions: the words read again when any of them changes.
  const versions = sets.map((s) => s.v + s.n).join();
  useEffect(() => {
    if (!t && !asked.current) return;
    asked.current = true;
    let on = true;
    loadPool(uid, sets).then(
      (ws) => on && setWords(ws),
      () => on && setErr(true),
    );
    return () => {
      on = false;
    };
    // `versions` stands for the notes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!t, versions]);
  const title = new Map(sets.map((s) => [s.id, s.title]));
  const found = t && words ? words.filter((w) => w.en.toLowerCase().includes(t) || w.mn.toLowerCase().includes(t)) : [];
  return (
    <section aria-label="Үг хайх" className="space-y-2">
      <label className="flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 ring-1 ring-neutral-800 focus-within:ring-sky-500">
        <Search size={16} className="shrink-0 text-neutral-500" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Үг хайх (англи эсвэл монгол)" aria-label="Үг хайх" className="min-w-0 flex-1 bg-transparent outline-none" data-search />
        {text && (
          <button type="button" onClick={() => setText('')} aria-label="Хайлтыг арилгах" className="rounded-full p-0.5 text-neutral-500 hover:text-neutral-200">
            <X size={16} />
          </button>
        )}
      </label>
      {t && (
        <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900" data-found>
          {!words && !err && <li className="px-4 py-3 text-sm text-neutral-400">Хайж байна…</li>}
          {err && <li className="px-4 py-3 text-sm text-red-400">Хайж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.</li>}
          {found.slice(0, 30).map((w) => (
            <li key={w.set + w.id}>
              <Link href={setHref(w.set)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-neutral-800">
                <span className="min-w-0 flex-1 break-words">
                  <b lang="en">{w.en}</b> — {w.mn}
                  <span className="block text-xs text-neutral-500">{title.get(w.set)}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${LEVEL[levelOf(learn[w.set]?.[w.id])].cls}`}>{LEVEL[levelOf(learn[w.set]?.[w.id])].label}</span>
              </Link>
            </li>
          ))}
          {words && !found.length && <li className="px-4 py-3 text-sm text-neutral-400">Олдсонгүй.</li>}
          {found.length > 30 && <li className="px-4 py-2 text-xs text-neutral-500">Эхний 30 нь (нийт {found.length}).</li>}
        </ul>
      )}
    </section>
  );
}

/** How many answers a day to aim for, and how many new words to start a day. */
function AimsSheet({uid, name, aims, onClose}: {uid: string; name: string; aims: {goal: number; fresh: number}; onClose: () => void}) {
  const [goal, setGoal] = useState(aims.goal);
  const [fresh, setFresh] = useState(aims.fresh);
  const save = () => {
    saveAims(uid, name, goal, fresh).catch(() => {});
    onClose();
  };
  return (
    <Sheet title="Өдрийн зорилго" sub="Өдөр бүр бага багаар давтах нь хамгийн сайн." onClose={onClose}>
      <div className="space-y-4" data-aims>
        <Chips label="Өдөрт хэдэн хариулт" items={[...GOALS].sort((a, b) => a - b).map((g) => [g, String(g)] as [number, string])} value={goal} onChange={setGoal} />
        <Chips label="Өдөрт хэдэн шинэ үг эхлэх" items={[...FRESH].sort((a, b) => a - b).map((g) => [g, String(g)] as [number, string])} value={fresh} onChange={setFresh} />
        <p className="text-xs text-neutral-500">Шинэ үг олон авбал дараа нь давтах үг их болно. 10-аас эхлээрэй.</p>
        <button type="button" onClick={save} className="w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400" data-aims-save>
          Хадгалах
        </button>
      </div>
    </Sheet>
  );
}


/**
 * «Тэмцээн»: the season's board (13 weeks, lib/englishBoard): who learned the most English words in it («сурсан»: 3+
 * weeks apart); the top three get the season's medal as it ends. On it: those with words in a note of their own.
 * The teacher can take a place off it.
 */
function Board({uid, admin, mine, days}: {uid: string; admin: boolean; mine: WordSet[]; days: Days}) {
  const session = useSession();
  const settings = useSettings();
  const classes = useClasses();
  const season = seasonStart();
  const tree = useBoard(season);
  const board = tree?.list ?? null;
  const last = season - SEASON;
  const before = useBoard(last, last >= SEASON_ANCHOR)?.list;
  const names = useAllStats(admin);
  const takenOff = !!tree?.out.includes(uid);
  const myClass = admin ? undefined : session.profile?.class;
  const [view, setView] = useState<'all' | 'class'>('all');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const left = Math.max(1, Math.ceil((season + SEASON - serverNow()) / 86_400_000));
  const sn = seasonOf(season);
  const mineNow = seasonScore(days, season);
  const own = mine.some((x) => x.n > 0);
  const off = !!session.profile?.prefs?.lbOff;
  const list = (board ?? []).filter((e) => view === 'all' || e.cls === myClass);
  const at = list.findIndex((e) => e.uid === uid);
  const shown = more ? list : list.slice(0, 20);
  const className = (id?: string) => classes?.find((c) => c.id === id)?.name ?? '';
  const act = (who: string, run: () => Promise<unknown>) => {
    setBusy(who);
    run()
      .catch((err) => alert((err as Error).message))
      .finally(() => setBusy(null));
  };
  const remove = (e: BoardEntry) => confirm(`${e.name}-г энэ улирлын самбараас хасах уу? Улирал дуустал дахин гарахгүй.`) && act(e.uid, () => takeOff(e.uid, season));
  const row = (e: BoardEntry, i: number) => (
    <li key={e.uid} className={`flex items-center gap-3 px-4 py-2.5 ${e.uid === uid ? 'bg-sky-500/10' : ''}`} data-board-row={e.uid}>
      <span className={`w-7 shrink-0 text-center font-bold tabular-nums ${i === 0 ? 'text-amber-300' : i < 3 ? 'text-neutral-200' : 'text-neutral-500'}`}>{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
      <span className="min-w-0 flex-1">
        <span className="block [overflow-wrap:anywhere]">
          {e.name}
          {e.uid === uid && <span className="ml-1.5 rounded-full bg-sky-500/20 px-1.5 py-px text-[10px] font-semibold text-sky-200">Та</span>}
        </span>
        <span className="block text-xs text-neutral-500">
          {view === 'all' && e.cls && className(e.cls) ? `${className(e.cls)} · ` : ''}нийт {e.w} үг сурсан
        </span>
      </span>
      <span className="shrink-0 text-right">
        <b className="tabular-nums">{e.s}</b> <span className="text-xs text-neutral-400">үг</span>
      </span>
      {admin && (
        <button type="button" disabled={busy === e.uid} onClick={() => remove(e)} aria-label={`${e.name}-г самбараас хасах`} className="-mr-1 shrink-0 rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-400" data-board-remove>
          <Trash2 size={15} />
        </button>
      )}
    </li>
  );
  return (
    <>
      <section className="rounded-2xl bg-gradient-to-br from-sky-500/15 via-neutral-900 to-neutral-900 p-4" data-board-head>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-sky-300">
              {sn.sign} {sn.of} тэмцээн
            </p>
            <h2 className="mt-1 text-lg font-bold leading-snug">Хамгийн олон үг сурсан нь хэн бэ?</h2>
            <p className="mt-1 text-sm text-neutral-300" data-board-left>
              {seasonLabel(season)} · дуусахад <b>{left}</b> хоног
            </p>
          </div>
          <span className="flex shrink-0 items-end" aria-hidden>
            <span className="-mr-2.5">
              <WordMedalArt place={2} season={season} size={32} />
            </span>
            <span className="relative z-10">
              <WordMedalArt place={1} season={season} size={42} />
            </span>
            <span className="-ml-2.5">
              <WordMedalArt place={3} season={season} size={32} />
            </span>
          </span>
        </div>
        <details className="mt-2 text-sm" data-board-rules>
          <summary className="min-h-11 cursor-pointer py-3 text-sky-300 hover:text-sky-200">Дүрэм</summary>
          <ul className="mt-2 space-y-1 text-neutral-400">
            <li>• Энэ улиралд «Сурсан» болсон үг бүр 1 оноо.</li>
            <li>• 3 сарын эцэст эхний гурав медаль авна.</li>
            <li>• Өөрийн тэмдэглэлдээ үг нэмсэн хүн л оролцоно.</li>
          </ul>
        </details>
      </section>

      {!admin &&
        (!own ? (
          <section className="rounded-2xl border border-dashed border-sky-500/40 p-4 text-center" data-board-join>
            <p className="font-semibold">Тэмцээнд орохын тулд өөрийн тэмдэглэлд үг нэмээрэй</p>
            <Link href="/english?tab=notes" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400">
              <Plus size={16} /> Тэмдэглэл рүү
            </Link>
          </section>
        ) : takenOff ? (
          <section className="rounded-2xl bg-neutral-900 p-4 text-sm text-neutral-300" data-board-out>
            Багш таныг энэ улирлын самбараас хассан.
          </section>
        ) : off ? (
          <section className="rounded-2xl bg-neutral-900 p-4 text-sm text-neutral-300" data-board-off>
            Та «Оноогоо leaderboard-д харуулах»-ыг унтраасан тул самбарт гарахгүй.{' '}
            {settings?.leaderboard && (
              <Link href="/settings" className="text-sky-300 hover:underline">
                Тохиргоо
              </Link>
            )}
          </section>
        ) : (
          <section className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4" data-board-me>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-neutral-400">Энэ улиралд сурсан</p>
              <p className="text-2xl font-bold tabular-nums">
                {mineNow} <span className="text-base font-medium text-neutral-400">үг</span>
              </p>
            </div>
            <p className="shrink-0 text-right text-sm text-neutral-300">
              {at >= 0 ? (
                <>
                  <b className="text-lg text-neutral-50">{at + 1}</b>-р байр
                </>
              ) : mineNow > 0 ? (
                'Самбарт гарч байна…'
              ) : (
                'Эхний үгээ сурахад самбарт гарна'
              )}
            </p>
          </section>
        ))}

      <section className="overflow-hidden rounded-2xl bg-neutral-900" data-board>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <Trophy size={17} className="text-amber-300" /> Энэ улирлын шилдэг
          </h2>
          {myClass && (
            <div className="grid grid-cols-2 rounded-full bg-neutral-800/70 p-0.5 text-xs font-medium" role="tablist" aria-label="Хэнийг харах">
              {(
                [
                  ['all', 'Бүгд'],
                  ['class', 'Миний анги'],
                ] as const
              ).map(([v, label]) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-full px-3 py-1 ${view === v ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-400'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {board === null ? (
          <p className="px-4 py-4 text-sm text-neutral-400">Ачаалж байна…</p>
        ) : !list.length ? (
          <p className="px-4 py-4 text-sm text-neutral-400" data-board-empty>
            Одоохондоо хоосон байна.
          </p>
        ) : (
          <>
            <ol className="mt-2 divide-y divide-neutral-800">
              {shown.map(row)}
              {!more && at >= shown.length && (
                <>
                  <li className="px-4 py-1 text-center text-neutral-600" aria-hidden>
                    ⋯
                  </li>
                  {row(list[at], at)}
                </>
              )}
            </ol>
            {list.length > shown.length && (
              <button type="button" onClick={() => setMore(true)} className="w-full border-t border-neutral-800 py-2.5 text-sm text-neutral-400 hover:text-neutral-200">
                Бүгдийг харах ({list.length})
              </button>
            )}
          </>
        )}
      </section>

      {admin && !!tree?.out.length && (
        <section className="rounded-2xl bg-neutral-900 p-4" data-board-taken>
          <h2 className="text-sm font-semibold text-neutral-300">Самбараас хассан</h2>
          <ul className="mt-2 divide-y divide-neutral-800">
            {tree.out.map((who) => (
              <li key={who} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{names?.[who]?.name ?? 'Сурагч'}</span>
                <button type="button" disabled={busy === who} onClick={() => act(who, () => letBack(who, season))} className="shrink-0 rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300 hover:border-neutral-500" data-board-back={who}>
                  Буцаах
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!before?.length && (
        <section className="rounded-2xl bg-neutral-900 p-4" data-board-before>
          <h2 className="text-sm font-semibold text-neutral-300">
            {seasonOf(last).of} тэмцээний шилдэг · {seasonLabel(last)}
          </h2>
          <ol className="mt-2 grid grid-cols-3 gap-2">
            {before.slice(0, 3).map((e, i) => (
              <li key={e.uid} className="flex min-w-0 flex-col items-center text-center">
                <WordMedalArt place={(i + 1) as 1 | 2 | 3} season={last} size={44} />
                <span className="mt-1 w-full text-sm [overflow-wrap:anywhere]">{e.name}</span>
                <span className="text-xs text-neutral-400">{e.s} үг</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

/** The teacher's look at every student's English: words, learned, the streak, when they last practised. */
function TeacherTable({uid}: {uid: string}) {
  const all = useAllStats(true);
  const classes = useClasses();
  const day = dayNow();
  if (!all) return null;
  const rows = Object.entries(all)
    .filter(([u]) => u !== uid)
    .map(([u, s]) => ({uid: u, ...s}))
    .sort((a, b) => b.day - a.day || b.learned - a.learned);
  if (!rows.length) return null;
  const week = rows.filter((r) => r.day > day - 7).length;
  const cname = (id?: string) => classes?.find((c) => c.id === id)?.name ?? '';
  const ago = (d: number) => (!d ? '—' : d >= day ? 'Өнөөдөр' : d === day - 1 ? 'Өчигдөр' : `${day - d} өдрийн өмнө`);
  return (
    <section className="space-y-2" aria-label="Сурагчдын ахиц" data-teacher-table>
      <h2 className="text-lg font-semibold">Сурагчдын ахиц</h2>
      <p className="text-sm text-neutral-400">
        Сүүлийн 7 хоногт {week} / {rows.length} сурагч давтсан.
      </p>
      <div className="overflow-x-auto overscroll-x-contain rounded-2xl bg-neutral-900" tabIndex={0} role="region" aria-label="Сурагчдын ахицын хүснэгт">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-xs text-neutral-400">
            <tr>
              <th className="px-3 py-2 font-medium">Сурагч</th>
              <th className="px-3 py-2 font-medium">Анги</th>
              <th className="px-3 py-2 text-right font-medium">Үг</th>
              <th className="px-3 py-2 text-right font-medium">Сурсан</th>
              <th className="px-3 py-2 text-right font-medium">Цуваа</th>
              <th className="px-3 py-2 font-medium">Сүүлд</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {rows.map((r) => (
              <tr key={r.uid}>
                <td className="px-3 py-2">{r.name || '—'}</td>
                <td className="px-3 py-2 text-neutral-400">{cname(r.cls)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.words}</td>
                <td className="px-3 py-2 text-right tabular-nums text-emerald-300">{r.learned}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.day >= day - 1 ? r.streak : 0}</td>
                <td className={`px-3 py-2 ${r.day >= day - 1 ? 'text-neutral-200' : 'text-neutral-500'}`}>{ago(r.day)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SetList({title, sets, learn, day, admin, add, empty}: {title: string; sets: WordSet[]; learn: Learn; day: number; admin?: boolean; add?: (title: string) => {id: string; saved: Promise<void>}; empty: string}) {
  const [name, setName] = useState('');
  // The form shows on asking (straight away while there's no note yet).
  const [making, setMaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const make = async (e: FormEvent) => {
    e.preventDefault();
    if (!add || busy) return;
    if (!name.trim()) return setErr(admin ? 'Жагсаалтын нэрийг нь бич.' : 'Тэмдэглэлийн нэрийг нь бич.');
    setBusy(true);
    setErr('');
    try {
      const {id, saved} = add(name);
      saved.catch(() => setErr('Үүсгэж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.'));
      setName('');
      navigate(setHref(id));
    } catch {
      setErr('Үүсгэж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3" aria-label={title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {sets.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-sets>
          {sets.map((s) => {
            const c = countsOf(s, learn, day);
            return (
              <li key={s.id} className="min-w-0">
                <Link href={setHref(s.id)} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-set={s.id}>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{s.title}</span>
                      {admin && !s.published && <span className="shrink-0 rounded-full bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-400">Нийтлээгүй</span>}
                    </span>
                    <span className="mt-0.5 block text-sm text-neutral-400">
                      {s.n} үг{s.n > 0 && ` · ${c.learned} сурсан`}
                      {c.due > 0 && <span className="text-sky-300"> · {c.due} давтах</span>}
                    </span>
                    {s.n > 0 && (
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
                        <span className="block h-full rounded-full bg-emerald-400" style={{width: `${Math.min(100, (c.learned / s.n) * 100)}%`}} />
                      </span>
                    )}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-neutral-400">{empty}</p>
      )}
      {add &&
        (making || !sets.length ? (
          <form onSubmit={make} className="flex gap-2">
            <input
              value={name}
              onChange={(e) => (setName(e.target.value), setErr(''))}
              maxLength={MAX_TITLE}
              placeholder={admin ? 'Шинэ жагсаалтын нэр' : 'Шинэ тэмдэглэлийн нэр'}
              aria-label={admin ? 'Шинэ жагсаалтын нэр' : 'Шинэ тэмдэглэлийн нэр'}
              autoFocus={making}
              className="min-w-0 flex-1 rounded-xl bg-neutral-900 px-3 py-2 outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
              data-new-set
            />
            <button type="submit" disabled={busy} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold ${name.trim() ? 'bg-sky-500 text-black hover:bg-sky-400' : 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'}`}>
              <Plus size={16} /> Үүсгэх
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setMaking(true)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-sky-300 hover:bg-sky-500/10" data-new-set-open>
            <Plus size={16} /> {admin ? 'Шинэ жагсаалт' : 'Шинэ тэмдэглэл'}
          </button>
        ))}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </section>
  );
}

/** The three groups a list is sorted by: new, being learned, learned (mastered with them). */
const levelGroup = (x: Seen | undefined): 'new' | 'learning' | 'learned' => {
  const l = levelOf(x);
  return l === 'mastered' ? 'learned' : l;
};

const LEVEL = {
  new: {label: 'Шинэ', cls: 'bg-neutral-800 text-neutral-400'},
  learning: {label: 'Сурч байна', cls: 'bg-amber-500/15 text-amber-300'},
  learned: {label: 'Сурсан', cls: 'bg-emerald-500/15 text-emerald-300'},
  mastered: {label: 'Цээжилсэн', cls: 'bg-violet-500/15 text-violet-300'},
};

function SetView({uid, admin, set: s, sets, learn}: {uid: string; admin: boolean; set: WordSet; sets: WordSet[]; learn: Learn}) {
  const owner = ownerOf(s, uid);
  const edit = s.mine || admin;
  const loaded = useSetWords(owner, s.id);
  const list = loaded ?? [];
  // The count in the head set right by the words themselves (two devices adding at the same time, say).
  useEffect(() => {
    if (loaded && edit && loaded.length !== s.n) fixCount(owner, s.id, loaded.length).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded?.length, s.n]);
  const day = dayNow();
  const c = countsOf(s, learn, day);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(s.title);
  const [bulk, setBulk] = useState(false);
  const [setup, setSetup] = useState(false);
  const [err, setErr] = useState('');
  const [hide, setHide] = useState<'' | 'en' | 'mn'>('');
  // The words shown: all, or by how well they're known, or those with some letters in them.
  const [show, setShow] = useState<'all' | 'new' | 'learning' | 'learned'>('all');
  const [find, setFind] = useState('');
  // Adding open on asking (straight away for an empty note, and it stays open as the first words go in).
  const [adding, setAdding] = useState(false);
  const empty = !!loaded && !loaded.length;
  useEffect(() => {
    if (empty) setAdding(true);
  }, [empty]);
  /**
   * A change made: it shows at once (offline too: the database keeps it and sends it when back online), true once
   * saved, false (and said) when it can't be.
   */
  const act = (f: () => Promise<unknown>) => {
    setErr('');
    return f().then(
      () => true,
      () => {
        setErr('Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
        return false;
      },
    );
  };
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:py-6" data-set-view={s.id}>
      <Link href="/english?tab=notes" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ArrowLeft size={15} /> Бүх тэмдэглэл
      </Link>
      <header className="space-y-1">
        {renaming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(() => renameSet(owner, s.id, title));
              setRenaming(false);
            }}
            className="flex gap-2"
          >
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} aria-label="Нэр" autoFocus className="min-w-0 flex-1 rounded-xl bg-neutral-900 px-3 py-2 text-lg font-semibold outline-none ring-1 ring-neutral-700 focus:ring-sky-500" />
            <button type="submit" className="rounded-xl bg-sky-500 px-3 text-sm font-semibold text-black">
              Хадгалах
            </button>
          </form>
        ) : (
          <div className="flex items-start gap-2">
            <h1 className="min-w-0 flex-1 text-2xl font-bold [overflow-wrap:anywhere]">{s.title}</h1>
            {edit && (
              <button type="button" onClick={() => (setTitle(s.title), setRenaming(true))} aria-label="Нэрийг засах" className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800">
                <Pencil size={16} />
              </button>
            )}
          </div>
        )}
        <p className="text-sm text-neutral-400">
          {loaded ? loaded.length : s.n} үг · {c.learned} сурсан{c.due > 0 && ` · ${c.due} давтах`}
          {!s.mine && !admin && ' · багшийн жагсаалт'}
          {s.archived && ' · архивд'}
        </p>
      </header>

      {s.n > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setSetup(true)} className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400" data-quiz-open>
            <Shuffle size={16} /> Quiz
          </button>
          <Link href={`/english?play=cards&sets=${encodeURIComponent(s.id)}`} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700" data-cards>
            <Layers size={16} /> Карт
          </Link>
        </div>
      )}

      {admin && !s.mine && (
        <div className="overflow-hidden rounded-2xl bg-neutral-900">
          <Switch on={s.published} onChange={(on) => act(() => publishSet(s.id, on))} className="px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Сурагчдад нийтлэх</span>
              <span className="block text-sm text-neutral-400">{s.published ? 'Сурагчид харж, quiz хийнэ.' : 'Одоогоор зөвхөн та харна.'}</span>
            </span>
          </Switch>
        </div>
      )}

      {edit &&
        (adding || empty ? (
          <section className="space-y-2 rounded-2xl bg-neutral-900 p-4" aria-label="Үг нэмэх">
            <AddWord words={list} onAdd={(w) => (setAdding(true), act(() => addWords(owner, s.id, [w])))} focus={adding && !empty} />
            <button type="button" onClick={() => setBulk(true)} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-sky-300 hover:bg-sky-500/10" data-bulk-open>
              <ListPlus size={16} /> Олноор нэмэх
            </button>
          </section>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-sky-300 hover:bg-sky-500/10" data-add-open>
              <Plus size={16} /> Үг нэмэх
            </button>
            <button type="button" onClick={() => setBulk(true)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-sky-300 hover:bg-sky-500/10" data-bulk-open>
              <ListPlus size={16} /> Олноор нэмэх
            </button>
          </div>
        ))}
      {err && <p className="text-sm text-red-400">{err}</p>}

      {!loaded ? (
        <Loading what="Үгсийг ачаалж байна…" small />
      ) : list.length > 0 ? (
        <section className="space-y-2" aria-label="Үгс">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Үгс</h2>
            {/* Cover one side to test oneself on the list. */}
            <div className="flex gap-1 text-xs" role="group" aria-label="Нэг талыг нуух">
              {(['en', 'mn'] as const).map((side) => (
                <button key={side} type="button" aria-pressed={hide === side} onClick={() => setHide(hide === side ? '' : side)} className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${hide === side ? 'bg-sky-500/20 text-sky-200' : 'text-neutral-400 hover:bg-neutral-800'}`}>
                  {hide === side ? <EyeOff size={13} /> : <Eye size={13} />} {side === 'en' ? 'Англиар нь нуух' : 'Утгыг нуух'}
                </button>
              ))}
            </div>
          </div>
          {/* A long list sorted out: by how well the words are known, or found by some letters. */}
          {list.length > 12 && (
            <div className="space-y-2" data-word-filters>
              <div className="flex gap-1 overflow-x-auto pb-1 text-sm [scrollbar-width:none]" role="group" aria-label="Түвшнээр харах">
                {(
                  [
                    ['all', 'Бүгд'],
                    ['new', 'Шинэ'],
                    ['learning', 'Сурч байна'],
                    ['learned', 'Сурсан'],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 ${show === k ? 'bg-sky-500 font-semibold text-black' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}>
                    {label} <span className="opacity-80">{k === 'all' ? list.length : list.filter((w) => levelGroup(learn[s.id]?.[w.id]) === k).length}</span>
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 ring-1 ring-neutral-800 focus-within:ring-sky-500">
                <Search size={15} className="shrink-0 text-neutral-500" />
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Энэ тэмдэглэлээс хайх" aria-label="Энэ тэмдэглэлээс хайх" className="min-w-0 flex-1 bg-transparent text-sm outline-none" data-note-search />
              </label>
            </div>
          )}
          {(() => {
            const f = find.trim().toLowerCase();
            const shown = [...list].reverse().filter((w) => (show === 'all' || levelGroup(learn[s.id]?.[w.id]) === show) && (!f || w.en.toLowerCase().includes(f) || w.mn.toLowerCase().includes(f)));
            return shown.length ? (
              <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900" data-words>
                {shown.map((w) => (
                  <WordRow key={w.id} w={w} seen={learn[s.id]?.[w.id]} hide={hide} edit={edit} onSave={(c) => act(() => saveWord(owner, s.id, w, c))} onDelete={() => confirm(`«${w.en}» үгийг устгах уу?`) && act(() => deleteWord(owner, s.id, w.id))} />
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-neutral-400">Ийм үг алга.</p>
            );
          })()}
        </section>
      ) : (
        <p className="text-sm text-neutral-400">{edit ? 'Үг алга. Дээрээс нэмээрэй.' : 'Энэ жагсаалтад үг алга.'}</p>
      )}

      <div className="flex flex-wrap gap-1">
        {list.length > 0 && (
          <button type="button" onClick={() => download(`${s.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'words'}.txt`, noteText(list), 'text/plain;charset=utf-8')} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800" data-export-note>
            <Download size={15} /> Татаж авах (.txt)
          </button>
        )}
        {s.mine && (
          <button type="button" onClick={() => act(() => archiveSet(uid, s.id, !s.archived))} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800" data-archive-set>
            {s.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />} {s.archived ? 'Архиваас гаргах' : 'Архивлах'}
          </button>
        )}
        {edit && (
          <button
            type="button"
            onClick={() => {
              if (!confirm(`«${s.title}»-г ${list.length} үгтэй нь устгах уу?${s.mine ? ' Эдгээр үгийн давталт ч устна. Хадгалах бол «Архивлах».' : ''}`)) return;
              act(() => deleteSet(owner, s.id));
              navigate('/english?tab=notes');
            }}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-800 hover:text-red-400"
            data-delete-set
          >
            <Trash2 size={15} /> {s.mine ? 'Тэмдэглэлийг устгах' : 'Жагсаалтыг устгах'}
          </button>
        )}
      </div>
      {bulk && <BulkAdd words={list} onClose={() => setBulk(false)} onAdd={(ws) => act(() => addWords(owner, s.id, ws))} />}
      {setup && <QuizSetup sets={sets} picked={[s.id]} onClose={() => setSetup(false)} />}
    </div>
  );
}

const field = 'w-full min-w-0 rounded-xl bg-neutral-950 px-3 py-2 outline-none ring-1 ring-neutral-800 focus:ring-sky-500';

/** The clipboard's text where the device lets the page read it (on a tap), else null. */
async function readCopied() {
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return null;
  }
}
const canPaste = () => typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

/**
 * «Орчуулах» beside the word being added: its meaning (or the English, from the Mongolian) found here, on the page
 * (lib/translate), put in the empty field, with the dictionary's other meanings to pick from. Only when that can't be
 * reached: Google Translate to open, and its translation pasted back in a tap.
 */
function TranslateHelp({en, mn, setEn, setMn}: {en: string; mn: string; setEn: (v: string) => void; setMn: (v: string) => void}) {
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<{src: string; t: Translation} | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');
  const from: Lang | null = en.trim() ? 'en' : mn.trim() ? 'mn' : null;
  const src = from === 'en' ? en.trim() : mn.trim();
  const target = from === 'en' ? mn : en;
  const put = (v: string) => (from === 'en' ? setMn(v.slice(0, MAX_MN)) : setEn(v.slice(0, MAX_EN)));
  const run = async () => {
    if (!from) return;
    setBusy(true);
    setFailed(false);
    setNote('');
    const t = await translate(src, from);
    setBusy(false);
    if (!t) return setFailed(true);
    setGot({src, t});
    // Into the empty field; one already written is left, the meanings offered beside it.
    if (!target.trim()) put(t.text);
  };
  const paste = async () => {
    const t = await readCopied();
    if (t === null) return setNote('Буулгаж чадсангүй. Талбарт удаан дараад буулга.');
    if (!t) return setNote('Хуулсан зүйл алга.');
    put(t);
    setNote('');
  };
  const options = got && got.src === src ? [got.t.text, ...got.t.alts] : [];
  return (
    <div className="space-y-1.5 text-sm" data-translate>
      <div className="flex flex-wrap items-center gap-1">
        {from ? (
          <button type="button" onClick={run} disabled={busy} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sky-300 hover:bg-sky-500/10 disabled:opacity-60" data-translate-run>
            <Languages size={15} /> {busy ? 'Орчуулж байна…' : 'Орчуулах'}
          </button>
        ) : (
          <span className="px-2.5 py-1 text-neutral-500">Үгээ бичвэл орчуулж болно</span>
        )}
        {failed && from && (
          <>
            <span className="px-1 text-xs text-amber-300" data-translate-failed>
              Орчуулж чадсангүй.
            </span>
            <a
              href={translateUrl(src, from)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setNote(canPaste() ? 'Орчуулгаа хуулаад, энд ирж «Буулгах» дар.' : 'Орчуулгаа хуулаад, энд ирж талбарт буулга.')}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sky-300 hover:bg-sky-500/10"
              data-translate-open
            >
              Google Translate <ExternalLink size={12} className="opacity-70" />
            </a>
            {canPaste() && (
              <button type="button" onClick={paste} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sky-300 hover:bg-sky-500/10" data-translate-paste>
                <ClipboardPaste size={15} /> Буулгах
              </button>
            )}
          </>
        )}
      </div>
      {options.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Өөр утгууд" data-translate-options>
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => put(o)}
              aria-pressed={target.trim() === o}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${target.trim() === o ? 'border-sky-400 bg-sky-500/15 text-sky-100' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
            >
              {o}
            </button>
          ))}
        </div>
      )}
      {note && (
        <p className="px-2.5 text-xs text-neutral-400" data-translate-note>
          {note}
        </p>
      )}
    </div>
  );
}

function AddWord({words, onAdd, focus}: {words: Word[]; onAdd: (w: {en: string; mn: string; ex?: string}) => Promise<boolean>; focus?: boolean}) {
  const [en, setEn] = useState('');
  const [mn, setMn] = useState('');
  const [ex, setEx] = useState('');
  const [withEx, setWithEx] = useState(false);
  const [note, setNote] = useState('');
  const first = useRef<HTMLInputElement>(null);
  // Opened on asking: ready to type.
  useEffect(() => {
    if (focus) first.current?.focus();
    // Only as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!en.trim() || !mn.trim()) return setNote(!en.trim() ? 'Англи үгээ бичнэ үү.' : 'Монгол утгыг нь бичнэ үү.');
    if (!/[A-Za-z]/.test(en)) return setNote('Англи үгийг латин үсгээр бичнэ.');
    if (words.some((w) => norm(w.en) === norm(en))) return setNote(`«${tidy(en)}» энэ тэмдэглэлд аль хэдийн байна.`);
    if (words.length >= MAX_WORDS) return setNote(`Нэг тэмдэглэлд ${MAX_WORDS} хүртэл үг. Шинэ тэмдэглэл үүсгээрэй.`);
    setNote('');
    // Ready for the next word at once (offline the save waits for the connection); put back if it can't be saved.
    const w = {en, mn, ...(withEx && ex.trim() ? {ex} : {})};
    setEn('');
    setMn('');
    setEx('');
    first.current?.focus();
    if (!(await onAdd(w))) {
      setEn(w.en);
      setMn(w.mn);
      setEx(w.ex ?? '');
    }
  };
  return (
    <form onSubmit={submit} className="space-y-2" data-add-word>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input ref={first} value={en} onChange={(e) => setEn(e.target.value)} maxLength={MAX_EN} placeholder="Англи үг (apple)" aria-label="Англи үг" lang="en" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={field} data-en />
        <input value={mn} onChange={(e) => setMn(e.target.value)} maxLength={MAX_MN} placeholder="Монгол утга (алим)" aria-label="Монгол утга" className={field} data-mn />
      </div>
      <TranslateHelp en={en} mn={mn} setEn={setEn} setMn={setMn} />
      {withEx && <input value={ex} onChange={(e) => setEx(e.target.value)} maxLength={MAX_EX} placeholder="Жишээ өгүүлбэр (I eat an apple.)" aria-label="Жишээ өгүүлбэр" lang="en" className={field} data-ex />}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={`flex min-h-11 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold ${en.trim() && mn.trim() ? 'bg-sky-500 text-black hover:bg-sky-400' : 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'}`} data-add>
          <Plus size={16} /> Нэмэх
        </button>
        {!withEx && (
          <button type="button" onClick={() => setWithEx(true)} className="rounded-full px-2.5 py-1 text-sm text-neutral-400 hover:bg-neutral-800">
            + Жишээ өгүүлбэр
          </button>
        )}
      </div>
      {note && <p role="status" className="text-sm text-amber-300">{note}</p>}
    </form>
  );
}

function WordRow({w, seen, hide, edit, onSave, onDelete}: {w: Word; seen: Seen | undefined; hide: '' | 'en' | 'mn'; edit: boolean; onSave: (c: {en: string; mn: string; ex?: string}) => Promise<unknown>; onDelete: () => void}) {
  const [editing, setEditing] = useState(false);
  const [en, setEn] = useState(w.en);
  const [mn, setMn] = useState(w.mn);
  const [ex, setEx] = useState(w.ex ?? '');
  const [shown, setShown] = useState(false);
  const level = LEVEL[levelOf(seen)];
  if (editing)
    return (
      <li className="space-y-2 p-3" data-word={w.en}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!en.trim() || !mn.trim() || !/[A-Za-z]/.test(en)) return;
            onSave({en, mn, ...(ex.trim() ? {ex} : {})}).then(() => setEditing(false));
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input value={en} onChange={(e) => setEn(e.target.value)} maxLength={MAX_EN} aria-label="Англи үг" lang="en" autoCapitalize="none" className={field} />
            <input value={mn} onChange={(e) => setMn(e.target.value)} maxLength={MAX_MN} aria-label="Монгол утга" className={field} />
          </div>
          <TranslateHelp en={en} mn={mn} setEn={setEn} setMn={setMn} />
          <input value={ex} onChange={(e) => setEx(e.target.value)} maxLength={MAX_EX} placeholder="Жишээ өгүүлбэр (заавал биш)" aria-label="Жишээ өгүүлбэр" lang="en" className={field} />
          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-sky-500 px-3 py-1.5 text-sm font-semibold text-black">
              Хадгалах
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-xl px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800">
              Болих
            </button>
            <button type="button" onClick={onDelete} aria-label={`«${w.en}» устгах`} className="ml-auto flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10">
              <Trash2 size={14} /> Устгах
            </button>
          </div>
        </form>
      </li>
    );
  // A covered side shows on a tap.
  const covered = (side: 'en' | 'mn') => hide === side && !shown;
  // One line a word («apple — алим»), its level beside it, a pencil to change or delete it: a long note stays short.
  return (
    <li className="flex items-center gap-2 px-3 py-2" data-word={w.en}>
      <Say text={w.en} size={16} />
      <button type="button" disabled={!hide} onClick={() => setShown((v) => !v)} className="min-w-0 flex-1 py-0.5 text-left disabled:cursor-text">
        <span className="break-words">
          <span className={`font-semibold ${covered('en') ? 'rounded bg-neutral-700 text-transparent' : ''}`} lang="en">
            {w.en}
          </span>
          <span className="text-neutral-500"> — </span>
          <span className={`text-neutral-300 ${covered('mn') ? 'rounded bg-neutral-700 text-transparent' : ''}`}>{w.mn}</span>
        </span>
        {w.ex && !covered('en') && (
          <span className="block text-sm italic text-neutral-500 break-words" lang="en">
            {w.ex}
          </span>
        )}
      </button>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${level.cls}`}>{level.label}</span>
      {edit && (
        <button type="button" onClick={() => (setEn(w.en), setMn(w.mn), setEx(w.ex ?? ''), setEditing(true))} aria-label={`«${w.en}» засах`} className="-mr-1 shrink-0 rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200">
          <Pencil size={15} />
        </button>
      )}
    </li>
  );
}

function BulkAdd({words: inNote, onClose, onAdd}: {words: Word[]; onClose: () => void; onAdd: (ws: {en: string; mn: string; ex?: string}[]) => Promise<boolean>}) {
  const [text, setText] = useState('');
  const [meanings, setMeanings] = useState('');
  const [pasteNote, setPasteNote] = useState('');
  const [progress, setProgress] = useState<{done: number; total: number} | null>(null);
  const [bulkFailed, setBulkFailed] = useState(false);
  const parsed = useMemo(() => parseList(text), [text]);
  const {bad, bare} = parsed;
  // English alone on its lines gets its meanings, line by line, from what the translator gave (pasted below).
  const paired = useMemo(() => pairUp(bare, meanings), [bare, meanings]);
  const words = useMemo(() => [...parsed.words, ...paired.words], [parsed.words, paired.words]);
  // Every word without its meaning translated here, one by one, its meaning put on its line below (to look over).
  const translateBare = async () => {
    const list = bare;
    setBulkFailed(false);
    setPasteNote('');
    setProgress({done: 0, total: list.length});
    const got = await translateAll(list, 'en', (done) => setProgress({done, total: list.length}));
    setProgress(null);
    // A word not translated keeps «?» on its line (the lines stay with their words), to be written in.
    setMeanings(got.map((t) => t?.text ?? '?').join('\n'));
    if (got.some((t) => !t)) setBulkFailed(true);
  };
  const have = new Set(inNote.map((w) => norm(w.en)));
  const fresh = words.filter((w, i) => !have.has(norm(w.en)) && words.findIndex((x) => norm(x.en) === norm(w.en)) === i);
  const room = Math.max(0, MAX_WORDS - inNote.length);
  const add = fresh.slice(0, room);
  // The words show in the note at once (offline too); a save that fails is said there.
  const go = () => {
    onAdd(add);
    onClose();
  };
  return (
    <Sheet title="Олноор нэмэх" sub="Мөр бүрт нэг үг: apple - алим" onClose={onClose}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        autoFocus
        aria-label="Үгийн жагсаалт"
        placeholder={'apple - алим\nbook - ном | I read a book.\nbeautiful = үзэсгэлэнтэй'}
        className="w-full rounded-xl bg-neutral-950 px-3 py-2 font-mono text-sm outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
        data-bulk
      />
      <p className="mt-1 text-xs text-neutral-500">Зөвхөн англи үг бичвэл доор нь орчуулна.</p>
      {bare.length > 0 && (
        <section className="mt-3 space-y-2 rounded-xl bg-neutral-950 p-3" aria-label="Утгагүй үгсийг орчуулах" data-bulk-bare>
          <p className="text-sm">
            Утгагүй <b>{bare.length}</b> үг байна.
          </p>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            <button
              type="button"
              onClick={translateBare}
              disabled={!!progress}
              className="flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-500/25 disabled:opacity-60"
              data-bulk-translate
            >
              <Languages size={15} /> {progress ? `Орчуулж байна… ${progress.done} / ${progress.total}` : `${bare.length} үгийг орчуулах`}
            </button>
            {bulkFailed && (
              <a
                href={translateUrl(bare.join('\n'), 'en')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sky-300 hover:bg-sky-500/10"
                data-bulk-google
              >
                Google Translate <ExternalLink size={12} className="opacity-70" />
              </a>
            )}
            {bulkFailed && canPaste() && (
              <button
                type="button"
                onClick={async () => {
                  const t = await readCopied();
                  if (t === null) return setPasteNote('Буулгаж чадсангүй. Доорх талбарт буулга.');
                  if (!t) return setPasteNote('Хуулсан зүйл алга.');
                  setMeanings(t);
                  setPasteNote('');
                }}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-sky-300 hover:bg-sky-500/10"
                data-bulk-paste
              >
                <ClipboardPaste size={15} /> Орчуулгыг буулгах
              </button>
            )}
          </div>
          {bulkFailed && <p className="text-xs text-amber-300" data-bulk-failed>«?» гэсэн мөрөнд утгыг нь бич.</p>}
          {pasteNote && <p className="text-xs text-amber-300">{pasteNote}</p>}
          <textarea
            value={meanings}
            onChange={(e) => setMeanings(e.target.value)}
            rows={Math.min(8, Math.max(3, bare.length))}
            aria-label="Монгол утгууд (мөр бүрт нэг)"
            placeholder={'алим\nном\n…'}
            className="w-full rounded-xl bg-neutral-900 px-3 py-2 text-sm outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
            data-bulk-meanings
          />
          {meanings.trim() && paired.count !== bare.length && (
            <p className="text-xs text-amber-300" data-bulk-mismatch>
              {bare.length} үгэнд {paired.count} утга байна. Мөр бүрт нэг утга байх ёстой.
            </p>
          )}
        </section>
      )}
      {text.trim() && (
        <div className="mt-3 space-y-1 text-sm" data-bulk-preview>
          <p>
            <b className="text-emerald-300">{add.length}</b> үг нэмэгдэнэ
            {words.length > fresh.length && <span className="text-neutral-400"> · {words.length - fresh.length} давхардсан (алгасна)</span>}
            {fresh.length > room && <span className="text-amber-300"> · {fresh.length - room} нь багтахгүй ({MAX_WORDS} хүртэл)</span>}
            {bare.length > paired.words.length && <span className="text-amber-300"> · {bare.length - paired.words.length} үг утгаа хүлээж байна</span>}
          </p>
          {bad.length > 0 && (
            <p className="text-amber-300">
              Ойлгогдоогүй {bad.length} мөр: <span className="text-neutral-400 [overflow-wrap:anywhere]">{bad.slice(0, 3).join(' · ')}</span>
            </p>
          )}
          {add.length > 0 && (
            <ul className="max-h-40 overflow-y-auto rounded-xl bg-neutral-950 p-2 text-neutral-300">
              {add.slice(0, 50).map((w, i) => (
                <li key={i} className="[overflow-wrap:anywhere]">
                  <b lang="en">{w.en}</b> — {w.mn}
                  {w.ex && <i className="text-neutral-500"> · {w.ex}</i>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button type="button" disabled={!add.length} onClick={go} className="mt-4 w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-bulk-add>
        {add.length ? `${add.length} үг нэмэх` : 'Нэмэх'}
      </button>
    </Sheet>
  );
}

const MODES: [Mode, string][] = [
  ['mix', 'Холимог'],
  ['pick', 'Сонголттой'],
  ['type', 'Бичиж хариулах'],
  ['listen', 'Сонсох'],
];
const COUNTS = [10, 20, 30, 0];

function Chips<T extends string | number>({label, items, value, onChange}: {label: string; items: [T, string][]; value: T; onChange: (v: T) => void}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm text-neutral-400">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {items.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`rounded-full px-3 py-1.5 text-sm ${value === v ? 'bg-sky-500 font-semibold text-black' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}>
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Which notes, how many questions, what kind: then the quiz. */
function QuizSetup({sets, picked, onClose}: {sets: WordSet[]; picked: string[]; onClose: () => void}) {
  const usable = sets.filter((s) => s.n > 0);
  const [chosen, setChosen] = useState<string[]>(picked.length ? picked : usable.map((s) => s.id));
  const [n, setN] = useState(10);
  const [mode, setMode] = useState<Mode>('mix');
  const hear = useEnglishVoice();
  const words = usable.filter((s) => chosen.includes(s.id)).reduce((a, s) => a + s.n, 0);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const start = () => {
    const all = chosen.length === usable.length;
    navigate(`/english?play=quiz${all && !picked.length ? '' : `&sets=${chosen.map(encodeURIComponent).join(',')}`}&n=${n}&m=${mode}`);
  };
  return (
    <Sheet title="Quiz" sub="Сонгосон тэмдэглэлээс санамсаргүй асууна." onClose={onClose}>
      <div className="space-y-4" data-quiz-setup>
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm text-neutral-400">Тэмдэглэл</legend>
          <ul className="max-h-48 space-y-1 overflow-y-auto">
            {usable.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-neutral-800">
                  <input type="checkbox" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-sky-500" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{s.title}</span>
                  <span className="shrink-0 text-sm text-neutral-500">{s.n} үг</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <Chips label="Асуултын тоо" items={COUNTS.map((c) => [c, c ? String(c) : 'Бүгд'] as [number, string])} value={n} onChange={setN} />
        <Chips label="Асуултын төрөл" items={MODES.filter(([m]) => m !== 'listen' || hear)} value={mode} onChange={setMode} />
        <button type="button" disabled={!words} onClick={start} className="w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-quiz-start>
          Эхлэх{words ? ` (${n ? Math.min(n, words) : words} асуулт)` : ''}
        </button>
      </div>
    </Sheet>
  );
}

/** The top of a quiz or the cards: the way back, how far along. */
function PlayBar({back, at, of, children}: {back: string; at: number; of: number; children?: ReactNode}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Link href={back} aria-label="Гарах" className="hit rounded-full p-2 text-neutral-400 hover:bg-neutral-800">
        <X size={20} />
      </Link>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Явц" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}>
        <div className="bar h-full rounded-full bg-sky-400" style={{transform: `translateX(${(of ? (at / of) * 100 : 0) - 100}%)`}} />
      </div>
      <span className="shrink-0 text-sm tabular-nums text-neutral-400" data-play-count>
        {Math.min(at + 1, of)} / {of}
      </span>
      {children}
    </div>
  );
}

const PROMPT: Record<Question['kind'], string> = {
  'en-mn': 'Утгыг нь сонго',
  'mn-en': 'Англиар нь сонго',
  type: 'Англиар бич',
  listen: 'Сонсоод утгыг нь сонго',
  cloze: 'Хоосон зайд тохирох үгийг сонго',
  order: 'Үгсийг зөв дараалалд оруул',
  dictate: 'Сонсоод англиар бич',
};

/**
 * A quiz: the words `next` gives (today's work, at random from notes, the hard ones), each answer saved to how well
 * the word is known. At the end the missed ones can be asked again, and `next` gives more.
 */
function Quiz({uid, everyWord, learn, mode, back, next, today: isToday}: {uid: string; everyWord: PoolWord[]; learn: Learn; mode: Mode; back: string; next: (l: Learn) => PoolWord[]; today: boolean}) {
  const hear = useEnglishVoice();
  const day = useMemo(() => dayNow(), []);
  // Wrong choices come from every note, so a note of a few words still has four to choose from.
  const build = (words: PoolWord[], l: Learn) => words.map((w) => makeQuestion(w, everyWord, seenOf(l, w), kindsOf(mode, hear)));
  const [qs, setQs] = useState<Question[]>(() => build(next(learn), learn));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [empty, setEmpty] = useState(false);
  const [result, setResult] = useState<'right' | 'near' | 'wrong' | null>(null);
  // `order`: the mixed-up words put in so far (their places in `q.words`). A typed miss: the word typed again.
  const [placed, setPlaced] = useState<number[]>([]);
  const [again, setAgain] = useState('');
  const [missed, setMissed] = useState<Question[]>([]);
  const [right, setRight] = useState(0);
  const [saveErr, setSaveErr] = useState(false);
  const timer = useRef(0);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const againBox = useRef<HTMLInputElement>(null);
  const q = qs[i];
  // A word typed wrong (or written down wrong as heard) is typed right once before going on.
  const typing = q?.kind === 'type' || q?.kind === 'dictate';
  const mustRetype = typing && !!result && result !== 'right';
  const retyped = mustRetype && checkTyped(again, q.word.en) === 'right';
  const canGo = !!result && (!mustRetype || retyped);

  // A listening question (and dictation) says its word as it comes up.
  useEffect(() => {
    if (q?.kind === 'listen' || q?.kind === 'dictate') speak(q.word.en);
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (result && result !== 'right') (typing ? againBox : nextBtn).current?.focus();
  }, [result]);

  const go = () => {
    clearTimeout(timer.current);
    setI((x) => x + 1);
    setPicked(null);
    setTyped('');
    setEmpty(false);
    setPlaced([]);
    setAgain('');
    setResult(null);
  };
  const restart = (words: PoolWord[]) => {
    setQs(build(words, learn));
    setMissed([]);
    setRight(0);
    setI(0);
  };
  const answer = (verdict: 'right' | 'near' | 'wrong') => {
    if (!q || result) return;
    const ok = verdict === 'right';
    setResult(verdict);
    if (ok) {
      setRight((r) => r + 1);
      sfx.right();
      timer.current = window.setTimeout(go, q.kind === 'order' ? 1800 : 900);
    } else {
      setMissed((m) => [...m, q]);
      sfx.wrong();
    }
    const s = seenOf(learn, q.word);
    const next = after(s, gradeOf(q.kind, verdict, s), day);
    record(uid, q.word.set, q.word.id, next, day, ok, matured(s, next)).catch(() => setSaveErr(true));
  };
  const choose = (o: string) => {
    if (result) return;
    setPicked(o);
    answer(o === q.answer ? 'right' : 'wrong');
  };
  // The last word put in checks the sentence, and it's said out loud.
  const put = (k: number) => {
    if (result || !q.words || placed.includes(k)) return;
    const now = [...placed, k];
    setPlaced(now);
    if (now.length < q.words.length) return;
    const words = q.words;
    answer(sameOrder(now.map((x) => words[x]), q.answer.split(' ')) ? 'right' : 'wrong');
    if (q.word.ex) speak(q.word.ex);
  };

  // On a computer: 1–4 pick, Enter goes on.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!q || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (result && e.key === 'Enter') {
        e.preventDefault();
        if (canGo) go();
      } else if (!result && q.options.length && /^[1-9]$/.test(e.key) && q.options[Number(e.key) - 1]) choose(q.options[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (!qs.length)
    return (
      <CenterNote title={isToday ? 'Өнөөдрийн давталт дууссан' : 'Асуух үг алга'} icon={<Check size={36} />}>
        <p>{isToday ? 'Давтах ёстой үгээ бүгдийг давтлаа. Маргааш дахин ороорой.' : 'Сонгосон тэмдэглэлд одоогоор асуух үг алга.'}</p>
        <Link href={back} className="mt-3 inline-block text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!q) {
    const pct = Math.round((right / qs.length) * 100);
    const more = next(learn);
    return (
      <div className="space-y-5 text-center" data-quiz-end>
        <p className="text-5xl font-bold tabular-nums" data-score>
          {right} / {qs.length}
        </p>
        <p className="text-neutral-300">{pct === 100 ? 'Бүгд зөв.' : pct >= 80 ? 'Сайн байна.' : 'Алдсанаа дахин давтаарай.'}</p>
        {missed.length > 0 && (
          <ul className="divide-y divide-neutral-800 rounded-2xl bg-neutral-900 text-left" data-missed>
            {missed.map((m, k) => (
              <li key={k} className="flex items-center gap-2 p-3">
                <Say text={m.word.en} />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <b lang="en">{m.word.en}</b> — {m.word.mn}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button type="button" onClick={() => restart(missed.map((m) => m.word))} className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 font-semibold text-black hover:bg-sky-400" data-again-missed>
              <RotateCcw size={16} /> Алдсанаа дахин ({missed.length})
            </button>
          )}
          {more.length > 0 && (
            <button type="button" onClick={() => restart(more)} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 font-semibold hover:bg-neutral-700" data-more>
              <Shuffle size={16} /> {isToday ? `Үргэлжлүүлэх (${more.length})` : 'Шинэ quiz'}
            </button>
          )}
          <Link href={back} className="rounded-full px-4 py-2 font-semibold text-neutral-300 hover:bg-neutral-800">
            Дуусгах
          </Link>
        </div>
        {saveErr && <p className="text-sm text-amber-300">Зарим хариулт хадгалагдсангүй. Интернэтээ шалга.</p>}
      </div>
    );
  }

  const w = q.word;
  const showEn = q.kind === 'en-mn';
  return (
    <div data-quiz data-kind={q.kind}>
      <PlayBar back={back} at={i} of={qs.length} />
      <p className="text-sm text-neutral-400">
        {PROMPT[q.kind]}
        {!seenOf(learn, w) && <span className="ml-2 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-300">шинэ үг</span>}
      </p>
      <div className="mt-2 flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl bg-neutral-900 p-5 text-center" data-prompt>
        {q.kind === 'listen' || q.kind === 'dictate' ? (
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => speak(w.en)} onDoubleClick={() => speak(w.en, true)} className="flex flex-col items-center gap-1 rounded-2xl px-6 py-3 text-sky-300 hover:bg-sky-500/10" aria-label="Дахин сонсох" data-say-again>
              <Volume2 size={40} />
              <span className="text-sm">Дахин сонсох</span>
            </button>
            {q.kind === 'dictate' && (
              <button type="button" onClick={() => speak(w.en, true)} className="flex flex-col items-center gap-1 rounded-2xl px-4 py-3 text-sky-300 hover:bg-sky-500/10" data-say-slow>
                <Snail size={32} />
                <span className="text-sm">Удаанаар</span>
              </button>
            )}
          </div>
        ) : q.kind === 'order' && q.words ? (
          <>
            <p className="text-sm text-neutral-400">
              <b lang="en" className="text-neutral-200">
                {w.en}
              </b>{' '}
              — {w.mn}
            </p>
            <div role="group" aria-label="Таны өгүүлбэр" className="flex min-h-12 w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-dashed border-neutral-700 p-2" data-order-placed>
              {placed.map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!!result}
                  onClick={() => setPlaced((p) => p.filter((x) => x !== k))}
                  lang="en"
                  className={`rounded-xl px-3 py-1.5 text-lg ring-1 ${!result ? 'bg-neutral-800 ring-neutral-700 hover:bg-neutral-700' : result === 'right' ? 'bg-emerald-500/15 text-emerald-100 ring-emerald-500' : 'bg-red-500/15 text-red-100 ring-red-500'}`}
                >
                  {q.words?.[k]}
                </button>
              ))}
            </div>
          </>
        ) : q.kind === 'cloze' ? (
          <>
            <p className="text-xl [overflow-wrap:anywhere]" lang="en">
              {q.sentence}
            </p>
            <p className="text-sm text-neutral-400">({w.mn})</p>
          </>
        ) : (
          <div className="flex items-center gap-1">
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang={showEn ? 'en' : undefined}>
              {showEn ? w.en : w.mn}
            </p>
            {showEn && <Say text={w.en} size={22} />}
          </div>
        )}
      </div>

      {typing ? (
        <form
          className="mt-4 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (result === 'right') go();
            else if (!result && typed.trim()) answer(checkTyped(typed, w.en));
            else if (!result) setEmpty(true);
          }}
        >
          <input
            value={typed}
            onChange={(e) => (setTyped(e.target.value), setEmpty(false))}
            readOnly={!!result}
            autoFocus
            lang="en"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            aria-label={q.kind === 'dictate' ? 'Сонссон үгээ бич' : 'Англиар бич'}
            className={`min-w-0 flex-1 rounded-2xl bg-neutral-900 px-4 py-3 text-lg outline-none ring-2 ${result === 'right' ? 'ring-emerald-500' : result ? 'ring-red-500' : 'ring-neutral-800 focus:ring-sky-500'}`}
            data-typed
          />
          {!result && (
            <button type="submit" className={`rounded-2xl px-4 font-semibold ${typed.trim() ? 'bg-sky-500 text-black hover:bg-sky-400' : 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'}`} data-check>
              Шалгах
            </button>
          )}
          {empty && (
            <p role="status" className="w-full text-sm text-amber-300">
              Хариугаа бичнэ үү.
            </p>
          )}
        </form>
      ) : q.kind === 'order' && q.words ? (
        <div className="mt-4 flex flex-wrap justify-center gap-2" data-order>
          {q.words.map((t, k) =>
            placed.includes(k) ? null : (
              <button key={k} type="button" onClick={() => put(k)} disabled={!!result} lang="en" className="min-h-11 rounded-xl bg-neutral-900 px-3.5 py-2 text-lg ring-1 ring-neutral-800 hover:bg-neutral-800" data-order-chip={t}>
                {t}
              </button>
            ),
          )}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2" data-options>
          {q.options.map((o, k) => {
            const isRight = o === q.answer;
            const look = !result ? 'bg-neutral-900 hover:bg-neutral-800 ring-neutral-800' : isRight ? 'bg-emerald-500/15 ring-emerald-500 text-emerald-100' : o === picked ? 'bg-red-500/15 ring-red-500 text-red-100' : 'bg-neutral-900 ring-neutral-800 opacity-60';
            return (
              <button key={o} type="button" onClick={() => choose(o)} disabled={!!result} className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ${look}`} data-option={isRight ? 'right' : 'wrong'}>
                <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-md bg-neutral-800 text-xs text-neutral-400 [@media(pointer:fine)]:flex">{k + 1}</span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]" lang={q.kind === 'mn-en' || q.kind === 'cloze' ? 'en' : undefined}>
                  {o}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!result && (
        <button type="button" onClick={() => answer('wrong')} className="mt-3 rounded-full px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800" data-dont-know>
          Мэдэхгүй
        </button>
      )}

      {result && (
        <div className={`mt-4 rounded-2xl p-4 ${result === 'right' ? 'bg-emerald-500/10' : 'bg-red-500/10'}`} role="status" data-result={result}>
          <p className={`font-semibold ${result === 'right' ? 'text-emerald-300' : 'text-red-300'}`}>
            {result === 'right' ? 'Зөв!' : result === 'near' ? 'Бараг зөв: нэг үсэг буруу байна.' : 'Буруу.'}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <b lang="en">{w.en}</b> — {w.mn}
            </p>
            <Say text={w.en} />
          </div>
          {w.ex && (
            <p className="mt-1 text-sm italic text-neutral-400 [overflow-wrap:anywhere]" lang="en">
              {w.ex}
            </p>
          )}
          {mustRetype && (
            <form
              className="mt-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (retyped) go();
              }}
            >
              <label htmlFor="retype" className="text-sm text-neutral-300">
                Зөв бичгээр нь нэг удаа бич
              </label>
              <input
                id="retype"
                ref={againBox}
                value={again}
                onChange={(e) => setAgain(e.target.value)}
                lang="en"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                className={`mt-1 w-full rounded-2xl bg-neutral-900 px-4 py-2.5 text-lg outline-none ring-2 ${retyped ? 'ring-emerald-500' : 'ring-neutral-800 focus:ring-sky-500'}`}
                data-retype
              />
            </form>
          )}
          {result !== 'right' && (
            <button
              ref={nextBtn}
              type="button"
              // (The word has to be typed right first: the line over the box says so, and the press goes there.)
              onClick={() => (canGo ? go() : againBox.current?.focus())}
              aria-disabled={!canGo || undefined}
              className={`mt-3 min-h-11 w-full rounded-full py-2.5 font-semibold ${canGo ? 'bg-sky-500 text-black hover:bg-sky-400' : 'bg-neutral-800 text-neutral-200'}`}
              data-next
            >
              Дараах
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const SIDE = 'batnab.english.mnFirst';

/** Cards: the word on one side, its meaning on the other; «Мэдэхгүй» / «Мэднэ» / «Амархан» saved like a quiz answer. */
function Cards({uid, words, learn, back}: {uid: string; words: PoolWord[]; learn: Learn; back: string}) {
  const day = useMemo(() => dayNow(), []);
  const [deck, setDeck] = useState<PoolWord[]>(words);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [missed, setMissed] = useState<PoolWord[]>([]);
  const [mnFirst, setMnFirst] = useState(() => {
    try {
      return localStorage.getItem(SIDE) === '1';
    } catch {
      return false;
    }
  });
  const [saveErr, setSaveErr] = useState(false);
  const w = deck[i];
  const mark = (grade: Grade) => {
    if (!w) return;
    const ok = grade !== 'again';
    if (ok) {
      setKnown((k) => k + 1);
      sfx.right();
    } else setMissed((m) => [...m, w]);
    const s = seenOf(learn, w);
    const next = after(s, grade, day);
    record(uid, w.set, w.id, next, day, ok, matured(s, next)).catch(() => setSaveErr(true));
    setFlipped(false);
    setI((x) => x + 1);
  };
  if (!deck.length)
    return (
      <CenterNote title="Үг алга">
        <Link href={back} className="text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!w)
    return (
      <div className="space-y-5 text-center" data-cards-end>
        <p className="text-5xl font-bold tabular-nums">
          {known} / {deck.length}
        </p>
        <p className="text-neutral-300">үгийг мэдэж байна.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeck(missed);
                setMissed([]);
                setKnown(0);
                setI(0);
              }}
              className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 font-semibold text-black hover:bg-sky-400"
            >
              <RotateCcw size={16} /> Мэдээгүйгээ дахин ({missed.length})
            </button>
          )}
          <Link href={back} className="rounded-full px-4 py-2 font-semibold text-neutral-300 hover:bg-neutral-800">
            Дуусгах
          </Link>
        </div>
        {saveErr && <p className="text-sm text-amber-300">Зарим хариулт хадгалагдсангүй. Интернэтээ шалга.</p>}
      </div>
    );
  const front = mnFirst ? w.mn : w.en;
  return (
    <div data-cards-view>
      <PlayBar back={back} at={i} of={deck.length}>
        <button
          type="button"
          onClick={() => {
            const v = !mnFirst;
            setMnFirst(v);
            setFlipped(false);
            try {
              localStorage.setItem(SIDE, v ? '1' : '0');
            } catch {
              // not remembered
            }
          }}
          className="shrink-0 rounded-full px-2.5 py-1 text-xs text-neutral-400 hover:bg-neutral-800"
          aria-label={mnFirst ? 'Англи талаас эхлэх' : 'Монгол талаас эхлэх'}
        >
          {mnFirst ? 'МН → EN' : 'EN → МН'}
        </button>
      </PlayBar>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), setFlipped((f) => !f))}
        aria-label={flipped ? 'Нүүрийг харах' : 'Эргүүлж утгыг харах'}
        className={`flex min-h-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center ${flipped ? 'bg-sky-500/10 ring-1 ring-sky-500/40' : 'bg-neutral-900'}`}
        data-card
      >
        {!flipped ? (
          <>
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang={mnFirst ? undefined : 'en'}>
              {front}
            </p>
            <p className="text-sm text-neutral-500">Дарж эргүүл</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang="en">
              {w.en}
            </p>
            <p className="text-xl text-neutral-200 [overflow-wrap:anywhere]">{w.mn}</p>
            {w.ex && (
              <p className="text-sm italic text-neutral-400 [overflow-wrap:anywhere]" lang="en">
                {w.ex}
              </p>
            )}
          </>
        )}
      </div>
      <div className="mt-2 flex justify-center">
        <Say text={w.en} size={22} />
      </div>
      {flipped ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => mark('again')} className="rounded-2xl bg-red-500/15 py-3 font-semibold text-red-200 hover:bg-red-500/25" data-card-no>
            Мэдэхгүй
          </button>
          <button type="button" onClick={() => mark('good')} className="rounded-2xl bg-emerald-500/15 py-3 font-semibold text-emerald-200 hover:bg-emerald-500/25" data-card-yes>
            Мэднэ
          </button>
          <button type="button" onClick={() => mark('easy')} className="rounded-2xl bg-sky-500/15 py-3 font-semibold text-sky-200 hover:bg-sky-500/25" data-card-easy>
            Амархан
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setFlipped(true)} className="mt-3 w-full rounded-2xl bg-neutral-800 py-3 font-semibold hover:bg-neutral-700" data-flip>
          Эргүүлэх
        </button>
      )}
    </div>
  );
}

/** The progress over the years: totals, the next milestone, the year's map of practice, words over time. */
function Progress({sets, learn, days}: {sets: WordSet[]; learn: Learn; days: Days}) {
  const day = dayNow();
  const all = seenIn(sets, learn);
  const t = totalsOf(sets, learn, days);
  const run = streak(days, day);
  const best = bestStreak(days);
  const practised = Object.values(days).filter((x) => x.n > 0).length;
  const acc = t.answers ? Math.round((t.right / t.answers) * 100) : 0;
  const fc = forecast(all, day, 7);
  const g = growth(days, day);
  const next = MILESTONES.find((m) => m.n > t.learned);
  const from = [...MILESTONES].reverse().find((m) => m.n <= t.learned)?.n ?? 0;
  // The four that matter most, big; the rest in a line under them.
  const tiles: [string, string | number, string?][] = [
    ['Сурсан', t.learned, `${t.words} үгээс`],
    ['Цээжилсэн', t.mastered, 'хагас жил санасан'],
    ['Цуваа', run, `дээд нь ${best} өдөр`],
    ['Зөв', `${acc}%`, `${t.answers} хариулт`],
  ];
  return (
    <div className="space-y-6" data-progress>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-tiles>
        {tiles.map(([label, v, sub]) => (
          <li key={label} className="min-w-0 rounded-2xl bg-neutral-900 p-3">
            <p className="text-xs text-neutral-400">{label}</p>
            <p className="text-2xl font-bold tabular-nums">{v}</p>
            {sub && <p className="text-[11px] leading-tight text-neutral-500">{sub}</p>}
          </li>
        ))}
      </ul>
      <p className="-mt-3 text-sm text-neutral-400" data-totals>
        {t.started} үг эхэлсэн · {practised} өдөр давтсан
      </p>

      <section className="space-y-3 rounded-2xl bg-neutral-900 p-4" aria-label="Шатлал" data-milestones>
        <h2 className="font-semibold">Шатлал</h2>
        {next ? (
          <>
            <p className="text-sm text-neutral-300">
              Дараагийн шат: <b>{next.n}</b> үг{next.level && <span className="text-neutral-400"> (≈{next.level})</span>} · {next.n - t.learned} дутуу
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Дараагийн шат хүртэл" aria-valuemin={from} aria-valuemax={next.n} aria-valuenow={t.learned}>
              <div className="h-full rounded-full bg-emerald-400" style={{width: `${((t.learned - from) / (next.n - from)) * 100}%`}} />
            </div>
          </>
        ) : (
          <p className="text-sm text-emerald-300">Бүх шатыг давсан.</p>
        )}
        <ol className="flex flex-wrap gap-1.5">
          {MILESTONES.map((m) => (
            <li key={m.n} className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ${t.learned >= m.n ? 'bg-emerald-500/15 text-emerald-300' : 'bg-neutral-800 text-neutral-400'}`}>
              {t.learned >= m.n && <Check size={12} />} {m.n}
              {m.level && <span>· {m.level}</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-2" aria-label="Жилийн давталт">
        <h2 className="font-semibold">Жилийн давталт</h2>
        <YearMap days={days} day={day} />
      </section>

      <section className="space-y-2" aria-label="Үгийн тооны өсөлт">
        <h2 className="font-semibold">Үгийн тооны өсөлт</h2>
        {g.points.length >= 2 ? <GrowthChart points={g.points} unit={g.unit} /> : <p className="text-sm text-neutral-400">Хэдэн өдөр давтсаны дараа энд гарна.</p>}
      </section>

      <p className="text-sm text-neutral-400" data-forecast>
        Маргааш <b className="text-neutral-200">{fc[1]}</b> үг, ирэх 7 хоногт нийт <b className="text-neutral-200">{fc.reduce((a, b) => a + b, 0)}</b> үг давтана.
      </p>
    </div>
  );
}

/** How many answers on a day, in 5 steps (none, 1–9, 10–19, 20–39, 40+). */
const stepOf = (n: number) => (n <= 0 ? 0 : n < 10 ? 1 : n < 20 ? 2 : n < 40 ? 3 : 4);
const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

/** The last year, a square a day (a column a week, Monday on top), darker for more answers; a tap tells the day. */
function YearMap({days, day}: {days: Days; day: number}) {
  const C = 11;
  const G = 3;
  const top = 14;
  const left = 2;
  const start = day - ((day + 3) % 7) - 52 * 7;
  const weeks = 53;
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{x: number; y: number; text: string} | null>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, []);
  let total = 0;
  let on = 0;
  const cells: ReactNode[] = [];
  const labels: ReactNode[] = [];
  let lastMonth = -1;
  for (let wk = 0; wk < weeks; wk++) {
    const m = new Date((start + wk * 7) * 86400000).getUTCMonth();
    if (m !== lastMonth && wk < weeks - 2) {
      labels.push(
        <text key={`m${wk}`} x={left + wk * (C + G)} y={10} className="fill-neutral-500" fontSize={9}>
          {MONTHS[m]}-р сар
        </text>,
      );
      lastMonth = m;
    }
    for (let r = 0; r < 7; r++) {
      const d = start + wk * 7 + r;
      if (d > day) continue;
      const n = days[d]?.n ?? 0;
      total += n;
      if (n > 0) on++;
      const x = left + wk * (C + G);
      const y = top + r * (C + G);
      const text = `${dateOf(d)}: ${n ? `${n} хариулт` : 'давтаагүй'}`;
      cells.push(
        <rect
          key={d}
          x={x}
          y={y}
          width={C}
          height={C}
          rx={2}
          fill={`var(--heat-${stepOf(n)})`}
          onPointerEnter={() => setTip({x: x + C / 2, y, text})}
          onPointerLeave={() => setTip(null)}
          onClick={() => setTip({x: x + C / 2, y, text})}
          data-day={d}
          data-n={n}
        />,
      );
    }
  }
  const width = left + weeks * (C + G);
  const height = top + 7 * (C + G);
  return (
    <div className="en-viz rounded-2xl bg-neutral-900 p-3">
      <p className="mb-2 text-sm text-neutral-400" data-year-sum>
        Сүүлийн жилд <b className="text-neutral-200">{on}</b> өдөр давтаж, <b className="text-neutral-200">{total}</b> хариулт өгсөн.
      </p>
      <div ref={box} className="overflow-x-auto overscroll-x-contain pb-1" tabIndex={0} role="region" aria-label="Жилийн давталтын зураглал">
        <div className="relative" style={{width}}>
          <svg width={width} height={height} role="img" aria-label={`Сүүлийн жилд ${on} өдөр, ${total} хариулт`} data-year-map>
            {labels}
            {cells}
          </svg>
          {tip && (
            <span className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-neutral-700 px-2 py-1 text-xs text-neutral-50 shadow-lg" style={{left: Math.min(Math.max(tip.x, 80), width - 80), top: tip.y - 4}} role="status">
              {tip.text}
            </span>
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-neutral-500" aria-hidden>
        Бага
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={k} className="inline-block h-[11px] w-[11px] rounded-[2px]" style={{background: `var(--heat-${k})`}} />
        ))}
        Их
      </div>
    </div>
  );
}

const niceMax = (m: number) => {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, m)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= m) return k * p;
  return 10 * p;
};

/** Words started and learned over time: two lines on one scale, named at their ends, a crosshair telling the values. */
function GrowthChart({points, unit}: {points: [number, number, number][]; unit: 'day' | 'week' | 'month'}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [at, setAt] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const size = () => setW(el.clientWidth);
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 200;
  const L = 34;
  const R = 100;
  const T = 10;
  const B = 22;
  const max = niceMax(Math.max(5, ...points.flatMap((p) => [p[1], p[2]])));
  const x = (i: number) => L + (i * (w - L - R)) / (points.length - 1);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const label = (d: number) => (unit === 'day' ? dateOf(d).slice(5).replace('-', '.') : dateOf(d).slice(0, 7).replace('-', '.'));
  const path = (k: 1 | 2) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
  const last = points[points.length - 1];
  // The names at the lines' ends, kept apart when the lines end close together.
  let y1 = y(last[1]);
  let y2 = y(last[2]);
  if (Math.abs(y1 - y2) < 14) {
    const mid = (y1 + y2) / 2;
    [y1, y2] = y1 <= y2 ? [mid - 7, mid + 7] : [mid + 7, mid - 7];
  }
  const pick = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    const i = Math.round(((clientX - r.left - L) / (w - L - R)) * (points.length - 1));
    setAt(Math.max(0, Math.min(points.length - 1, i)));
  };
  const series: [1 | 2, string, string][] = [
    [1, 'Эхэлсэн', 'var(--viz-1)'],
    [2, 'Сурсан', 'var(--viz-2)'],
  ];
  const p = at !== null ? points[at] : null;
  return (
    <div className="en-viz rounded-2xl bg-neutral-900 p-3" data-growth>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-neutral-300" aria-hidden>
        {series.map(([, name, color]) => (
          <span key={name} className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full" style={{background: color}} /> {name}
          </span>
        ))}
      </div>
      <div ref={wrap} className="relative touch-pan-y" onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setAt(null)}>
        <svg width={w} height={H} role="img" aria-label={`Одоо ${last[1]} үг эхэлсэн, ${last[2]} үг сурсан`}>
          {[0, max / 2, max].map((v) => (
            <g key={v}>
              <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--viz-grid)" strokeWidth={1} />
              <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize={10} className="fill-neutral-500">
                {v}
              </text>
            </g>
          ))}
          <text x={L} y={H - 6} fontSize={10} className="fill-neutral-500">
            {label(points[0][0])}
          </text>
          <text x={w - R} y={H - 6} textAnchor="end" fontSize={10} className="fill-neutral-500">
            {label(last[0])}
          </text>
          {series.map(([k, , color]) => (
            <path key={k} d={path(k)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.map(([k, name, color]) => (
            <g key={name}>
              <circle cx={x(points.length - 1)} cy={y(last[k])} r={4} fill={color} stroke="var(--color-neutral-900)" strokeWidth={2} />
              <text x={x(points.length - 1) + 8} y={(k === 1 ? y1 : y2) + 4} fontSize={11} className="fill-neutral-300">
                {name} {last[k]}
              </text>
            </g>
          ))}
          {p && at !== null && (
            <g>
              <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="currentColor" className="text-neutral-500" strokeWidth={1} />
              {series.map(([k, name, color]) => (
                <circle key={name} cx={x(at)} cy={y(p[k])} r={4} fill={color} stroke="var(--color-neutral-900)" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
        {p && at !== null && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg bg-neutral-700 px-2 py-1 text-xs text-neutral-50 shadow-lg" style={{left: Math.min(Math.max(x(at) - 50, 0), w - 110)}} role="status">
            <p className="font-medium">{unit === 'month' ? dateOf(p[0]).slice(0, 7) : dateOf(p[0])}</p>
            <p>Эхэлсэн: {p[1]}</p>
            <p>Сурсан: {p[2]}</p>
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="hit cursor-pointer text-neutral-400 hover:text-neutral-200">Хүснэгтээр харах</summary>
        <div className="mt-2 max-h-56 overflow-y-auto" tabIndex={0} role="region" aria-label="Үгийн тооны өсөлтийн хүснэгт">
          <table className="w-full text-left">
            <thead className="text-xs text-neutral-400">
              <tr>
                <th className="py-1 font-medium">{unit === 'month' ? 'Сар' : unit === 'week' ? '7 хоног' : 'Өдөр'}</th>
                <th className="py-1 text-right font-medium">Эхэлсэн</th>
                <th className="py-1 text-right font-medium">Сурсан</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((q) => (
                <tr key={q[0]} className="border-t border-neutral-800">
                  <td className="py-1">{unit === 'month' ? dateOf(q[0]).slice(0, 7) : dateOf(q[0])}</td>
                  <td className="py-1 text-right tabular-nums">{q[1]}</td>
                  <td className="py-1 text-right tabular-nums">{q[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
