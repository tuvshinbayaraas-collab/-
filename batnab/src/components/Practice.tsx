import {BookOpenCheck, Check, CheckCheck, NotebookPen, Shuffle, X} from 'lucide-react';
import {lazy, Suspense, useEffect, useState, type ReactNode} from 'react';
import {auth} from '../lib/firebase';
import {choiceAt, useKeys} from '../lib/keys';
import {useLearnIndex} from '../lib/learn';
import {addMistakes, isDue, LAST_BOX, mistakeId, NOTE_MAX, reviewed, setNote, setWhy, STEPS, daysAt, useMistakes, whenNext, WHYS, type Mistake, mistakeExists, type Why} from '../lib/mistakes';
import {useMyResults} from '../lib/results';
import {learnedOne, type Stats} from '../lib/stats';
import {dayLabel} from '../lib/time';
import {Link} from '../lib/router';
import {problemNo, useProgress, type Problem, type Topic} from '../lib/topics';
import {loadTest, testInfo} from '../tests';
import {hintOf} from '../tests/hints';
import type {EarlyHint} from './HelpLadder';
import {SKILLS, skillOf} from '../tests/skills';
import type {Test} from '../tests/types';
import AskButton from './Ask';
import ReportButton from './ReportMistake';

// The problem's body (math typesetting) loads after the notebook's list has painted.
const HelpLadder = lazy(() => import('./HelpLadder'));
const HintBefore = lazy(() => import('./HelpLadder').then((m) => ({default: m.HintBefore})));
const QuestionCard = lazy(() => import('./QuestionCard'));
const ProblemView = lazy(() => import('./TopicParts').then((m) => ({default: m.ProblemView})));
const BodyWait = <div className="h-40 animate-pulse rounded-2xl bg-neutral-900" aria-hidden />;

const tests = new Map<string, Promise<Test | undefined>>();
const useTest = (id: string | undefined) => {
  const [t, setT] = useState<Test | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    let live = true;
    if (!tests.has(id)) tests.set(id, loadTest(id) ?? Promise.resolve(undefined));
    tests.get(id)!.then(
      (x) => live && setT(x ?? null),
      () => live && setT(null),
    );
    return () => {
      live = false;
    };
  }, [id]);
  return t;
};

/**
 * Looks a notebook problem up by id, falling back to how it was when last seen: one learned (and so out of the
 * notebook) while on screen stays there with its outcome.
 */
export function useLastSeen(mistakes: Mistake[] | null) {
  const [seen, setSeen] = useState<Record<string, Mistake>>({});
  useEffect(() => {
    if (mistakes?.length) setSeen((s) => ({...s, ...Object.fromEntries(mistakes.map((m) => [m.id, m]))}));
  }, [mistakes]);
  return (id: string) => mistakes?.find((m) => m.id === id) ?? seen[id];
}

/** Where a notebook problem came from, for its heading. */
export function mistakeLabel(m: {s: 'p' | 't'; t: string; q: string}, topics: Topic[] | null) {
  if (m.s === 't') return `${testInfo(m.t)?.title ?? m.t} · ${Number(m.q) + 1}-р бодлого`;
  const t = topics?.find((x) => x.id === m.t);
  const i = t?.problems.findIndex((p) => p.id === m.q) ?? -1;
  return t && i >= 0 ? `${t.title} · ${problemNo(t.problems, i)}-р бодлого` : 'Сэдвийн бодлого';
}

/** What a notebook problem is on, to group and filter by: a test question's topic, or the teacher's topic. */
export function mistakeTopic(m: Mistake, topics: Topic[] | null): {key: string; name: string} {
  if (m.s === 't') {
    const s = skillOf(m.t, Number(m.q));
    return s ? {key: `s:${s}`, name: SKILLS[s]} : {key: 's:?', name: 'Бусад'};
  }
  return {key: `p:${m.t}`, name: topics?.find((t) => t.id === m.t)?.title ?? 'Сэдэв'};
}

export {mistakeExists} from '../lib/mistakes';

/** A number from an id, the same every time (to pick the same similar problem on every visit). */
const pickFrom = <T,>(id: string, list: T[]) => {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};

