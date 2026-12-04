import {ArrowLeft, Check, ChevronRight, ClipboardCopy, ExternalLink, Plus, Send} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import Sheet from '../components/Sheet';
import {loadPool, totalsOf, useAllStats, type WordSet} from '../lib/english';
import {countWords, findWords, judgeEssay, MAX_NOTE, MAX_TEXT, MIN_TOTAL, NEED, sendEssay, useAllEssays, useEssay, type Essay} from '../lib/essay';
import {levelFor, levelOf, type PoolWord, type Seen} from '../lib/englishQuiz';
import {Link} from '../lib/router';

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

const draftKey = (uid: string) => `batnab.english.essay.${uid}`;
const readDraft = (uid: string) => {
  try {
    return localStorage.getItem(draftKey(uid));
  } catch {
    return null;
  }
};
const keepDraft = (uid: string, text: string) => {
  try {
    if (text) localStorage.setItem(draftKey(uid), text);
    else localStorage.removeItem(draftKey(uid));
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

const statusText = (e: Essay) => (e.status === 'ok' ? 'Багш зөвшөөрсөн' : e.status === 'back' ? 'Багш буцаасан' : 'Багшид илгээсэн, шалгахыг хүлээж байна');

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
 * «Зохион бичлэг» (/english?essay): the essay for the «Үгийн анчин» title. One's words being learned are found in it
 * as one writes; the helper gives topics, the build of an essay, linking words, the words not used yet, an AI check.
 * Sent to the teacher once it has 50 of one's words and 150 words in all; the title opens when the teacher lets it
 * through and 50 words are learned.
 */
export default function EssayPage({uid, sets, learn}: {uid: string; sets: WordSet[]; learn: Learn}) {
  const essay = useEssay(uid);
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
  if (text === null && essay !== null) setText(readDraft(uid) ?? essay?.text ?? '');

  const body = text ?? '';
  const total = useMemo(() => countWords(body), [body]);
  const {found, spans} = useMemo(() => findWords(body, (pool ?? []).map((w) => w.en)), [body, pool]);
  const used = new Set(found.map((w) => w.trim().toLowerCase()));
  const locked = essay?.status === 'ok';
  const ready = found.length >= NEED && total >= MIN_TOTAL;

  const edit = (v: string) => {
    setText(v);
    keepDraft(uid, v);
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
      await sendEssay(uid, body.trim(), total, found);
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

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4 sm:py-6" data-essay>
      <header className="flex items-center gap-2">
        <Link href="/english?tab=today" aria-label="Буцах" className="-ml-2 rounded-full p-2 text-neutral-300 hover:bg-neutral-800">
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Зохион бичлэг</h1>
          <p className="text-sm text-neutral-400">«Үгийн анчин» цолны шалгалт</p>
        </div>
      </header>

      {essay && (
        <div
          className={`rounded-2xl p-4 text-sm ${essay.status === 'ok' ? 'bg-emerald-500/10 text-emerald-200' : essay.status === 'back' ? 'bg-amber-500/10 text-amber-100' : 'bg-sky-500/10 text-sky-100'}`}
          data-essay-status={essay.status}
        >
          <p className="font-semibold">{statusText(essay)}</p>
          {essay.note && <p className="mt-1 whitespace-pre-wrap" data-essay-note>{essay.note}</p>}
          {essay.status === 'ok' && <p className="mt-1">{t.learned >= NEED ? 'Цол чинь нээгдсэн. Профайлаасаа сонгоно.' : `${NEED} үг сурмагц цол нээгдэнэ. Одоо ${t.learned} үг сурсан.`}</p>}
          {essay.status === 'back' && <p className="mt-1 text-amber-200/80">Засаад дахин илгээнэ.</p>}
        </div>
      )}

      {!essay && (
        <p className="text-sm text-neutral-300">
          Давтаж байгаа үгсээсээ {NEED}-г хэрэглээд дор хаяж {MIN_TOTAL} үгтэй зохион бичлэг англиар бич. Бичих явцад үг чинь автоматаар тоологдоно. Багш уншаад зөвшөөрвөл {NEED} үг сурсны дараа цол нээгдэнэ.
        </p>
      )}

      <div className="flex gap-2">
        <Meter label="Өөрийн үг" n={found.length} of={NEED} />
        <Meter label="Нийт үг" n={total} of={MIN_TOTAL} />
        <Meter label="Сурсан" n={t.learned} of={NEED} />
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
              <Send size={16} /> {essay?.status === 'sent' ? 'Дахин илгээх' : 'Багшид илгээх'}
            </button>
            {!ready && (
              <span className="text-xs text-neutral-400">
                {found.length < NEED ? `Өөрийн үг ${NEED - found.length} дутуу` : `Нийт ${MIN_TOTAL - total} үг дутуу`}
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
            <p>Богино, ойлгомжтой өгүүлбэр бич. Үгээ зүгээр жагсааж болохгүй, өгүүлбэр дотор утгатай нь хэрэглэ. Багш уншиж шалгана.</p>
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

/** The essays sent in, for the teacher (the «Сурагчид» tab): read one, let it through or send it back. */
export function EssayInbox({uid}: {uid: string}) {
  const essays = useAllEssays(true);
  const stats = useAllStats(true);
  const [open, setOpen] = useState<string | null>(null);
  if (!essays?.length) return null;
  const nameOf = (u: string) => stats?.[u]?.name || '—';
  const order = {sent: 0, back: 1, ok: 2};
  const list = essays.filter((e) => e.uid !== uid).sort((a, b) => order[a.status] - order[b.status] || b.at - a.at);
  const waiting = list.filter((e) => e.status === 'sent').length;
  const shown = list.find((e) => e.uid === open);
  return (
    <section className="space-y-2" aria-label="Зохион бичлэг" data-essay-inbox>
      <h2 className="text-lg font-semibold">
        Зохион бичлэг {waiting > 0 && <span className="ml-1 rounded-full bg-sky-500 px-2 py-0.5 text-xs text-black">{waiting} шалгах</span>}
      </h2>
      <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
        {list.map((e) => (
          <li key={e.uid}>
            <button type="button" onClick={() => setOpen(e.uid)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-neutral-800" data-essay-row={e.uid}>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{nameOf(e.uid)}</span>
                <span className="block text-xs text-neutral-400">
                  {e.used} өөрийн үг · {e.total} үг
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${e.status === 'ok' ? 'bg-emerald-500/15 text-emerald-300' : e.status === 'back' ? 'bg-amber-500/15 text-amber-200' : 'bg-sky-500/15 text-sky-200'}`}>
                {e.status === 'ok' ? 'Зөвшөөрсөн' : e.status === 'back' ? 'Буцаасан' : 'Шалгах'}
              </span>
              <ChevronRight size={16} className="shrink-0 text-neutral-500" />
            </button>
          </li>
        ))}
      </ul>
      {shown && <Review essay={shown} name={nameOf(shown.uid)} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Review({essay, name, onClose}: {essay: Essay & {uid: string}; name: string; onClose: () => void}) {
  const [note, setNote] = useState(essay.note);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const spans = useMemo(() => findWords(essay.text, essay.words).spans, [essay.text, essay.words]);
  const judge = async (ok: boolean) => {
    if (busy || (!ok && !note.trim())) return;
    setBusy(true);
    setErr('');
    try {
      await judgeEssay(essay.uid, ok, note);
      onClose();
    } catch {
      setErr('Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
      setBusy(false);
    }
  };
  return (
    <Sheet title={name} sub={`${essay.used} өөрийн үг · ${essay.total} үг`} onClose={onClose} wide>
      <div className="space-y-3 pb-2" data-essay-review>
        <div lang="en" className="rounded-xl bg-neutral-950 p-3">
          <Marked text={essay.text} spans={spans} />
        </div>
        <p className="text-xs text-neutral-400">Ногооноор тэмдэглэсэн нь сурагчийн давтаж буй үгс. Өгүүлбэр дотор зөв утгаар хэрэглэсэн эсэхийг харна.</p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={MAX_NOTE}
          rows={3}
          placeholder="Сурагчид хэлэх үг (буцаахад заавал)"
          aria-label="Сурагчид хэлэх үг"
          className="w-full rounded-xl bg-neutral-900 px-3 py-2 text-sm outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
          data-essay-review-note
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => judge(true)} disabled={busy} className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-400 disabled:opacity-40" data-essay-ok>
            <Check size={16} /> Зөвшөөрөх
          </button>
          <button type="button" onClick={() => judge(false)} disabled={busy || !note.trim()} className="rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40" data-essay-back>
            Буцаах
          </button>
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </div>
    </Sheet>
  );
}
