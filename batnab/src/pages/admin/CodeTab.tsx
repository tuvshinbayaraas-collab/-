import {ArrowDown, ArrowUp, Check, ChevronLeft, Code2, Eye, EyeOff, Loader2, Plus, Trash2, Wand2} from 'lucide-react';
import {useEffect, useState} from 'react';
import ReadyButton from '../../components/ReadyButton';
import CodeEditor, {CodeView} from '../../components/CodeEditor';
import Loading from '../../components/Loading';
import {Rich} from '../../components/TopicParts';
import {
  addCodeProblem,
  addCodeTest,
  deleteCodeProblem,
  deleteCodeTest,
  LIMITS,
  MAX_IO,
  MAX_TESTS,
  MAX_TEXT,
  MAX_TITLE,
  moveCodeProblem,
  publishCodeProblem,
  saveCodeProblem,
  saveCodeTest,
  useAllCodeSubs,
  useCodeProblems,
  useCodeOuts,
  useCodeTests,
  type CodeProblem,
  type CodeSub,
  type CodeTest,
} from '../../lib/code';
import {runCpp, stopReason, TEMPLATE} from '../../lib/cpp';
import {navigate, useLocation} from '../../lib/router';
import {shownName} from '../../lib/session';
import type {AdminData} from './data';

const go = (pid: string) => navigate(pid ? `/admin?tab=code&p=${encodeURIComponent(pid)}` : '/admin?tab=code');
const field = 'w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-blue-500';
const mono = 'w-full resize-y rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 font-mono text-[13px] outline-none focus:border-blue-500';
const SOLUTION = (pid: string) => `batnab.code.sol.${pid}`;

/**
 * «C++»: the teacher's programming problems: the statement, a time limit, tests (some shown as examples), published to
 * students («C++ › Бодлого» at /code), who send programs judged on the tests; here who solved what, and their code.
 * A solution pasted here fills in the tests' outputs (it is kept on this computer only, not on the site).
 */
export default function CodeTab({data}: {data: AdminData}) {
  const problems = useCodeProblems();
  const subs = useAllCodeSubs();
  const pid = useLocation().query.get('p');
  if (!problems || !subs) return <Loading small />;
  const p = pid ? problems.find((x) => x.id === pid) : undefined;
  if (pid && !p)
    return (
      <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">
        Энэ бодлого олдсонгүй.{' '}
        <button type="button" onClick={() => go('')} className="text-blue-400 underline">
          Бүх бодлого
        </button>
      </p>
    );
  return p ? <ProblemEditor p={p} subs={subs} data={data} /> : <ProblemList problems={problems} subs={subs} />;
}