/**
 * A problem solved the same way, for the notebook's last step (so a remembered answer doesn't count as learned): a
 * test question's twin in the other variant (Тест 1.А №7 ↔ 1.Б №7) when its key can be read, else a question on the
 * same topic from a test the student has taken (not one still in the notebook); a topic problem: another of the
 * topic's problems the student has answered. Undefined while looking; null: none to be had.
 */
function useSimilar(m: Mistake, on: boolean, topics: Topic[]) {
  const uid = auth.currentUser?.uid;
  const results = useMyResults();
  const mistakes = useMistakes(on ? uid : undefined);
  const progress = useProgress(on && m.s === 'p' ? uid : undefined);
  const twin = m.s === 't' ? m.t.charAt(0) + (m.t.charAt(1) === 'A' ? 'B' : 'A') : '';
  const pool = m.s === 't' ? [...new Set([m.t, twin, ...(results ?? []).map((r) => r.test), ...(mistakes ?? []).filter((x) => x.s === 't').map((x) => x.t)])].filter((t) => testInfo(t)) : [];
  const keys = useKeys(on ? pool : []);
  if (!on) return null;
  const busy = new Set((mistakes ?? []).filter((x) => !x.done).map((x) => x.id));
  if (m.s === 't') {
    if (!results || !mistakes || pool.some((t) => keys[t] === undefined)) return undefined;
    const q = Number(m.q);
    if (keys[twin] && choiceAt(keys[twin], q) !== null && !busy.has(mistakeId('t', twin, String(q)))) return {s: 't' as const, t: twin, q: String(q), twin: true};
    const skill = skillOf(m.t, q);
    const same: {s: 't'; t: string; q: string; twin: boolean}[] = [];
    for (const t of pool) {
      const key = keys[t];
      if (!key || !skill) continue;
      for (let i = 0; i < testInfo(t)!.count; i++)
        if (skillOf(t, i) === skill && !(t === m.t && i === q) && choiceAt(key, i) !== null && !busy.has(mistakeId('t', t, String(i)))) same.push({s: 't', t, q: String(i), twin: false});
    }
    return same.length ? pickFrom(m.id, same) : null;
  }
  if (!progress || !mistakes) return undefined;
  const t = topics.find((x) => x.id === m.t);
  const others = (t?.problems ?? []).filter((p) => p.id !== m.q && p.k && progress[m.t]?.[p.id] && !busy.has(mistakeId('p', m.t, p.id)));
  const p = others.length ? pickFrom(m.id, others) : null;
  return p ? {s: 'p' as const, t: m.t, q: p.id, twin: false} : null;
}

/** What a notebook problem showed and how its answer was counted (`right` unknown: counted on another page or device),
 * and the step it moved to. */
type Counted = {it: {s: 'p' | 't'; t: string; q: string; twin: boolean}; last: boolean; right?: boolean; hinted?: boolean; learned?: boolean; box?: number};
// The notebook problems answered during this visit (by student and mistake id). An answer counts once: seen again (on
// another tile, with a topic picked, back on the page), the problem says how it was counted, and is only practice.
const countedNow = new Map<string, Counted>();
// Those whose hint was opened before the answer that counts: right, they don't move up a step.
const hintedNow = new Set<string>();
// Those «Яагаад алдсан бэ?» was put to in this sitting (by student and mistake id): three problems at most, so it
// doesn't tire. The same one shown again takes no new place.
const askedNow = new Set<string>();
const ASKS = 3;
function takeAsk(uid: string | undefined, id: string) {
  const key = `${uid}/${id}`;
  if (!askedNow.has(key) && [...askedNow].filter((k) => k.startsWith(`${uid}/`)).length >= ASKS) return false;
  askedNow.add(key);
  return true;
}

/**
 * One notebook problem solved again. Wrong, it says so, then helps on request: a hint, the steps (a test question's
 * written for it, never its answer; a topic problem's from the teacher's solution, then the answer), and a try again
 * that isn't counted. At the last step before learned it asks a similar problem instead. `practice`: a learned one
 * looked at again (nothing recorded). Either way the notebook moves it on (`onDone`). The first answer is the one
 * counted; once it is, the problem on screen stays the one answered (not the similar one its new step would bring).
 * Solved right (the first time or on a try again) with no reason given yet, its card asks why it went wrong.
 */
