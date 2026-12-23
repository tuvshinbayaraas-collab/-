// «Алхамт хичээл» (/lessons): the published lessons, and one lesson at a time (/lessons/{id}).
// A lesson takes the screen like an app: a thin bar on top (leave, how far), the step, and at the foot the one button
// to press, always in the same place. A choice is answered with one tap; a number or a graph with «Шалгах». Right or
// not, the why shows at once at the foot. A wrong try can be tried again, the last reading step looked at again
// («Сануулга»), or the answer seen. Where they are is kept, so a lesson left halfway goes on from there. At the end:
// how it went, the missed questions to do again (not kept), and the next lesson.
// «Бодоо» (components/Buddy) goes along and says a word at every answer: on a phone in the answer's note, on a
// computer beside the lesson in a bubble. How it feels shows in its face and in how it answers next, never in words
// about it, and fits the student (lib/buddy: their group, rushing, a run of misses, a struggle won, pokes, days away,
// what it remembers of them in buddyMine); its lines get better with every student (buddyStats). It wears what the
// student has earned (picked on the list, «Бодоо» card), and tells a strong student something at the end. For now only
// the teacher and a few students see it (lib/prefs buddyFor); they can turn it off in Тохиргоо.
// The teacher sees every lesson here too (unpublished ones marked) and goes through it without anything being kept.
import {ArrowRight, Check, ChevronRight, Flame, Footprints, Lightbulb, RotateCcw, Trophy, X} from 'lucide-react';
import {Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type Ref} from 'react';
import Buddy, {Bubble, PokeBuddy} from '../components/Buddy';
import LessonGraph, {spoken} from '../components/LessonGraph';
import Loading from '../components/Loading';
import MathText from '../components/MathText';
import {useKatex} from '../components/katexLoad';
import {celebrate} from '../components/Perfect';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {Rich} from '../components/TopicParts';
import {formula, isRight, offParts, PARTS, saveDone, sameShape, stepReady, useLessonList, useLessonSteps, useMyLessons, usePublishedLessons, type Done, type LessonInfo, type Shape, type Step} from '../lib/lessons';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {Brain, daysAway, endKind, groupOf, hasWear, localDay, nameOf, newWears, NUDGE, progressOf, WEARS, type Mem, type Talk, type Wear} from '../lib/buddy';
import {bump, loadStats, peekStats, rememberer, useBuddyMine} from '../lib/buddyStats';
import {useBuddyOn} from '../lib/prefs';
import {sfx} from '../lib/sfx';
import {useWide} from '../lib/wide';

export default function Lessons({id}: {id?: string}) {
  const session = useSession();
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Алхамт хичээл үзэхийн тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  const uid = session.admin ? null : session.user.uid;
  return id ? <Player id={id} uid={uid} admin={!!session.admin} /> : <List uid={uid} admin={!!session.admin} />;
}

/** The questions of a lesson (reading steps aside). */
const asks = (steps: {kind: string}[] | number) => (typeof steps === 'number' ? steps : steps.filter((s) => s.kind !== 'read').length);
const halfDone = (d: Done | undefined, n: number) => !!d && !d.done && d.step > 0 && d.step < n;

