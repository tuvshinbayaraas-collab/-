// «Алхамт хичээл» (/lessons): the published lessons, and one lesson at a time (/lessons/{id}). Each step is a question
// first: the student answers, sees at once whether it's right and why (a wrong choice says why it's wrong), tries
// again, and goes on. Where they are is kept, so a lesson left halfway goes on from there. The teacher sees every
// lesson here too (unpublished ones marked) and goes through it without anything being kept.
import {ArrowLeft, Check, ChevronRight, Footprints, RotateCcw, X} from 'lucide-react';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import LessonGraph, {spoken} from '../components/LessonGraph';
import Loading from '../components/Loading';
import MathText from '../components/MathText';
import {celebrate} from '../components/Perfect';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {Rich} from '../components/TopicParts';
import {formula, isRight, offParts, PARTS, saveDone, sameShape, stepReady, useLessonList, useLessonSteps, useMyLessons, usePublishedLessons, type Done, type LessonInfo, type Shape, type Step} from '../lib/lessons';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {sfx} from '../lib/sfx';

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

function List({uid, admin}: {uid: string | null; admin: boolean}) {
  const all = useLessonList(admin);
  const open = usePublishedLessons(!admin);
  const lessons = admin ? all : open;
  const mine = useMyLessons(uid);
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
      {!lessons || (uid && !mine) ? (
        <Loading small />
      ) : lessons.length === 0 ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">{admin ? 'Хичээл алга. Багшийн самбарын «Хичээл» хэсэгт нэмнэ.' : 'Одоохондоо хичээл алга.'}</p>
      ) : (
        <ul className="space-y-2">
          {lessons.map((l) => {
            const d = mine?.[l.id];
            const going = d && !d.done && d.step > 0 && d.step < l.n;
            return (
              <li key={l.id}>
                <Link href={`/lessons/${l.id}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-lesson-card={l.id}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${d?.done ? 'bg-green-500/15 text-green-300' : 'bg-teal-500/15 text-teal-300'}`}>{d?.done ? <Check size={20} /> : <Footprints size={20} />}</span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{l.title}</span>
                    {l.note && <span className="block text-sm text-neutral-400 [overflow-wrap:anywhere]">{l.note}</span>}
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-400">
                      <span>{l.n} алхам</span>
                      {d?.done ? <span className="text-green-300">Дууссан</span> : going ? <span className="text-teal-300">{d.step}/{l.n} алхам хийсэн</span> : null}
                      {admin && !l.published && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-neutral-300">Нийтлээгүй</span>}
                    </span>
                    {going && (
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
                        <span className="bar block h-full rounded-full bg-teal-400" style={{transform: `translateX(${Math.round((d.step / l.n) * 100) - 100}%)`}} />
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
  if (!list || !steps || (uid && !mine)) return <Loading />;
  const info = list.find((l) => l.id === id);
  if (!info || steps.length === 0)
    return (
      <CenterNote title="Хичээл олдсонгүй">
        <Link href="/lessons" className="text-blue-400 hover:underline">
          Хичээлүүд рүү буцах
        </Link>
      </CenterNote>
    );
  return <Run key={id} info={info} steps={steps} prev={mine?.[id]} uid={uid} admin={admin} />;
}

function Run({info, steps, prev, uid, admin}: {info: LessonInfo; steps: Step[]; prev: Done | undefined; uid: string | null; admin: boolean}) {
  // Left halfway the first time through: on from there, with what was got right so far.
  const halfway = !!prev && !prev.done && prev.step > 0 && prev.step < steps.length;
  const [i, setI] = useState(halfway ? prev!.step : 0);
  const [first, setFirst] = useState(halfway ? prev!.first : 0);
  const [miss, setMiss] = useState<number[]>(halfway ? prev!.miss.filter((m) => m < steps.length) : []);
  const [end, setEnd] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const total = asks(steps);

  const go = (ok: boolean | null) => {
    const f = first + (ok ? 1 : 0);
    const m = ok === false ? [...miss, i] : miss;
    setFirst(f);
    setMiss(m);
    const k = i + 1;
    const finished = k >= steps.length;
    if (uid) void saveDone(uid, info.id, prev, k, f, m, finished).catch(() => {});
    if (finished) {
      setEnd(true);
      if (total > 0 && f === total) celebrate(['#2dd4bf', '#60a5fa', '#fbbf24', '#f472b6']);
    } else setI(k);
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({block: 'start', behavior: 'smooth'});
      top.current?.focus({preventScroll: true});
    });
  };
  const again = () => {
    setI(0);
    setFirst(0);
    setMiss([]);
    setEnd(false);
  };
  const done = end ? steps.length : i;

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4 sm:py-6" data-lesson={info.id}>
      <div ref={top} tabIndex={-1} className="scroll-mt-20 space-y-3 outline-none">
        <Link href="/lessons" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
          <ArrowLeft size={16} /> Хичээлүүд
        </Link>
        <h1 className="text-xl font-bold [overflow-wrap:anywhere] sm:text-2xl">{info.title}</h1>
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Явц" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
            <div className="bar h-full rounded-full bg-teal-400" style={{transform: `translateX(${Math.round((done / steps.length) * 100) - 100}%)`}} />
          </div>
          <span className="shrink-0 text-sm tabular-nums text-neutral-400">
            {Math.min(done + (end ? 0 : 1), steps.length)}/{steps.length}
          </span>
        </div>
        {admin && <p className="text-sm text-amber-300">Багшаар үзэж байна: явц хадгалагдахгүй.</p>}
      </div>
      {end ? (
        <section className="space-y-4 rounded-2xl bg-neutral-900 p-5 text-center animate-[q-in_.25s_var(--ease-out)]" data-lesson-end>
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-500/15 text-green-300">
            <Check size={28} />
          </span>
          <h2 className="text-xl font-bold">Хичээл дууслаа</h2>
          {total > 0 && (
            <p className="text-neutral-300" data-lesson-score>
              {first === total ? `${total} асуулт бүгдийг эхний оролдлогоор зөв хийлээ.` : `${total} асуултаас ${first}-ийг эхний оролдлогоор зөв хийлээ.`}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {info.topic && (
              <Link href={`/topics/${info.topic}`} className="press rounded-xl bg-blue-500 px-4 py-2.5 font-semibold text-black hover:bg-blue-400">
                Сэдвийн бодлого бодох
              </Link>
            )}
            <button type="button" onClick={again} className="press inline-flex items-center gap-1.5 rounded-xl bg-neutral-800 px-4 py-2.5 font-medium hover:bg-neutral-700">
              <RotateCcw size={16} /> Дахин үзэх
            </button>
            <Link href="/lessons" className="press rounded-xl bg-neutral-800 px-4 py-2.5 font-medium hover:bg-neutral-700">
              Хичээлүүд рүү
            </Link>
          </div>
        </section>
      ) : (
        <StepView key={i} s={steps[i]} last={i === steps.length - 1} onDone={go} />
      )}
    </div>
  );
}

type State = 'ask' | 'wrong' | 'right' | 'shown';

function StepView({s, last, onDone}: {s: Step; last: boolean; onDone: (firstTry: boolean | null) => void}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [shape, setShape] = useState<Shape | undefined>(s.start);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<State>('ask');
  const [why, setWhy] = useState('');
  const [need, setNeed] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const settled = state === 'right' || state === 'shown';
  useEffect(() => {
    if (settled) next.current?.focus({preventScroll: true});
  }, [settled]);

  const nextLabel = last ? 'Дуусгах' : 'Үргэлжлүүлэх';
  if (s.kind === 'read')
    return (
      <section className="space-y-4 rounded-2xl bg-neutral-900 p-4 animate-[q-in_.18s_var(--ease-out)] sm:p-5" data-step="read">
        {s.text && <Rich text={s.text} />}
        {s.fig && <LessonGraph shape={s.fig} label={`График: ${spoken(formula(s.fig))}`} />}
        <button ref={next} type="button" onClick={() => onDone(null)} className="press w-full rounded-xl bg-teal-500 px-4 py-3 font-semibold text-black hover:bg-teal-400" data-next>
          {nextLabel}
        </button>
      </section>
    );

  const empty = s.kind === 'choice' ? picked === null : s.kind === 'number' ? !typed.trim() : false;
  const reset = () => {
    if (state === 'wrong') setState('ask');
    setNeed(false);
  };
  const check = (e?: FormEvent) => {
    e?.preventDefault();
    if (settled) return;
    if (empty) {
      setNeed(true);
      return;
    }
    let ok = false;
    let note = '';
    if (s.kind === 'choice') {
      const c = s.choices![picked!];
      ok = !!c.ok;
      note = c.why ?? '';
      if (!ok) setTried((t) => (t.includes(picked!) ? t : [...t, picked!]));
    } else if (s.kind === 'number') ok = isRight(typed, s.answer ?? '');
    else if (shape && s.goal) {
      ok = sameShape(shape, s.goal);
      const off = offParts(shape, s.goal, s.vary ?? '');
      if (!ok && off.length) note = `${off.join(', ')} таарахгүй байна.`;
    }
    setTries((n) => n + 1);
    setWhy(note);
    setState(ok ? 'right' : 'wrong');
    if (ok) sfx.right();
    else sfx.wrong();
  };
  const show = () => {
    setState('shown');
    if (s.kind === 'choice') setPicked(s.choices!.findIndex((c) => c.ok));
    if (s.kind === 'slide' && s.goal) setShape(s.goal);
  };

  return (
    <form onSubmit={check} className="space-y-4 rounded-2xl bg-neutral-900 p-4 animate-[q-in_.18s_var(--ease-out)] sm:p-5" data-step={s.kind}>
      {s.text && <Rich text={s.text} className="text-neutral-200" />}
      {s.fig && <LessonGraph shape={s.fig} label={`График: ${spoken(formula(s.fig))}`} />}
      {s.ask && <Rich text={s.ask} className="font-semibold" />}

      {s.kind === 'choice' && (
        <div role="radiogroup" aria-label="Сонголтууд" className="space-y-2">
          {s.choices!.map((c, k) => {
            const on = picked === k;
            const good = settled && c.ok;
            const bad = tried.includes(k) && !c.ok;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${spoken(c.t)}${good ? ', зөв' : bad ? ', буруу' : ''}`}
                onClick={() => {
                  if (settled) return;
                  setPicked(k);
                  reset();
                }}
                className={`press flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left ${
                  good ? 'border-green-400 bg-green-500/15' : on && state === 'wrong' ? 'border-red-400 bg-red-500/10' : on ? 'border-teal-400 bg-teal-500/10' : bad ? 'border-red-400/40' : 'border-neutral-700 hover:border-neutral-500'
                }`}
                data-choice={k}
              >
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <MathText text={c.t} />
                </span>
                {good ? <Check size={18} className="shrink-0 text-green-300" aria-label="Зөв" /> : bad ? <X size={18} className="shrink-0 text-red-300" aria-label="Буруу" /> : null}
              </button>
            );
          })}
        </div>
      )}

      {s.kind === 'number' && (
        <div className="space-y-1">
          <input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              reset();
            }}
            readOnly={settled}
            inputMode="text"
            autoComplete="off"
            enterKeyHint="done"
            aria-label="Хариулт"
            placeholder="Хариулт"
            className={`w-full rounded-xl border-2 bg-neutral-950 px-4 py-3 text-lg outline-none focus:border-teal-400 ${state === 'right' ? 'border-green-400' : state === 'wrong' ? 'border-red-400' : 'border-neutral-700'}`}
            data-answer
          />
          <p className="text-xs text-neutral-400">Бутархайг 3/4, аравтыг 2,5 гэж бичнэ.</p>
        </div>
      )}

      {s.kind === 'slide' && shape && s.goal && (
        <div className="space-y-3">
          <LessonGraph shape={shape} ghost={s.goal} label={`Таны график: ${spoken(formula(shape))}. Зорилго нь тасархай шугам.`} />
          <p className="text-center text-lg" aria-live="polite" data-formula>
            <MathText text={formula(shape)} />
          </p>
          {(['a', 'h', 'k'] as const)
            .filter((p) => (s.vary ?? '').includes(p) && PARTS[shape.kind][p])
            .map((p) => {
              const r = PARTS[shape.kind][p]!;
              return (
                <label key={p} className="block space-y-1">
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
                      reset();
                    }}
                    className="h-11 w-full accent-teal-400"
                    data-slider={p}
                  />
                </label>
              );
            })}
          <p className="text-xs text-neutral-400">Цэнхэр графикийг шар тасархай шугам дээр давхцуулаарай.</p>
        </div>
      )}

      <div aria-live="polite">
        {state === 'right' && (
          <div className="space-y-2 rounded-xl bg-green-500/10 p-4" data-feedback="right">
            <p className="font-semibold text-green-300">{tries === 1 ? 'Зөв!' : 'Зөв.'}</p>
            {s.why && <Rich text={s.why} className="text-neutral-200" />}
          </div>
        )}
        {state === 'wrong' && (
          <div className="space-y-2 rounded-xl bg-red-500/10 p-4" data-feedback="wrong">
            <p className="font-semibold text-red-300">Буруу байна.</p>
            {why ? <Rich text={why} className="text-neutral-200" /> : <p className="text-neutral-300">{s.kind === 'choice' ? 'Өөр хариулт сонгоод дахин шалгаарай.' : s.kind === 'number' ? 'Дахин бодоод шалгаарай.' : 'Графикаа дахин тааруулаарай.'}</p>}
            {tries >= 2 && (
              <button type="button" onClick={show} className="hit text-sm font-medium text-blue-400 underline" data-show>
                Хариуг харах
              </button>
            )}
          </div>
        )}
        {state === 'shown' && (
          <div className="space-y-2 rounded-xl bg-neutral-800/70 p-4" data-feedback="shown">
            <p className="font-semibold text-neutral-200">
              Зөв хариулт:{' '}
              {s.kind === 'choice' ? <MathText text={s.choices!.find((c) => c.ok)?.t ?? ''} /> : s.kind === 'number' ? <MathText text={s.answer ?? ''} /> : s.goal ? <MathText text={formula(s.goal)} /> : null}
            </p>
            {s.why && <Rich text={s.why} className="text-neutral-200" />}
          </div>
        )}
      </div>

      {settled ? (
        <button ref={next} type="button" onClick={() => onDone(state === 'right' && tries === 1)} className="press w-full rounded-xl bg-teal-500 px-4 py-3 font-semibold text-black hover:bg-teal-400" data-next>
          {nextLabel}
        </button>
      ) : (
        <div className="space-y-2">
          <button type="submit" aria-disabled={empty || undefined} className={`press w-full rounded-xl px-4 py-3 font-semibold ${empty ? 'bg-neutral-800 text-neutral-400' : 'bg-teal-500 text-black hover:bg-teal-400'}`} data-check>
            Шалгах
          </button>
          {need && empty && (
            <p role="status" className="text-center text-sm text-amber-300">
              {s.kind === 'choice' ? 'Эхлээд хариултаа сонгоорой.' : 'Эхлээд хариултаа бичээрэй.'}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
