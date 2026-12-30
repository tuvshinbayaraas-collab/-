import {ArrowLeft, Compass, Dices, Fingerprint, Footprints, Ghost, Heart, Laugh, PawPrint, Rocket, Shuffle, WandSparkles, type LucideIcon} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {aboutOf, isFinished, listBooks, TONGUES, tongueOf, useSharedBooks, type BookEntry, type SharedBook, type Tongue} from '../lib/books';
import {useCover} from '../lib/covers';
import {useReading} from '../lib/reading';
import {Link} from '../lib/router';
import {dayKey} from '../lib/stats';
import BookCover from './BookCover';
import Loading from './Loading';
import PageHeader from './PageHeader';

/** What a book is about, as books/list.json has it. */
const TOPICS: Record<string, {label: string; icon: LucideIcon}> = {
  adventure: {label: 'Адал явдал', icon: Compass},
  mystery: {label: 'Нууц хэрэг', icon: Fingerprint},
  funny: {label: 'Инээдтэй', icon: Laugh},
  love: {label: 'Хайр', icon: Heart},
  scary: {label: 'Аймшгийн', icon: Ghost},
  twist: {label: 'Гэнэтийн төгсгөл', icon: Shuffle},
  magic: {label: 'Ид шид', icon: WandSparkles},
  animals: {label: 'Амьтан', icon: PawPrint},
  future: {label: 'Сансар, ирээдүй', icon: Rocket},
  life: {label: 'Амьдрал', icon: Footprints},
  all: {label: 'Бүх сэдэв', icon: Dices},
};
/** Of a book (scripts/book-lines.mjs): its topics, how many minutes it takes (`n`: a book of stories, one of them), its first lines. */
interface Pick {
  t: string[];
  m: number;
  n?: number;
  f: string[];
}
type Picks = Record<string, Pick>;
/** By how long it takes: at one sitting, in some days, longer. */
const LONG = {short: 'Нэг суухад', days: 'Хэдэн өдөр', long: 'Урт'} as const;
type Long = keyof typeof LONG;
const longOf = (p: Pick): Long => (p.m <= 90 ? 'short' : p.m <= 480 ? 'days' : 'long');
const lasts = (p: Pick) => {
  const time = p.m < 60 ? `${p.m} мин` : `${Math.round(p.m / 60)} цаг`;
  return p.n ? `Өгүүллэгүүд, нэг нь ${time} орчим` : `${time} орчим уншина`;
};