function List({uid, admin}: {uid: string | null; admin: boolean}) {
  const all = useLessonList(admin);
  const open = usePublishedLessons(!admin);
  const lessons = admin ? all : open;
  const mine = useMyLessons(uid);
  // The one to do next: one left halfway, else the first not done.
  const up = uid && lessons ? (lessons.find((l) => halfDone(mine?.[l.id], l.n)) ?? lessons.find((l) => !mine?.[l.id]?.done)) : undefined;
  const buddyOn = useBuddyOn();
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:py-6" data-lessons>
      <header className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-300">
          <Footprints size={24} />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Алхамт хичээл</h1>
          <p className="text-sm text-neutral-400">{admin ? 'Сурагчид зөвхөн нийтэлсэн хичээлийг харна. Засах бол багшийн самбарын «Хичээл» хэсэгт орно.' : 'Асуулт бүрт хариулаад, яагаад гэдгийг нь шууд харна.'}</p>
        </div>
      </header>
      {uid && mine && buddyOn && <BuddyCard uid={uid} mine={mine} />}
      {!lessons || (uid && !mine) ? (
        <Loading small />
      ) : lessons.length === 0 ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">{admin ? 'Хичээл алга. Багшийн самбарын «Хичээл» хэсэгт нэмнэ.' : 'Одоохондоо хичээл алга.'}</p>
      ) : (
        <ul className="space-y-2">
          {lessons.map((l) => {
            const d = mine?.[l.id];
            const going = halfDone(d, l.n);
            const here = up?.id === l.id;
            return (
              <li key={l.id}>
                <Link href={`/lessons/${l.id}`} className={`flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800 ${here ? 'ring-2 ring-teal-400/60' : ''}`} data-lesson-card={l.id}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${d?.done ? 'bg-green-500/15 text-green-300' : 'bg-teal-500/15 text-teal-300'}`}>{d?.done ? <Check size={20} /> : <Footprints size={20} />}</span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{l.title}</span>
                    {l.note && <span className="block text-sm text-neutral-400 [overflow-wrap:anywhere]">{l.note}</span>}
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-400">
                      <span>{l.n} алхам</span>
                      {d?.done ? <span className="text-green-300">Дууссан</span> : going ? <span className="text-teal-300">{d!.step}/{l.n} алхам хийсэн</span> : here ? <span className="font-medium text-teal-300">Эндээс эхэл</span> : null}
                      {admin && !l.published && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-neutral-300">Нийтлээгүй</span>}
                    </span>
                    {going && (
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
                        <span className="bar block h-full rounded-full bg-teal-400" style={{transform: `translateX(${Math.round((d!.step / l.n) * 100) - 100}%)`}} />
                      </span>
                    )}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Player({id, uid, admin}: {id: string; uid: string | null; admin: boolean}) {
  const all = useLessonList(admin);
  const open = usePublishedLessons(!admin);
  const list = admin ? all : open;
  // A step the teacher has not finished (no right answer marked, …) is left out: it could not be passed.
  const steps = useLessonSteps(id)?.filter((s) => !stepReady(s));
  const mine = useMyLessons(uid);
  // Бодоо's counts for the student's group, read while the lesson loads (its hello is drawn from them), but not waited
  // for longer than a moment.
  const buddyOn = useBuddyOn();
  const group = admin ? 'mid' : mine ? groupOf(mine) : null;
  // What Бодоо remembers of the student (the teacher has none).
  const mem = useBuddyMine(buddyOn && !admin ? uid : null);
  const [counts, setCounts] = useState(false);
  useEffect(() => {
    if (!group) return;
    let on = true;
    const t = setTimeout(() => on && setCounts(true), 1500);
    void loadStats(group).then(() => on && setCounts(true));
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [group]);
  if (!list || !steps || (uid && !mine) || (buddyOn && (!counts || (uid && !mem)))) return <Loading />;
  const at = list.findIndex((l) => l.id === id);
  if (at < 0 || steps.length === 0)
    return (
      <CenterNote title="Хичээл олдсонгүй">
        <Link href="/lessons" className="text-blue-400 hover:underline">
          Хичээлүүд рүү буцах
        </Link>
      </CenterNote>
    );
  return <Run key={id} info={list[at]} steps={steps} mine={mine} mem={mem} uid={uid} admin={admin} next={list[at + 1]} />;
}

/** Бодоо as the student knows it: what they have done together, and what it wears (those earned to pick, the rest
 * with what they need). */
function BuddyCard({uid, mine}: {uid: string; mine: Record<string, Done>}) {
  const mem = useBuddyMine(uid);
  const [why, setWhy] = useState<Wear | null>(null);
  if (!mem) return null;
  const p = progressOf(mine, mem);
  const earned = WEARS.filter((w) => hasWear(w, p, mem)).length;
  const put = (w: Wear | null) => {
    setWhy(null);
    // Put on here: not «new» at a lesson's end later.
    rememberer(uid)(w ? {wear: w, [`got/${w}`]: true} : {wear: null});
  };
  const today = localDay(Date.now());
  const days = mem.day >= today - 1 ? mem.days : 0;
  const lock = why && WEARS.find((w) => w.id === why);
  const tile = 'press flex min-h-11 flex-col items-center gap-1 rounded-xl border-2 p-2 text-center text-sm';
  return (
    <section className="rounded-2xl bg-neutral-900 p-4" data-buddy-card>
      <div className="flex items-center gap-3">
        <Buddy mood={mem.sulk ? 'sulk' : 'wave'} size={64} wear={mem.wear} />
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-semibold">Бодоо</h2>
          {mem.bond ? (
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-neutral-400" data-buddy-known>
              <span>{p.done} хичээл хамт</span>
              {days > 1 && <span>{days} өдөр дараалан</span>}
              {mem.best > 0 && <span>Дээд амжилт: {mem.best} дараалан шууд зөв</span>}
            </p>
          ) : (
            <p className="text-sm text-neutral-400">Хичээл эхлэхэд хажууд чинь гарч ирнэ.</p>
          )}
        </div>
      </div>
      <details className="mt-2" data-buddy-wears>
        <summary className="hit flex min-h-11 cursor-pointer items-center gap-2 rounded-lg text-sm font-medium text-teal-300">
          Чимэглэл · {earned}/{WEARS.length}
        </summary>
        <div role="group" aria-label="Бодоод зүүлгэх чимэглэл" className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
          <button type="button" aria-pressed={!mem.wear} onClick={() => put(null)} className={`${tile} ${!mem.wear ? 'border-teal-400 bg-teal-500/10' : 'border-neutral-800 hover:border-neutral-600'}`} data-wear="none">
            <Buddy mood="idle" size={44} still />
            Юу ч үгүй
          </button>
          {WEARS.map((w) => {
            const has = hasWear(w, p, mem);
            const on = mem.wear === w.id;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={has ? on : undefined}
                onClick={() => (has ? put(w.id) : setWhy(w.id))}
                className={`${tile} ${on ? 'border-teal-400 bg-teal-500/10' : has ? 'border-neutral-800 hover:border-neutral-600' : 'border-dashed border-neutral-800 text-neutral-400'}`}
                data-wear={w.id}
                data-locked={has ? undefined : ''}
              >
                <span className={has ? '' : 'opacity-40 grayscale'}>
                  <Buddy mood="idle" size={44} wear={w.id} still />
                </span>
                <span className={has ? 'font-medium' : ''}>{w.name}</span>
                {!has && (
                  <span className="text-xs">
                    {Math.min(p[w.of], w.goal)}/{w.goal}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p role="status" className="pt-2 text-sm text-amber-300 empty:hidden" data-wear-why>
          {lock ? `${lock.name}: ${lock.goal} ${lock.need} хэрэгтэй, одоо ${Math.min(p[lock.of], lock.goal)}.` : ''}
        </p>
        <p className="pt-2 text-sm text-neutral-400">Хичээлийг алдаагүй дуусгавал Бодоо нэг сонин юм хэлж өгнө.</p>
      </details>
    </section>
  );
}

/** One way through: the lesson (every step, kept), or its missed questions again (not kept). */
interface Pass {
  order: number[];
  pos: number;
  first: number;
  miss: number[];
  review: boolean;
  end: boolean;
}

function Run({info, steps, mine, mem, uid, admin, next}: {info: LessonInfo; steps: Step[]; mine: Record<string, Done> | null; mem: Mem | null; uid: string | null; admin: boolean; next?: LessonInfo}) {
  const prev = mine?.[info.id];
  // Left halfway the first time through: on from there, with what was got right so far.
  const halfway = halfDone(prev, steps.length);
  const every = steps.map((_, k) => k);
  const [pass, setPass] = useState<Pass>(() => ({order: every, pos: halfway ? prev!.step : 0, first: halfway ? prev!.first : 0, miss: halfway ? prev!.miss.filter((m) => m < steps.length) : [], review: false, end: false}));
  const [streak, setStreak] = useState(0);
  const [resumed, setResumed] = useState(halfway);
  // Бодоо: in the answer's note on a phone, beside the lesson on a computer. It says hello either way (on a phone at
  // the first step's foot). What it says is drawn for the student's group; only a student's sittings are counted.
  const buddy = useBuddyOn();
  const wide = useWide();
  const mode = !buddy ? null : wide ? 'side' : 'inline';
  const nickname = useSession().profile?.nickname;
  const student = !admin && !!uid;
  const [brain] = useState(() => {
    const group = student ? groupOf(mine) : 'mid';
    return new Brain({group, name: nameOf(nickname), stats: peekStats(group), write: student ? (kind, id, add) => bump(group, kind, id, add) : undefined, mem: mem ?? undefined, remember: student ? rememberer(uid) : undefined});
  });
  const wear = mem?.wear ?? null;
  // At the end: something Бодоо tells (a lesson with no miss, or a strong student), and wears newly earned.
  const [fact, setFact] = useState<string | null>(null);
  const [won, setWon] = useState<Wear[]>([]);
  useEffect(() => {
    let on = true;
    void loadStats(brain.group).then((s) => on && (brain.stats = s));
    return () => {
      on = false;
    };
  }, [brain]);
  const [said, setSaid] = useState<Talk | null>(() => (buddy ? brain.hello({back: halfway, away: daysAway(mine, Date.now()), fresh: student && !Object.keys(mine ?? {}).length}) : null));
  const hello = useRef(said);
  const poke = () => buddy && setSaid(brain.poke());
  const view = useRef<HTMLDivElement>(null);
  const {order, pos, review, end} = pass;
  // Earned now (the lesson just finished counts once it is saved): shown at the end, and kept as shown.
  useEffect(() => {
    if (!end || !buddy || !student || !mem) return;
    const fresh = newWears(progressOf(mine, mem), mem).map((w) => w.id);
    if (!fresh.length) return;
    setWon((was) => [...was, ...fresh.filter((w) => !was.includes(w))]);
    rememberer(uid)(Object.fromEntries(fresh.map((w) => [`got/${w}`, true])));
  }, [end, mine, mem]);
  const j = order[pos];
  const total = asks(order.map((k) => steps[k]));

  const toTop = () =>
    requestAnimationFrame(() => {
      window.scrollTo({top: 0});
      view.current?.focus({preventScroll: true});
    });
  const go = (ok: boolean | null) => {
    const first = pass.first + (ok ? 1 : 0);
    const miss = ok === false ? [...pass.miss, j] : pass.miss;
    const k = pos + 1;
    const finished = k >= order.length;
    if (uid && !review) void saveDone(uid, info.id, prev, k, first, miss, finished).catch(() => {});
    setPass({...pass, pos: finished ? pos : k, first, miss, end: finished});
    setStreak((n) => (ok ? n + 1 : ok === false ? 0 : n));
    setResumed(false);
    setSaid(finished && buddy ? brain.end(endKind(review, total, first)) : null);
    setFact(finished && buddy && !review && total > 0 && (first === total || brain.group === 'high') ? brain.fact() : null);
    if (finished && !review && total > 0 && first === total) celebrate(['#2dd4bf', '#60a5fa', '#fbbf24', '#f472b6']);
    toTop();
  };
  const restart = () => {
    brain.went();
    setPass({order: every, pos: 0, first: 0, miss: [], review: false, end: false});
    setStreak(0);
    setResumed(false);
    setSaid(null);
    toTop();
  };
  const redo = () => {
    brain.went();
    setPass({order: [...pass.miss], pos: 0, first: 0, miss: [], review: true, end: false});
    setStreak(0);
    setSaid(null);
    toTop();
  };
  // The reading step a question builds on, to look at again.
  const ruleOf = (k: number) => {
    for (let i = k - 1; i >= 0; i--) if (steps[i].kind === 'read') return steps[i];
  };
  const done = end ? order.length : pos;
  const rule = end || steps[j].kind === 'read' ? undefined : ruleOf(j);

  return (
    // As tall as the screen (the site's header is left out on a phone), so the step's button sits at its foot.
    <div
      className="relative mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-2xl flex-col supports-[min-height:100dvh]:min-h-[calc(100dvh-2.5rem)] lg:min-h-[calc(100vh-6rem-1px)] lg:supports-[min-height:100dvh]:min-h-[calc(100dvh-6rem-1px)]"
      data-lesson={info.id}
    >
      <div className="space-y-1 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/lessons" aria-label="Хичээлээс гарах" className="hit -ml-1 shrink-0 rounded-full p-1 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200" data-leave>
            <X size={22} />
          </Link>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Явц" aria-valuemin={0} aria-valuemax={order.length} aria-valuenow={done}>
            <div className="bar h-full rounded-full bg-teal-400" style={{transform: `translateX(${Math.round((done / order.length) * 100) - 100}%)`}} />
          </div>
          <span className="shrink-0 text-sm tabular-nums text-neutral-400">
            {Math.min(done + (end ? 0 : 1), order.length)}/{order.length}
          </span>
        </div>
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
          <h1 className="min-w-0 flex-1 pt-1.5 text-sm font-medium text-neutral-400 [overflow-wrap:anywhere]">
            {info.title}
            {review && ' · алдсанаа давтаж байна'}
          </h1>
          {rule && <Hint key={`${review}-${pos}`} rule={rule} />}
        </div>
        {admin && <p className="text-sm text-amber-300">Багшаар үзэж байна: явц хадгалагдахгүй.</p>}
        {resumed && (
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-neutral-400">
            Өмнө зогссон газраасаа үргэлжилж байна.
            <button type="button" onClick={restart} className="hit font-medium text-blue-300 underline" data-restart>
              Эхнээс нь
            </button>
          </p>
        )}
      </div>
      <div ref={view} tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {end ? (
          <End info={info} steps={steps} pass={pass} total={total} next={next} said={buddy ? said : null} wear={wear} fact={fact} won={won} onWear={student ? (w) => rememberer(uid)({wear: w}) : undefined} onPoke={poke} onGo={() => brain.went()} onRedo={redo} onRestart={restart} />
        ) : (
          <StepView key={`${review}-${pos}`} s={steps[j]} last={pos === order.length - 1} streak={streak} buddy={mode} brain={brain} wear={wear} greet={said && said === hello.current ? said : null} hint={!!rule} onTalk={setSaid} onDone={go} />
        )}
      </div>
      {mode === 'side' && !end && (
        // Beside the lesson, in the room left of it (the column is 42rem; from 64rem wide there are 11rem each side).
        // After the lesson in the page's order, so the keyboard reaches the lesson first. The bubble is for the eyes:
        // the answer's note says the same at the foot, and a poke's answer is read out here.
        <div className="pointer-events-none absolute right-full top-14 mr-6 flex w-36 flex-col items-center gap-3 xl:mr-10 xl:w-48" data-buddy-side>
          <PokeBuddy mood={said?.mood ?? (brain.sulking ? 'sulk' : 'idle')} size={104} play={said?.n} wear={wear} onPoke={poke} />
          <div aria-hidden="true">{said?.text && <Bubble key={said.n}>{said.text}</Bubble>}</div>
          <p className="sr-only" aria-live="polite">
            {said?.kind?.startsWith('poke') ? (said.act ?? said.text) : ''}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * said: what Бодоо says at the end (null: Бодоо is off); fact: something it tells besides; won: wears just earned, and
 * onWear to put one on (a student); onGo: the student goes on from here.
 */
function End({info, steps, pass, total, next, said, wear, fact, won, onWear, onPoke, onGo, onRedo, onRestart}: {info: LessonInfo; steps: Step[]; pass: Pass; total: number; next?: LessonInfo; said: Talk | null; wear: Wear | null; fact: string | null; won: Wear[]; onWear?: (w: Wear) => void; onPoke: () => void; onGo: () => void; onRedo: () => void; onRestart: () => void}) {
  const {first, miss, review, order} = pass;
  const all = total > 0 && first === total;
  const main = 'press inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold';
  const lead = `${main} bg-teal-500 text-black hover:bg-teal-400`;
  const other = `${main} bg-neutral-800 hover:bg-neutral-700`;
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center animate-[rise-in_.3s_var(--ease-out)]" data-lesson-end>
      {said ? (
        <div className="flex flex-col items-center gap-3" data-buddy-end>
          <PokeBuddy mood={said.mood} size={112} play={said.n} wear={wear} onPoke={onPoke} />
          <div aria-live="polite">
            <Bubble className="max-w-xs text-base">
              <Words t={said} />
            </Bubble>
          </div>
          {fact && (
            <p className="max-w-sm rounded-xl border border-amber-400/30 bg-amber-500/5 px-3 py-2 text-left text-sm text-neutral-200" data-buddy-fact>
              <span className="font-semibold text-amber-300">Мэдэх үү? </span>
              {fact}
            </p>
          )}
        </div>
      ) : (
        <span className={`flex h-16 w-16 items-center justify-center rounded-full ${all ? 'bg-amber-500/15 text-amber-300' : 'bg-green-500/15 text-green-300'}`}>{all ? <Trophy size={30} /> : <Check size={30} />}</span>
      )}
      <h2 className="text-2xl font-bold">{review ? 'Давтаж дууслаа' : 'Хичээл дууслаа'}</h2>
      {total > 0 && (
        <>
          <p className="text-neutral-300" data-lesson-score>
            {all ? `${total} асуулт бүгд шууд зөв!` : `${total} асуултаас ${first} нь шууд зөв.`}
          </p>
          {/* Each question in turn: right at once, or missed. */}
          <div aria-hidden="true" className="flex max-w-xs flex-wrap justify-center gap-1.5">
            {order
              .filter((k) => steps[k].kind !== 'read')
              .map((k) => (
                <span key={k} className={`h-2.5 w-2.5 rounded-full ${miss.includes(k) ? 'bg-amber-400' : 'bg-green-400'}`} />
              ))}
          </div>
        </>
      )}
      {said && won.length > 0 && (
        <section className="w-full max-w-sm space-y-2 rounded-2xl border border-teal-400/30 bg-neutral-900 p-3 text-left animate-[rise-in_.3s_var(--ease-out)]" data-buddy-won>
          <h3 className="font-semibold text-teal-300">Бодоод шинэ чимэглэл</h3>
          {won.map((w) => {
            const d = WEARS.find((x) => x.id === w)!;
            return (
              <div key={w} className="flex items-center gap-3">
                <Buddy mood="happy" size={52} wear={w} still />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block text-xs text-neutral-400">
                    {d.goal} {d.need}
                  </span>
                </span>
                {onWear &&
                  (wear === w ? (
                    <span className="text-sm text-green-300">Зүүсэн</span>
                  ) : (
                    <button type="button" onClick={() => onWear(w)} className="hit press shrink-0 rounded-lg bg-teal-500 px-3 py-2 text-sm font-semibold text-black hover:bg-teal-400" data-wear-on={w}>
                      Зүүлгэх
                    </button>
                  ))}
              </div>
            );
          })}
        </section>
      )}
      <div className="flex w-full max-w-sm flex-col gap-2 pt-2">
        {miss.length > 0 && (
          <button type="button" onClick={onRedo} className={lead} data-lesson-redo>
            <RotateCcw size={18} /> Алдсан {miss.length} асуултаа дахин хийх
          </button>
        )}
        {next && (
          <Link href={`/lessons/${next.id}`} onClick={onGo} className={miss.length ? other : lead} data-lesson-next>
            Дараагийн хичээл <ArrowRight size={18} />
          </Link>
        )}
        {info.topic && (
          <Link href={`/topics/${info.topic}`} onClick={onGo} className={other}>
            Сэдвийн бодлого бодох
          </Link>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
        <button type="button" onClick={onRestart} className="hit font-medium text-blue-300 hover:underline" data-lesson-again>
          Эхнээс нь үзэх
        </button>
        <Link href="/lessons" className="hit font-medium text-blue-300 hover:underline">
          Хичээлүүд рүү
        </Link>
      </div>
    </section>
  );
}

/** A figure, small enough that what is asked and the answers fit with it on a phone's screen. */
const FIG = {read: 'max-w-[min(100%,32vh)]', ask: 'max-w-[min(100%,30vh)]', slide: 'max-w-[min(100%,27vh)]'};
function Fig({shape, ghost, label, size}: {shape: Shape; ghost?: Shape; label: string; size: keyof typeof FIG}) {
  return (
    <div className={`mx-auto w-full ${FIG[size]}`}>
      <LessonGraph shape={shape} ghost={ghost} label={label} />
    </div>
  );
}

/** «Сануулга»: the reading step the question builds on, opened on the spot. */
function Hint({rule}: {rule: Step}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="hit inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-300 hover:bg-amber-500/20" data-hint>
        <Lightbulb size={15} /> {open ? 'Хаах' : 'Сануулга'}
      </button>
      {open && (
        <div className="basis-full space-y-3 rounded-xl border border-amber-400/30 bg-amber-500/5 p-3 animate-[q-in_.18s_var(--ease-out)]" data-hint-text>
          {rule.text && <Rich text={rule.text} className="text-neutral-200" />}
          {rule.fig && (
            <div className="mx-auto max-w-[180px]">
              <LessonGraph shape={rule.fig} label={`График: ${spoken(formula(rule.fig))}`} />
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** The foot of a step: what came of the answer, and the one button to press. Stays at the screen's foot (and takes no
 * room while it has nothing to show). */
function Foot({bare, children, at}: {bare?: boolean; children: ReactNode; at: Ref<HTMLDivElement>}) {
  // On a phone the foot reaches the screen's bottom edge (over main's padding); on a computer it is a card.
  return <div ref={at} className={bare ? 'mt-auto' : 'sticky bottom-0 z-10 -mx-4 -mb-6 mt-auto border-t border-neutral-800 bg-page px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:bottom-4 sm:mx-0 sm:mb-0 sm:rounded-2xl sm:border sm:px-5 sm:pb-3'} data-foot>{children}</div>;
}

/** Бодоо's words; when it did something instead («…»), that is what is read out. */
const Words = ({t}: {t: Talk}) =>
  t.act ? (
    <>
      <span aria-hidden="true">{t.text}</span>
      <span className="sr-only">{t.act}</span>
    </>
  ) : (
    <>{t.text}</>
  );

/** A long why scrolls inside the foot, so the button under it stays in sight. */
function Said({children}: {children: ReactNode}) {
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  useKatex(); // measured again when the formulas arrive
  useLayoutEffect(() => {
    const e = box.current;
    if (e) setOver(e.scrollHeight > e.clientHeight + 1);
  });
  return (
    <div ref={box} tabIndex={over ? 0 : undefined} className="mb-3 max-h-[40vh] overflow-y-auto overscroll-contain">
      {children}
    </div>
  );
}

type State = 'ask' | 'wrong' | 'right' | 'shown';

/**
 * buddy: where Бодоо speaks (in the note here, beside the lesson, or not at all); brain: what it says; greet: its hello,
 * shown at this step's foot on a phone; hint: a «Сануулга» is there to open.
 */
function StepView({s, last, streak, buddy, brain, wear, greet, hint, onTalk, onDone}: {s: Step; last: boolean; streak: number; buddy: 'side' | 'inline' | null; brain: Brain; wear: Wear | null; greet: Talk | null; hint: boolean; onTalk: (t: Talk) => void; onDone: (firstTry: boolean | null) => void}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [shape, setShape] = useState<Shape | undefined>(s.start);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<State>('ask');
  const [why, setWhy] = useState('');
  const [need, setNeed] = useState(false);
  const [words, setWords] = useState<Talk | null>(greet);
  const next = useRef<HTMLButtonElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const settled = state === 'right' || state === 'shown';
  useEffect(() => {
    if (settled) next.current?.focus({preventScroll: true});
  }, [settled]);
  // Once answered, the answers (and a choice's why under it) are brought up above the foot, out from under it.
  useEffect(() => {
    if (state === 'ask') return;
    const id = requestAnimationFrame(() => {
      const a = answer.current?.getBoundingClientRect();
      const f = foot.current?.getBoundingClientRect();
      if (!a || !f) return;
      const over = a.bottom + 12 - Math.min(f.top, innerHeight);
      if (over > 0) window.scrollBy({top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
    return () => cancelAnimationFrame(id);
  }, [state, tries]);
  const say = (t: Talk) => {
    setWords(t);
    onTalk(t);
  };
  // A question came up (Бодоо times how soon a wrong answer comes, to tell a guess).
  useEffect(() => {
    if (buddy && s.kind !== 'read') brain.step();
  }, []);
  // Long on a question with no answer: beside the lesson, Бодоо points at «Сануулга» (or says to take it easy), sooner
  // for a student who finds lessons hard.
  useEffect(() => {
    if (buddy !== 'side' || state !== 'ask' || s.kind === 'read') return;
    const t = setTimeout(() => say(brain.stuck(hint)), NUDGE[brain.group]);
    return () => clearTimeout(t);
  }, [state, tries]);
  const inline = buddy === 'inline' && words ? words : null;
  // Poked in the note: it answers after the note's «Зөв» or «Яг биш», which stays.
  const poke = () => {
    const t = brain.poke();
    const head = state === 'right' || state === 'wrong' ? words?.text.match(/^(Зөв[!.]|Яг биш\.)/)?.[0] : undefined;
    say(head ? {...t, text: `${head} ${t.text}`} : t);
  };
  // Before the first answer on a phone: Бодоо's hello (or a poke's answer) at the foot.
  const greeting =
    inline && state === 'ask' ? (
      <p className="flex items-center gap-2 font-medium text-neutral-200" data-buddy-hello>
        <PokeBuddy mood={inline.mood} size={44} play={inline.n} wear={wear} onPoke={poke} />
        <span className="min-w-0">
          <Words t={inline} />
        </span>
      </p>
    ) : null;

  const nextButton = (onClick: () => void) => (
    <button ref={next} type="button" onClick={onClick} className="press w-full rounded-xl bg-teal-500 px-4 py-3 text-lg font-semibold text-black hover:bg-teal-400" data-next>
      {last ? 'Дуусгах' : 'Үргэлжлүүлэх'}
    </button>
  );

  if (s.kind === 'read')
    return (
      <div className="flex flex-1 flex-col" data-step="read">
        <section className="space-y-3 rounded-2xl border border-teal-500/25 bg-teal-500/5 p-4 animate-[q-in_.18s_var(--ease-out)] sm:space-y-4 sm:p-5">
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-300">
            <Lightbulb size={16} /> Гол санаа
          </p>
          {s.text && <Rich text={s.text} className="text-lg" />}
          {s.fig && <Fig size="read" shape={s.fig} label={`График: ${spoken(formula(s.fig))}`} />}
        </section>
        <Foot at={null}>
          {greeting && <Said>{greeting}</Said>}
          {nextButton(() => onDone(null))}
        </Foot>
      </div>
    );

  const empty = s.kind === 'number' ? !typed.trim() : false;
  const judge = (ok: boolean, note: string) => {
    setTries((n) => n + 1);
    setWhy(note);
    setState(ok ? 'right' : 'wrong');
    if (buddy) say(brain.answer(ok, tries, streak, hint));
    if (ok) sfx.right();
    else sfx.wrong();
  };
  // A choice is answered by tapping it.
  const choose = (k: number) => {
    if (settled || tried.includes(k)) return;
    const c = s.choices![k];
    setPicked(k);
    if (!c.ok) setTried((t) => [...t, k]);
    judge(!!c.ok, c.why ?? '');
  };
  const check = (e?: FormEvent) => {
    e?.preventDefault();
    if (settled || s.kind === 'choice') return;
    if (empty) {
      setNeed(true);
      return;
    }
    if (s.kind === 'number') judge(isRight(typed, s.answer ?? ''), '');
    else if (shape && s.goal) {
      const ok = sameShape(shape, s.goal);
      const off = offParts(shape, s.goal, s.vary ?? '');
      judge(ok, !ok && off.length ? `${off.join(', ')} таарахгүй байна.` : '');
    }
  };
  const changed = () => {
    if (state === 'wrong') setState('ask');
    setNeed(false);
  };
  const show = () => {
    setState('shown');
    if (buddy) say(brain.show());
    if (s.kind === 'choice') setPicked(s.choices!.findIndex((c) => c.ok));
    if (s.kind === 'slide' && s.goal) setShape(s.goal);
  };
  const again = s.kind === 'choice' ? 'Өөр хариулт сонгоод үз.' : s.kind === 'number' ? 'Дахиад нэг бодоод үз.' : 'Графикаа дахиад тааруулаад үз.';
  // A wrong try: why, and the answer for the asking. A choice's shows under the choice tapped; the rest at the foot.
  const wrongNote = (
    <div className={`space-y-1.5 animate-[q-in_.18s_var(--ease-out)] ${s.kind === 'choice' ? 'rounded-xl bg-red-500/10 px-4 py-3' : ''}`} data-feedback="wrong">
      {inline ? (
        <p className="flex items-center gap-2 text-lg font-bold text-red-300">
          <PokeBuddy mood={inline.mood} size={44} play={inline.n} wear={wear} onPoke={poke} />{' '}
          <span className="min-w-0">
            <Words t={inline} />
          </span>
        </p>
      ) : (
        <p className="flex items-center gap-1.5 text-lg font-bold text-red-300">
          <X size={20} /> Яг биш.
        </p>
      )}
      {why ? <Rich text={why} className="text-neutral-200" /> : <p className="text-neutral-300">{again}</p>}
      <button type="button" onClick={show} className="hit text-sm font-medium text-blue-300 underline" data-show>
        Хариуг харах
      </button>
    </div>
  );

  const said =
    state === 'right' ? (
      <div className="space-y-1.5 animate-[q-in_.18s_var(--ease-out)]" data-feedback="right">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-bold text-green-300">
          {inline ? (
            // On a phone the run of right answers goes into Бодоо's line, to keep the note one line high.
            <span className="inline-flex min-w-0 items-center gap-2">
              <PokeBuddy mood={inline.mood} size={44} play={inline.n} wear={wear} onPoke={poke} />
              {inline.kind === 'streak' ? (
                <span className="min-w-0">
                  Зөв!{' '}
                  <span className="whitespace-nowrap text-amber-300" data-streak>
                    <Flame size={16} className="-mt-1 inline" /> {streak + 1} дараалан
                  </span>
                </span>
              ) : (
                <span className="min-w-0">
                  <Words t={inline} />
                </span>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Check size={20} /> {tries === 1 ? 'Зөв!' : 'Зөв.'}
            </span>
          )}
          {!inline && tries === 1 && streak + 1 >= 3 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-sm font-semibold text-amber-300" data-streak>
              <Flame size={14} /> {streak + 1} дараалан
            </span>
          )}
        </p>
        {s.why && <Rich text={s.why} className="text-neutral-200" />}
      </div>
    ) : state === 'wrong' && s.kind !== 'choice' ? (
      wrongNote
    ) : state === 'shown' ? (
      <div className="space-y-1.5 animate-[q-in_.18s_var(--ease-out)]" data-feedback="shown">
        <p className="flex items-center gap-2 font-semibold text-neutral-200">
          {inline && <PokeBuddy mood={inline.mood} size={44} play={inline.n} wear={wear} onPoke={poke} />}
          <span className="min-w-0">
            Зөв хариулт: {s.kind === 'choice' ? <MathText text={s.choices!.find((c) => c.ok)?.t ?? ''} /> : s.kind === 'number' ? <MathText text={s.answer ?? ''} /> : s.goal ? <MathText text={formula(s.goal)} /> : null}
          </span>
        </p>
        {s.why && <Rich text={s.why} className="text-neutral-200" />}
      </div>
    ) : null;

  // A choice has no button until it is answered right; a number or a graph has «Шалгах».
  const button = settled ? (
    nextButton(() => onDone(state === 'right' && tries === 1))
  ) : s.kind === 'choice' ? null : (
    <>
      <button type="submit" aria-disabled={empty || undefined} className={`press w-full rounded-xl px-4 py-3 text-lg font-semibold ${empty ? 'bg-neutral-800 text-neutral-400' : 'bg-teal-500 text-black hover:bg-teal-400'}`} data-check>
        Шалгах
      </button>
      {need && empty && (
        <p role="status" className="pt-2 text-center text-sm text-amber-300">
          Эхлээд хариултаа бичээрэй.
        </p>
      )}
    </>
  );

  return (
    <form onSubmit={check} className="flex flex-1 flex-col" data-step={s.kind}>
      <div className="space-y-3 animate-[q-in_.18s_var(--ease-out)] sm:space-y-4">
        {s.text && <Rich text={s.text} className="text-neutral-300" />}
        {s.ask && <Rich text={s.ask} className="text-lg font-semibold" />}
        {s.fig && s.kind !== 'slide' && <Fig size="ask" shape={s.fig} label={`График: ${spoken(formula(s.fig))}`} />}

        {s.kind === 'choice' && (
          <div ref={answer} role="group" aria-label="Сонголтууд" className="space-y-2">
            {s.choices!.map((c, k) => {
              const good = settled && c.ok;
              const bad = tried.includes(k);
              const now = bad && picked === k && state === 'wrong';
              return (
                <Fragment key={k}>
                  <button
                    type="button"
                    onClick={() => choose(k)}
                    aria-disabled={(!good && (settled || bad)) || undefined}
                    aria-label={`${spoken(c.t)}${good ? ', зөв' : bad ? ', буруу' : ''}`}
                    className={`press flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-lg ${
                      good ? 'border-green-400 bg-green-500/15' : now ? 'border-red-400 bg-red-500/10' : bad ? 'border-red-400/40 text-neutral-400' : settled ? 'border-neutral-800 text-neutral-500' : 'border-neutral-700 hover:border-teal-400 hover:bg-teal-500/5'
                    }`}
                    data-choice={k}
                  >
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <MathText text={c.t} />
                    </span>
                    {good ? <Check size={20} className="shrink-0 text-green-300" aria-hidden="true" /> : bad ? <X size={20} className="shrink-0 text-red-300" aria-hidden="true" /> : null}
                  </button>
                  {now && wrongNote}
                </Fragment>
              );
            })}
          </div>
        )}

        {s.kind === 'number' && (
          <div ref={answer} className="space-y-1.5">
            <input
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                changed();
              }}
              readOnly={settled}
              inputMode="text"
              autoComplete="off"
              enterKeyHint="done"
              aria-label="Хариулт"
              placeholder="Хариулт"
              className={`w-full rounded-xl border-2 bg-neutral-950 px-4 py-3 text-xl outline-none focus:border-teal-400 ${state === 'right' ? 'border-green-400' : state === 'wrong' ? 'border-red-400' : 'border-neutral-700'}`}
              data-answer
            />
            <p className="text-xs text-neutral-400">Бутархайг 3/4, аравтыг 2,5 гэж бичнэ.</p>
          </div>
        )}

        {s.kind === 'slide' && shape && s.goal && (
          <div ref={answer} className="space-y-2">
            <p className="text-center text-lg" aria-live="polite" data-formula>
              <MathText text={formula(shape)} />
            </p>
            <Fig size="slide" shape={shape} ghost={s.goal} label={`Таны график: ${spoken(formula(shape))}. Зорилго нь тасархай шугам.`} />
            <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-5 rounded-full bg-blue-400" /> Таны график
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 border-t-2 border-dashed border-amber-400" /> Зорилго
              </span>
            </p>
            {(['a', 'h', 'k'] as const)
              .filter((p) => (s.vary ?? '').includes(p) && PARTS[shape.kind][p])
              .map((p) => {
                const r = PARTS[shape.kind][p]!;
                return (
                  <label key={p} className="block">
                    <span className="flex justify-between text-sm text-neutral-300">
                      <span>{r.name}</span>
                      <span className="tabular-nums">{String(shape[p]).replace('.', ',')}</span>
                    </span>
                    <input
                      type="range"
                      min={r.min}
                      max={r.max}
                      step={r.step}
                      value={shape[p]}
                      disabled={settled}
                      onChange={(e) => {
                        let v = +e.target.value;
                        // A parabola or |x| can't be flat: past 0 it turns over.
                        if (p === 'a' && v === 0 && shape.kind !== 'line') v = shape.a > 0 ? -r.step : r.step;
                        setShape({...shape, [p]: v});
                        changed();
                      }}
                      className="h-11 w-full accent-teal-400"
                      data-slider={p}
                    />
                  </label>
                );
              })}
          </div>
        )}
      </div>

      <Foot at={foot} bare={!said && !button && !greeting}>
        <div aria-live="polite">
          {said ? <Said>{said}</Said> : greeting && <Said>{greeting}</Said>}
          {state === 'wrong' && s.kind === 'choice' && <p className="sr-only">Яг биш. {spoken(why || again)}</p>}
        </div>
        {button}
      </Foot>
    </form>
  );
}
