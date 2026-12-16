import {ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, FileUp, Footprints, Plus, RotateCcw, Smile, Trash2, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import Buddy from '../../components/Buddy';
import LessonGraph, {spoken} from '../../components/LessonGraph';
import Loading from '../../components/Loading';
import {Rich} from '../../components/TopicParts';
import {
  addLesson,
  clearDone,
  deleteLesson,
  fitShape,
  formula,
  GRAPH_NAMES,
  importLessons,
  MAX_ANSWER,
  MAX_ASK,
  MAX_CHOICE,
  MAX_CHOICE_WHY,
  MAX_CHOICES,
  MAX_NOTE,
  MAX_STEPS,
  MAX_TEXT,
  MAX_TITLE,
  MAX_WHY,
  parseLessonFile,
  PARTS,
  publishLesson,
  saveLesson,
  stepReady,
  stepRow,
  swapLessons,
  useAllLessonDone,
  useLessonList,
  useLessonSteps,
  type Done,
  type FileLesson,
  type GraphKind,
  type LessonInfo,
  type Shape,
  type Step,
  type StepKind,
} from '../../lib/lessons';
import {GROUP_NAMES, GROUPS, idOf, KINDS as SAYS, linesOf, MOOD_NAMES, TEST_NAMES, TONE_NAMES, type Group, type Kind, type Stats} from '../../lib/buddy';
import {useBuddyStats} from '../../lib/buddyStats';
import {navigate, useLocation} from '../../lib/router';
import {useTopics, type Topic} from '../../lib/topics';
import type {AdminData} from './data';
import {field, MathArea} from './MathField';

/** A box to type or pick in, a finger high. */
const box = `${field} min-h-11`;

const go = (lid: string) => navigate(lid ? `/admin?tab=lessons&lesson=${encodeURIComponent(lid)}` : '/admin?tab=lessons');
const pill = 'flex min-h-11 items-center gap-1.5 rounded-full bg-neutral-800 px-4 py-2 text-sm font-medium hover:bg-neutral-700';
const icon = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-800 aria-disabled:opacity-40';
const KINDS: {kind: StepKind; name: string; add: string}[] = [
  {kind: 'read', name: 'Бичвэр', add: 'Бичвэр'},
  {kind: 'choice', name: 'Сонголттой асуулт', add: 'Сонголт'},
  {kind: 'number', name: 'Хариу бичих', add: 'Хариу бичих'},
  {kind: 'slide', name: 'График хөдөлгөх', add: 'График'},
];
const kindName = (k: StepKind) => KINDS.find((x) => x.kind === k)!.name;
const BASE: Shape = {kind: 'line', a: 1, h: 0, k: 0};

/** How far the picked class's students are in a lesson, and how each step went at the first try. */
function statsOf(lid: string, n: number, students: AdminData['students'], done: Record<string, Record<string, Done>> | null) {
  const rows = students.flatMap((s) => (done?.[s.uid]?.[lid] ? [{s, d: done[s.uid][lid]}] : []));
  const steps = Array.from({length: n}, (_, i) => {
    const reached = rows.filter(({d}) => d.done || d.step > i);
    return {reached: reached.length, missed: reached.filter(({d}) => d.miss.includes(i)).length};
  });
  return {rows, started: rows.length, finished: rows.filter(({d}) => d.done).length, steps};
}

/**
 * «Хичээл» in the teacher's dashboard: step lessons (pages/Lessons). The teacher writes each as small steps (a few lines
 * to read, a question with a why for each wrong choice, a graph to move) and publishes it for students.
 */
export default function LessonsTab({data}: {data: AdminData}) {
  const at = useLocation().query.get('lesson') ?? '';
  const list = useLessonList();
  const done = useAllLessonDone();
  if (!list) return <Loading small />;
  const lesson = list.find((l) => l.id === at);
  return (
    <div className="space-y-4" data-lessons-tab>
      {at && !lesson ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">
          Энэ хичээл олдсонгүй.{' '}
          <button type="button" onClick={() => go('')} className="hit text-blue-400 underline">
            Буцах
          </button>
        </p>
      ) : lesson ? (
        <Editor key={lesson.id} info={lesson} data={data} done={done} />
      ) : (
        <LessonList list={list} data={data} done={done} />
      )}
    </div>
  );
}

/** The topic a file names («Нэгж 3»): one whose title has those words (not «Нэгж 30»), open ones and originals first. */
function topicFor(words: string, topics: Topic[]) {
  if (!words) return '';
  const re = new RegExp(`${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9])`, 'i');
  const hits = topics.filter((t) => re.test(t.title)).sort((a, b) => +b.published - +a.published || +/хуулбар/.test(a.title) - +/хуулбар/.test(b.title) || a.title.length - b.title.length);
  return hits[0]?.id ?? '';
}

