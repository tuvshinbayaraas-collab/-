import {ArrowLeft, Check, ChevronRight, ClipboardCopy, ExternalLink, Plus, Send} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {loadPool, totalsOf, type WordSet} from '../lib/english';
import {countWords, findWords, GAP, LEVELS, levelOfGoal, MAX_TEXT, nextLevel, sendEssay, useEssays, type Essay} from '../lib/essay';
import {levelFor, levelOf, type PoolWord, type Seen} from '../lib/englishQuiz';
import {Link} from '../lib/router';
import {serverNow} from '../lib/time';

type Learn = Record<string, Record<string, Seen>>;

const TOPICS: [string, string][] = [
  ['My family and me', 'Миний гэр бүл'],
  ['My school life', 'Сургуулийн амьдрал'],
  ['My dream job', 'Мөрөөдлийн ажил'],
  ['Life in Ulaanbaatar', 'Улаанбаатарт амьдрах'],
  ['How can we reduce air pollution?', 'Агаарын бохирдлыг яаж бууруулах вэ'],
  ['The good and bad sides of social media', 'Олон нийтийн сүлжээний сайн, муу тал'],
  ['A trip I will never forget', 'Мартагдашгүй аялал'],
  ['Mongolian traditions today', 'Монгол уламжлал өнөөдөр'],
  ['Sport and a healthy life', 'Спорт ба эрүүл амьдрал'],
  ['Technology in the future', 'Ирээдүйн технологи'],
];

const LINKS: [string, string][] = [
  ['Эхлэх', 'Nowadays, · In my opinion, · I believe that'],
  ['Нэмэх', 'Firstly, · Secondly, · Moreover, · In addition, · Also,'],
  ['Эсрэгцүүлэх', 'However, · On the other hand, · Although · Even though'],
  ['Шалтгаан, үр дүн', 'because · so · Therefore, · As a result,'],
  ['Жишээ', 'For example, · For instance, · such as'],
  ['Дүгнэх', 'In conclusion, · To sum up, · Overall,'],
];

// The first level's draft kept its first name.
const draftKey = (uid: string, goal: string) => `batnab.english.essay.${uid}${goal === 'w50' ? '' : `.${goal}`}`;
const readDraft = (uid: string, goal: string) => {
  try {
    return localStorage.getItem(draftKey(uid, goal));
  } catch {
    return null;
  }
};
const keepDraft = (uid: string, goal: string, text: string) => {
  try {
    if (text) localStorage.setItem(draftKey(uid, goal), text);
    else localStorage.removeItem(draftKey(uid, goal));
  } catch {
    // storage blocked: the draft lives while the page is open
  }
};

/** The text with the spans marked (one's words found in it). */
export function Marked({text, spans}: {text: string; spans: [number, number][]}) {
  const out: ReactNode[] = [];
  let at = 0;
  spans.forEach(([s, e], k) => {
    if (s < at) return;
    out.push(text.slice(at, s), <mark key={k} className="rounded bg-emerald-400/20 px-0.5 text-emerald-200">{text.slice(s, e)}</mark>);
    at = e;
  });
  out.push(text.slice(at));
  return <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{out}</p>;
}

function Meter({label, n, of}: {label: string; n: number; of: number}) {
  const done = n >= of;
  return (
    <div className="min-w-0 flex-1 rounded-2xl bg-neutral-900 p-3">
      <p className="truncate text-xs text-neutral-400">{label}</p>
      <p className={`mt-0.5 font-semibold tabular-nums ${done ? 'text-emerald-300' : ''}`}>
        {n}
        <span className="text-sm font-normal text-neutral-500">/{of}</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{width: `${Math.min(100, (n / of) * 100)}%`}} />
      </div>
    </div>
  );
}

const statusText = (e: Essay) => (e.status === 'ok' ? 'Claude зөвшөөрлөө' : e.status === 'back' ? 'Claude буцаалаа' : 'Claude шалгаж байна');
/** Claude reads it within a day: a send left that long without an answer may go again. */
const STUCK = 86_400_000;

