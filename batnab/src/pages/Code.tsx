import {BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleCheck, CircleX, Code2, ListChecks, Loader2, Maximize2, Minimize2, Play, RotateCcw, Send, Terminal} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import CodeEditor, {CodeView} from '../components/CodeEditor';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import {Rich} from '../components/TopicParts';
import {LESSONS, lessonOf, type Lesson} from '../code/lessons';
import {saltOf, sendCode, useCodeTests, useMyCodeSubs, usePublishedCodeProblems, type CodeProblem, type CodeSub} from '../lib/code';
import {judge, runCpp, stopReason, TEMPLATE, VERDICT, type RunResult, type TestResult} from '../lib/cpp';
import {compileErrors, type CodeError} from '../lib/cppErrors';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession} from '../lib/session';

type Tab = 'play' | 'problems' | 'learn';
const PLAY = 'batnab.code.play';
const PLAY_IN = 'batnab.code.playIn';
const DRAFT = (pid: string) => `batnab.code.p.${pid}`;
const load = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const keep = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // A private window: kept for this visit only.
  }
};

/** An example taken to the editor («Туршиж үзэх»). */
export function openInPlay(code: string, input = '') {
  keep(PLAY, code);
  keep(PLAY_IN, input);
  navigate('/code?tab=play');
}

/** `code` in a sentence (between backticks) shown as code. */
function Inline({text}: {text: string}) {
  return (
    <>
      {text.split('`').map((t, i) =>
        i % 2 ? (
          <code key={i} className="rounded bg-neutral-800 px-1 py-0.5 font-mono text-[0.9em] text-amber-200">
            {t}
          </code>
        ) : (
          <span key={i}>{t}</span>
        ),
      )}
    </>
  );
}

/**
 * /code «C++»: write and run C++ in the browser (compiled in the cloud, lib/cpp), the teacher's problems judged on
 * their tests, and lessons from the first program on. `?tab=play|problems|learn`, `&p=` a problem, `&l=` a lesson.
 * Writing and the lessons are open to anyone; the problems to signed-in students (and the teacher, to look).
 */
