import {BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, CircleX, Code2, ListChecks, Loader2, Play, RotateCcw, Send, Terminal} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import CodeEditor, {CodeView} from '../components/CodeEditor';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import {Rich} from '../components/TopicParts';
import {LESSONS, lessonOf, type Lesson} from '../code/lessons';
import {saltOf, sendCode, useCodeTests, useMyCodeSubs, usePublishedCodeProblems, type CodeProblem, type CodeSub} from '../lib/code';
import {judge, runCpp, stopReason, TEMPLATE, VERDICT, type RunResult, type TestResult} from '../lib/cpp';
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
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-sm font-medium sm:px-3 ${tab === id ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
          >
            <span className="hidden sm:inline">{icon}</span> {label}
          </Link>
        ))}
      </nav>
      {tab === 'play' ? <Playground /> : tab === 'learn' ? <Lessons id={q.get('l')} /> : <Problems pid={q.get('p')} />}
    </div>
  );
}

// ---- writing and running

/** Compiler messages read plainly: «<source>:2:21: error: …» → «2-р мөр: …», notes and the source quoted left out. */
export function compileErrors(err: string) {
  const out: {line: number; text: string}[] = [];
  for (const l of err.split('\n')) {
    const m = /^<source>:(\d+):\d+: (?:fatal )?error: (.*)$/.exec(l.trim()) ?? /^[^:]*\.cpp:(\d+):\d+: (?:fatal )?error: (.*)$/.exec(l.trim());
    if (m) out.push({line: Number(m[1]), text: m[2]});
  }
  return out;
}

function Output({r}: {r: RunResult}) {
  const errors = r.kind === 'compile' ? compileErrors(r.err) : [];
  const head =
    r.kind === 'ok'
      ? `Ажиллалаа${r.ms !== undefined ? ` · ${r.ms} мс` : ''}`
      : r.kind === 'compile'
        ? 'Хөрвүүлэлтийн алдаа: кодоо засна уу'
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
      {errors.length > 0 && (
        <ul className="space-y-1 text-sm">
          {errors.slice(0, 8).map((e, i) => (
            <li key={i} className="rounded-lg bg-red-500/10 px-3 py-1.5 text-red-200">
              <span className="font-semibold">{e.line}-р мөр:</span> <span className="font-mono text-[13px]">{e.text}</span>
            </li>
          ))}
        </ul>
      )}
      {r.kind !== 'compile' && (
        <pre tabIndex={0} className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-black/60 p-3 font-mono text-[13px] text-neutral-100" data-stdout>
          {r.out || <span className="text-neutral-500">(юу ч хэвлээгүй)</span>}
        </pre>
      )}
      {(r.kind === 'compile' ? !errors.length : r.kind !== 'ok' && r.kind !== 'network' && r.err) && (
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
  const stop = useRef<AbortController | null>(null);
  useEffect(() => keep(PLAY, code), [code]);
  useEffect(() => keep(PLAY_IN, input), [input]);
  useEffect(() => () => stop.current?.abort(), []);
  const run = async () => {
    if (busy) return;
    stop.current = new AbortController();
    setBusy(true);
    setResult(null);
    try {
      setResult(await runCpp(code, input, stop.current.signal));
    } catch {
      // Left the page.
    }
    setBusy(false);
  };
  return (
    <div className="space-y-3" data-playground>
      <CodeEditor value={code} onChange={setCode} onRun={() => void run()} />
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
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void run()} disabled={busy} className="flex items-center gap-2 rounded-full bg-green-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-green-400 disabled:opacity-60" data-run>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} {busy ? 'Ажиллаж байна…' : 'Ажиллуулах'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (code === TEMPLATE || confirm('Кодоо арилгаад шинээр эхлэх үү?')) {
              setCode(TEMPLATE);
              setResult(null);
            }
          }}
          className="flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm text-neutral-300 hover:bg-neutral-800"
        >
          <RotateCcw size={15} /> Шинэ
        </button>
        <span className="hidden text-xs text-neutral-500 sm:inline">Ctrl+Enter дарж ч ажиллуулна</span>
      </div>
      {result && <Output r={result} />}
      <p className="text-xs text-neutral-500">Код Compiler Explorer (godbolt.org) дээр GCC 13, C++17-оор хөрвөж ажиллана. Хэдэн секунд болж магадгүй.</p>
    </div>
  );
}

// ---- lessons

