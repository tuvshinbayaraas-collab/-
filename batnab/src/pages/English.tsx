import {ArrowLeft, Check, ChevronRight, Eye, EyeOff, Flame, Languages, Layers, ListPlus, Pencil, Plus, RotateCcw, Shuffle, Trash2, Volume2, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode} from 'react';
import Loading from '../components/Loading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import Sheet from '../components/Sheet';
import Switch from '../components/Switch';
import {addSet, addWords, deleteSet, deleteWord, ownerOf, publishSet, record, renameSet, saveWord, useClassSets, useDays, useLearn, useMySets, type WordSet} from '../lib/english';
import {
  after,
  checkTyped,
  DAY_GOAL,
  isDue,
  kindsOf,
  LEARNED,
  levelOf,
  makeQuestion,
  MAX_EN,
  MAX_EX,
  MAX_MN,
  MAX_TITLE,
  MAX_WORDS,
  parseList,
  pickWords,
  streak,
  today,
  type Mode,
  type PoolWord,
  type Question,
  type Seen,
  type Word,
} from '../lib/englishQuiz';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession} from '../lib/session';
import {sfx} from '../lib/sfx';
import {canSpeak, speak, useEnglishVoice} from '../lib/speech';

type Learn = Record<string, Record<string, Seen>>;
const seenOf = (learn: Learn, w: {set: string; id: string}) => learn[w.set]?.[w.id];
const poolOf = (sets: WordSet[]): PoolWord[] => sets.flatMap((s) => s.words.map((w) => ({...w, set: s.id})));
const setHref = (sid: string) => `/english?s=${encodeURIComponent(sid)}`;

/**
 * /english «Англи хэл»: notes of English words with their Mongolian meaning (one's own, and the teacher's for the
 * class), gone over in a quiz that asks them at random (the ones due first: spaced repetition) or with cards.
 */
export default function English() {
  const session = useSession();
  const q = useLocation().query;
  const admin = !!session.admin;
  const ok = session.ready && !!session.user && (admin || (!!session.profile && !session.profile.disabled));
  const uid = ok ? session.user!.uid : null;
  const mine = useMySets(ok && !admin ? uid : null);
  const cls = useClassSets(admin, ok);
  const learn = useLearn(uid);
  const days = useDays(uid);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Англи үгээ тэмдэглэж, quiz хийхийн тулд нэвтэрнэ үү." />;
  if (!admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if ((!admin && !mine) || !cls || !learn || !days || !uid) return <Loading />;
  const sets = [...(mine ?? []), ...cls];
  const play = q.get('play');
  const sid = q.get('s');
  if (play === 'quiz' || play === 'cards') {
    const ids = (q.get('sets') ?? '').split(',').filter(Boolean);
    const chosen = ids.length ? sets.filter((s) => ids.includes(s.id)) : sets;
    const back = ids.length === 1 ? setHref(ids[0]) : '/english';
    const n = Number(q.get('n')) || 0;
    const mode = (['mix', 'pick', 'type', 'listen'] as const).find((m) => m === q.get('m')) ?? 'mix';
    return (
      <div className="mx-auto max-w-xl py-2 sm:py-4" data-english-play={play}>
        {play === 'quiz' ? (
          <Quiz key={q.toString()} uid={uid} sets={chosen} all={sets} learn={learn} n={n} mode={mode} dueOnly={q.get('due') === '1'} back={back} />
        ) : (
          <Cards key={q.toString()} uid={uid} sets={chosen} learn={learn} back={back} />
        )}
      </div>
    );
  }
  if (sid) {
    const s = sets.find((x) => x.id === sid);
    if (!s)
      return (
        <CenterNote title="Тэмдэглэл олдсонгүй">
          <Link href="/english" className="text-blue-400 hover:underline">
            Бүх тэмдэглэл рүү буцах
          </Link>
        </CenterNote>
      );
    return <SetView uid={uid} admin={admin} set={s} sets={sets} learn={learn} />;
  }
  return <Home uid={uid} admin={admin} mine={mine ?? []} cls={cls} learn={learn} days={days} />;
}

/** The word said aloud (where the device can speak). */
function Say({text, size = 18, className = ''}: {text: string; size?: number; className?: string}) {
  if (!canSpeak()) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      aria-label={`«${text}» сонсох`}
      className={`shrink-0 rounded-full p-1.5 text-sky-300 hover:bg-sky-500/15 ${className}`}
    >
      <Volume2 size={size} />
    </button>
  );
}

/** How many of a note's words are learned, due, new. */
function countsOf(s: WordSet, learn: Learn, day: number) {
  let learned = 0;
  let due = 0;
  let fresh = 0;
  for (const w of s.words) {
    const x = learn[s.id]?.[w.id];
    if (!x) fresh++;
    else if (x.b >= LEARNED) learned++;
    if (isDue(x, day)) due++;
  }
  return {learned, due, fresh};
}