export default function Code() {
  const q = useLocation().query;
  const tab: Tab = q.get('tab') === 'problems' || q.get('p') ? 'problems' : q.get('tab') === 'learn' || q.get('l') ? 'learn' : 'play';
  const tabs: [Tab, string, ReactNode][] = [
    ['play', 'Код бичих', <Terminal key="t" size={16} />],
    ['problems', 'Бодлого', <ListChecks key="p" size={16} />],
    ['learn', 'Хичээл', <BookOpen key="l" size={16} />],
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-4 py-4 sm:py-6" data-code-page>
      <header className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
          <Code2 size={24} />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">C++</h1>
          <p className="text-sm text-neutral-400">Код бичиж ажиллуулах, бодлого бодох, хичээл үзэх.</p>
        </div>
      </header>
      <nav className="flex gap-1 rounded-full bg-neutral-900 p-1" aria-label="C++ хэсгүүд">
        {tabs.map(([id, label, icon]) => (
          <Link
            key={id}
            href={`/code?tab=${id}`}
            aria-current={tab === id ? 'page' : undefined}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-sm font-medium sm:px-3 ${tab === id ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
          >
            <span className="hidden sm:inline">{icon}</span> <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
      {tab === 'play' ? <Playground /> : tab === 'learn' ? <Lessons id={q.get('l')} /> : <Problems pid={q.get('p')} />}
    </div>
  );
}

// ---- writing and running

/**
 * A compiler's errors said shortly (lib/cppErrors): the line (a tap goes there in the editor) and what to do; the first
 * three (the rest mostly follow from them), the compiler's own words on asking.
 */
function ErrorList({errors, raw, onLine}: {errors: CodeError[]; raw: string; onLine?: (line: number) => void}) {
  if (!errors.length)
    return (
      <pre tabIndex={0} className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-red-500/10 p-3 font-mono text-xs text-red-200">
        {raw}
      </pre>
    );
  return (
    <div className="space-y-1.5" data-errors>
      <ul className="space-y-1.5">
        {errors.slice(0, 3).map((e, i) => (
          <li key={i} className="flex items-start gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-100" data-error={e.line}>
            {onLine ? (
              <button type="button" onClick={() => onLine(e.line)} className="shrink-0 rounded-md bg-red-500/25 px-1.5 py-0.5 text-xs font-bold text-red-100 hover:bg-red-500/40" aria-label={`${e.line}-р мөр рүү очих`}>
                {e.line}-р мөр
              </button>
            ) : (
              <span className="shrink-0 rounded-md bg-red-500/25 px-1.5 py-0.5 text-xs font-bold">{e.line}-р мөр</span>
            )}
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <Inline text={e.text} />
            </span>
          </li>
        ))}
      </ul>
      {errors.length > 3 && <p className="text-xs text-neutral-400">Өөр {errors.length - 3} алдаа бий. Эхнийхийг засаад дахин ажиллуулбал ихэнх нь арилна.</p>}
      <details className="text-xs text-neutral-500">
        <summary className="cursor-pointer select-none">Хөрвүүлэгчийн үгээр (англиар)</summary>
        <ul className="mt-1 space-y-0.5 font-mono">
          {errors.map((e, i) => (
            <li key={i} className="[overflow-wrap:anywhere]">
              {e.line}: {e.raw}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/**
 * The full-screen view (code fills the screen, the site's header and the rest hidden): entered by a button; left by
 * «Гарах», the phone's back button or Esc. What is written stays as it is (the same state; kept on the phone as well).
 */
function useFull() {
  const [full, setFull] = useState(false);
  const real = useRef(false);
  const enter = () => {
    // The back button leaves the view, not the page.
    history.pushState({...(history.state ?? {}), codeFull: true}, '');
    setFull(true);
    // The browser's own full screen where there is one (Android, a computer): its bars hidden too.
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement)
      el.requestFullscreen().then(
        () => (real.current = true),
        () => {},
      );
  };
  const exit = () => {
    if (history.state?.codeFull) history.back();
    else setFull(false);
  };
  useEffect(() => {
    if (!full) return;
    const pop = () => setFull(false);
    const left = () => {
      if (!document.fullscreenElement && real.current) {
        real.current = false;
        exit();
      }
    };
    window.addEventListener('popstate', pop);
    document.addEventListener('fullscreenchange', left);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', pop);
      document.removeEventListener('fullscreenchange', left);
      document.body.style.overflow = overflow;
      if (document.fullscreenElement && real.current) {
        real.current = false;
        void document.exitFullscreen().catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  return {full, enter, exit};
}

/**
 * Where the phone's keyboard leaves room, while `on`: the full-screen view ends right above it (so the editor's last
 * line and its symbols row stay in sight). Asked of the browser where it can say (VirtualKeyboard, Android's Chrome:
 * in its own full screen the page isn't made shorter for the keyboard), else read off the part of the page still seen.
 */
function useRoom(on: boolean) {
  const [room, setRoom] = useState<{top: number; bottom: number; height?: number}>({top: 0, bottom: 0});
  useEffect(() => {
    if (!on) return;
    const vk = (navigator as Navigator & {virtualKeyboard?: EventTarget & {overlaysContent: boolean; boundingRect: DOMRect}}).virtualKeyboard;
    if (vk) {
      const was = vk.overlaysContent;
      vk.overlaysContent = true;
      const place = () => setRoom({top: 0, bottom: Math.max(0, vk.boundingRect?.height ?? 0)});
      place();
      vk.addEventListener('geometrychange', place);
      return () => {
        vk.removeEventListener('geometrychange', place);
        vk.overlaysContent = was;
        setRoom({top: 0, bottom: 0});
      };
    }
    const v = window.visualViewport;
    if (!v) return;
    const place = () => setRoom({top: v.offsetTop, bottom: 0, height: v.height});
    place();
    v.addEventListener('resize', place);
    v.addEventListener('scroll', place);
    return () => {
      v.removeEventListener('resize', place);
      v.removeEventListener('scroll', place);
      setRoom({top: 0, bottom: 0});
    };
  }, [on]);
  return room;
}

/** The full-screen view's frame: a bar (leave, title, the buttons), the editor, and a panel (beside it on a computer, below it on a phone, opened and closed). */
function FullShell({title, onExit, actions, editor, panel, panelTitle, open, setOpen}: {title: string; onExit: () => void; actions: ReactNode; editor: ReactNode; panel: ReactNode; panelTitle: string; open: boolean; setOpen: (o: boolean) => void}) {
  const room = useRoom(true);
  return (
    <div
      className="fixed inset-x-0 z-[60] flex flex-col bg-page"
      style={room.height !== undefined ? {top: room.top, height: room.height} : {top: 0, bottom: room.bottom}}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-code-full
    >
      <div className="flex h-12 shrink-0 items-center gap-1.5 border-b border-neutral-800 px-2">
        <button type="button" onClick={onExit} aria-label="Бүтэн дэлгэцээс гарах" className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800" data-full-exit>
          <Minimize2 size={16} /> <span className="hidden sm:inline">Гарах</span>
        </button>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>
        {actions}
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 flex-1 p-1.5 sm:p-2">{editor}</div>
        <section className="flex max-h-[50%] shrink-0 flex-col border-t border-neutral-800 lg:max-h-none lg:w-[38%] lg:border-l lg:border-t-0" aria-label={panelTitle}>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex shrink-0 items-center gap-1.5 px-3 py-2 text-left text-sm font-semibold text-neutral-300 lg:pointer-events-none" data-full-panel-toggle>
            {panelTitle}
            <span className="ml-auto lg:hidden">{open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</span>
          </button>
          <div className={`min-h-0 flex-1 overflow-auto px-3 pb-3 ${open ? '' : 'hidden lg:block'}`} data-full-panel>
            {panel}
          </div>
        </section>
      </div>
    </div>
  );
}

function Output({r, onLine}: {r: RunResult; onLine?: (line: number) => void}) {
  const errors = r.kind === 'compile' ? compileErrors(r.err) : [];
  const head =
    r.kind === 'ok'
      ? `Ажиллалаа${r.ms !== undefined ? ` · ${r.ms} мс` : ''}`
      : r.kind === 'compile'
        ? 'Кодонд алдаа байна'
        : r.kind === 'timeout'
          ? 'Хугацаа хэтэрлээ: давталт дуусахгүй байж магадгүй'
          : r.kind === 'network'
            ? 'Холбогдож чадсангүй'
            : stopReason(r.code, r.err);
  return (
    <section className="space-y-2" aria-live="polite" data-run-result={r.kind}>
      <p className={`flex items-center gap-1.5 text-sm font-semibold ${r.kind === 'ok' ? 'text-green-300' : 'text-red-300'}`}>
        {r.kind === 'ok' ? <CircleCheck size={16} /> : <CircleX size={16} />} {head}
      </p>
      {r.kind === 'compile' && <ErrorList errors={errors} raw={r.err} onLine={onLine} />}
      {r.kind !== 'compile' && (
        <pre tabIndex={0} className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-black/60 p-3 font-mono text-[13px] text-neutral-100" data-stdout>
          {r.out || <span className="text-neutral-500">(юу ч хэвлээгүй)</span>}
        </pre>
      )}
      {r.kind !== 'compile' && r.kind !== 'ok' && r.kind !== 'network' && r.err && (
        <pre tabIndex={0} className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-red-500/10 p-3 font-mono text-xs text-red-200">{r.err}</pre>
      )}
    </section>
  );
}

function Playground() {
  const [code, setCode] = useState(() => load(PLAY) ?? TEMPLATE);
  const [input, setInput] = useState(() => load(PLAY_IN) ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  // The code the result is for (its error marks shown only while the code is as it was).
  const [ranCode, setRanCode] = useState('');
  const [goto, setGoto] = useState<{line: number; n: number}>();
  const [open, setOpen] = useState(false);
  const {full, enter, exit} = useFull();
  const stop = useRef<AbortController | null>(null);
  useEffect(() => keep(PLAY, code), [code]);
  useEffect(() => keep(PLAY_IN, input), [input]);
  useEffect(() => () => stop.current?.abort(), []);
  const run = async () => {
    if (busy) return;
    stop.current = new AbortController();
    setBusy(true);
    setResult(null);
    setOpen(true);
    try {
      const r = await runCpp(code, input, stop.current.signal);
      setRanCode(code);
      setResult(r);
    } catch {
      // Left the page.
    }
    setBusy(false);
  };
  const errors = result?.kind === 'compile' && ranCode === code ? compileErrors(result.err) : [];
  const toLine = (line: number) => setGoto({line, n: Date.now()});
  const editor = <CodeEditor value={code} onChange={setCode} onRun={() => void run()} fill={full} marks={errors.map((e) => e.line)} goto={goto} />;
  const inputBox = (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-neutral-300">Оролт (программ cin-ээр үүнийг уншина)</span>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={3}
        spellCheck={false}
        className="w-full resize-y rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 font-mono text-[13px] outline-none focus:border-blue-500"
        data-stdin
      />
    </label>
  );
  const runButton = (
    <button type="button" onClick={() => void run()} disabled={busy} className="flex items-center gap-2 rounded-full bg-green-500 px-4 py-2 text-sm font-semibold text-black hover:bg-green-400 disabled:opacity-60 sm:px-5 sm:py-2.5" data-run>
      {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} {busy ? 'Ажиллаж байна…' : 'Ажиллуулах'}
    </button>
  );
  const output = result && <Output r={result} onLine={toLine} />;
  if (full)
    return (
      <FullShell
        title="C++ · Код бичих"
        onExit={exit}
        actions={runButton}
        editor={editor}
        panelTitle="Оролт, гаралт"
        open={open}
        setOpen={setOpen}
        panel={
          <div className="space-y-3">
            {inputBox}
            {output}
          </div>
        }
      />
    );
  return (
    <div className="space-y-3" data-playground>
      {editor}
      {inputBox}
      <div className="flex flex-wrap items-center gap-2">
        {runButton}
        <button
          type="button"
          onClick={() => {
            if (code === TEMPLATE || confirm('Кодоо арилгаад шинээр эхлэх үү?')) {
              setCode(TEMPLATE);
              setResult(null);
            }
          }}
          className="flex items-center gap-1.5 rounded-full px-3 py-2.5 text-sm text-neutral-300 hover:bg-neutral-800"
        >
          <RotateCcw size={15} /> Шинэ
        </button>
        <FullButton onClick={enter} />
        <span className="hidden text-xs text-neutral-500 sm:inline">Ctrl+Enter дарж ч ажиллуулна</span>
      </div>
      {output}
      <p className="text-xs text-neutral-500">Код Compiler Explorer (godbolt.org) дээр GCC 13, C++17-оор хөрвөж ажиллана. Хэдэн секунд болж магадгүй.</p>
    </div>
  );
}

/** «Бүтэн дэлгэц»: into the full-screen view. */
function FullButton({onClick}: {onClick: () => void}) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 rounded-full px-3 py-2.5 text-sm text-neutral-300 hover:bg-neutral-800" data-full-enter>
      <Maximize2 size={15} /> Бүтэн дэлгэц
    </button>
  );
}

// ---- lessons

function Lessons({id}: {id: string | null}) {
  const lesson = lessonOf(id);
  if (!lesson)
    return (
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-lessons>
        {LESSONS.map((l, i) => (
          <li key={l.id} className="min-w-0">
            <Link href={`/code?tab=learn&l=${l.id}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-lesson={l.id}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 font-bold text-sky-300">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{l.title}</span>
                <span className="line-clamp-2 block text-sm text-neutral-400 [overflow-wrap:anywhere]">{l.brief}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-neutral-500" />
            </Link>
          </li>
        ))}
      </ol>
    );
  return <LessonView lesson={lesson} />;
}

function LessonView({lesson}: {lesson: Lesson}) {
  const i = LESSONS.indexOf(lesson);
  const prev = LESSONS[i - 1];
  const next = LESSONS[i + 1];
  return (
    <article className="space-y-4" data-lesson-view={lesson.id}>
      <Link href="/code?tab=learn" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} /> Бүх хичээл
      </Link>
      <h2 className="text-xl font-bold">
        {i + 1}. {lesson.title}
      </h2>
      {lesson.parts.map((part, k) =>
        part.p ? (
          <p key={k} className="leading-relaxed text-neutral-200">
            <Inline text={part.p} />
          </p>
        ) : part.code ? (
          <div key={k} className="overflow-hidden rounded-xl border border-neutral-800 bg-black/50">
            <CodeView code={part.code} className="p-3" />
            {part.input && (
              <p className="border-t border-neutral-800 px-3 py-1.5 font-mono text-xs text-neutral-400">
                Оролт: <span className="text-neutral-200">{part.input.replace(/\n/g, ' ⏎ ')}</span>
              </p>
            )}
            <div className="border-t border-neutral-800 px-2 py-1.5">
              <button type="button" onClick={() => openInPlay(part.code!, part.input)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-green-300 hover:bg-green-500/10" data-try>
                <Play size={14} /> Туршиж үзэх
              </button>
            </div>
          </div>
        ) : part.note ? (
          <p key={k} className="rounded-xl border-l-4 border-amber-400 bg-amber-500/10 px-4 py-2 text-sm text-amber-100">
            <Inline text={part.note} />
          </p>
        ) : part.task ? (
          <p key={k} className="rounded-xl bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            <span className="font-semibold">Дасгал: </span>
            <Inline text={part.task} />{' '}
            <button type="button" onClick={() => openInPlay(TEMPLATE)} className="font-medium text-sky-300 underline">
              Бичиж үзэх
            </button>
          </p>
        ) : null,
      )}
      <nav className="flex justify-between gap-2 pt-2" aria-label="Хичээлүүд">
        {prev ? (
          <Link href={`/code?tab=learn&l=${prev.id}`} className="flex min-w-0 items-center gap-1 rounded-full px-3 py-2 text-sm text-blue-400 hover:bg-neutral-800">
            <ChevronLeft size={15} className="shrink-0" /> <span className="truncate">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/code?tab=learn&l=${next.id}`} className="flex min-w-0 items-center gap-1 rounded-full px-3 py-2 text-sm text-blue-400 hover:bg-neutral-800">
            <span className="truncate">{next.title}</span> <ChevronRight size={15} className="shrink-0" />
          </Link>
        )}
      </nav>
    </article>
  );
}

// ---- problems

function Problems({pid}: {pid: string | null}) {
  const session = useSession();
  const ok = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  const list = usePublishedCodeProblems(ok);
  const subs = useMyCodeSubs(ok && !session.admin ? session.user!.uid : null);
  if (!session.ready) return <Loading small />;
  if (!session.user) return <LockedNote text="Бодлого бодохын тулд нэвтэрнэ үү. Код бичих, хичээл үзэх хэсэг нэвтрэхгүйгээр нээлттэй." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!list) return <Loading small />;
  const problem = pid ? list.find((p) => p.id === pid) : undefined;
  if (pid && !problem)
    return (
      <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">
        Энэ бодлого олдсонгүй.{' '}
        <Link href="/code?tab=problems" className="text-blue-400 underline">
          Бүх бодлого
        </Link>
      </p>
    );
  if (problem) return <ProblemView key={problem.id} p={problem} uid={session.admin ? null : session.user.uid} sub={subs?.[problem.id]} />;
  if (!list.length) return <p className="rounded-2xl bg-neutral-900 p-6 text-center text-neutral-400">Багш одоогоор бодлого нийтлээгүй байна.</p>;
  const solved = list.filter((p) => subs?.[p.id]?.solved).length;
  return (
    <section className="space-y-2" data-code-problems>
      {!session.admin && (
        <p className="text-sm text-neutral-400">
          {list.length} бодлого · {solved} шийдсэн
        </p>
      )}
      <ol className="space-y-2">
        {list.map((p, i) => {
          const s = subs?.[p.id];
          return (
            <li key={p.id}>
              <Link href={`/code?p=${p.id}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-code-problem={p.id}>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${s?.solved ? 'bg-green-500 text-black' : s ? 'bg-amber-500/20 text-amber-200' : 'bg-neutral-800 text-neutral-300'}`}
                  aria-label={s?.solved ? 'Шийдсэн' : s ? `${s.best} тест давсан` : 'Бодоогүй'}
                >
                  {s?.solved ? <Check size={18} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-xs text-neutral-400">{s?.solved ? 'Шийдсэн' : s ? `${s.best}/${s.total} тест давсан` : 'Бодоогүй'}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-neutral-500" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ProblemView({p, uid, sub}: {p: CodeProblem; uid: string | null; sub?: CodeSub}) {
  const tests = useCodeTests(p.id);
  // What was being written here before (kept on this phone), else the last one sent, else a new program.
  const stored = useRef(load(DRAFT(p.id)));
  const edited = useRef(false);
  const [code, setShown] = useState(() => stored.current ?? sub?.code ?? TEMPLATE);
  const setCode = (v: string) => {
    edited.current = true;
    setShown(v);
    keep(DRAFT(p.id), v);
  };
  const [busy, setBusy] = useState<'' | 'sample' | 'send'>('');
  const [results, setResults] = useState<(TestResult | null)[] | null>(null);
  const [ran, setRan] = useState<'sample' | 'send' | null>(null);
  const [error, setError] = useState('');
  const [ranCode, setRanCode] = useState('');
  const [goto, setGoto] = useState<{line: number; n: number}>();
  const {full, enter, exit} = useFull();
  // The full-screen view's panel: open or not, the statement or the results in it.
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'text' | 'results'>('text');
  const stop = useRef<AbortController | null>(null);
  // The last one sent, once it comes (on a phone with nothing written here yet).
  useEffect(() => {
    if (sub && !stored.current && !edited.current) setShown(sub.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!sub]);
  useEffect(() => () => stop.current?.abort(), []);
  if (!tests) return <Loading small />;
  const samples = tests.filter((t) => t.sample);
  const go = async (which: 'sample' | 'send') => {
    const list = which === 'sample' ? samples : tests;
    if (busy || !list.length) return;
    stop.current = new AbortController();
    setBusy(which);
    setRan(which);
    setRanCode(code);
    setView('results');
    setOpen(true);
    setError('');
    const out: (TestResult | null)[] = list.map(() => null);
    setResults([...out]);
    try {
      const passed = await judge(
        code,
        list.map((t) => ({in: t.in, out: t.sample || !t.hash ? t.out : undefined, hash: t.hash, salt: saltOf(p.id, t.id), sample: t.sample})),
        p.ms,
        (i, r) => {
          out[i] = r;
          setResults([...out]);
        },
        stop.current.signal,
      );
      const network = out.some((r) => r?.verdict === 'network');
      if (which === 'send' && uid && !network) await sendCode(uid, p.id, code, passed, list.length, sub);
    } catch (e) {
      if (!stop.current.signal.aborted) setError(`Илгээж чадсангүй: ${(e as Error).message}`);
    }
    setBusy('');
  };
  const list = ran === 'sample' ? samples : tests;
  const done = results?.filter((r) => r).length ?? 0;
  const passed = results?.filter((r) => r?.verdict === 'ok').length ?? 0;
  const compileErr = results?.find((r) => r?.verdict === 'compile');
  const marks = compileErr && ranCode === code ? compileErrors(compileErr.err).map((e) => e.line) : [];
  const toLine = (line: number) => setGoto({line, n: Date.now()});
  const head = (
    <p className="text-xs text-neutral-400">
      Хугацаа: {p.ms / 1000} сек · {tests.length} тест{tests.length > samples.length ? ` (${tests.length - samples.length} нь далд)` : ''}
      {sub && <span className={sub.solved ? 'text-green-300' : 'text-amber-200'}> · {sub.solved ? 'Шийдсэн ✓' : `Хамгийн их ${sub.best}/${sub.total} тест давсан`}</span>}
    </p>
  );
  const statement = (
    <>
      {p.text && <Rich text={p.text} className="leading-relaxed" />}
      {samples.length > 0 && (
        <section className="space-y-2" aria-label="Жишээ">
          {samples.map((t, i) => (
            <div key={t.id} className="grid gap-2 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold text-neutral-400">Жишээ {i + 1}: оролт</p>
                <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-black/50 p-3 font-mono text-[13px]">{t.in || ' '}</pre>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-neutral-400">Гаралт</p>
                <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-black/50 p-3 font-mono text-[13px]">{t.out || ' '}</pre>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
  const editor = <CodeEditor value={code} onChange={setCode} onRun={() => void go('sample')} fill={full} marks={marks} goto={goto} />;
  const buttons = !tests.length ? null : (
    <>
      {samples.length > 0 && (
        <button type="button" onClick={() => void go('sample')} disabled={!!busy} className="flex items-center gap-2 rounded-full bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-60 sm:px-4 sm:py-2.5" data-try-samples>
          {busy === 'sample' ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} <span className={full ? 'hidden sm:inline' : ''}>Жишээгээр шалгах</span>
          {full && <span className="sm:hidden">Жишээ</span>}
        </button>
      )}
      {uid && (
        <button type="button" onClick={() => void go('send')} disabled={!!busy} className="flex items-center gap-2 rounded-full bg-green-500 px-4 py-2 text-sm font-semibold text-black hover:bg-green-400 disabled:opacity-60 sm:px-5 sm:py-2.5" data-send-code>
          {busy === 'send' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Илгээх
        </button>
      )}
    </>
  );
  const judged = results && (
    <section className="space-y-2" aria-live="polite" data-judge>
      <p className="text-sm font-semibold" data-judge-sum>
        {busy ? `Шалгаж байна… ${done}/${list.length}` : passed === list.length ? `Бүх ${list.length} тест зөв!` : `${passed}/${list.length} тест давлаа`}
        {ran === 'send' && !busy && passed === list.length && ' Бодлогыг шийдлээ 🎉'}
      </p>
      <ol className="space-y-1.5">
        {results.map((r, i) =>
          r ? (
            <TestLine key={i} i={i} r={r} test={list[i]} show={list[i].sample} onLine={toLine} />
          ) : busy && i === done ? (
            <li key={i} className="flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
              <Loader2 size={15} className="animate-spin" /> Тест {i + 1}
            </li>
          ) : null,
        )}
      </ol>
      {!busy && passed < list.length && done < list.length && results[done - 1]?.verdict !== 'network' && results[done - 1]?.verdict !== 'compile' && (
        <p className="text-xs text-neutral-500">Алдаатай тест дээр шалгалт зогсдог. Засаад дахин илгээнэ үү.</p>
      )}
    </section>
  );
  const failed = error && (
    <p role="alert" className="text-sm text-red-300">
      {error}
    </p>
  );
  if (full)
    return (
      <FullShell
        title={p.title}
        onExit={exit}
        actions={buttons}
        editor={editor}
        panelTitle={view === 'text' ? 'Нөхцөл' : 'Үр дүн'}
        open={open}
        setOpen={setOpen}
        panel={
          <div className="space-y-3">
            <div className="flex rounded-full bg-neutral-900 p-0.5 text-xs" role="tablist" aria-label="Нөхцөл эсвэл үр дүн">
              {(
                [
                  ['text', 'Нөхцөл'],
                  ['results', 'Үр дүн'],
                ] as const
              ).map(([v, label]) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`flex-1 rounded-full px-3 py-1.5 font-medium ${view === v ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400'}`}>
                  {label}
                </button>
              ))}
            </div>
            {view === 'text' ? (
              <>
                {head}
                {statement}
              </>
            ) : (
              (judged ?? <p className="text-sm text-neutral-400">«Жишээ» эсвэл «Илгээх» дарахад энд гарна.</p>)
            )}
            {failed}
          </div>
        }
      />
    );
  return (
    <article className="space-y-4" data-code-problem-view={p.id}>
      <Link href="/code?tab=problems" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} /> Бүх бодлого
      </Link>
      <header>
        <h2 className="text-xl font-bold">{p.title}</h2>
        {head}
      </header>
      {statement}
      {editor}
      {!tests.length ? (
        <p className="rounded-xl bg-neutral-900 p-3 text-sm text-neutral-400">Багш энэ бодлогын тестийг оруулаагүй байна.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {buttons}
          {!uid && <span className="text-xs text-neutral-500">Сурагч «Илгээх» дарахад бүх тестээр шалгана. Та «Жишээгээр шалгах»-аар туршиж болно.</span>}
          <FullButton onClick={enter} />
        </div>
      )}
      {judged}
      {failed}
    </article>
  );
}

/** One test's result: right or what went wrong (a sample's input, the expected and the program's output shown). */
function TestLine({i, r, test, show, onLine}: {i: number; r: TestResult; test: {in: string; out?: string}; show: boolean; onLine?: (line: number) => void}) {
  const ok = r.verdict === 'ok';
  return (
    <li className={`rounded-lg px-3 py-2 text-sm ${ok ? 'bg-green-500/10' : 'bg-red-500/10'}`} data-test-line={r.verdict}>
      <p className={`flex items-center gap-2 font-medium ${ok ? 'text-green-300' : 'text-red-300'}`}>
        {ok ? <CircleCheck size={15} /> : <CircleX size={15} />}
        {r.verdict === 'compile' ? 'Кодонд алдаа байна' : `Тест ${i + 1}: ${VERDICT[r.verdict]}`}
        {r.ms !== undefined && r.verdict !== 'compile' && <span className="text-xs font-normal text-neutral-400">{r.ms} мс</span>}
      </p>
      {!ok && r.verdict === 'compile' && (
        <div className="mt-2">
          <ErrorList errors={compileErrors(r.err)} raw={r.err} onLine={onLine} />
        </div>
      )}
      {!ok && (r.verdict === 'runtime' || r.verdict === 'network') && <p className="mt-1 text-xs text-red-200">{r.err}</p>}
      {!ok && r.verdict === 'wrong' && show && (
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(
            [
              ['Оролт', test.in],
              ['Хүлээсэн', test.out ?? ''],
              ['Таны гаралт', r.got],
            ] as const
          ).map(([label, text]) => (
            <div key={label} className="min-w-0">
              <p className="text-xs text-neutral-400">{label}</p>
              <pre tabIndex={0} className="max-h-32 overflow-auto rounded-lg bg-black/50 p-2 font-mono text-xs">{text || ' '}</pre>
            </div>
          ))}
        </div>
      )}
      {!ok && r.verdict === 'wrong' && !show && <p className="mt-1 text-xs text-neutral-400">Далд тест: оролт, хариуг нь харуулахгүй. Онцгой тохиолдлуудыг (0, сөрөг тоо, их тоо) бодож үзээрэй.</p>}
    </li>
  );
}