/** A prompt for Claude (or another AI chat) that points out the mistakes and leaves the writing to the student. */
const checkPrompt = (text: string, level: string) =>
  `Чи миний англи хэлний багш. Би монгол сурагч, түвшин ойролцоогоор ${level}. Доорх зохион бичлэгийг би өөрөө бичсэн.

<essay>
${text}
</essay>

1. Дүрэм, үгийн хэрэглээний алдааг хүснэгтээр гарга: миний бичсэн | зөв | тайлбар (монголоор, нэг өгүүлбэр).
2. Бүтцийг үнэл: оршил, гол хэсэг, дүгнэлт байгаа эсэх, догол мөр бүр нэг санаатай эсэх.
3. Сайжруулах 3 зөвлөгөө өг.
Зохион бичлэгийг бүхэлд нь дахин бүү бич. Би өөрөө засна.`;

/**
 * «Зохион бичлэг» (/english?essay=w50): the essay a word title needs (lib/essay LEVELS). One's words being learned
 * are found in it as one writes; the helper gives topics, the build of an essay, linking words, the words not used
 * yet, an AI check. Sent to Claude (the agent) once it has enough of one's words and words in all; Claude lets it
 * through and the title opens, or sends it back with what to fix.
 */
export default function EssayPage({uid, sets, learn, goal}: {uid: string; sets: WordSet[]; learn: Learn; goal: string}) {
  const essays = useEssays(uid);
  const [pool, setPool] = useState<PoolWord[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [topic, setTopic] = useState(-1);
  const [pick, setPick] = useState<PoolWord | null>(null);
  const [show, setShow] = useState<'left' | 'all'>('left');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const box = useRef<HTMLTextAreaElement>(null);
  const ai = useRef<HTMLTextAreaElement>(null);
  const t = totalsOf(sets, learn, {});
  const started = sets.filter((s) => Object.keys(learn[s.id] ?? {}).length > 0);
  // The level asked for (a link), else the one one is at.
  const level = levelOfGoal(goal) ?? (essays && nextLevel(essays, t.learned)?.level) ?? LEVELS[LEVELS.length - 1];
  const essay = essays ? (essays[level.goal] ?? undefined) : null;
  const before = LEVELS[LEVELS.indexOf(level) - 1];
  const open = t.learned >= level.at && (!before || essays?.[before.goal]?.status === 'ok');
  const NEED = level.need;
  const MIN_TOTAL = level.total;
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), 15_000);
    return () => clearInterval(id);
  }, []);

  // The words being learned (only those count), as they come down.
  const sig = started.map((s) => `${s.id}:${s.v}`).join();
  useEffect(() => {
    let live = true;
    loadPool(uid, started)
      .then((all) => live && setPool(all.filter((w) => learn[w.set]?.[w.id])))
      .catch(() => live && setPool([]));
    return () => {
      live = false;
    };
    // `sig` stands for the notes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  // The draft on this device first, else what was sent.
  if (text === null && essay !== null) setText(readDraft(uid, level.goal) ?? essay?.text ?? '');

  const body = text ?? '';
  const total = useMemo(() => countWords(body), [body]);
  const {found, spans} = useMemo(() => findWords(body, (pool ?? []).map((w) => w.en)), [body, pool]);
  const used = new Set(found.map((w) => w.trim().toLowerCase()));
  const locked = essay?.status === 'ok';
  // Never before the last send (the clock here is read every 15 seconds).
  const clock = Math.max(now, essay?.at ?? 0);
  const reading = essay?.status === 'sent' && clock - essay.at < STUCK;
  const wait = essay && !reading ? Math.max(0, essay.at + GAP - clock) : 0;
  const ready = found.length >= NEED && total >= MIN_TOTAL && open && !reading && !wait;

  const edit = (v: string) => {
    setText(v);
    keepDraft(uid, level.goal, v);
    setErr('');
  };
  const insert = (w: string) => {
    const el = box.current;
    const at = el ? el.selectionStart : body.length;
    const before = body.slice(0, at);
    const after = body.slice(at);
    const add = `${before && !/\s$/.test(before) ? ' ' : ''}${w}${after && !/^\s/.test(after) ? ' ' : ''}`;
    edit(before + add + after);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + add.length, at + add.length);
    });
  };
  const send = async () => {
    if (!ready || busy || locked) return;
    setBusy(true);
    setErr('');
    try {
      await sendEssay(uid, level.goal, body.trim(), total, found);
    } catch {
      setErr('Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  const prompt = checkPrompt(body.trim(), levelFor(t.learned));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied('yes');
    } catch {
      ai.current?.select();
      setCopied('no');
    }
  };

  const bank = (pool ?? [])
    .filter((w, i, a) => a.findIndex((x) => x.en.trim().toLowerCase() === w.en.trim().toLowerCase()) === i)
    .filter((w) => show === 'all' || !used.has(w.en.trim().toLowerCase()))
    .sort((a, b) => Number(levelOf(learn[b.set]?.[b.id]) !== 'learning') - Number(levelOf(learn[a.set]?.[a.id]) !== 'learning') || a.en.localeCompare(b.en));

  if (essays === null) return <p className="py-10 text-center text-sm text-neutral-400">Ачаалж байна…</p>;
  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4 sm:py-6" data-essay>
      <header className="flex items-center gap-2">
        <Link href="/english?tab=today" aria-label="Буцах" className="-ml-2 rounded-full p-2 text-neutral-300 hover:bg-neutral-800">
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Зохион бичлэг</h1>
          <p className="text-sm text-neutral-400">«{level.name}» цолны шалгалт</p>
        </div>
      </header>

      {essay && (
        <div
          className={`rounded-2xl p-4 text-sm ${essay.status === 'ok' ? 'bg-emerald-500/10 text-emerald-200' : essay.status === 'back' ? 'bg-amber-500/10 text-amber-100' : 'bg-sky-500/10 text-sky-100'}`}
          data-essay-status={essay.status}
        >
          <p className="font-semibold">{statusText(essay)}</p>
          {essay.status === 'sent' && <p className="mt-1">{reading ? 'Ихэвчлэн хэдэн минутаас нэг өдрийн дотор хариу ирнэ.' : 'Хариу удаж байна. Дахин илгээж болно.'}</p>}
          {essay.status !== 'sent' && essay.note && (
            <p className="mt-1 whitespace-pre-wrap" data-essay-note>
              {essay.note}
            </p>
          )}
          {essay.status !== 'sent' && essay.fixes.length > 0 && (
            <ul className="mt-2 space-y-1.5" data-essay-fixes>
              {essay.fixes.map((f, i) => (
                <li key={i} className="rounded-xl bg-neutral-950/60 px-3 py-2">
                  <span lang="en" className="text-red-300 line-through decoration-red-300/60">
                    {f.from}
                  </span>{' '}
                  → <span lang="en" className="font-semibold text-emerald-200">{f.to}</span>
                  {f.why && <span className="block text-xs opacity-80">{f.why}</span>}
                </li>
              ))}
            </ul>
          )}
          {essay.status === 'ok' && <p className="mt-1">Цол чинь нээгдсэн. Профайлаасаа сонгоно.</p>}
          {essay.status === 'back' && <p className="mt-1">Засаад дахин илгээнэ.</p>}
        </div>
      )}

      {!essay && (
        <p className="text-sm text-neutral-300">
          Давтаж байгаа үгсээсээ {NEED}-г хэрэглээд дор хаяж {MIN_TOTAL} үгтэй зохион бичлэг англиар бич. Бичих явцад үг чинь автоматаар тоологдоно. Claude уншаад зөвшөөрвөл цол нээгдэнэ.
        </p>
      )}

      <div className="flex gap-2">
        <Meter label="Өөрийн үг" n={found.length} of={NEED} />
        <Meter label="Нийт үг" n={total} of={MIN_TOTAL} />
        <Meter label="Сурсан" n={t.learned} of={level.at} />
      </div>

      {!locked && (
        <details className="group rounded-2xl bg-neutral-900" data-essay-topics>
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold">
            Сэдэв сонгох <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="flex flex-wrap gap-1.5 px-4 pb-4">
            {TOPICS.map(([en, mn], i) => (
              <button
                key={en}
                type="button"
                onClick={() => setTopic(i)}
                aria-pressed={topic === i}
                className={`rounded-full border px-3 py-1.5 text-left text-sm ${topic === i ? 'border-sky-400 bg-sky-500/15 text-sky-100' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
              >
                {mn}
              </button>
            ))}
          </div>
        </details>
      )}

      {locked ? (
        <section className="rounded-2xl bg-neutral-900 p-4">
          <Marked text={essay.text} spans={findWords(essay.text, essay.words).spans} />
        </section>
      ) : (
        <section className="space-y-2">
          {topic >= 0 && (
            <p className="text-sm text-neutral-300" data-essay-topic>
              Сэдэв: <span lang="en" className="font-semibold">{TOPICS[topic][0]}</span>
            </p>
          )}
          <textarea
            ref={box}
            value={body}
            onChange={(e) => edit(e.target.value)}
            maxLength={MAX_TEXT}
            rows={12}
            lang="en"
            spellCheck
            autoCapitalize="sentences"
            placeholder={topic >= 0 ? `${TOPICS[topic][0]}\n\nNowadays, ...` : 'Энд англиар бичнэ...'}
            aria-label="Зохион бичлэг"
            className="w-full rounded-2xl bg-neutral-900 px-4 py-3 text-[15px] leading-relaxed outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
            data-essay-text
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={send}
              disabled={!ready || busy}
              className="flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-40"
              data-essay-send
            >
              <Send size={16} /> {essay ? 'Дахин илгээх' : 'Claude-д илгээх'}
            </button>
            {!ready && (
              <span className="text-xs text-neutral-400" data-essay-why>
                {!open
                  ? before && essays?.[before.goal]?.status !== 'ok'
                    ? `Эхлээд «${before.name}»-ийн зохион бичлэг`
                    : `${level.at} үг сурмагц илгээнэ. Одоо ${t.learned}.`
                  : reading
                    ? 'Claude шалгаж байна'
                    : wait
                      ? `${Math.ceil(wait / 60_000)} минутын дараа илгээнэ`
                      : found.length < NEED
                        ? `Өөрийн үг ${NEED - found.length} дутуу`
                        : `Нийт ${MIN_TOTAL - total} үг дутуу`}
              </span>
            )}
          </div>
          {err && <p className="text-sm text-red-400">{err}</p>}
        </section>
      )}

      {!locked && found.length > 0 && (
        <details className="group rounded-2xl bg-neutral-900" data-essay-marked>
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold">
            Олдсон үгсийг харах <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="px-4 pb-4">
            <Marked text={body} spans={spans} />
          </div>
        </details>
      )}

      {!locked && (
        <section className="space-y-3 rounded-2xl bg-neutral-900 p-4" aria-label="Таны үгс" data-essay-bank>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">Таны үгс</h2>
            {(
              [
                ['left', 'Хэрэглээгүй'],
                ['all', 'Бүгд'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setShow(k)}
                aria-pressed={show === k}
                className={`rounded-full px-3 py-1 text-xs ${show === k ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {pool === null ? (
            <p className="text-sm text-neutral-400">Үгсийг ачаалж байна…</p>
          ) : !pool.length ? (
            <p className="text-sm text-neutral-400">Давтаж эхэлсэн үг алга. Эхлээд «Өнөөдөр» хэсэгт үгээ давт. Зөвхөн давтаж эхэлсэн үг тоологдоно.</p>
          ) : (
            <>
              <p className="text-xs text-neutral-500">
                Давтаж эхэлсэн {pool.length} үг. <span className="text-emerald-300">Ногоон</span> нь сурсан үг. Үг дээр дарвал утга нь гарна.
              </p>
              {pick && (
                <div className="flex items-start gap-3 rounded-xl bg-neutral-950 p-3" data-essay-pick>
                  <div className="min-w-0 flex-1 text-sm">
                    <p>
                      <span lang="en" className="font-semibold">{pick.en}</span> · {pick.mn}
                    </p>
                    {pick.ex && (
                      <p lang="en" className="mt-1 text-neutral-400">
                        {pick.ex}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => insert(pick.en)} className="flex shrink-0 items-center gap-1 rounded-full bg-neutral-800 px-3 py-1.5 text-xs font-medium hover:bg-neutral-700" data-essay-insert>
                    <Plus size={14} /> Бичвэрт
                  </button>
                </div>
              )}
              <ul className="flex max-h-64 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
                {bank.map((w) => {
                  const on = used.has(w.en.trim().toLowerCase());
                  const learned = levelOf(learn[w.set]?.[w.id]) !== 'learning';
                  return (
                    <li key={`${w.set}/${w.id}`}>
                      <button
                        type="button"
                        lang="en"
                        onClick={() => setPick(w)}
                        aria-pressed={pick?.id === w.id && pick.set === w.set}
                        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm ${on ? 'border-transparent bg-neutral-800 text-neutral-500' : learned ? 'border-emerald-500/40 text-emerald-200' : 'border-neutral-700 text-neutral-200'} hover:border-neutral-500`}
                        data-essay-word={w.en}
                      >
                        {on && <Check size={12} />} {w.en}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      {!locked && (
        <details className="group rounded-2xl bg-neutral-900" data-essay-help>
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold">
            Яаж бичих вэ <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="space-y-3 px-4 pb-4 text-sm text-neutral-300">
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                <b>Оршил</b> (1 догол мөр). Сэдвээ танилцуулаад гол санаагаа нэг өгүүлбэрээр хэл.
              </li>
              <li>
                <b>Гол хэсэг</b> (2–3 догол мөр). Догол мөр бүрт нэг санаа, түүнийгээ жишээгээр батал.
              </li>
              <li>
                <b>Дүгнэлт</b> (1 догол мөр). Гол санаагаа өөр үгээр давтаад өөрийн бодлоо хэл.
              </li>
            </ol>
            <p>Богино, ойлгомжтой өгүүлбэр бич. Үгээ зүгээр жагсааж болохгүй, өгүүлбэр дотор утгатай нь хэрэглэ. Claude уншиж шалгана.</p>
            <div className="space-y-1.5">
              <p className="font-semibold text-neutral-200">Холбох үгс</p>
              {LINKS.map(([k, v]) => (
                <p key={k}>
                  <span className="text-neutral-500">{k}:</span> <span lang="en">{v}</span>
                </p>
              ))}
            </div>
          </div>
        </details>
      )}

      {!locked && total >= 30 && (
        <details className="group rounded-2xl bg-neutral-900" data-essay-ai>
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold">
            AI-аар алдаагаа шалгуулах <ChevronRight size={16} className="ml-auto transition-transform group-open:rotate-90" />
          </summary>
          <div className="space-y-2 px-4 pb-4">
            <p className="text-xs text-neutral-400">Хуулаад Claude эсвэл өөр AI чатад буулгана. AI алдааг чинь заана, засахыг чамд үлдээнэ.</p>
            <textarea ref={ai} readOnly value={prompt} rows={6} aria-label="AI-д өгөх бичвэр" className="w-full rounded-xl bg-neutral-950 px-3 py-2 font-mono text-xs leading-relaxed outline-none ring-1 ring-neutral-800" />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={copy} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700" data-essay-ai-copy>
                <ClipboardCopy size={16} /> {copied === 'yes' ? 'Хуулсан' : 'Хуулах'}
              </button>
              <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-sky-300 hover:bg-sky-500/10">
                Claude нээх <ExternalLink size={12} className="opacity-70" />
              </a>
            </div>
            {copied === 'no' && <p className="text-xs text-amber-300">Хуулж чадсангүй. Бичвэрийг сонгосон, удаан дараад хуулна уу.</p>}
          </div>
        </details>
      )}
    </div>
  );
}