function Home({uid, admin, mine, cls, learn, days}: {uid: string; admin: boolean; mine: WordSet[]; cls: WordSet[]; learn: Learn; days: Record<number, number>}) {
  const day = today();
  const all = [...mine, ...cls];
  const words = all.reduce((a, s) => a + s.words.length, 0);
  const due = all.reduce((a, s) => a + countsOf(s, learn, day).due, 0);
  const learned = all.reduce((a, s) => a + countsOf(s, learn, day).learned, 0);
  const done = days[day] ?? 0;
  const run = streak(days, day);
  const [setup, setSetup] = useState(false);
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4 sm:py-6" data-english>
      <header className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
          <Languages size={24} />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Англи хэл</h1>
          <p className="text-sm text-neutral-400">
            {admin ? 'Ангид үгийн жагсаалт бэлдээд нийтэлнэ. Сурагчид өөрсдөө ч тэмдэглэл хөтөлнө.' : 'Үгээ тэмдэглэлд бичээд, quiz, картаар цээжил. Мартах дөхсөн үгийг сайт өөрөө давтуулна.'}
          </p>
        </div>
      </header>

      {words > 0 && (
        <section className="rounded-2xl bg-neutral-900 p-4" aria-label="Өнөөдөр" data-today>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span>
              Давтах: <b className="text-lg text-neutral-50" data-due>{due}</b> үг
            </span>
            <span>
              Сурсан: <b className="text-lg text-emerald-300">{learned}</b> / {words}
            </span>
            {run > 0 && (
              <span className="flex items-center gap-1 text-amber-300" data-streak={run}>
                <Flame size={16} /> {run} өдөр дараалан
              </span>
            )}
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-neutral-400">
              <span>Өнөөдрийн зорилго</span>
              <span data-today-count>
                {Math.min(done, DAY_GOAL)} / {DAY_GOAL} хариулт{done >= DAY_GOAL ? ' ✓' : ''}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Өнөөдрийн зорилго" aria-valuemin={0} aria-valuemax={DAY_GOAL} aria-valuenow={Math.min(done, DAY_GOAL)}>
              <div className={`h-full rounded-full ${done >= DAY_GOAL ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{width: `${Math.min(100, (done / DAY_GOAL) * 100)}%`}} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {due > 0 && (
              <Link href="/english?play=quiz&due=1&n=30" className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400" data-review>
                <RotateCcw size={16} /> Давтах ({Math.min(due, 30)})
              </Link>
            )}
            <button type="button" onClick={() => setSetup(true)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${due > 0 ? 'bg-neutral-800 hover:bg-neutral-700' : 'bg-sky-500 text-black hover:bg-sky-400'}`} data-quiz-open>
              <Shuffle size={16} /> Quiz
            </button>
          </div>
        </section>
      )}

      {!admin && <SetList title="Миний тэмдэглэл" sets={mine} learn={learn} day={day} add={(t) => addSet({mine: true, uid}, t)} empty="Тэмдэглэл алга. Эхнийхээ нэрийг бичээд үүсгэ (жишээ нь «Unit 1», «Хоол»)." />}
      {(admin || cls.length > 0) && (
        <SetList
          title={admin ? 'Ангийн үгс' : 'Багшийн үгс'}
          sets={cls}
          learn={learn}
          day={day}
          admin={admin}
          add={admin ? (t) => addSet({mine: false}, t, Date.now()) : undefined}
          empty="Жагсаалт алга. Нэр өгөөд үүсгэ, үгээ нэмээд нийтэл."
        />
      )}
      {setup && <QuizSetup sets={[...mine, ...cls]} picked={[]} onClose={() => setSetup(false)} />}
    </div>
  );
}