const WANT = 'batnab.books.pick';
/** The language and the length chosen last, on this device. */
function lastWant(): {tongue: Tongue; long: Long | null} {
  try {
    const v = JSON.parse(localStorage.getItem(WANT) ?? '{}') as {tongue?: string; long?: string};
    return {tongue: v.tongue === 'en' ? 'en' : 'mn', long: v.long && v.long in LONG ? (v.long as Long) : null};
  } catch {
    return {tongue: 'mn', long: null};
  }
}
// The book shown last in each topic: back from reading it, it is there.
const shownLast = new Map<string, string>();
/** The day's own order of the books, another one for each reader. */
function mix(x: string) {
  let h = 2166136261;
  for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * /books?tab=pick «Ном сонгох»: first what it is about, then (&topic=…) one book at a time with its first lines: read on, or
 * see another. Of the books in books/list.json, those not begun yet.
 */
export default function PickBook({uid, topic, offline = false}: {uid: string; topic: string | null; offline?: boolean}) {
  const shared = useSharedBooks();
  const {all: read} = useReading(uid);
  const [picks, setPicks] = useState<Picks | null>(null);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState<BookEntry[] | null>(null);
  const [want, setWant] = useState(lastWant);
  const [, again] = useState(0);
  const load = () => {
    setFailed(false);
    import('../data/picks.json').then(
      (m) => setPicks(m.default as Picks),
      () => setFailed(true),
    );
  };
  useEffect(load, []);
  useEffect(() => {
    void listBooks(uid).then(setMine, () => setMine([]));
  }, [uid]);
  const choose = (x: Partial<typeof want>) => {
    const v = {...want, ...x};
    setWant(v);
    try {
      localStorage.setItem(WANT, JSON.stringify(v));
    } catch {
      // storage blocked: for this visit only
    }
  };
  const place = `${topic} ${want.tongue}`;
  const last = shownLast.get(place);
  const all = useMemo(() => {
    if (!picks || !shared || !mine) return null;
    const over = new Set([...Object.keys(read ?? {}).filter((bid) => read![bid].done), ...mine.filter(isFinished).map((e) => e.bid)]);
    const begun = new Set(mine.filter((e) => e.pct > 0.03).map((e) => e.bid));
    const day = dayKey();
    // (The one just looked into stays: they may have come back to choose.)
    return shared.filter((b) => picks[b.id] && !over.has(b.id) && (!begun.has(b.id) || b.id === last)).sort((a, b) => mix(day + uid + a.id) - mix(day + uid + b.id));
  }, [picks, shared, mine, read, uid, last]);

  const top = (href: string, name: string, title: string, side?: string) => (
    <div>
      <Link href={href} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
        <ArrowLeft size={16} aria-hidden /> {name}
      </Link>
      <PageHeader title={title} side={side && <span className="type-sub tabular-nums" data-pick-place>{side}</span>} />
    </div>
  );
  const frame = (head: React.ReactNode, body: React.ReactNode) => (
    <div className="mx-auto max-w-2xl space-y-5 py-4 sm:py-6" data-pick>
      {head}
      {body}
    </div>
  );
  if (offline || failed)
    return frame(
      top('/books', 'Ном', 'Ном сонгох'),
      <div className="space-y-3">
        <p className="text-sm text-neutral-200" role="status">
          {offline ? 'Интернэт алга. Татсан номоо «Ном» хуудаснаас уншина.' : 'Номуудыг татаж чадсангүй. Интернэтээ шалгаад дахин оролдоорой.'}
        </p>
        {offline ? (
          <Link href="/books" className="btn btn-main press">
            Татсан ном
          </Link>
        ) : (
          <button type="button" onClick={load} className="btn btn-main press">
            Дахин татах
          </button>
        )}
      </div>,
    );
  if (!all || !picks) return frame(top('/books', 'Ном', 'Ном сонгох'), <Loading />);

  const inTongue = all.filter((b) => tongueOf(b) === want.tongue);
  const about = (t: string) => (t === 'all' ? inTongue : inTongue.filter((b) => picks[b.id].t.includes(t)));
  if (!topic || !(topic in TOPICS))
    return frame(
      top('/books', 'Ном', 'Ном сонгох'),
      <>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Номын хэл" data-pick-tongues>
          {(Object.keys(TONGUES) as Tongue[]).map((t) => (
            <button key={t} type="button" onClick={() => choose({tongue: t})} aria-pressed={want.tongue === t} className="chip" data-pick-tongue={t}>
              {TONGUES[t]}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-2.5 sm:grid-cols-3" data-pick-topics>
          {Object.entries(TOPICS).map(([t, {label, icon: Icon}]) => {
            const n = about(t).length;
            return (
              n > 0 && (
                <li key={t}>
                  <Link href={`/books?tab=pick&topic=${t}`} className="flex h-full min-h-14 items-center gap-3 rounded-2xl bg-neutral-900 px-3 py-2.5 hover:bg-neutral-800" data-pick-topic={t}>
                    <Icon size={20} className="shrink-0 text-blue-300" aria-hidden />
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                      <span className="flex-[1_1_min-content] font-semibold leading-tight">{label}</span>
                      <span className="text-sm tabular-nums text-neutral-400">{n}</span>
                    </span>
                  </Link>
                </li>
              )
            );
          })}
        </ul>
      </>,
    );

  const here = about(topic);
  const lengths = (Object.keys(LONG) as Long[]).filter((l) => here.some((b) => longOf(picks[b.id]) === l));
  const long = want.long && lengths.length > 1 && lengths.includes(want.long) ? want.long : null;
  const list = long ? here.filter((b) => longOf(picks[b.id]) === long) : here;
  const at = Math.max(0, list.findIndex((b) => b.id === last));
  const b = list[at];
  const next = () => {
    shownLast.set(place, list[(at + 1) % list.length].id);
    again((n) => n + 1);
  };
  return frame(
    top('/books?tab=pick', 'Сэдэв', TOPICS[topic].label, list.length > 1 ? `${at + 1} / ${list.length}` : undefined),
    <>
      {lengths.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Хэр урт" data-pick-lengths>
          {([null, ...lengths] as const).map((l) => (
            <button key={l ?? 'any'} type="button" onClick={() => choose({long: l})} aria-pressed={long === l} className="chip" data-pick-long={l ?? 'any'}>
              {l ? LONG[l] : 'Бүгд'}
            </button>
          ))}
        </div>
      )}
      {b ? (
        <Shown b={b} p={picks[b.id]} topic={topic} place={place} next={list.length > 1 ? next : undefined} />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-neutral-200">Энэ сэдвийн бүх номыг уншиж эхэлсэн байна.</p>
          <Link href="/books?tab=pick" className="btn btn-main press">
            Өөр сэдэв
          </Link>
        </div>
      )}
    </>,
  );
}

/** One book: what it is, its first lines, and what to do about it. The buttons stay where they are from book to book. */
function Shown({b, p, topic, place, next}: {b: SharedBook; p: Pick; topic: string; place: string; next?: () => void}) {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    shownLast.set(place, b.id);
  }, [place, b.id]);
  const another = () => {
    next?.();
    // (Scrolled down to the end of its lines: the next book from its name.)
    if (at.current && at.current.getBoundingClientRect().top < 0) at.current.scrollIntoView({block: 'start'});
  };
  return (
    <article ref={at} className="flex scroll-mt-20 flex-col gap-4 rounded-2xl bg-neutral-900 p-4" data-pick-book={b.id}>
      <div className="flex flex-wrap gap-4">
        <PickCover key={b.id} b={b} />
        <div className="min-w-0 flex-[1_1_10rem]" aria-live="polite">
          <h2 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{b.title}</h2>
          {b.author && <p className="text-sm text-neutral-400">{b.author}</p>}
          <p className="mt-1 text-sm text-neutral-400">{lasts(p)}</p>
        </div>
      </div>
      {/* (How long it takes is said above, reckoned from its words.) */}
      {b.about && <p className="text-sm text-neutral-200">{aboutOf(b.about).replace(/ ?[А-ЯӨҮ][а-яөү]+ минутад уншина\./, '')}</p>}
      <blockquote lang={tongueOf(b)} className="min-h-[17rem] space-y-2 border-l-2 border-neutral-700 pl-3 font-serif text-[1.0625rem] leading-relaxed text-neutral-100 sm:min-h-[11rem]" data-pick-lines>
        {p.f.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </blockquote>
      <div className="bottom-[var(--bottom-bar,0px)] -mx-4 -mb-4 flex flex-wrap gap-2 rounded-b-2xl bg-neutral-900 px-4 pb-4 pt-1 [@media(min-height:36rem)]:sticky">
        <Link href={`/books?read=${encodeURIComponent(b.id)}&topic=${topic}`} className="btn btn-main press flex-1 whitespace-nowrap" data-pick-read>
          Унших
        </Link>
        {next && (
          <button type="button" onClick={another} className="btn btn-quiet press flex-1 whitespace-nowrap" data-pick-next>
            Өөр ном
          </button>
        )}
      </div>
    </article>
  );
}
function PickCover({b}: {b: SharedBook}) {
  const at = useRef<HTMLSpanElement>(null);
  const cover = useCover(b, at);
  return (
    <span ref={at} className="shrink-0 self-start">
      <BookCover title={b.title} format={b.format} url={cover} className="aspect-[3/4] w-20 rounded-lg" />
    </span>
  );
}
