import {AlertTriangle, ChevronDown, ExternalLink, MessageCircleQuestion, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {Rich, TopicPicture} from '../../components/TopicParts';
import {focusOn} from '../../lib/focus';
import {Link} from '../../lib/router';
import {LETTER_LABELS, lettersOf, normalize, problemNos, type Letter, type Problem, type Topic} from '../../lib/topics';
import type {Student} from './data';

/** One student's first answer to one problem and how it went (null: the teacher hasn't checked it). */
interface Answer {
  s: Student;
  a: string;
  v: boolean | null;
}

/** How a problem went: first answers, right, wrong, waiting, and who hasn't answered it. */
export interface ProblemStat {
  p: Problem;
  no: number;
  answers: Answer[];
  right: number;
  wrong: number;
  waiting: number;
  /** Right out of the judged ones, or null with none judged. */
  pct: number | null;
  missing: Student[];
}

export function problemStats(topic: Topic, students: Student[], first: (uid: string, pid: string) => {a: string; v: boolean | null} | undefined): ProblemStat[] {
  const nos = problemNos(topic.problems);
  return topic.problems.map((p, i) => {
    const answers: Answer[] = students.flatMap((s) => {
      const f = first(s.uid, p.id);
      return f ? [{s, ...f}] : [];
    });
    const right = answers.filter((x) => x.v === true).length;
    const wrong = answers.filter((x) => x.v === false).length;
    return {
      p,
      no: nos[i],
      answers,
      right,
      wrong,
      waiting: answers.length - right - wrong,
      pct: right + wrong ? Math.round((right / (right + wrong)) * 100) : null,
      missing: students.filter((s) => !first(s.uid, p.id)),
    };
  });
}

/** The students who asked the teacher about a problem (questions), and how many of those questions wait for a reply. */
export interface Asked {
  who: Student[];
  open: number;
}

/** Who asked about each of a topic's problems, of these students (each once), and how many of those wait for a reply. */
export function askedOf(questions: {uid: string; ctx: {s: string; t: string; q?: string}; reply?: unknown}[] | null, tid: string, students: Student[]) {
  const asked: Record<string, Asked> = {};
  for (const q of questions ?? []) {
    const s = q.ctx.s === 'p' && q.ctx.t === tid && q.ctx.q ? students.find((x) => x.uid === q.uid) : undefined;
    if (!s) continue;
    const a = (asked[q.ctx.q!] ??= {who: [], open: 0});
    if (!a.who.includes(s)) a.who.push(s);
    if (!q.reply) a.open++;
  }
  return asked;
}

/** Judged by at least this many before a problem counts as hard (one wrong answer out of one says little). */
const ENOUGH = 3;
export const tone = (pct: number | null) => (pct === null ? 'text-neutral-500' : pct >= 70 ? 'text-green-400' : pct >= 40 ? 'text-amber-300' : 'text-red-400');
const names = (xs: Student[]) => xs.map((s) => s.profile.name);

// The most-missed note, hidden by the teacher for a topic: until its problems change (kept on this device).
const hideKey = (tid: string) => `batnab.hardHide.${tid}`;
const hiddenFor = (tid: string) => {
  try {
    return localStorage.getItem(hideKey(tid));
  } catch {
    return null;
  }
};

/**
 * "Бодлого бүрээр": every problem's right share, its wrong answers, who missed it; the hardest ones first if asked. A
 * problem opens in full for the class (`onOpen`: the topic's page at it); back from it, `focus` is that one, open here.
 * The most-missed note's numbers open the class's «алдаатай нь» view at that problem (`onMissed`).
 */
export default function ProblemStats({
  topic,
  stats,
  keys,
  asked,
  focus,
  onOpen,
  onMissed,
  go,
}: {
  topic: Topic;
  stats: ProblemStat[];
  keys: Record<string, string>;
  asked: Record<string, Asked>;
  focus?: string;
  onOpen: (pid: string) => void;
  onMissed: (pid: string) => void;
  go: (href: string) => void;
}) {
  const [hardFirst, setHardFirst] = useState(false);
  const [hidden, setHidden] = useState(() => hiddenFor(topic.id));
  const [open, setOpen] = useState<string | null>(() => (focus && stats.some((x) => x.p.id === focus) ? focus : null));
  useEffect(() => {
    if (!focus || !stats.some((x) => x.p.id === focus)) return;
    setOpen(focus);
    const el = document.getElementById(`stat-${focus}`);
    if (el) focusOn(el);
    // Once each time it is asked for (not again as the answers come in).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  const hard = stats
    .filter((x) => x.pct !== null && x.right + x.wrong >= ENOUGH && x.pct < 50)
    .sort((a, b) => a.pct! - b.pct!)
    .slice(0, 3);
  const hardKey = hard.map((x) => x.p.id).join(',');
  const hide = () => {
    setHidden(hardKey);
    try {
      localStorage.setItem(hideKey(topic.id), hardKey);
    } catch {
      // storage blocked: hidden until the page is left
    }
  };
  const shown = hardFirst ? [...stats].sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || a.no - b.no) : stats;
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">Бодлого бүрээр</h2>
        <div className="flex rounded-full bg-neutral-800 p-0.5 text-xs" role="radiogroup" aria-label="Эрэмбэ">
          {[
            [false, 'Дарааллаар'],
            [true, 'Хүнд нь эхэндээ'],
          ].map(([v, label]) => (
            <button key={String(v)} type="button" role="radio" aria-checked={hardFirst === v} onClick={() => setHardFirst(v as boolean)} className={`rounded-full px-3 py-1 font-medium ${hardFirst === v ? 'bg-neutral-600 text-neutral-50' : 'text-neutral-400'}`}>
              {label as string}
            </button>
          ))}
        </div>
      </div>
      {hard.length > 0 && hidden !== hardKey && (
        <div className="mb-2 flex items-start gap-2 rounded-xl bg-amber-500/10 py-1.5 pl-3 pr-1.5 text-sm text-amber-200">
          <AlertTriangle size={16} className="mt-1.5 shrink-0" />
          <p className="flex-1 py-1">
            Хамгийн их алдсан:{' '}
            {hard.map((x, i) => (
              <span key={x.p.id}>
                {i > 0 && ', '}
                <button type="button" onClick={() => onMissed(x.p.id)} className="font-semibold underline underline-offset-2 hover:text-amber-100">
                  {x.no}-р ({x.pct}%)
                </button>
              </span>
            ))}
            .
          </p>
          <button type="button" onClick={hide} aria-label="Нуух" title="Нуух" className="shrink-0 rounded-lg p-1.5 text-amber-200/70 hover:bg-amber-500/15 hover:text-amber-100">
            <X size={16} />
          </button>
        </div>
      )}
      <ul className="divide-y divide-neutral-800 rounded-2xl bg-neutral-900">
        {shown.map((x) => {
          const isOpen = open === x.p.id;
          const judged = x.right + x.wrong;
          return (
            <li key={x.p.id} id={`stat-${x.p.id}`} className="scroll-mt-20 rounded-2xl">
              <button type="button" onClick={() => setOpen(isOpen ? null : x.p.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-neutral-800/40">
                <span className="w-9 shrink-0 font-semibold tabular-nums">{x.no}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-neutral-400">{x.p.text || (x.p.img ? 'Зурагтай бодлого' : '—')}</span>
                  <StatBar x={x} />
                </span>
                {x.waiting > 0 && <span className="shrink-0 rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-200">{x.waiting} шалгах</span>}
                {asked[x.p.id] && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs text-sky-200" title={names(asked[x.p.id].who).join(', ')}>
                    <MessageCircleQuestion size={12} /> {asked[x.p.id].who.length} асуусан
                  </span>
                )}
                <span className={`min-w-16 shrink-0 whitespace-nowrap text-right text-sm font-semibold tabular-nums ${tone(x.pct)}`}>{x.pct === null ? '—' : `${x.pct}% зөв`}</span>
                <span className="hidden w-16 shrink-0 text-right text-xs text-neutral-500 sm:block">{x.answers.length} бодсон</span>
                <ChevronDown size={16} className={`shrink-0 text-neutral-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && <Detail topic={topic} x={x} keyed={keys[x.p.id]} judged={judged} asked={asked[x.p.id]} onOpen={() => onOpen(x.p.id)} go={go} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Detail({topic, x, keyed, judged, asked, onOpen, go}: {topic: Topic; x: ProblemStat; keyed?: string; judged: number; asked?: Asked; onOpen: () => void; go: (href: string) => void}) {
  const p = x.p;
  return (
    <div className="space-y-3 border-t border-neutral-800 px-4 pb-4 pt-3 sm:pl-16">
      <div className="max-h-56 overflow-hidden rounded-xl bg-neutral-800/40 p-3">
        {p.text && <Rich text={p.text} className="text-sm text-neutral-200" />}
        {p.img && <TopicPicture tid={topic.id} iid={p.img} className="mt-2 max-h-40 w-auto" />}
      </div>
      <button type="button" onClick={onOpen} className="flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-blue-400">
        <ExternalLink size={15} /> Бодлогыг бүтнээр нь нээх
      </button>
      <StatBody x={x} keyed={keyed} asked={asked} go={go} />
      {!judged && !x.answers.length && <p className="text-sm text-neutral-500">Одоогоор хэн ч бодоогүй.</p>}
    </div>
  );
}

/**
 * The «алдаатай нь» view's head under a problem (pages/TopicView): how many got it wrong, and the right share as a bar,
 * as in a results row.
 */
export function StatHead({x}: {x: ProblemStat}) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="mr-auto font-semibold text-red-300">{x.wrong} сурагч алдсан</span>
        {x.waiting > 0 && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-200">{x.waiting} шалгах</span>}
        <span className={`text-sm font-semibold tabular-nums ${tone(x.pct)}`}>{x.pct === null ? '—' : `${x.pct}% зөв`}</span>
      </div>
      <StatBar x={x} />
    </div>
  );
}

/** The right share as a bar: green right, red wrong, violet waiting for the check. */
function StatBar({x}: {x: ProblemStat}) {
  return (
    <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-neutral-800" role="img" aria-label={`${x.right} зөв, ${x.wrong} буруу, ${x.waiting} шалгах`}>
      {x.answers.length > 0 && (
        <>
          <span className="bg-green-500" style={{width: `${(x.right / x.answers.length) * 100}%`}} />
          <span className="bg-red-500" style={{width: `${(x.wrong / x.answers.length) * 100}%`}} />
          <span className="bg-violet-500" style={{width: `${(x.waiting / x.answers.length) * 100}%`}} />
        </>
      )}
    </span>
  );
}

/**
 * How a problem went, as in its results: the counts, each choice's share or the common wrong answers, who missed it, who
 * asked, who hasn't answered. `fold`: the names behind a tap (on the class's screen).
 */
export function StatBody({x, keyed, asked, go, fold}: {x: ProblemStat; keyed?: string; asked?: Asked; go: (href: string) => void; fold?: boolean}) {
  const p = x.p;
  // The answers given, the same ones together (written answers as they are compared: spaces, case, "," and "."), most first.
  const groups = new Map<string, {shown: string; who: Answer[]}>();
  for (const a of x.answers) {
    const k = p.kind === 'choice' ? a.a : normalize(a.a);
    const g = groups.get(k) ?? {shown: p.kind === 'choice' ? (LETTER_LABELS[a.a as Letter] ?? a.a) : a.a.trim(), who: []};
    g.who.push(a);
    groups.set(k, g);
  }
  const wrongs = [...groups.values()].filter((g) => g.who.some((a) => a.v === false)).sort((a, b) => b.who.length - a.who.length);
  const missed = x.answers.filter((a) => a.v === false);
  const missedNames = missed.map((a, i) => (
    <span key={a.s.uid}>
      {i > 0 && ', '}
      <Link href={`/admin/student/${a.s.uid}`} className="text-neutral-200 hover:underline">
        {a.s.profile.name}
      </Link>
    </span>
  ));
  return (
    <>
      <p className="text-sm text-neutral-300">
        {x.answers.length} бодсон: <span className="text-green-300">{x.right} зөв</span>, <span className="text-red-300">{x.wrong} буруу</span>
        {x.waiting > 0 && <span className="text-violet-200">, {x.waiting} шалгаагүй</span>}
        {keyed && <span className="text-neutral-400"> · зөв хариулт: {p.kind === 'choice' ? LETTER_LABELS[keyed as Letter] : keyed}</span>}
      </p>
      {p.kind === 'choice' && x.answers.length > 0 && (
        <div className="space-y-1">
          {lettersOf(p).map((l) => {
            const n = x.answers.filter((a) => a.a === l).length;
            const right = keyed === l;
            return (
              <div key={l} className="flex items-center gap-2 text-sm">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${right ? 'bg-green-500 text-black' : 'bg-neutral-800 text-neutral-300'}`}>{LETTER_LABELS[l]}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800">
                  <span className={`block h-full rounded-full ${right ? 'bg-green-500' : 'bg-[#3987e5]'}`} style={{width: `${(n / x.answers.length) * 100}%`}} />
                </span>
                <span className="w-16 text-right text-xs tabular-nums text-neutral-400">
                  {n} ({Math.round((n / x.answers.length) * 100)}%)
                </span>
              </div>
            );
          })}
        </div>
      )}
      {p.kind === 'answer' && wrongs.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wider text-neutral-500">Түгээмэл буруу хариулт</p>
          <ul className="flex flex-wrap gap-1.5 text-sm">
            {wrongs.slice(0, 6).map((g) => (
              <li key={g.shown} className="rounded-full bg-red-500/10 px-2.5 py-1 text-red-200" title={names(g.who.map((a) => a.s)).join(', ')}>
                «{g.shown.length > 30 ? `${g.shown.slice(0, 30)}…` : g.shown}» · {g.who.length}
              </li>
            ))}
          </ul>
        </div>
      )}
      {missed.length > 0 &&
        (fold ? (
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-500">Алдсан: {missed.length} сурагч</summary>
            <p className="mt-1">{missedNames}</p>
          </details>
        ) : (
          <p className="text-sm">
            <span className="text-neutral-500">Алдсан: </span>
            {missedNames}
          </p>
        ))}
      {asked &&
        (fold ? (
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-500">
              Асуусан: {asked.who.length} сурагч{asked.open > 0 && <span className="text-sky-200"> · {asked.open} хариулаагүй</span>}
            </summary>
            <p className="mt-1">
              <span className="text-neutral-200">{names(asked.who).join(', ')}</span>{' '}
              <button type="button" onClick={() => go('/admin?tab=questions')} className="text-sky-300 hover:underline">
                Асуултууд руу
              </button>
            </p>
          </details>
        ) : (
          <p className="text-sm">
            <span className="text-neutral-500">Асуусан: </span>
            <span className="text-neutral-200">{names(asked.who).join(', ')}</span>
            {asked.open > 0 && <span className="text-sky-200"> · {asked.open} хариулаагүй</span>}{' '}
            <button type="button" onClick={() => go('/admin?tab=questions')} className="text-sky-300 hover:underline">
              Асуултууд руу
            </button>
          </p>
        ))}
      {x.missing.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-neutral-500">Бодоогүй: {x.missing.length} сурагч</summary>
          <p className="mt-1 text-neutral-300">{names(x.missing).join(', ')}</p>
        </details>
      )}
    </>
  );
}