/** «Файлаас оруулах»: lessons from a file, shown first (how many, which are already here), then added in one write. */
function LessonImport({list}: {list: LessonInfo[]}) {
  const topics = useTopics();
  const [file, setFile] = useState<{name: string; items: FileLesson[]} | null>(null);
  const [status, setStatus] = useState<{ok: boolean; text: string} | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const have = new Set(list.map((l) => l.title.trim()));
  const fresh = file?.items.filter((l) => !have.has(l.title)) ?? [];
  const linked = fresh.map((l) => topicFor(l.topicTitle, topics ?? []));
  const read = async (f: File | undefined) => {
    if (!f) return;
    setStatus(null);
    setFile(null);
    try {
      setFile({name: f.name, items: parseLessonFile(await f.text())});
    } catch (e) {
      setStatus({ok: false, text: (e as Error).message});
    }
  };
  const add = async () => {
    if (!fresh.length || busy) return;
    setBusy(true);
    try {
      await importLessons(fresh, Object.fromEntries(linked.map((t, i) => [i, t])), Math.max(Date.now(), ...list.map((l) => l.order)));
      setStatus({ok: true, text: `${fresh.length} хичээл нэмлээ.`});
      setFile(null);
    } catch (e) {
      setStatus({ok: false, text: `Болсонгүй: ${(e as Error).message}`});
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" onClick={() => fileRef.current?.click()} className={pill} data-lesson-import>
        <FileUp size={16} /> Файлаас оруулах
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        aria-label="Хичээлийн файл"
        className="hidden"
        onChange={(e) => {
          void read(e.target.files?.[0]);
          e.target.value = '';
        }}
        data-lesson-file
      />
      {status && (
        <p className={`basis-full text-sm ${status.ok ? 'text-green-300' : 'text-red-300'}`} role="status">
          {status.text}
        </p>
      )}
      {file && (
        <div className="basis-full rounded-2xl bg-neutral-900 p-4 text-sm" data-lesson-loaded>
          <p className="[overflow-wrap:anywhere]">
            <b>{file.name}</b>: {file.items.length} хичээл, {file.items.reduce((n, l) => n + l.steps.length, 0)} алхам.
          </p>
          {fresh.length < file.items.length && <p className="mt-1 text-amber-300">Ийм нэртэй {file.items.length - fresh.length} хичээл аль хэдийн байгаа тул алгасна.</p>}
          {fresh.length > 0 && (
            <ul className="mt-2 space-y-1 text-neutral-300">
              {fresh.map((l, i) => (
                <li key={l.title} className="[overflow-wrap:anywhere]">
                  {l.title} · {l.steps.length} алхам{l.published ? ', нийтэлнэ' : ''}
                  {l.topicTitle && !linked[i] && <span className="text-neutral-500"> · «{l.topicTitle}» сэдэв олдсонгүй</span>}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {fresh.length > 0 && (
              <button type="button" onClick={() => void add()} aria-disabled={busy} className="min-h-11 rounded-full bg-blue-500 px-5 py-2 text-sm font-semibold text-black hover:bg-blue-400" data-lesson-import-go>
                {busy ? 'Нэмж байна…' : `${fresh.length} хичээл нэмэх`}
              </button>
            )}
            <button type="button" onClick={() => setFile(null)} className={pill}>
              Болих
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function LessonList({list, data, done}: {list: LessonInfo[]; data: AdminData; done: Record<string, Record<string, Done>> | null}) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const run = (p: Promise<unknown>) => p.catch((e) => setError((e as Error).message));
  const create = () => {
    if (!name?.trim()) return setName(null);
    addLesson(name).then(go, (e) => setError((e as Error).message));
  };
  return (
    <section className="space-y-3">
      <div className="rounded-2xl bg-neutral-900 p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Footprints size={18} className="text-teal-300" /> Алхамт хичээл
        </h2>
        <p className="mt-1 text-sm text-neutral-400">Хичээл бүр 8–12 жижиг алхамтай. Сурагч алхам бүрт хариулаад яагаад гэдгийг нь шууд харна. Нийтэлсэн хичээлийг сурагчид цэсний «Алхамт хичээл»-ээс үзнэ.</p>
      </div>
      {list.length > 0 && (
        <ul className="space-y-2">
          {list.map((l, i) => {
            const st = statsOf(l.id, l.n, data.students, done);
            return (
              <li key={l.id} className="flex items-center gap-1 rounded-2xl bg-neutral-900 py-1 pl-4 pr-1" data-lesson-row={l.id}>
                <button type="button" onClick={() => go(l.id)} className="min-w-0 flex-1 py-2 text-left">
                  <span className="block font-semibold [overflow-wrap:anywhere]">{l.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                    <span>{l.n} алхам</span>
                    {l.published ? (
                      <span className="flex items-center gap-1 text-green-300">
                        <Eye size={12} /> Нийтэлсэн
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <EyeOff size={12} /> Нийтлээгүй
                      </span>
                    )}
                    {st.started > 0 && (
                      <span>
                        {st.started} эхэлсэн, {st.finished} дуусгасан
                      </span>
                    )}
                  </span>
                </button>
                <button type="button" aria-label={`«${l.title}»-ийг дээш зөөх`} aria-disabled={i === 0} onClick={() => i > 0 && void run(swapLessons(l, list[i - 1]))} className={icon}>
                  <ArrowUp size={16} />
                </button>
                <button type="button" aria-label={`«${l.title}»-ийг доош зөөх`} aria-disabled={i === list.length - 1} onClick={() => i < list.length - 1 && void run(swapLessons(l, list[i + 1]))} className={icon}>
                  <ArrowDown size={16} />
                </button>
                <ChevronRight size={16} className="mr-2 shrink-0 text-neutral-500" aria-hidden />
              </li>
            );
          })}
        </ul>
      )}
      {!list.length && <p className="text-sm text-neutral-400">Одоогоор хичээл алга. Жишээ нь «Шугаман функцийн график» гэж нэмээд үзээрэй.</p>}
      {name === null ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setName('')} className={pill} data-lesson-add>
            <Plus size={16} /> Хичээл нэмэх
          </button>
          <LessonImport list={list} />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, MAX_TITLE))} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Шугаман функцийн график" aria-label="Хичээлийн нэр" className={`${box} max-w-xs text-sm`} data-lesson-name />
          <button type="button" onClick={create} className="min-h-11 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400" data-lesson-create>
            Үүсгэх
          </button>
          <button type="button" onClick={() => setName(null)} className={pill}>
            Болих
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-300">Болсонгүй: {error}</p>}
      <BuddyLearns />
    </section>
  );
}

/** How often a group's line was said, in all. */
const saidIn = (st: Stats | undefined) => Object.values(st ?? {}).reduce((n, ls) => n + Object.values(ls ?? {}).reduce((m, c) => m + c.s, 0), 0);

/**
 * What «Бодоо» has learnt from students (lib/buddy, buddyStats): for each group, each kind of moment, each line with the
 * feeling it shows, how often it was said and how often what came after went well. Read only when opened.
 */
function BuddyLearns() {
  const [open, setOpen] = useState(false);
  const [picked, setGroup] = useState<Group | null>(null);
  const all = useBuddyStats(open);
  // At first the group Бодоо has spoken with most.
  const group = picked ?? (all ? GROUPS.reduce((x, g) => (saidIn(all[g]) > saidIn(all[x]) ? g : x), 'mid') : 'mid');
  const st = all?.[group];
  const kinds = (Object.keys(SAYS) as Kind[]).flatMap((kind) => {
    const test = SAYS[kind].test;
    if (!test) return [];
    const lines = linesOf(kind, group).map((l) => ({id: idOf(l), mood: l[0], tone: l[2], text: l[1].replace('{n}', '').replace(/\{[dk]\}/g, 'N'), c: st?.[kind]?.[idOf(l)] ?? {s: 0, g: 0}}));
    if (!lines.some((l) => l.c.s)) return [];
    // Best first, by the rate with one good and one bad added (so 1 of 1 is not taken for sure).
    lines.sort((a, b) => (b.c.g + 1) / (b.c.s + 2) - (a.c.g + 1) / (a.c.s + 2) || b.c.s - a.c.s);
    return [{kind, test, lines}];
  });
  return (
    <details className="rounded-2xl bg-neutral-900" onToggle={(e) => setOpen(e.currentTarget.open)} data-buddy-learns>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 p-4">
        <Smile size={18} className="shrink-0 text-blue-300" aria-hidden />
        <h2 className="font-semibold">Бодоо юу сурч байна</h2>
      </summary>
      {open && (
      <div className="space-y-4 px-4 pb-4">
        <p className="text-sm text-neutral-400">Бодоо хэлсэн үг бүрийнхээ дараа юу болсныг сурагчдын бүлэг тус бүрээр тоолно. Тусалсан үг, сэтгэл хөдлөлөө тэр бүлэгт илүү олон хэлнэ, шинэ үгээ ч бас үе үе хэлж үзнэ. Хэн гэдгийг хадгалахгүй, зөвхөн тоо. Сэтгэл хөдлөлөө үгээр хэлэхгүй, царай, хөдөлгөөн, дараагийн хариултаараа харуулна.</p>
        {!all ? (
          <Loading small />
        ) : (
          <>
            <div role="group" aria-label="Сурагчдын бүлэг" className="flex flex-wrap gap-2">
              {GROUPS.map((g) => (
                <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium ${g === group ? 'bg-blue-500 text-black' : 'bg-neutral-800 hover:bg-neutral-700'}`} data-buddy-group={g}>
                  {GROUP_NAMES[g]} · {saidIn(all[g])}
                </button>
              ))}
            </div>
            {kinds.length === 0 ? (
              <p className="text-sm text-neutral-400">Энэ бүлгийн сурагчидтай Бодоо одоохондоо ярьж амжаагүй байна.</p>
            ) : (
              kinds.map(({kind, test, lines}) => (
                <div key={kind} className="space-y-1.5" data-buddy-kind={kind}>
                  <h3 className="text-sm font-semibold">{SAYS[kind].name}</h3>
                  <p className="text-xs text-neutral-400">Сайн гэж тооцох нь: {TEST_NAMES[test]}</p>
                  <ul className="space-y-1">
                    {lines.map((l, k) => (
                      <li key={l.id} className="flex items-center gap-3 rounded-xl bg-neutral-950/40 px-3 py-2" data-buddy-line={l.id}>
                        <Buddy mood={l.mood} size={32} still />
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="block [overflow-wrap:anywhere]">{l.text}</span>
                          <span className="text-xs text-neutral-400">
                            {MOOD_NAMES[l.mood]}
                            {l.tone && ` · ${TONE_NAMES[l.tone]}`}
                            {k === 0 && l.c.s > 0 && lines.length > 1 && <span className="text-green-300"> · одоо түлхүү хэлдэг</span>}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-xs tabular-nums text-neutral-300">
                          <span className="block font-semibold">{l.c.s ? `${Math.round((l.c.g / l.c.s) * 100)}%` : 'хэлээгүй'}</span>
                          {l.c.s > 0 && <span className="text-neutral-400">{l.c.s} удаа</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </>
        )}
      </div>
      )}
    </details>
  );
}

type DraftStep = Step & {key: string};
interface Draft {
  title: string;
  note: string;
  topic: string;
  steps: DraftStep[];
}
let keys = 0;
const newKey = () => `s${++keys}`;
/** What would be saved: two drafts that save the same are the same. */
const keyOf = (d: Draft) => JSON.stringify({title: d.title.trim() || 'Нэргүй хичээл', note: d.note.trim(), topic: d.topic, steps: d.steps.slice(0, MAX_STEPS).map(stepRow)});

/** A step just added and not touched: removed without asking. */
const blank = (s: Step) => JSON.stringify(stepRow(s)) === JSON.stringify(stepRow(newStep(s.kind)));

function newStep(kind: StepKind, from?: Step): DraftStep {
  const keep = {text: from?.text, ask: from?.ask, why: from?.why, fig: kind === 'slide' ? undefined : from?.fig};
  if (kind === 'read') return {key: newKey(), kind, text: from?.text ?? '', fig: keep.fig};
  if (kind === 'choice') return {key: newKey(), kind, ...keep, ask: keep.ask ?? '', choices: from?.choices?.length ? from.choices : [{t: '', ok: true}, {t: ''}]};
  if (kind === 'number') return {key: newKey(), kind, ...keep, ask: keep.ask ?? '', answer: from?.answer ?? ''};
  const start = from?.fig ?? BASE;
  return {key: newKey(), kind, ...keep, ask: keep.ask ?? '', start, goal: fitShape({...start, a: start.a === 2 ? 1 : 2}), vary: 'a'};
}

function Editor({info, data, done}: {info: LessonInfo; data: AdminData; done: Record<string, Record<string, Done>> | null}) {
  const saved = useLessonSteps(info.id);
  const topics = useTopics();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  // What is in the database now: the draft follows it while the teacher hasn't changed anything.
  const fromSaved = (): Draft => ({title: info.title, note: info.note, topic: info.topic, steps: (saved ?? []).map((s) => ({...s, key: newKey()}))});
  const savedKey = saved ? keyOf(fromSaved()) : null;
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!savedKey) return;
    const was = seen.current;
    seen.current = savedKey;
    setDraft((d) => (!d || keyOf(d) === was ? fromSaved() : d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const dirty = !!draft && !!savedKey && keyOf(draft) !== savedKey;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!draft) return <Loading small />;
  const errors = draft.steps.map(stepReady);
  const firstBad = errors.findIndex((e) => e);
  const stats = statsOf(info.id, info.n, data.students, done);
  const names = new Map(data.students.map((s) => [s.uid, s.profile.name || s.profile.username]));
  const change = (f: (d: Draft) => Draft) => {
    setNote('');
    setDraft((d) => (d ? f(d) : d));
  };
  const setStep = (i: number, s: DraftStep) => change((d) => ({...d, steps: d.steps.map((x, j) => (j === i ? s : x))}));
  const move = (i: number, by: number) =>
    change((d) => {
      const steps = [...d.steps];
      [steps[i], steps[i + by]] = [steps[i + by], steps[i]];
      return {...d, steps};
    });
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await saveLesson(info.id, draft, draft.steps);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const publish = async () => {
    if (info.published) return void publishLesson(info.id, false).catch((e) => setError((e as Error).message));
    if (!draft.steps.length) return setNote('Нийтлэхийн өмнө алхам нэмнэ үү.');
    if (firstBad >= 0) return setNote(`${firstBad + 1}-р алхам дутуу: ${errors[firstBad]}`);
    if (dirty && !(await save())) return;
    publishLesson(info.id, true).catch((e) => setError((e as Error).message));
  };
  const preview = async () => {
    if (dirty && !(await save())) return;
    navigate(`/lessons/${info.id}`);
  };
  const leave = () => (!dirty || confirm('Хадгалаагүй өөрчлөлт байна. Хадгалахгүй гарах уу?')) && go('');
  const remove = () => confirm(`«${info.title}» хичээлийг устгах уу? Сурагчдын явц хамт устна.`) && void deleteLesson(info.id).then(() => go(''), (e) => setError((e as Error).message));

  return (
    <section className="space-y-4" data-lesson-editor>
      <nav aria-label="Байршил" className="flex items-center gap-1 text-sm">
        <button type="button" onClick={leave} className="hit text-blue-400 hover:underline">
          Хичээл
        </button>
        <ChevronRight size={14} className="text-neutral-500" aria-hidden />
        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{info.title}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">{info.title}</h2>
        <button type="button" onClick={remove} className={pill} data-lesson-delete>
          <Trash2 size={15} /> Устгах
        </button>
      </div>

      <div className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 ${info.published ? 'bg-green-500/10' : 'bg-neutral-900'}`} data-lesson-publish={info.published ? 'on' : 'off'}>
        {info.published ? <Eye size={18} className="shrink-0 text-green-300" /> : <EyeOff size={18} className="shrink-0 text-neutral-400" />}
        <p className="min-w-0 flex-1 basis-[calc(100%-3rem)] text-sm sm:basis-auto">
          {info.published ? (
            <span className="font-semibold text-green-200">Нийтэлсэн. Сурагчид «Алхамт хичээл»-ээс үзнэ.</span>
          ) : (
            <span>
              <b>Нийтлээгүй.</b> <span className="text-neutral-400">Зөвхөн та харна.</span>
            </span>
          )}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={info.published}
          aria-label="Сурагчдад нийтлэх"
          onClick={() => void publish()}
          className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${info.published ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700' : 'bg-green-500 text-black hover:bg-green-400'}`}
          data-lesson-publish-button
        >
          {info.published ? 'Нийтлэлээс авах' : 'Нийтлэх'}
        </button>
      </div>
      {note && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200" role="status" data-lesson-note>
          {note}
        </p>
      )}

      <div className="space-y-3 rounded-2xl bg-neutral-900 p-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Хичээлийн нэр</span>
          <input value={draft.title} onChange={(e) => change((d) => ({...d, title: e.target.value.slice(0, MAX_TITLE)}))} className={box} data-lesson-title />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Товч тайлбар (заавал биш)</span>
          <textarea value={draft.note} onChange={(e) => change((d) => ({...d, note: e.target.value.slice(0, MAX_NOTE)}))} rows={2} placeholder="Юу сурах вэ" className={box} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Дараа нь бодох сэдэв (заавал биш)</span>
          <select value={draft.topic} onChange={(e) => change((d) => ({...d, topic: e.target.value}))} className={box}>
            <option value="">Сонгоогүй</option>
            {(topics ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-neutral-400">Хичээл дуусахад «Сэдвийн бодлого бодох» товч гарна.</span>
        </label>
      </div>

      <h3 className="text-lg font-semibold">Алхмууд ({draft.steps.length})</h3>
      {!draft.steps.length && <p className="text-sm text-neutral-400">Алхам алга. Доороос нэмнэ үү. Эхлээд бага зэрэг уншуулаад, дараа нь асуулт тавьбал сайн.</p>}
      <ol className="space-y-3">
        {draft.steps.map((s, i) => (
          <StepCard
            key={s.key}
            step={s}
            i={i}
            n={draft.steps.length}
            error={errors[i]}
            stat={info.published || stats.started ? stats.steps[i] : undefined}
            onChange={(x) => setStep(i, x)}
            onMove={(by) => move(i, by)}
            onRemove={() => (blank(s) || confirm(`${i + 1}-р алхмыг устгах уу?`)) && change((d) => ({...d, steps: d.steps.filter((_, j) => j !== i)}))}
          />
        ))}
      </ol>
      {draft.steps.length < MAX_STEPS ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-neutral-700 p-3">
          <p className="text-sm font-medium text-neutral-300">Алхам нэмэх</p>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k.kind} type="button" onClick={() => change((d) => ({...d, steps: [...d.steps, newStep(k.kind)]}))} className={pill} data-step-add={k.kind}>
                <Plus size={15} /> {k.add}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-neutral-400">Нэг хичээлд {MAX_STEPS} хүртэл алхам байна.</p>
      )}

      {/* Held at the bottom of the screen only while there is something to save; otherwise in its place, out of the way. */}
      <div className={`${dirty ? 'sticky bottom-[calc(var(--bottom-bar,0px)+0.5rem)] z-10 shadow-lg ring-1 ring-white/10' : ''} flex items-center gap-2 rounded-2xl bg-neutral-900/95 p-3`}>
        <p className="min-w-0 flex-1 text-sm" aria-live="polite" data-lesson-state={dirty ? 'dirty' : 'saved'}>
          {busy ? 'Хадгалж байна…' : dirty ? <span className="text-amber-200">Хадгалаагүй өөрчлөлт байна.</span> : <span className="text-neutral-400">Хадгалсан.</span>}
          {firstBad >= 0 && <span className="block text-xs text-neutral-400">{errors.filter(Boolean).length} алхам дутуу. Дутуу алхмыг сурагч харахгүй.</span>}
        </p>
        <button type="button" onClick={() => void preview()} aria-label="Урьдчилан харах" className={`${pill} max-sm:w-11 max-sm:justify-center max-sm:px-0`} data-lesson-preview>
          <Eye size={15} /> <span className="max-sm:hidden">Урьдчилан харах</span>
        </button>
        <button type="button" onClick={() => dirty && !busy && void save()} aria-disabled={!dirty || busy} className={`min-h-11 shrink-0 rounded-full px-5 py-2 text-sm font-semibold ${dirty ? 'bg-blue-500 text-black hover:bg-blue-400' : 'bg-neutral-800 text-neutral-400'}`} data-lesson-save>
          Хадгалах
        </button>
      </div>
      {error && <p className="text-sm text-red-300">Болсонгүй: {error}</p>}

      <Progress stats={stats} names={names} lid={info.id} n={info.n} onError={setError} />
    </section>
  );
}

/** The picked class's students in this lesson: who is where, who finished, how many right at the first try. */
function Progress({stats, names, lid, n, onError}: {stats: ReturnType<typeof statsOf>; names: Map<string, string>; lid: string; n: number; onError: (e: string) => void}) {
  if (!stats.started) return <p className="text-sm text-neutral-400">Энэ ангийн сурагч хичээлийг эхлээгүй байна.</p>;
  return (
    <section className="space-y-2 rounded-2xl bg-neutral-900 p-4" data-lesson-progress>
      <h3 className="font-semibold">Сурагчдын явц</h3>
      <p className="text-sm text-neutral-400">
        {stats.started} эхэлсэн, {stats.finished} дуусгасан. Алхам бүрийн дээр эхний оролдлогоор хэдэн хувь нь алдсаныг харуулна.
      </p>
      <ul className="divide-y divide-neutral-800">
        {stats.rows
          .sort((a, b) => b.d.at - a.d.at)
          .map(({s, d}) => (
            <li key={s.uid} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-sm" data-lesson-student={s.uid}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{names.get(s.uid)}</span>
              <span className="tabular-nums text-neutral-400">{d.done ? `Дууссан, ${d.first} нь эхний удаад зөв` : `${Math.min(d.step, n)}/${n} алхам`}</span>
              <button
                type="button"
                aria-label={`${names.get(s.uid)}: явцыг арилгах`}
                title="Явцыг арилгах"
                onClick={() => confirm(`${names.get(s.uid)}-ийн энэ хичээлийн явцыг арилгах уу? Тэр эхнээс нь шинээр эхэлнэ.`) && void clearDone(s.uid, lid).catch((e) => onError((e as Error).message))}
                className={icon}
              >
                <RotateCcw size={15} />
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}

function StepCard({step, i, n, error, stat, onChange, onMove, onRemove}: {step: DraftStep; i: number; n: number; error: string | null; stat?: {reached: number; missed: number}; onChange: (s: DraftStep) => void; onMove: (by: number) => void; onRemove: () => void}) {
  const set = (patch: Partial<Step>) => onChange({...step, ...patch});
  return (
    <li className="space-y-3 rounded-2xl bg-neutral-900 p-4" data-step-card={step.kind}>
      <div className="flex flex-wrap items-center gap-1">
        <h4 className="mr-auto font-semibold">
          {i + 1}. {kindName(step.kind)}
        </h4>
        {stat && step.kind !== 'read' && stat.reached > 0 && (
          <span className={`rounded-full px-2 py-0.5 text-xs ${stat.missed / stat.reached >= 0.5 ? 'bg-red-500/15 text-red-200' : 'bg-neutral-800 text-neutral-300'}`} data-step-stat>
            {Math.round((100 * stat.missed) / stat.reached)}% нь эхлээд алдсан ({stat.reached} сурагч)
          </span>
        )}
        <button type="button" aria-label={`${i + 1}-р алхмыг дээш зөөх`} aria-disabled={i === 0} onClick={() => i > 0 && onMove(-1)} className={icon}>
          <ArrowUp size={16} />
        </button>
        <button type="button" aria-label={`${i + 1}-р алхмыг доош зөөх`} aria-disabled={i === n - 1} onClick={() => i < n - 1 && onMove(1)} className={icon}>
          <ArrowDown size={16} />
        </button>
        <button type="button" aria-label={`${i + 1}-р алхмыг устгах`} onClick={onRemove} className={icon}>
          <Trash2 size={16} />
        </button>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Алхмын төрөл</span>
        <select value={step.kind} onChange={(e) => onChange({...newStep(e.target.value as StepKind, step), key: step.key})} className={box} data-step-kind>
          {KINDS.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.name}
            </option>
          ))}
        </select>
      </label>

      <div className="text-sm">
        <label htmlFor={`${step.key}-text`} className="mb-1 block font-medium">
          {step.kind === 'read' ? 'Бичвэр' : 'Оршил (заавал биш)'}
        </label>
        <MathArea id={`${step.key}-text`} value={step.text ?? ''} onChange={(v) => set({text: v})} max={MAX_TEXT} rows={step.kind === 'read' ? 4 : 2} placeholder={step.kind === 'read' ? 'Хоёр гурван өгүүлбэр. Томьёог $y = 2x + 1$ гэж бичнэ.' : 'Асуултын өмнө уншуулах зүйл'} />
      </div>
      {step.kind !== 'slide' && <FigEditor fig={step.fig} onChange={(fig) => set({fig})} />}

      {step.kind !== 'read' && (
        <div className="text-sm">
          <label htmlFor={`${step.key}-ask`} className="mb-1 block font-medium">
            {step.kind === 'slide' ? 'Даалгавар (заавал биш)' : 'Асуулт'}
          </label>
          <MathArea id={`${step.key}-ask`} value={step.ask ?? ''} onChange={(v) => set({ask: v})} max={MAX_ASK} rows={2} placeholder={step.kind === 'slide' ? 'Налалтыг өөрчилж шулууныг тааруул.' : 'Энэ шулууны налалт хэд вэ?'} />
        </div>
      )}
      {step.kind === 'choice' && <ChoicesEditor step={step} onChange={(choices) => set({choices})} />}
      {step.kind === 'number' && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Зөв хариулт</span>
          <input value={step.answer ?? ''} onChange={(e) => set({answer: e.target.value.slice(0, MAX_ANSWER)})} placeholder="3" className={`${box} max-w-xs`} data-step-answer />
          <span className="mt-1 block text-xs text-neutral-400">Тоо (3, -2,5, 3/4) эсвэл богино үг. Сурагчийн «2,5», «2.5», «5/2» бүгд зөвд тооцогдоно.</span>
        </label>
      )}
      {step.kind === 'slide' && <SlideEditor step={step} onChange={set} />}
      {step.kind !== 'read' && (
        <div className="text-sm">
          <label htmlFor={`${step.key}-why`} className="mb-1 block font-medium">
            Яагаад (хариулсны дараа харагдана)
          </label>
          <MathArea id={`${step.key}-why`} value={step.why ?? ''} onChange={(v) => set({why: v})} max={MAX_WHY} rows={2} placeholder="Зөв хариу яагаад ийм болохыг нэг хоёр өгүүлбэрээр" />
        </div>
      )}
      {error && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200" data-step-error>
          {error}
        </p>
      )}
    </li>
  );
}

function ChoicesEditor({step, onChange}: {step: DraftStep; onChange: (c: NonNullable<Step['choices']>) => void}) {
  const choices = step.choices ?? [];
  const put = (i: number, patch: Partial<(typeof choices)[number]>) => onChange(choices.map((c, j) => (j === i ? {...c, ...patch} : c)));
  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="mb-1 font-medium">Сонголтууд</legend>
      <p className="text-xs text-neutral-400">Зөвийг нь тэмдэглэнэ. Буруу сонголт бүрт сурагч яагаад андуурсныг бичвэл тэр шууд харна.</p>
      {choices.map((c, i) => (
        <div key={i} className={`space-y-2 rounded-xl p-3 ${c.ok ? 'bg-green-500/10' : 'bg-neutral-950/60'}`} data-choice-edit={i}>
          <div className="flex items-center gap-2">
            <label className="flex h-11 shrink-0 items-center gap-1.5 text-xs text-neutral-300">
              <input type="radio" name={`ok-${step.key}`} checked={!!c.ok} onChange={() => onChange(choices.map((x, j) => ({...x, ok: j === i ? true : undefined})))} className="h-5 w-5 accent-green-500" />
              Зөв
            </label>
            <input value={c.t} onChange={(e) => put(i, {t: e.target.value.slice(0, MAX_CHOICE)})} placeholder={`$${i + 2}$`} aria-label={`${i + 1}-р сонголт`} className={`${box} min-w-0 flex-1`} />
            <button type="button" aria-label={`${i + 1}-р сонголтыг хасах`} onClick={() => onChange(choices.filter((_, j) => j !== i))} className={icon}>
              <X size={16} />
            </button>
          </div>
          {!c.ok && <input value={c.why ?? ''} onChange={(e) => put(i, {why: e.target.value.slice(0, MAX_CHOICE_WHY)})} placeholder="Үүнийг сонгосон сурагчид: яагаад буруу вэ" aria-label={`${i + 1}-р сонголт яагаад буруу вэ`} className={`${box} text-sm`} />}
        </div>
      ))}
      {choices.length < MAX_CHOICES && (
        <button type="button" onClick={() => onChange([...choices, {t: ''}])} className={pill} data-choice-add>
          <Plus size={15} /> Сонголт нэмэх
        </button>
      )}
    </fieldset>
  );
}

/** A graph shown with a step: none, or a line, parabola or |x| set by its parts. */
function FigEditor({fig, onChange}: {fig?: Shape; onChange: (s: Shape | undefined) => void}) {
  return (
    <fieldset className="space-y-2 text-sm">
      <legend className="mb-1 font-medium">График (заавал биш)</legend>
      <label className="block">
        <span className="sr-only">Графикийн төрөл</span>
        <select value={fig?.kind ?? ''} onChange={(e) => onChange(e.target.value ? fitShape({...(fig ?? BASE), kind: e.target.value as GraphKind}) : undefined)} className={`${box} max-w-xs`} data-fig-kind>
          <option value="">График байхгүй</option>
          {(Object.keys(GRAPH_NAMES) as GraphKind[]).map((k) => (
            <option key={k} value={k}>
              {GRAPH_NAMES[k]}
            </option>
          ))}
        </select>
      </label>
      {fig && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
          <div className="space-y-1">
            <Parts shape={fig} onChange={onChange} />
            <MathFormula shape={fig} />
          </div>
          <div className="w-full max-w-[18rem] justify-self-center">
            <LessonGraph shape={fig} label={`График: ${spoken(formula(fig))}`} />
          </div>
        </div>
      )}
    </fieldset>
  );
}

function MathFormula({shape}: {shape: Shape}) {
  return <Rich text={formula(shape)} className="text-base text-neutral-200" />;
}

/** Sliders for a shape's parts; only those in `only`, when given; `name` goes before each slider's name. */
function Parts({shape, onChange, only, name = ''}: {shape: Shape; onChange: (s: Shape) => void; only?: string; name?: string}) {
  return (
    <>
      {(['a', 'h', 'k'] as const)
        .filter((p) => PARTS[shape.kind][p] && (only === undefined || only.includes(p)))
        .map((p) => {
          const r = PARTS[shape.kind][p]!;
          return (
            <label key={p} className="block">
              <span className="flex justify-between gap-2 text-sm text-neutral-300">
                <span>
                  {name}
                  {r.name}
                </span>
                <span className="tabular-nums">{String(shape[p]).replace('.', ',')}</span>
              </span>
              <input
                type="range"
                min={r.min}
                max={r.max}
                step={r.step}
                value={shape[p]}
                onChange={(e) => {
                  let v = +e.target.value;
                  if (p === 'a' && v === 0 && shape.kind !== 'line') v = shape.a > 0 ? -r.step : r.step;
                  onChange({...shape, [p]: v});
                }}
                className="h-11 w-full accent-teal-400"
                data-part={p}
              />
            </label>
          );
        })}
    </>
  );
}

/** A graph the student moves: where it starts, where it should end, and which parts the student's sliders move. */
function SlideEditor({step, onChange}: {step: DraftStep; onChange: (p: Partial<Step>) => void}) {
  const start = step.start ?? BASE;
  const goal = step.goal ?? start;
  const vary = step.vary ?? '';
  // A part the student does not move is the same at the start and the goal.
  const tie = (s: Shape, g: Shape, v: string): Shape => ({...g, kind: s.kind, ...Object.fromEntries((['a', 'h', 'k'] as const).filter((p) => !v.includes(p)).map((p) => [p, s[p]]))});
  const parts = (['a', 'h', 'k'] as const).filter((p) => PARTS[start.kind][p]);
  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="mb-1 font-medium">Хөдөлгөх график</legend>
      <label className="block">
        <span className="mb-1 block">Графикийн төрөл</span>
        <select
          value={start.kind}
          onChange={(e) => {
            const kind = e.target.value as GraphKind;
            const s = fitShape({...start, kind});
            const v = kind === 'line' ? vary.replace('k', '') : vary;
            onChange({start: s, goal: tie(s, fitShape({...goal, kind}), v), vary: v});
          }}
          className={`${box} max-w-xs`}
          data-slide-kind
        >
          {(Object.keys(GRAPH_NAMES) as GraphKind[]).map((k) => (
            <option key={k} value={k}>
              {GRAPH_NAMES[k]}
            </option>
          ))}
        </select>
      </label>
      <div>
        <p className="mb-1">Сурагч аль хэсгийг хөдөлгөх вэ</p>
        <div className="flex flex-wrap gap-x-4">
          {parts.map((p) => (
            <label key={p} className="flex h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={vary.includes(p)}
                onChange={(e) => {
                  const v = e.target.checked ? [...new Set([...vary, p])].sort().join('') : vary.replace(p, '');
                  onChange({vary: v, goal: tie(start, goal, v)});
                }}
                className="h-5 w-5 accent-teal-400"
                data-vary={p}
              />
              {PARTS[start.kind][p]!.name}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="space-y-3">
          <div className="space-y-1 rounded-xl bg-blue-500/10 p-3">
            <p className="font-medium text-blue-200">Эхлэл (цэнхэр)</p>
            <Parts shape={start} name="Эхлэл: " onChange={(s) => onChange({start: s, goal: tie(s, goal, vary)})} />
            <MathFormula shape={start} />
          </div>
          <div className="space-y-1 rounded-xl bg-amber-500/10 p-3">
            <p className="font-medium text-amber-200">Зорилго (шар тасархай)</p>
            {vary ? <Parts shape={goal} name="Зорилго: " only={vary} onChange={(g) => onChange({goal: tie(start, g, vary)})} /> : <p className="text-xs text-neutral-400">Эхлээд сурагчийн хөдөлгөх хэсгийг сонгоно уу.</p>}
            <MathFormula shape={goal} />
          </div>
        </div>
        <div className="w-full max-w-[18rem] justify-self-center">
          <LessonGraph shape={start} ghost={goal} label={`Эхлэл ${spoken(formula(start))}, зорилго ${spoken(formula(goal))}`} />
        </div>
      </div>
    </fieldset>
  );
}