export function MistakeItem({
  m,
  topics,
  testKey,
  stats,
  practice,
  onDone,
}: {
  m: Mistake;
  topics: Topic[];
  testKey?: string | null;
  stats: Stats | null;
  practice?: boolean;
  onDone?: (right: boolean, learned: boolean) => void;
}) {
  const uid = auth.currentUser?.uid;
  const key = `${uid}/${m.id}`;
  // Counted before this was shown (here, or no longer due: done on another page or device): practice only.
  const [before] = useState<Counted | undefined>(() =>
    practice ? undefined : (countedNow.get(key) ?? (isDue(m) ? undefined : {it: {s: m.s, t: m.t, q: m.q, twin: false}, last: false})),
  );
  const [mine, setMine] = useState<Counted | undefined>(undefined);
  // The card asks «Яагаад алдсан бэ?»: set once it is solved right, and it stays with the reason picked.
  const [asked, setAsked] = useState(false);
  const counted = before ?? mine;
  const mistakes = useMistakes(practice ? undefined : uid);
  // The last step, now (until it is answered: then as it was).
  const lastNow = !practice && m.box >= LAST_BOX;
  const similar = useSimilar(m, lastNow && !counted, topics);
  const last = counted ? counted.last : lastNow;
  // The last step: a similar problem in this one's place (or, with none to be had, this one again).
  const it = counted?.it ?? (lastNow && similar ? similar : {s: m.s, t: m.t, q: m.q, twin: false});
  const other = it.s !== m.s || it.t !== m.t || it.q !== m.q;
  // The similar problem's test key (its own test's, when it is another test).
  const simKeys = useKeys(it.s === 't' && it.t !== m.t ? [it.t] : []);
  const finish = async (right: boolean) => {
    if (practice || before || countedNow.has(key) || !isDue(m)) return onDone?.(right, false);
    const hinted = hintedNow.has(key);
    const c: Counted = {it, last, right, hinted, box: right ? (hinted ? m.box : Math.min(m.box + 1, STEPS)) : 0};
    countedNow.set(key, c);
    setMine(c);
    const learned = await reviewed(m, right, hinted).catch(() => false);
    if (learned) {
      c.learned = true;
      setMine({...c});
      await learnedOne(stats).catch(() => {});
    }
    // Wrong on the similar one: it goes in the notebook too.
    if (!right && last && other) await addMistakes([{s: it.s, t: it.t, q: it.q}], mistakes).catch(() => {});
    onDone?.(right, learned);
  };
  const early: EarlyHint = {
    opened: hintedNow.has(key),
    counts: !practice && !counted,
    onOpen: () => {
      if (!practice && !counted && !countedNow.has(key) && isDue(m)) hintedNow.add(key);
    },
  };
  const label = mistakeLabel(m, topics);
  // How far on the way to «Сурсан» (learned: every step), once the first step is made.
  const step = m.done ? STEPS : m.box;
  const boxes = step > 0 && (
    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({length: STEPS}, (_, i) => (
          <span key={i} className={`h-1.5 w-4 rounded-full ${i < step ? 'bg-blue-500' : 'bg-neutral-700'}`} />
        ))}
      </span>
      <span className="text-xs tabular-nums text-neutral-400">
        {step}/{STEPS} шат
      </span>
    </span>
  );
  if (!counted && lastNow && similar === undefined) return <div className="h-40 animate-pulse rounded-2xl bg-neutral-900" />;
  const banner = last && (
    <p className="flex items-start gap-2 rounded-xl bg-violet-500/10 px-3 py-2 text-sm text-violet-100">
      <Shuffle size={16} className="mt-0.5 shrink-0 text-violet-300" />
      <span>{other ? `Сүүлийн шат. Энэ бол «${label}»-тэй ${it.twin ? 'ижил аргаар бодогддог' : 'ижил сэдвийн'} өөр бодлого. Зөв бодвол сурсанд тооцно.` : 'Сүүлийн шат. Зөв бодвол сурсанд тооцно.'}</span>
    </p>
  );
  // Shown again after it was counted: how it went, and that this try is practice.
  const was =
    before &&
    (before.right === false
      ? 'Буруу гэж тоологдсон. Маргааш дахин гарна.'
      : before.learned || (before.right === undefined && m.done)
        ? 'Энэ бодлогыг сурсанд тооцсон.'
        : before.right
          ? `Зөв гэж тоологдсон. Дараагийн давталт: ${dayLabel(m.next)}.`
          : `Энэ бодлогыг давтсан. Дараагийн давталт: ${dayLabel(m.next)}.`);
  const heading = other ? `Төстэй бодлого · ${mistakeLabel(it, topics)}` : label;
  const solved = () => {
    if (!practice && !m.why && takeAsk(uid, m.id)) setAsked(true);
  };
  const tools = <NotebookTools m={m} asked={asked} />;
  // Counted just now: where it went (wrong: the problem itself says tomorrow).
  const nextAt = (box: number) => whenNext(Date.now() + daysAt(box) * 86_400_000 - 1000, Date.now());
  const moved =
    mine?.right &&
    (mine.learned
      ? 'Сурсанд орлоо.'
      : mine.hinted
        ? `Сануулгатай тул шат ахисангүй. Дараагийн давталт: ${nextAt(mine.box || 1)}.`
        : `Шат ${mine.box}/${STEPS}. Дараагийн давталт: ${nextAt(mine.box ?? 0)}.${mine.box === LAST_BOX ? ' Тэр үед төстэй бодлого гарна, зөв бодвол «Сурсан»-д орно.' : ''}`);
  return (
    <div className="space-y-2" role="group" aria-label={heading}>
      {was ? (
        <p className="flex items-start gap-2 rounded-xl bg-neutral-800/70 px-3 py-2 text-sm text-neutral-200">
          <CheckCheck size={16} className="mt-0.5 shrink-0 text-neutral-400" />
          <span>{was} Одоо бодсон нь тоологдохгүй.</span>
        </p>
      ) : (
        banner
      )}
      {it.s === 'p' ? (
        <TopicProblem tid={it.t} pid={it.q} topics={topics} heading={heading} boxes={boxes} tools={tools} early={early} onAnswered={finish} onSolved={solved} practice={practice || !!before} />
      ) : (
        <TestQuestion test={it.t} q={Number(it.q)} label={heading} testKey={it.t === m.t ? testKey : simKeys[it.t]} boxes={boxes} tools={tools} early={early} onAnswered={finish} onSolved={solved} practice={practice || !!before} />
      )}
      {moved && (
        <p role="status" className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${mine?.learned ? 'bg-green-500/10 text-green-200' : 'bg-violet-500/10 text-violet-100'}`}>
          <CheckCheck size={16} className={`mt-0.5 shrink-0 ${mine?.learned ? 'text-green-300' : 'text-violet-300'}`} />
          <span>{moved}</span>
        </p>
      )}
    </div>
  );
}

function TopicProblem({
  tid,
  pid,
  topics,
  heading,
  boxes,
  tools,
  early,
  onAnswered,
  onSolved,
  practice,
}: {
  tid: string;
  pid: string;
  topics: Topic[];
  heading: string;
  boxes: ReactNode;
  tools: ReactNode;
  early: EarlyHint;
  onAnswered: (right: boolean) => void;
  /** An answer just checked right (the one that counts, or a try after it). */
  onSolved: () => void;
  practice?: boolean;
}) {
  const t = topics.find((x) => x.id === tid);
  const p: Problem | undefined = t?.problems.find((x) => x.id === pid);
  if (!t || !p) return null;
  return (
    <div className="space-y-1">
      {boxes && <div className="flex items-center justify-end px-1">{boxes}</div>}
      <Suspense fallback={BodyWait}>
        <ol>
          <ProblemView tid={t.id} p={p} num={0} heading={heading} review={onAnswered} onTry={(a) => a.ok && onSolved()} counts={!practice} ask={heading} stepped={!practice} tools={tools} early={early} />
        </ol>
      </Suspense>
    </div>
  );
}

/**
 * A test question in the notebook: pick, check (the first check counts); wrong, a hint, then the steps, and a try
 * again (practice). Tests never show their right answers, so neither does this card: after the steps, when the test has
 * solutions in «Сурах», a link opens the whole solution there.
 */
function TestQuestion({
  test: tid,
  q: qi,
  label,
  testKey,
  boxes,
  tools,
  early,
  onAnswered,
  onSolved,
  practice,
}: {
  test: string;
  q: number;
  label: string;
  testKey?: string | null;
  boxes: ReactNode;
  tools: ReactNode;
  early: EarlyHint;
  onAnswered: (right: boolean) => void;
  onSolved: () => void;
  practice?: boolean;
}) {
  const test = useTest(tid);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  // The first check is what counts; later tries are practice.
  const [counted, setCounted] = useState(false);
  const [help, setHelp] = useState(early.opened ? 1 : 0);
  const learn = useLearnIndex();
  // Pressed before picking: says what's missing instead of being greyed out unexplained.
  const [need, setNeed] = useState(false);
  if (test === undefined || testKey === undefined) return <div className="h-40 animate-pulse rounded-2xl bg-neutral-900" />;
  const q = test?.questions[qi];
  if (!q) return null;
  const right = testKey ? choiceAt(testKey, qi) : null;
  const ok = checked && pick === right;
  const hint = hintOf(tid, qi);
  const check = () => {
    if (pick === null) return setNeed(true);
    setChecked(true);
    if (pick === right) onSolved();
    if (!counted) {
      setCounted(true);
      onAnswered(pick === right);
    }
  };
  const retry = () => {
    setChecked(false);
    setPick(null);
  };
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 px-1 text-sm">
        <span className="font-semibold">{label}</span>
        {boxes}
      </div>
      <Suspense fallback={BodyWait}>
      <ol>
        <QuestionCard
          num={qi + 1}
          q={q}
          chosen={pick}
          checked={checked}
          correct={right}
          onChoose={checked ? undefined : (ci) => setPick(pick === ci ? null : ci)}
          // In the card, as a topic problem's: checking, how it went, help, and asking the teacher.
          footer={
            <div className="w-full space-y-3">
              <div className="flex w-full flex-wrap items-center gap-3">
                {!checked ? (
                  <>
                    <button
                      disabled={right === null}
                      aria-disabled={pick === null || undefined}
                      aria-label={`Шалгах: ${label}`}
                      onClick={check}
                      className={`btn min-w-28 ${pick === null ? 'btn-quiet text-neutral-400' : 'btn-main'}`}
                    >
                      Шалгах
                    </button>
                    {hint && (
                      <Suspense fallback={null}>
                        <HintBefore
                          hint={hint.hint}
                          open={help >= 1}
                          counts={early.counts}
                          onOpen={() => {
                            setHelp(1);
                            early.onOpen();
                          }}
                        />
                      </Suspense>
                    )}
                    {need && pick === null && right !== null && (
                      <span role="status" className="text-sm text-amber-300">
                        Эхлээд хариултаа сонгоорой.
                      </span>
                    )}
                    {counted && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-400">дасгал</span>}
                    {right === null ? (
                      <span className="text-sm text-neutral-500">Энэ хариултыг одоо шалгаж болохгүй байна.</span>
                    ) : (
                      pick === null && !hint && <span className="text-sm text-neutral-500">Хариултаа сонгоорой.</span>
                    )}
                  </>
                ) : (
                  <p className={`flex items-center gap-2 font-semibold ${ok ? 'text-green-400' : 'text-red-300'}`}>
                    {ok ? <Check size={18} /> : <X size={18} />}
                    {practice
                      ? ok
                        ? 'Зөв!'
                        : 'Буруу.'
                      : ok
                        ? 'Зөв!'
                        : 'Маргааш дахин гарна. Доорхыг үзээрэй.'}
                  </p>
                )}
              </div>
              {checked && !ok && (
                // Its own wait: the help loads on the first wrong answer, without hiding the problem meanwhile.
                <Suspense fallback={null}>
                <HelpLadder
                  hint={hint?.hint}
                  steps={hint?.steps}
                  help={help}
                  setHelp={setHelp}
                  onRetry={retry}
                  last={
                    learn?.[tid] ? (
                      <Link
                        href={`/learn/${tid}?n=${qi + 1}`}
                        className="btn btn-sm btn-quiet press"
                      >
                        <BookOpenCheck size={15} /> Бүтэн бодолт «Сурах»-д
                      </Link>
                    ) : undefined
                  }
                />
                </Suspense>
              )}
              <div className="help-row -mx-2">
                {tools}
                <ReportButton what={{kind: 'test', ref: tid, q: String(qi + 1), label}} />
                <AskButton ctx={{s: 't', t: tid, q: String(qi), label}} />
              </div>
            </div>
          }
        />
      </ol>
      </Suspense>
    </div>
  );
}

/** A notebook problem's helper controls, in its card's row: why it went wrong (the student's own word) and their own
 * note on it. What they open, and the note kept, takes the line under the row. `asked` (solved right): why it went
 * wrong is asked on a line of its own above the row, one set of choices only. */
function NotebookTools({m, asked}: {m: Mistake; asked: boolean}) {
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  // The asked line, folded away from the row's button (there once a reason is picked).
  const [shut, setShut] = useState(false);
  const [text, setText] = useState(m.note ?? '');
  const [error, setError] = useState('');
  const save = () =>
    setNote(m, text).then(
      () => setEditing(false),
      (e) => setError((e as Error).message),
    );
  const why = WHYS.find((w) => w[0] === m.why);
  const choices = (onPick: (id: Why) => void) =>
    WHYS.map(([id, name]) => (
      <button key={id} type="button" aria-pressed={m.why === id} onClick={() => onPick(id)} className="chip">
        {name}
      </button>
    ));
  const give = (id: Why) => void setWhy(m, id).catch((e) => setError((e as Error).message));
  return (
    <>
      {asked && !shut && (
        <div className="basis-full space-y-2 px-2" role="group" aria-label="Яагаад алдсан бэ?">
          <p className="text-sm font-medium text-neutral-200">Яагаад алдсан бэ?</p>
          {/* (The chosen one again keeps it: `setWhy` with the same reason would take it off.) */}
          <div className="flex flex-wrap gap-2">{choices((id) => id !== m.why && give(id))}</div>
          <p role="status" className="text-sm text-neutral-300">
            {why?.[2]}
          </p>
        </div>
      )}
      {(!asked || why) && (
        <button type="button" onClick={() => (asked ? setShut(!shut) : setPicking(!picking))} aria-expanded={asked ? !shut : picking} title={why ? 'Шалтгаанаа өөрчлөх' : undefined} className={`help-btn hit ${why ? 'text-neutral-100' : ''}`}>
          {why ? `Шалтгаан: ${why[1]}` : 'Яагаад алдсан бэ?'}
        </button>
      )}
      {!editing && !m.note && (
        <button type="button" onClick={() => setEditing(true)} aria-label="Тэмдэглэл нэмэх" className="help-btn hit">
          <NotebookPen size={13} /> Тэмдэглэл
        </button>
      )}
      {((picking && !asked) || editing || m.note || error) && (
        <div className="order-last basis-full space-y-4 px-2">
          {picking && !asked && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Яагаад алдсан бэ?">
              {choices((id) => {
                setPicking(false);
                give(id);
              })}
            </div>
          )}
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX))}
                rows={2}
                autoFocus
                aria-label="Миний тэмдэглэл"
                placeholder="Жишээ нь: язгуурын доорх илэрхийлэл ≥ 0 байх ёстой"
                className="w-full resize-y rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
              <div className="flex items-center gap-2 text-sm">
                <button type="button" onClick={save} className="btn btn-main press">
                  Хадгалах
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setText(m.note ?? '');
                  }}
                  className="hit rounded-full px-3 py-1.5 text-neutral-400 hover:bg-neutral-800"
                >
                  Болих
                </button>
                <span className="ml-auto text-xs tabular-nums text-neutral-500">
                  {text.length}/{NOTE_MAX}
                </span>
              </div>
            </div>
          ) : m.note ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="hit flex w-full items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-left text-sm text-amber-50 hover:bg-amber-500/15"
              title="Тэмдэглэлээ засах"
            >
              <NotebookPen size={15} className="mt-0.5 shrink-0 text-amber-300" />
              <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.note}</span>
            </button>
          ) : null}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
    </>
  );
}