function SetList({title, sets, learn, day, admin, add, empty}: {title: string; sets: WordSet[]; learn: Learn; day: number; admin?: boolean; add?: (title: string) => Promise<string>; empty: string}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const make = async (e: FormEvent) => {
    e.preventDefault();
    if (!add || !name.trim() || busy) return;
    setBusy(true);
    setErr('');
    try {
      const id = await add(name);
      setName('');
      navigate(setHref(id));
    } catch {
      setErr('Үүсгэж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3" aria-label={title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {sets.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-sets>
          {sets.map((s) => {
            const c = countsOf(s, learn, day);
            return (
              <li key={s.id} className="min-w-0">
                <Link href={setHref(s.id)} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 hover:bg-neutral-800" data-set={s.id}>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold">{s.title}</span>
                      {admin && !s.published && <span className="shrink-0 rounded-full bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-400">Нийтлээгүй</span>}
                    </span>
                    <span className="mt-0.5 block text-sm text-neutral-400">
                      {s.words.length} үг{s.words.length > 0 && ` · ${c.learned} сурсан`}
                      {c.due > 0 && <span className="text-sky-300"> · {c.due} давтах</span>}
                    </span>
                    {s.words.length > 0 && (
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
                        <span className="block h-full rounded-full bg-emerald-400" style={{width: `${(c.learned / s.words.length) * 100}%`}} />
                      </span>
                    )}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-neutral-400">{empty}</p>
      )}
      {add && (
        <form onSubmit={make} className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_TITLE}
            placeholder={admin ? 'Шинэ жагсаалтын нэр' : 'Шинэ тэмдэглэлийн нэр'}
            aria-label={admin ? 'Шинэ жагсаалтын нэр' : 'Шинэ тэмдэглэлийн нэр'}
            className="min-w-0 flex-1 rounded-xl bg-neutral-900 px-3 py-2 outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
            data-new-set
          />
          <button type="submit" disabled={!name.trim() || busy} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-40">
            <Plus size={16} /> Үүсгэх
          </button>
        </form>
      )}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </section>
  );
}

const LEVEL = {
  new: {label: 'Шинэ', cls: 'bg-neutral-800 text-neutral-400'},
  learning: {label: 'Сурч байна', cls: 'bg-amber-500/15 text-amber-300'},
  learned: {label: 'Сурсан', cls: 'bg-emerald-500/15 text-emerald-300'},
};

function SetView({uid, admin, set: s, sets, learn}: {uid: string; admin: boolean; set: WordSet; sets: WordSet[]; learn: Learn}) {
  const owner = ownerOf(s, uid);
  const edit = s.mine || admin;
  const day = today();
  const c = countsOf(s, learn, day);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(s.title);
  const [bulk, setBulk] = useState(false);
  const [setup, setSetup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [hide, setHide] = useState<'' | 'en' | 'mn'>('');
  const act = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setErr('');
    try {
      await f();
    } catch {
      setErr('Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:py-6" data-set-view={s.id}>
      <Link href="/english" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-blue-400 hover:bg-neutral-800">
        <ArrowLeft size={15} /> Бүх тэмдэглэл
      </Link>
      <header className="space-y-1">
        {renaming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(() => renameSet(owner, s.id, title)).then(() => setRenaming(false));
            }}
            className="flex gap-2"
          >
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} aria-label="Нэр" autoFocus className="min-w-0 flex-1 rounded-xl bg-neutral-900 px-3 py-2 text-lg font-semibold outline-none ring-1 ring-neutral-700 focus:ring-sky-500" />
            <button type="submit" disabled={busy} className="rounded-xl bg-sky-500 px-3 text-sm font-semibold text-black">
              Хадгалах
            </button>
          </form>
        ) : (
          <div className="flex items-start gap-2">
            <h1 className="min-w-0 flex-1 text-2xl font-bold [overflow-wrap:anywhere]">{s.title}</h1>
            {edit && (
              <button type="button" onClick={() => (setTitle(s.title), setRenaming(true))} aria-label="Нэрийг засах" className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800">
                <Pencil size={16} />
              </button>
            )}
          </div>
        )}
        <p className="text-sm text-neutral-400">
          {s.words.length} үг · {c.learned} сурсан{c.due > 0 && ` · ${c.due} давтах`}
          {!s.mine && !admin && ' · багшийн жагсаалт'}
        </p>
      </header>

      {s.words.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setSetup(true)} className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400" data-quiz-open>
            <Shuffle size={16} /> Quiz
          </button>
          <Link href={`/english?play=cards&sets=${encodeURIComponent(s.id)}`} className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700" data-cards>
            <Layers size={16} /> Карт
          </Link>
        </div>
      )}

      {admin && !s.mine && (
        <div className="overflow-hidden rounded-2xl bg-neutral-900">
          <Switch on={s.published} busy={busy} onChange={(on) => act(() => publishSet(s.id, on))} className="px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Сурагчдад нийтлэх</span>
              <span className="block text-sm text-neutral-400">{s.published ? 'Сурагчид харж, quiz хийнэ.' : 'Одоогоор зөвхөн та харна.'}</span>
            </span>
          </Switch>
        </div>
      )}

      {edit && (
        <section className="space-y-2 rounded-2xl bg-neutral-900 p-4" aria-label="Үг нэмэх">
          <AddWord set={s} onAdd={(w) => act(() => addWords(owner, s.id, [w]))} busy={busy} />
          <button type="button" onClick={() => setBulk(true)} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-sky-300 hover:bg-sky-500/10" data-bulk-open>
            <ListPlus size={16} /> Олноор нэмэх (жагсаалт хуулж тавих)
          </button>
        </section>
      )}
      {err && <p className="text-sm text-red-400">{err}</p>}

      {s.words.length > 0 ? (
        <section className="space-y-2" aria-label="Үгс">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Үгс</h2>
            {/* Cover one side to test oneself on the list. */}
            <div className="flex gap-1 text-xs" role="group" aria-label="Нэг талыг нуух">
              {(['en', 'mn'] as const).map((side) => (
                <button key={side} type="button" aria-pressed={hide === side} onClick={() => setHide(hide === side ? '' : side)} className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${hide === side ? 'bg-sky-500/20 text-sky-200' : 'text-neutral-400 hover:bg-neutral-800'}`}>
                  {hide === side ? <EyeOff size={13} /> : <Eye size={13} />} {side === 'en' ? 'Англиар нь нуух' : 'Утгыг нуух'}
                </button>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900" data-words>
            {[...s.words].reverse().map((w) => (
              <WordRow key={w.id} w={w} seen={learn[s.id]?.[w.id]} hide={hide} edit={edit} onSave={(c) => act(() => saveWord(owner, s.id, w, c))} onDelete={() => confirm(`«${w.en}» үгийг устгах уу?`) && act(() => deleteWord(owner, s.id, w.id))} />
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-sm text-neutral-400">{edit ? 'Үг алга. Дээрээс нэмээрэй.' : 'Энэ жагсаалтад үг алга.'}</p>
      )}

      {edit && (
        <button
          type="button"
          disabled={busy}
          onClick={() => confirm(`«${s.title}»-г ${s.words.length} үгтэй нь устгах уу?`) && act(() => deleteSet(owner, s.id)).then(() => navigate('/english'))}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-800 hover:text-red-400"
          data-delete-set
        >
          <Trash2 size={15} /> {s.mine ? 'Тэмдэглэлийг устгах' : 'Жагсаалтыг устгах'}
        </button>
      )}
      {bulk && <BulkAdd set={s} onClose={() => setBulk(false)} onAdd={(ws) => addWords(owner, s.id, ws)} />}
      {setup && <QuizSetup sets={sets} picked={[s.id]} onClose={() => setSetup(false)} />}
    </div>
  );
}

const field = 'w-full min-w-0 rounded-xl bg-neutral-950 px-3 py-2 outline-none ring-1 ring-neutral-800 focus:ring-sky-500';

function AddWord({set: s, onAdd, busy}: {set: WordSet; onAdd: (w: {en: string; mn: string; ex?: string}) => Promise<void>; busy: boolean}) {
  const [en, setEn] = useState('');
  const [mn, setMn] = useState('');
  const [ex, setEx] = useState('');
  const [withEx, setWithEx] = useState(false);
  const [note, setNote] = useState('');
  const first = useRef<HTMLInputElement>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!en.trim() || !mn.trim() || busy) return;
    if (!/[A-Za-z]/.test(en)) return setNote('Англи үгийг латин үсгээр бичнэ.');
    if (s.words.some((w) => w.en.trim().toLowerCase() === en.trim().toLowerCase())) return setNote(`«${en.trim()}» энэ тэмдэглэлд аль хэдийн байна.`);
    if (s.words.length >= MAX_WORDS) return setNote(`Нэг тэмдэглэлд ${MAX_WORDS} хүртэл үг. Шинэ тэмдэглэл үүсгээрэй.`);
    setNote('');
    await onAdd({en, mn, ...(withEx && ex.trim() ? {ex} : {})});
    setEn('');
    setMn('');
    setEx('');
    first.current?.focus();
  };
  return (
    <form onSubmit={submit} className="space-y-2" data-add-word>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input ref={first} value={en} onChange={(e) => setEn(e.target.value)} maxLength={MAX_EN} placeholder="Англи үг (apple)" aria-label="Англи үг" lang="en" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={field} data-en />
        <input value={mn} onChange={(e) => setMn(e.target.value)} maxLength={MAX_MN} placeholder="Монгол утга (алим)" aria-label="Монгол утга" className={field} data-mn />
      </div>
      {withEx && <input value={ex} onChange={(e) => setEx(e.target.value)} maxLength={MAX_EX} placeholder="Жишээ өгүүлбэр (I eat an apple.)" aria-label="Жишээ өгүүлбэр" lang="en" className={field} data-ex />}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={!en.trim() || !mn.trim() || busy} className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-add>
          <Plus size={16} /> Нэмэх
        </button>
        {!withEx && (
          <button type="button" onClick={() => setWithEx(true)} className="rounded-full px-2.5 py-1 text-sm text-neutral-400 hover:bg-neutral-800">
            + Жишээ өгүүлбэр
          </button>
        )}
      </div>
      {note && <p className="text-sm text-amber-300">{note}</p>}
    </form>
  );
}

function WordRow({w, seen, hide, edit, onSave, onDelete}: {w: Word; seen: Seen | undefined; hide: '' | 'en' | 'mn'; edit: boolean; onSave: (c: {en: string; mn: string; ex?: string}) => Promise<void>; onDelete: () => void}) {
  const [editing, setEditing] = useState(false);
  const [en, setEn] = useState(w.en);
  const [mn, setMn] = useState(w.mn);
  const [ex, setEx] = useState(w.ex ?? '');
  const [shown, setShown] = useState(false);
  const level = LEVEL[levelOf(seen)];
  if (editing)
    return (
      <li className="space-y-2 p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!en.trim() || !mn.trim() || !/[A-Za-z]/.test(en)) return;
            onSave({en, mn, ...(ex.trim() ? {ex} : {})}).then(() => setEditing(false));
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input value={en} onChange={(e) => setEn(e.target.value)} maxLength={MAX_EN} aria-label="Англи үг" lang="en" autoCapitalize="none" className={field} />
            <input value={mn} onChange={(e) => setMn(e.target.value)} maxLength={MAX_MN} aria-label="Монгол утга" className={field} />
          </div>
          <input value={ex} onChange={(e) => setEx(e.target.value)} maxLength={MAX_EX} placeholder="Жишээ өгүүлбэр (заавал биш)" aria-label="Жишээ өгүүлбэр" lang="en" className={field} />
          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-sky-500 px-3 py-1.5 text-sm font-semibold text-black">
              Хадгалах
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-xl px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800">
              Болих
            </button>
          </div>
        </form>
      </li>
    );
  // A covered side shows on a tap.
  const covered = (side: 'en' | 'mn') => hide === side && !shown;
  return (
    <li className="flex items-start gap-2 p-3" data-word={w.en}>
      <Say text={w.en} className="mt-0.5" />
      <button type="button" disabled={!hide} onClick={() => setShown((v) => !v)} className="min-w-0 flex-1 text-left disabled:cursor-text">
        <span className={`block font-semibold [overflow-wrap:anywhere] ${covered('en') ? 'rounded bg-neutral-700 text-transparent' : ''}`} lang="en">
          {w.en}
        </span>
        <span className={`block text-neutral-300 [overflow-wrap:anywhere] ${covered('mn') ? 'rounded bg-neutral-700 text-transparent' : ''}`}>{w.mn}</span>
        {w.ex && !covered('en') && (
          <span className="mt-0.5 block text-sm italic text-neutral-500 [overflow-wrap:anywhere]" lang="en">
            {w.ex}
          </span>
        )}
      </button>
      <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] ${level.cls}`}>{level.label}</span>
      {edit && (
        <span className="flex shrink-0">
          <button type="button" onClick={() => (setEn(w.en), setMn(w.mn), setEx(w.ex ?? ''), setEditing(true))} aria-label={`«${w.en}» засах`} className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200">
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onDelete} aria-label={`«${w.en}» устгах`} className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-400">
            <Trash2 size={15} />
          </button>
        </span>
      )}
    </li>
  );
}

function BulkAdd({set: s, onClose, onAdd}: {set: WordSet; onClose: () => void; onAdd: (ws: {en: string; mn: string; ex?: string}[]) => Promise<void>}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const {words, bad} = useMemo(() => parseList(text), [text]);
  const have = new Set(s.words.map((w) => w.en.trim().toLowerCase()));
  const fresh = words.filter((w, i) => !have.has(w.en.toLowerCase()) && words.findIndex((x) => x.en.toLowerCase() === w.en.toLowerCase()) === i);
  const room = Math.max(0, MAX_WORDS - s.words.length);
  const add = fresh.slice(0, room);
  const go = async () => {
    setBusy(true);
    setErr('');
    try {
      await onAdd(add);
      onClose();
    } catch {
      setErr('Нэмж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title="Олноор нэмэх" sub="Мөр бүрт нэг үг: англи үг, зураас, монгол утга. Жишээ өгүүлбэрийг «|»-ийн ард." onClose={onClose}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        autoFocus
        aria-label="Үгийн жагсаалт"
        placeholder={'apple - алим\nbook - ном | I read a book.\nbeautiful = үзэсгэлэнтэй'}
        className="w-full rounded-xl bg-neutral-950 px-3 py-2 font-mono text-sm outline-none ring-1 ring-neutral-800 focus:ring-sky-500"
        data-bulk
      />
      <p className="mt-1 text-xs text-neutral-500">«-», «=», «:» эсвэл Excel-ээс хуулсан хоёр багана ч болно. Монгол нь урдаа байсан ч ойлгоно.</p>
      {text.trim() && (
        <div className="mt-3 space-y-1 text-sm" data-bulk-preview>
          <p>
            <b className="text-emerald-300">{add.length}</b> үг нэмэгдэнэ
            {words.length > fresh.length && <span className="text-neutral-400"> · {words.length - fresh.length} давхардсан (алгасна)</span>}
            {fresh.length > room && <span className="text-amber-300"> · {fresh.length - room} нь багтахгүй ({MAX_WORDS} хүртэл)</span>}
          </p>
          {bad.length > 0 && (
            <p className="text-amber-300">
              Ойлгогдоогүй {bad.length} мөр: <span className="text-neutral-400 [overflow-wrap:anywhere]">{bad.slice(0, 3).join(' · ')}</span>
            </p>
          )}
          {add.length > 0 && (
            <ul className="max-h-40 overflow-y-auto rounded-xl bg-neutral-950 p-2 text-neutral-300">
              {add.slice(0, 50).map((w, i) => (
                <li key={i} className="[overflow-wrap:anywhere]">
                  <b lang="en">{w.en}</b> — {w.mn}
                  {w.ex && <i className="text-neutral-500"> · {w.ex}</i>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
      <button type="button" disabled={!add.length || busy} onClick={go} className="mt-4 w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-bulk-add>
        {add.length ? `${add.length} үг нэмэх` : 'Нэмэх'}
      </button>
    </Sheet>
  );
}

const MODES: [Mode, string][] = [
  ['mix', 'Холимог'],
  ['pick', 'Сонголттой'],
  ['type', 'Бичиж хариулах'],
  ['listen', 'Сонсох'],
];
const COUNTS = [10, 20, 30, 0];

function Chips<T extends string | number>({label, items, value, onChange}: {label: string; items: [T, string][]; value: T; onChange: (v: T) => void}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm text-neutral-400">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {items.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`rounded-full px-3 py-1.5 text-sm ${value === v ? 'bg-sky-500 font-semibold text-black' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}>
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Which notes, how many questions, what kind: then the quiz. */
function QuizSetup({sets, picked, onClose}: {sets: WordSet[]; picked: string[]; onClose: () => void}) {
  const usable = sets.filter((s) => s.words.length > 0);
  const [chosen, setChosen] = useState<string[]>(picked.length ? picked : usable.map((s) => s.id));
  const [n, setN] = useState(10);
  const [mode, setMode] = useState<Mode>('mix');
  const hear = useEnglishVoice();
  const words = usable.filter((s) => chosen.includes(s.id)).reduce((a, s) => a + s.words.length, 0);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const start = () => {
    const all = chosen.length === usable.length;
    navigate(`/english?play=quiz${all && !picked.length ? '' : `&sets=${chosen.map(encodeURIComponent).join(',')}`}&n=${n}&m=${mode}`);
  };
  return (
    <Sheet title="Quiz" sub="Сонгосон тэмдэглэлүүдээс санамсаргүй асууна. Давтах ёстой үг түрүүлж гарна." onClose={onClose}>
      <div className="space-y-4" data-quiz-setup>
        <fieldset>
          <legend className="mb-1.5 text-sm text-neutral-400">Тэмдэглэл</legend>
          <ul className="max-h-48 space-y-1 overflow-y-auto">
            {usable.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-neutral-800">
                  <input type="checkbox" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-sky-500" />
                  <span className="min-w-0 flex-1 truncate">{s.title}</span>
                  <span className="shrink-0 text-sm text-neutral-500">{s.words.length} үг</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <Chips label="Асуултын тоо" items={COUNTS.map((c) => [c, c ? String(c) : 'Бүгд'] as [number, string])} value={n} onChange={setN} />
        <Chips label="Асуултын төрөл" items={MODES.filter(([m]) => m !== 'listen' || hear)} value={mode} onChange={setMode} />
        <button type="button" disabled={!words} onClick={start} className="w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-quiz-start>
          Эхлэх{words ? ` (${n ? Math.min(n, words) : words} асуулт)` : ''}
        </button>
      </div>
    </Sheet>
  );
}

/** The top of a quiz or the cards: the way back, how far along. */
function PlayBar({back, at, of, children}: {back: string; at: number; of: number; children?: ReactNode}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Link href={back} aria-label="Гарах" className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800">
        <X size={20} />
      </Link>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Явц" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}>
        <div className="h-full rounded-full bg-sky-400 transition-[width]" style={{width: `${of ? (at / of) * 100 : 0}%`}} />
      </div>
      <span className="shrink-0 text-sm tabular-nums text-neutral-400" data-play-count>
        {Math.min(at + 1, of)} / {of}
      </span>
      {children}
    </div>
  );
}

const PROMPT: Record<Question['kind'], string> = {
  'en-mn': 'Утгыг нь сонго',
  'mn-en': 'Англиар нь сонго',
  type: 'Англиар бич',
  listen: 'Сонсоод утгыг нь сонго',
  cloze: 'Хоосон зайд тохирох үгийг сонго',
};

/** A quiz: words asked at random (due ones first), each answer saved to how well the word is known. */
function Quiz({uid, sets, all, learn, n, mode, dueOnly, back}: {uid: string; sets: WordSet[]; all: WordSet[]; learn: Learn; n: number; mode: Mode; dueOnly: boolean; back: string}) {
  const hear = useEnglishVoice();
  const day = useMemo(() => today(), []);
  const pool = useMemo(() => poolOf(sets), [sets]);
  // Wrong choices come from every note, so a note of a few words still has four to choose from.
  const everyWord = useMemo(() => poolOf(all), [all]);
  const build = (words: PoolWord[]) => words.map((w) => makeQuestion(w, everyWord, seenOf(learn, w), kindsOf(mode, hear)));
  const [qs, setQs] = useState<Question[]>(() => build(pickWords(pool, (w) => seenOf(learn, w), n || pool.length, day, Math.random, dueOnly)));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<'right' | 'near' | 'wrong' | null>(null);
  const [missed, setMissed] = useState<Question[]>([]);
  const [right, setRight] = useState(0);
  const [saveErr, setSaveErr] = useState(false);
  const timer = useRef(0);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const q = qs[i];

  // A listening question says its word as it comes up.
  useEffect(() => {
    if (q?.kind === 'listen') speak(q.word.en);
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (result && result !== 'right') nextBtn.current?.focus();
  }, [result]);

  const next = () => {
    clearTimeout(timer.current);
    setI((x) => x + 1);
    setPicked(null);
    setTyped('');
    setResult(null);
  };
  const answer = (verdict: 'right' | 'near' | 'wrong') => {
    if (!q || result) return;
    const ok = verdict === 'right';
    setResult(verdict);
    if (ok) {
      setRight((r) => r + 1);
      sfx.right();
      timer.current = window.setTimeout(next, 900);
    } else {
      setMissed((m) => [...m, q]);
      sfx.wrong();
    }
    record(uid, q.word.set, q.word.id, after(seenOf(learn, q.word), ok, day), day).catch(() => setSaveErr(true));
  };
  const choose = (o: string) => {
    if (result) return;
    setPicked(o);
    answer(o === q.answer ? 'right' : 'wrong');
  };

  // On a computer: 1–4 pick, Enter goes on.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!q || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (result && e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (!result && q.options.length && /^[1-9]$/.test(e.key) && q.options[Number(e.key) - 1]) choose(q.options[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (!pool.length)
    return (
      <CenterNote title="Үг алга">
        <Link href={back} className="text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!qs.length)
    return (
      <CenterNote title="Өнөөдөр давтах үг алга" icon={<Check size={36} />}>
        <p>Бүгдийг нь цагт нь давтсан байна. Шинэ quiz хийж болно.</p>
        <Link href={back} className="mt-3 inline-block text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!q) {
    const pct = Math.round((right / qs.length) * 100);
    return (
      <div className="space-y-5 text-center" data-quiz-end>
        <p className="text-5xl font-bold tabular-nums" data-score>
          {right} / {qs.length}
        </p>
        <p className="text-neutral-300">{pct === 100 ? 'Бүгд зөв! Гайхалтай.' : pct >= 80 ? 'Сайн байна!' : pct >= 50 ? 'Дажгүй. Алдсанаа дахин давтаарай.' : 'Алдсан үгсээ дахин давтаад үзээрэй.'}</p>
        {missed.length > 0 && (
          <ul className="divide-y divide-neutral-800 rounded-2xl bg-neutral-900 text-left" data-missed>
            {missed.map((m, k) => (
              <li key={k} className="flex items-center gap-2 p-3">
                <Say text={m.word.en} />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <b lang="en">{m.word.en}</b> — {m.word.mn}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQs(build(missed.map((m) => m.word)));
                setMissed([]);
                setRight(0);
                setI(0);
              }}
              className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 font-semibold text-black hover:bg-sky-400"
              data-again-missed
            >
              <RotateCcw size={16} /> Алдсанаа дахин ({missed.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setQs(build(pickWords(pool, (w) => seenOf(learn, w), n || pool.length, day)));
              setMissed([]);
              setRight(0);
              setI(0);
            }}
            className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 font-semibold hover:bg-neutral-700"
          >
            <Shuffle size={16} /> Шинэ quiz
          </button>
          <Link href={back} className="rounded-full px-4 py-2 font-semibold text-neutral-300 hover:bg-neutral-800">
            Дуусгах
          </Link>
        </div>
        {saveErr && <p className="text-sm text-amber-300">Зарим хариулт хадгалагдсангүй (интернэт тасарсан байж магадгүй).</p>}
      </div>
    );
  }

  const w = q.word;
  const showEn = q.kind === 'en-mn';
  return (
    <div data-quiz data-kind={q.kind}>
      <PlayBar back={back} at={i} of={qs.length} />
      <p className="text-sm text-neutral-400">{PROMPT[q.kind]}</p>
      <div className="mt-2 flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl bg-neutral-900 p-5 text-center" data-prompt>
        {q.kind === 'listen' ? (
          <button type="button" onClick={() => speak(w.en)} onDoubleClick={() => speak(w.en, true)} className="flex flex-col items-center gap-1 rounded-2xl px-6 py-3 text-sky-300 hover:bg-sky-500/10" aria-label="Дахин сонсох">
            <Volume2 size={40} />
            <span className="text-sm">Дахин сонсох</span>
          </button>
        ) : q.kind === 'cloze' ? (
          <>
            <p className="text-xl [overflow-wrap:anywhere]" lang="en">
              {q.sentence}
            </p>
            <p className="text-sm text-neutral-400">({w.mn})</p>
          </>
        ) : (
          <div className="flex items-center gap-1">
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang={showEn ? 'en' : undefined}>
              {showEn ? w.en : w.mn}
            </p>
            {showEn && <Say text={w.en} size={22} />}
          </div>
        )}
      </div>

      {q.kind === 'type' ? (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (result) next();
            else if (typed.trim()) answer(checkTyped(typed, w.en));
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            readOnly={!!result}
            autoFocus
            lang="en"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            aria-label="Англиар бич"
            className={`min-w-0 flex-1 rounded-2xl bg-neutral-900 px-4 py-3 text-lg outline-none ring-2 ${result === 'right' ? 'ring-emerald-500' : result ? 'ring-red-500' : 'ring-neutral-800 focus:ring-sky-500'}`}
            data-typed
          />
          {!result && (
            <button type="submit" disabled={!typed.trim()} className="rounded-2xl bg-sky-500 px-4 font-semibold text-black hover:bg-sky-400 disabled:opacity-40" data-check>
              Шалгах
            </button>
          )}
        </form>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2" data-options>
          {q.options.map((o, k) => {
            const isRight = o === q.answer;
            const look = !result ? 'bg-neutral-900 hover:bg-neutral-800 ring-neutral-800' : isRight ? 'bg-emerald-500/15 ring-emerald-500 text-emerald-100' : o === picked ? 'bg-red-500/15 ring-red-500 text-red-100' : 'bg-neutral-900 ring-neutral-800 opacity-60';
            return (
              <button key={o} type="button" onClick={() => choose(o)} disabled={!!result} className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ${look}`} data-option={isRight ? 'right' : 'wrong'}>
                <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-md bg-neutral-800 text-xs text-neutral-400 [@media(pointer:fine)]:flex">{k + 1}</span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]" lang={q.kind === 'mn-en' || q.kind === 'cloze' ? 'en' : undefined}>
                  {o}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!result && (
        <button type="button" onClick={() => answer('wrong')} className="mt-3 rounded-full px-3 py-1.5 text-sm text-neutral-400 hover:bg-neutral-800" data-dont-know>
          Мэдэхгүй
        </button>
      )}

      {result && (
        <div className={`mt-4 rounded-2xl p-4 ${result === 'right' ? 'bg-emerald-500/10' : 'bg-red-500/10'}`} role="status" data-result={result}>
          <p className={`font-semibold ${result === 'right' ? 'text-emerald-300' : 'text-red-300'}`}>
            {result === 'right' ? 'Зөв!' : result === 'near' ? 'Бараг зөв: нэг үсэг буруу байна.' : 'Буруу.'}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <b lang="en">{w.en}</b> — {w.mn}
            </p>
            <Say text={w.en} />
          </div>
          {w.ex && (
            <p className="mt-1 text-sm italic text-neutral-400 [overflow-wrap:anywhere]" lang="en">
              {w.ex}
            </p>
          )}
          {result !== 'right' && (
            <button ref={nextBtn} type="button" onClick={next} className="mt-3 w-full rounded-full bg-sky-500 py-2.5 font-semibold text-black hover:bg-sky-400" data-next>
              Дараах
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const SIDE = 'batnab.english.mnFirst';

/** Cards: the word on one side, its meaning on the other; «Мэднэ» / «Мэдэхгүй» saved like a quiz answer. */
function Cards({uid, sets, learn, back}: {uid: string; sets: WordSet[]; learn: Learn; back: string}) {
  const day = useMemo(() => today(), []);
  const pool = useMemo(() => poolOf(sets), [sets]);
  const [deck, setDeck] = useState<PoolWord[]>(() => pickWords(pool, (w) => seenOf(learn, w), pool.length, day));
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [missed, setMissed] = useState<PoolWord[]>([]);
  const [mnFirst, setMnFirst] = useState(() => {
    try {
      return localStorage.getItem(SIDE) === '1';
    } catch {
      return false;
    }
  });
  const [saveErr, setSaveErr] = useState(false);
  const w = deck[i];
  const mark = (ok: boolean) => {
    if (!w) return;
    if (ok) {
      setKnown((k) => k + 1);
      sfx.right();
    } else setMissed((m) => [...m, w]);
    record(uid, w.set, w.id, after(seenOf(learn, w), ok, day), day).catch(() => setSaveErr(true));
    setFlipped(false);
    setI((x) => x + 1);
  };
  if (!pool.length)
    return (
      <CenterNote title="Үг алга">
        <Link href={back} className="text-blue-400 hover:underline">
          Буцах
        </Link>
      </CenterNote>
    );
  if (!w)
    return (
      <div className="space-y-5 text-center" data-cards-end>
        <p className="text-5xl font-bold tabular-nums">
          {known} / {deck.length}
        </p>
        <p className="text-neutral-300">үгийг мэдэж байна.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeck(missed);
                setMissed([]);
                setKnown(0);
                setI(0);
              }}
              className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 font-semibold text-black hover:bg-sky-400"
            >
              <RotateCcw size={16} /> Мэдээгүйгээ дахин ({missed.length})
            </button>
          )}
          <Link href={back} className="rounded-full px-4 py-2 font-semibold text-neutral-300 hover:bg-neutral-800">
            Дуусгах
          </Link>
        </div>
        {saveErr && <p className="text-sm text-amber-300">Зарим хариулт хадгалагдсангүй (интернэт тасарсан байж магадгүй).</p>}
      </div>
    );
  const front = mnFirst ? w.mn : w.en;
  return (
    <div data-cards-view>
      <PlayBar back={back} at={i} of={deck.length}>
        <button
          type="button"
          onClick={() => {
            const v = !mnFirst;
            setMnFirst(v);
            setFlipped(false);
            try {
              localStorage.setItem(SIDE, v ? '1' : '0');
            } catch {
              // not remembered
            }
          }}
          className="shrink-0 rounded-full px-2.5 py-1 text-xs text-neutral-400 hover:bg-neutral-800"
          aria-label={mnFirst ? 'Англи талаас эхлэх' : 'Монгол талаас эхлэх'}
        >
          {mnFirst ? 'МН → EN' : 'EN → МН'}
        </button>
      </PlayBar>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), setFlipped((f) => !f))}
        aria-label={flipped ? 'Нүүрийг харах' : 'Эргүүлж утгыг харах'}
        className={`flex min-h-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center ${flipped ? 'bg-sky-500/10 ring-1 ring-sky-500/40' : 'bg-neutral-900'}`}
        data-card
      >
        {!flipped ? (
          <>
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang={mnFirst ? undefined : 'en'}>
              {front}
            </p>
            <p className="text-sm text-neutral-500">Дарж эргүүл</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-bold [overflow-wrap:anywhere]" lang="en">
              {w.en}
            </p>
            <p className="text-xl text-neutral-200 [overflow-wrap:anywhere]">{w.mn}</p>
            {w.ex && (
              <p className="text-sm italic text-neutral-400 [overflow-wrap:anywhere]" lang="en">
                {w.ex}
              </p>
            )}
          </>
        )}
      </div>
      <div className="mt-2 flex justify-center">
        <Say text={w.en} size={22} />
      </div>
      {flipped ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => mark(false)} className="rounded-2xl bg-red-500/15 py-3 font-semibold text-red-200 hover:bg-red-500/25" data-card-no>
            Мэдэхгүй
          </button>
          <button type="button" onClick={() => mark(true)} className="rounded-2xl bg-emerald-500/15 py-3 font-semibold text-emerald-200 hover:bg-emerald-500/25" data-card-yes>
            Мэднэ
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setFlipped(true)} className="mt-3 w-full rounded-2xl bg-neutral-800 py-3 font-semibold hover:bg-neutral-700" data-flip>
          Эргүүлэх
        </button>
      )}
    </div>
  );
}