function ProblemList({problems, subs}: {problems: CodeProblem[]; subs: Record<string, Record<string, CodeSub>>}) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const run = (f: Promise<unknown>) => void f.catch((e) => setError((e as Error).message));
  const solvedBy = (id: string) => Object.values(subs).filter((s) => s[id]?.solved).length;
  const tried = (id: string) => Object.values(subs).filter((s) => s[id]).length;
  return (
    <div className="space-y-4" data-code-tab>
      <section className="rounded-2xl bg-neutral-900 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <Code2 size={18} className="text-sky-300" /> C++ бодлого
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          Бодлогын нөхцөл, тестээ оруулаад нийтэлнэ. Сурагч «C++ › Бодлого» хэсэгт код бичиж «Илгээх» дарахад бүх тестээр шалгаж, давсан тестийн тоог энд харуулна. Код бичих, 11 хичээл нь бүгдэд нээлттэй.
        </p>
      </section>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          run(addCodeProblem(title, Math.max(0, ...problems.map((x) => x.order)) + 1).then((id) => go(id)));
          setTitle('');
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} placeholder="Шинэ бодлогын нэр, жишээ нь «A+B»" aria-label="Шинэ бодлогын нэр" className={`${field} min-w-0 flex-1`} />
        <ReadyButton submit missing={!title.trim() && 'Бодлогын нэрийг бичээрэй.'} className="flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400">
          <Plus size={15} /> Нэмэх
        </ReadyButton>
      </form>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {!problems.length ? (
        <p className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">Одоогоор бодлого алга.</p>
      ) : (
        <ol className="space-y-2">
          {problems.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-neutral-900 p-3" data-code-row={p.id}>
              <button type="button" onClick={() => go(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 font-bold text-sky-300">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block font-semibold [overflow-wrap:anywhere]">{p.title}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-400">
                    {p.published ? (
                      <span className="flex items-center gap-1 text-green-300">
                        <Eye size={12} /> Нийтэлсэн
                      </span>
                    ) : (
                      <span>Нийтлээгүй</span>
                    )}
                    <span>
                      {tried(p.id)} сурагч илгээсэн · {solvedBy(p.id)} шийдсэн
                    </span>
                  </span>
                </span>
              </button>
              <button type="button" disabled={i === 0} onClick={() => run(moveCodeProblem(problems, i, -1))} aria-label={`${p.title}: дээш`} className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 disabled:opacity-30">
                <ArrowUp size={16} />
              </button>
              <button type="button" disabled={i === problems.length - 1} onClick={() => run(moveCodeProblem(problems, i, 1))} aria-label={`${p.title}: доош`} className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 disabled:opacity-30">
                <ArrowDown size={16} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ProblemEditor({p, subs, data}: {p: CodeProblem; subs: Record<string, Record<string, CodeSub>>; data: AdminData}) {
  const tests = useCodeTests(p.id);
  const outs = useCodeOuts(p.id);
  const [title, setTitle] = useState(p.title);
  const [text, setText] = useState(p.text);
  const [error, setError] = useState('');
  useEffect(() => setTitle(p.title), [p.title]);
  useEffect(() => setText(p.text), [p.text]);
  const run = (f: Promise<unknown>) => void f.catch((e) => setError((e as Error).message));
  // Tests made before hidden tests had hashes: given theirs (and their output kept for the teacher) once seen here.
  const old = tests && outs ? tests.filter((t) => !t.hash) : [];
  useEffect(() => {
    if (tests && outs) for (const t of old) void saveCodeTest(p.id, t, outs, {}).catch(() => {});
    // Once per change in how many are left.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [old.length, !!outs]);
  if (!tests || !outs) return <Loading small />;
  const remove = () => {
    const n = Object.values(subs).filter((s) => s[p.id]).length;
    if (!confirm(`«${p.title}» бодлогыг тест${n ? `, ${n} сурагчийн илгээсэн код` : ''}-той нь устгах уу? Буцаах боломжгүй.`)) return;
    run(deleteCodeProblem(p, subs).then(() => go('')));
  };
  return (
    <div className="space-y-4" data-code-editor-view={p.id}>
      <button type="button" onClick={() => go('')} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ChevronLeft size={15} /> Бүх бодлого
      </button>
      <div className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 ${p.published ? 'bg-green-500/10' : 'bg-neutral-900'}`} data-code-publish={p.published ? 'on' : 'off'}>
        {p.published ? <Eye size={18} className="text-green-300" /> : <EyeOff size={18} className="text-neutral-400" />}
        <p className="min-w-0 flex-1 text-sm">
          {p.published ? <span className="font-semibold text-green-200">Нийтэлсэн. Сурагчид бодож байна.</span> : <span className="text-neutral-300">Нийтлээгүй. Зөвхөн та харна.</span>}
          {!tests.length && <span className="block text-amber-200">Тест алга: сурагч илгээж чадахгүй. Доор тест нэмнэ үү.</span>}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={p.published}
          aria-label="Сурагчдад нийтлэх"
          onClick={() => run(publishCodeProblem(p, !p.published))}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold ${p.published ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700' : 'bg-green-500 text-black hover:bg-green-400'}`}
        >
          {p.published ? 'Нийтлэлээс авах' : 'Нийтлэх'}
        </button>
        {p.published && (
          <button type="button" onClick={() => navigate(`/code?p=${encodeURIComponent(p.id)}`)} className="rounded-full px-3 py-1.5 text-sm font-medium text-blue-300 hover:bg-neutral-800">
            Сурагчаар харах
          </button>
        )}
      </div>
      <section className="space-y-3 rounded-2xl bg-neutral-900 p-4">
        <label className="block space-y-1">
          <span className="text-sm font-medium text-neutral-300">Нэр</span>
          <input value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== p.title && run(saveCodeProblem(p, {title}))} className={field} data-code-title />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium text-neutral-300">Нөхцөл (оролт, гаралтыг тодорхой бичнэ; томьёог $…$ дотор)</span>
          <textarea value={text} maxLength={MAX_TEXT} rows={7} onChange={(e) => setText(e.target.value)} onBlur={() => text !== p.text && run(saveCodeProblem(p, {text}))} className={`${field} resize-y leading-relaxed`} data-code-text />
        </label>
        {text.trim() && (
          <div className="rounded-xl bg-neutral-950/60 p-3">
            <p className="mb-1 text-xs text-neutral-500">Сурагчид ингэж харна:</p>
            <Rich text={text} className="text-sm leading-relaxed" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-neutral-300">Хугацааны хязгаар:</span>
          {LIMITS.map((ms) => (
            <button key={ms} type="button" aria-pressed={p.ms === ms} onClick={() => run(saveCodeProblem(p, {ms}))} className={`rounded-full px-3 py-1 ${p.ms === ms ? 'bg-neutral-600 text-neutral-50' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}>
              {ms / 1000} сек
            </button>
          ))}
        </div>
      </section>
      <Tests p={p} tests={tests} outs={outs} onError={setError} />
      <Solution p={p} tests={tests} outs={outs} onError={setError} />
      <Submissions p={p} subs={subs} data={data} />
      {error && <p className="text-sm text-red-300">Болсонгүй: {error}</p>}
      <button type="button" onClick={remove} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800 hover:text-red-300">
        <Trash2 size={14} /> Бодлогыг устгах
      </button>
    </div>
  );
}

/**
 * The tests: input and the right output each. «Жишээ» ones are shown in the statement; «Далд» (hidden) ones only judge:
 * students' browsers get their input and a hash of the output, never the output itself.
 */
function Tests({p, tests, outs, onError}: {p: CodeProblem; tests: CodeTest[]; outs: Record<string, string>; onError: (e: string) => void}) {
  const run = (f: Promise<unknown>) => void f.catch((e) => onError((e as Error).message));
  const samples = tests.filter((t) => t.sample).length;
  const add = (sample: boolean) => run(addCodeTest(p.id, {in: '', out: '', sample}));
  const button = 'flex flex-1 items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-700 py-3 text-sm font-semibold text-neutral-300 hover:border-blue-500 hover:text-blue-300';
  return (
    <section className="space-y-2" data-code-tests>
      <h3 className="text-sm font-semibold text-neutral-300">
        Тест ({tests.length}/{MAX_TESTS}): {samples} жишээ, {tests.length - samples} далд
      </h3>
      <p className="text-xs text-neutral-500">
        <span className="font-semibold text-sky-300">Жишээ</span> тестийн оролт, гаралт нөхцлийн доор харагдана. <span className="font-semibold text-violet-300">Далд</span> тестийг сурагч харахгүй: кодыг нь
        шалгахад л ашиглана, хариуг нь сурагчийн хөтөч ч мэдэхгүй. Гаралтыг хоосон зай, мөрийн төгсгөлөөс үл хамааран харьцуулна.
      </p>
      <ol className="space-y-2">
        {tests.map((t, i) => (
          <TestRow key={t.id} n={i + 1} t={t} out={outs[t.id] ?? t.out ?? ''} outs={outs} pid={p.id} onError={onError} />
        ))}
      </ol>
      {tests.length < MAX_TESTS && (
        <div className="flex gap-2">
          <button type="button" onClick={() => add(true)} className={button} data-add-sample>
            <Plus size={16} /> Жишээ тест
          </button>
          <button type="button" onClick={() => add(false)} className={button} data-add-hidden>
            <Plus size={16} /> Далд тест
          </button>
        </div>
      )}
    </section>
  );
}

function TestRow({n, t, out, outs, pid, onError}: {n: number; t: CodeTest; out: string; outs: Record<string, string>; pid: string; onError: (e: string) => void}) {
  const [input, setInput] = useState(t.in);
  const [output, setOutput] = useState(out);
  useEffect(() => setInput(t.in), [t.in]);
  useEffect(() => setOutput(out), [out]);
  const run = (f: Promise<unknown>) => void f.catch((e) => onError((e as Error).message));
  const kinds: [boolean, string][] = [
    [true, 'Жишээ'],
    [false, 'Далд'],
  ];
  return (
    <li className={`space-y-2 rounded-2xl border-l-4 bg-neutral-900 p-3 ${t.sample ? 'border-sky-500' : 'border-violet-500'}`} data-test={t.id} data-test-kind={t.sample ? 'sample' : 'hidden'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Тест {n}</span>
        <div className="flex rounded-full bg-neutral-800 p-0.5 text-xs" role="radiogroup" aria-label={`Тест ${n}: жишээ эсвэл далд`}>
          {kinds.map(([sample, label]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={t.sample === sample}
              onClick={() => t.sample !== sample && run(saveCodeTest(pid, t, outs, {sample}))}
              className={`rounded-full px-2.5 py-1 font-medium ${t.sample === sample ? (sample ? 'bg-sky-600 text-white' : 'bg-violet-600 text-white') : 'text-neutral-400'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-neutral-500">{t.sample ? 'Сурагч харна' : 'Сурагч харахгүй'}</span>
        <button type="button" onClick={() => run(deleteCodeTest(pid, t.id))} aria-label={`Тест ${n}-ийг устгах`} className="ml-auto rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-300">
          <Trash2 size={15} />
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs text-neutral-400">Оролт</span>
          <textarea value={input} maxLength={MAX_IO} rows={3} spellCheck={false} onChange={(e) => setInput(e.target.value)} onBlur={() => input !== t.in && run(saveCodeTest(pid, t, outs, {in: input}))} className={mono} data-test-in />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-neutral-400">Зөв гаралт</span>
          <textarea value={output} maxLength={MAX_IO} rows={3} spellCheck={false} onChange={(e) => setOutput(e.target.value)} onBlur={() => output !== out && run(saveCodeTest(pid, t, outs, {out: output}))} className={mono} data-test-out />
        </label>
      </div>
    </li>
  );
}

/**
 * «Шийдлээр гаралт гаргах»: the teacher's own solution run on every test's input, its output put as the right one.
 * The solution stays on this computer (it would show students the answer).
 */
function Solution({p, tests, outs, onError}: {p: CodeProblem; tests: CodeTest[]; outs: Record<string, string>; onError: (e: string) => void}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(() => {
    try {
      return localStorage.getItem(SOLUTION(p.id)) ?? TEMPLATE;
    } catch {
      return TEMPLATE;
    }
  });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    try {
      localStorage.setItem(SOLUTION(p.id), code);
    } catch {
      // Kept for this visit only.
    }
  }, [p.id, code]);
  const fill = async () => {
    setBusy(true);
    setNote('');
    let done = 0;
    for (const [i, t] of tests.entries()) {
      setNote(`Тест ${i + 1}/${tests.length} ажиллаж байна…`);
      const r = await runCpp(code, t.in);
      if (r.kind !== 'ok') {
        setNote(`Тест ${i + 1} дээр зогслоо: ${r.kind === 'compile' ? 'хөрвүүлэлтийн алдаа' : r.kind === 'timeout' ? 'хугацаа хэтэрсэн' : r.kind === 'network' ? r.err : stopReason(r.code, r.err)}. ${done} тестийн гаралтыг бөглөсөн.`);
        setBusy(false);
        return;
      }
      await saveCodeTest(p.id, t, outs, {out: r.out.replace(/\s+$/, '\n')}).catch((e) => onError((e as Error).message));
      done++;
    }
    setNote(`${done} тестийн гаралтыг бөглөлөө.`);
    setBusy(false);
  };
  return (
    <section className="rounded-2xl bg-neutral-900 p-4" data-solution>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 text-left text-sm font-semibold">
        <Wand2 size={16} className="text-violet-300" /> Шийдлээр гаралт гаргах
        <span className="ml-auto text-xs font-normal text-neutral-400">{open ? 'Хураах' : 'Нээх'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-neutral-400">Өөрийн шийдлийг энд бичээд дарахад тест бүрийн оролтоор ажиллуулж, гаралтыг нь «Зөв гаралт» болгоно. Шийдэл энэ компьютер дээр л хадгалагдана, сайтад орохгүй.</p>
          <CodeEditor value={code} onChange={setCode} rows={10} label="Багшийн шийдэл" />
          <button type="button" onClick={() => void fill()} disabled={busy || !tests.length} className="flex items-center gap-2 rounded-full bg-violet-500 px-4 py-2 text-sm font-semibold text-black hover:bg-violet-400 disabled:opacity-50" data-fill-outputs>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {tests.length} тестийн гаралтыг бөглөх
          </button>
          {note && (
            <p className="text-sm text-neutral-300" role="status" data-fill-note>
              {note}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Who sent what: each student's last program for the problem, the most tests passed, solved or not. */
function Submissions({p, subs, data}: {p: CodeProblem; subs: Record<string, Record<string, CodeSub>>; data: AdminData}) {
  const [shown, setShown] = useState<string | null>(null);
  const rows = Object.entries(subs)
    .flatMap(([uid, s]) => (s[p.id] ? [{uid, s: s[p.id], name: shownName(data.students.find((x) => x.uid === uid)?.profile)}] : []))
    .sort((a, b) => Number(b.s.solved) - Number(a.s.solved) || b.s.best - a.s.best || a.s.at - b.s.at);
  return (
    <section className="space-y-2" data-code-subs>
      <h3 className="text-sm font-semibold text-neutral-300">Илгээсэн сурагчид ({rows.length})</h3>
      {!rows.length ? (
        <p className="text-sm text-neutral-500">Одоогоор хэн ч илгээгээгүй.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.uid} className="rounded-xl bg-neutral-900 px-3 py-2" data-code-sub={r.uid}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{r.name}</span>
                <span className={r.s.solved ? 'text-green-300' : 'text-amber-200'}>{r.s.solved ? 'Шийдсэн ✓' : `${r.s.best}/${r.s.total} тест`}</span>
                <span className="text-xs text-neutral-500">{new Date(r.s.at).toLocaleString('mn-MN', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'})}</span>
                <button type="button" onClick={() => setShown(shown === r.uid ? null : r.uid)} aria-expanded={shown === r.uid} className="rounded-full px-2.5 py-1 text-xs font-medium text-blue-300 hover:bg-neutral-800">
                  {shown === r.uid ? 'Хаах' : 'Код харах'}
                </button>
              </div>
              {shown === r.uid && (
                <>
                  <p className="mt-1 text-xs text-neutral-400">Сүүлд илгээсэн код ({r.s.passed}/{r.s.total} тест давсан):</p>
                  <CodeView code={r.s.code} className="mt-1 max-h-80 overflow-auto rounded-lg bg-black/50 p-3" />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