function Lessons({id}: {id: string | null}) {
  const lesson = lessonOf(id);
  if (!lesson)
    return (
      <ol className="grid gap-2 sm:grid-cols-2" data-lessons>
        {LESSONS.map((l, i) => (
          <li key={l.id}>
            <Link href={`/code?tab=learn&l=${l.id}`} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-lesson={l.id}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 font-bold text-sky-300">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{l.title}</span>
                <span className="block truncate text-sm text-neutral-400">{l.brief}</span>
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
  return (
    <article className="space-y-4" data-code-problem-view={p.id}>
      <Link href="/code?tab=problems" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} /> Бүх бодлого
      </Link>
      <header>
        <h2 className="text-xl font-bold">{p.title}</h2>
        <p className="text-xs text-neutral-400">
          Хугацаа: {p.ms / 1000} сек · {tests.length} тест{tests.length > samples.length ? ` (${tests.length - samples.length} нь далд)` : ''}
          {sub && <span className={sub.solved ? 'text-green-300' : 'text-amber-200'}> · {sub.solved ? 'Шийдсэн ✓' : `Хамгийн их ${sub.best}/${sub.total} тест давсан`}</span>}
        </p>
      </header>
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
      <CodeEditor value={code} onChange={setCode} onRun={() => void go('sample')} />
      {!tests.length ? (
        <p className="rounded-xl bg-neutral-900 p-3 text-sm text-neutral-400">Багш энэ бодлогын тестийг оруулаагүй байна.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {samples.length > 0 && (
            <button type="button" onClick={() => void go('sample')} disabled={!!busy} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2.5 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-60" data-try-samples>
              {busy === 'sample' ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Жишээгээр шалгах
            </button>
          )}
          {uid ? (
            <button type="button" onClick={() => void go('send')} disabled={!!busy} className="flex items-center gap-2 rounded-full bg-green-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-green-400 disabled:opacity-60" data-send-code>
              {busy === 'send' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Илгээх
            </button>
          ) : (
            <span className="text-xs text-neutral-500">Сурагч «Илгээх» дарахад бүх тестээр шалгана. Та «Жишээгээр шалгах»-аар туршиж болно.</span>
          )}
        </div>
      )}
      {results && (
        <section className="space-y-2" aria-live="polite" data-judge>
          <p className="text-sm font-semibold" data-judge-sum>
            {busy ? `Шалгаж байна… ${done}/${list.length}` : passed === list.length ? `Бүх ${list.length} тест зөв!` : `${passed}/${list.length} тест давлаа`}
            {ran === 'send' && !busy && passed === list.length && ' Бодлогыг шийдлээ 🎉'}
          </p>
          <ol className="space-y-1.5">
            {results.map((r, i) =>
              r ? (
                <TestLine key={i} i={i} r={r} test={list[i]} show={list[i].sample} />
              ) : busy && i === done ? (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
                  <Loader2 size={15} className="animate-spin" /> Тест {i + 1}
                </li>
              ) : null,
            )}
          </ol>
          {!busy && passed < list.length && done < list.length && results[done - 1]?.verdict !== 'network' && <p className="text-xs text-neutral-500">Алдаатай тест дээр шалгалт зогсдог. Засаад дахин илгээнэ үү.</p>}
        </section>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </article>
  );
}

/** One test's result: right or what went wrong (a sample's input, the expected and the program's output shown). */
function TestLine({i, r, test, show}: {i: number; r: TestResult; test: {in: string; out?: string}; show: boolean}) {
  const ok = r.verdict === 'ok';
  const errors = r.verdict === 'compile' ? compileErrors(r.err) : [];
  return (
    <li className={`rounded-lg px-3 py-2 text-sm ${ok ? 'bg-green-500/10' : 'bg-red-500/10'}`} data-test-line={r.verdict}>
      <p className={`flex items-center gap-2 font-medium ${ok ? 'text-green-300' : 'text-red-300'}`}>
        {ok ? <CircleCheck size={15} /> : <CircleX size={15} />}
        Тест {i + 1}: {VERDICT[r.verdict]}
        {r.ms !== undefined && r.verdict !== 'compile' && <span className="text-xs font-normal text-neutral-400">{r.ms} мс</span>}
      </p>
      {!ok && r.verdict === 'compile' && (
        <ul className="mt-1 space-y-0.5">
          {(errors.length ? errors : [{line: 0, text: r.err.split('\n').slice(0, 4).join(' ')}]).slice(0, 5).map((e, k) => (
            <li key={k} className="font-mono text-xs text-red-200">
              {e.line ? `${e.line}-р мөр: ` : ''}
              {e.text}
            </li>
          ))}
        </ul>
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
