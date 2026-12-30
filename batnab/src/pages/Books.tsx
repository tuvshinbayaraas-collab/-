import {ArrowLeft, BookCheck, Bookmark, Check, ChevronLeft, ChevronRight, Compass, Download, Languages, List, Minus, PenLine, Plus, Search, Settings2, Star, Trash2, Type, Volume2} from 'lucide-react';
import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import {get, ref} from 'firebase/database';
import type {PDFDocumentProxy} from 'pdfjs-dist/legacy/build/pdf.mjs';
import BookCover from '../components/BookCover';
import Empty from '../components/Empty';
import Loading from '../components/Loading';
import MyReading from '../components/MyReading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import PickBook from '../components/PickBook';
import WordBar, {WordTip} from '../components/WordBar';
import ReadyButton from '../components/ReadyButton';
import Sheet from '../components/Sheet';
import {
  ACCEPT,
  bookCss,
  cleanMarkup,
  deleteBook,
  deleteShared,
  dropFile,
  entryFor,
  fileOf,
  freshen,
  findBooks,
  GENRES,
  genreOf,
  aboutOf,
  otherTongue,
  TONGUES,
  tongueOf,
  TWO_TONGUES,
  DONE,
  getBook,
  getFile,
  isFinished,
  isMarkup,
  isPictures,
  keptFiles,
  listBooks,
  markOpened,
  MARKS,
  MAX_BOOK,
  nextBooks,
  readLook,
  saveBook,
  saveLook,
  saveNotes,
  saveProgress,
  sendRead,
  sharedBook,
  shareOut,
  SIZES,
  SPACINGS,
  starBook,
  starsOf,
  uploadBook,
  useReads,
  useSharedBooks,
  useStars,
  type BookEntry,
  type BookFormat,
  type Genre,
  type BookNote,
  type MarkColor,
  type ReadLook,
  type Reads,
  type SharedBook,
  type Tongue,
} from '../lib/books';
import {keepCovers, useCover, whenNear} from '../lib/covers';
import {FROM_BOOKS, sentenceOf, tappedOf, useKeepWord, wordAt, wordTip, wordTold, type TappedWord} from '../lib/bookWords';
import {useOffline} from '../lib/connection';
import {db} from '../lib/firebase';
import {useLive} from '../lib/live';
import {canSpeak, speak} from '../lib/speech';
import {translate, translateUrl, type Translation} from '../lib/translate';
import {openPdf} from '../lib/pdf';
import {spent, sumOf, tellDone, timeOf, useCatchUp, useReading, useReadingTime} from '../lib/reading';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession} from '../lib/session';
import {useTheme} from '../lib/theme';
import {serverNow} from '../lib/time';
import type {Overlayer} from '../vendor/foliate-js/overlayer';
import type {FoliateView, RelocateDetail, SearchHit, TocItem} from '../vendor/foliate-js/view';
import {useAllUsers} from '../lib/students';

/**
 * /books «Ном»: the teacher's books for the class (lib/books). The teacher adds them and sees who has read how far;
 * everyone reads them here (?read=id), each book downloaded once to the device. The reader opens where reading stopped, with
 * marked passages and notes, bookmarks and a search (as Readest and Foliate do), a passage translated or read aloud; a tap on
 * an English word tells what it means (components/WordBar), and it can go into one's English notes to learn. At its end it
 * says so and offers what to read next. What one has read, and for how long, is on a page of one's own (?tab=mine,
 * components/MyReading); a book is chosen by what it is about and its first lines at ?tab=pick (components/PickBook).
 */
export default function Books() {
  const session = useSession();
  const q = useLocation().query;
  const offline = useOffline();
  const id = q.get('read');
  const tab = q.get('tab');
  if (!session.ready) {
    // Without the internet the account's details never come: the books downloaded here open all the same.
    // (Who it is isn't known then: how far they read goes to the teacher next time, from the internet.)
    if (session.user && offline) return id ? <Reader key={id} uid={session.user.uid} id={id} admin={false} tell={false} /> : tab === 'mine' ? <MyReading uid={session.user.uid} offline /> : tab === 'pick' ? <PickBook uid={session.user.uid} topic={null} offline /> : <Library uid={session.user.uid} admin={false} offline />;
    return <Loading />;
  }
  if (!session.user) return <LockedNote />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  // (Opened from «Ном сонгох»: back to the topic it was chosen in.)
  const topic = q.get('topic');
  if (id) return <Reader key={id} uid={session.user.uid} id={id} admin={session.admin} back={topic ? `/books?tab=pick&topic=${encodeURIComponent(topic)}` : undefined} />;
  if (tab === 'mine') return <MyReading uid={session.user.uid} admin={session.admin} offline={offline} />;
  if (tab === 'pick') return <PickBook uid={session.user.uid} topic={topic} offline={offline} />;
  return <Library uid={session.user.uid} admin={session.admin} offline={offline} />;
}

/** Cards drawn at once; from how many books there is a search. */
const PAGE = 24;
const FINDABLE = 8;
const mb = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`);
const hrefOf = (e: BookEntry) => `/books?read=${encodeURIComponent(e.bid ?? e.id)}`;
/** A teacher's book as this device knows it (its record here), for the downloaded ones when the class list can't come. */
const keptCard = (e: BookEntry): SharedBook => ({id: e.bid!, title: e.title, author: e.author, format: e.format, size: e.size, parts: 0, at: e.added, cover: e.coverUrl});

/**
 * The reader's code fetched now, while there is internet: the service worker keeps what is fetched, so a downloaded
 * book opens later without the internet too.
 */
function warmReader(format: BookFormat) {
  const all: Promise<unknown>[] =
    format === 'pdf'
      ? [import('../lib/pdf').then((m) => m.warmPdf())]
      : [
          import('../vendor/foliate-js/view.js'),
          import('../vendor/foliate-js/paginator.js'),
          import('../vendor/foliate-js/overlayer.js'),
          import('../vendor/foliate-js/search.js'),
          import('../vendor/foliate-js/vendor/zip.js'),
          import('../vendor/foliate-js/epub.js'),
          import('../vendor/foliate-js/fixed-layout.js'),
          ...(format === 'mobi' ? [import('../vendor/foliate-js/mobi.js'), import('../vendor/foliate-js/vendor/fflate.js')] : []),
          ...(format === 'fb2' ? [import('../vendor/foliate-js/fb2.js')] : []),
          ...(format === 'cbz' ? [import('../vendor/foliate-js/comic-book.js')] : []),
        ];
  return Promise.all(all).catch(() => {});
}

function Library({uid, admin, offline = false}: {uid: string; admin: boolean; offline?: boolean}) {
  const shared = useSharedBooks();
  const reads = useReads(admin ? 'bookReads' : null);
  const stars = useStars(!offline);
  const {all: read, sure} = useReading(uid);
  // What this user has done in each book on this device, and which books are downloaded here.
  const [mine, setMine] = useState<BookEntry[] | null>(null);
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [manage, setManage] = useState<string | null>(null);
  // Books downloading now, how far (0–1).
  const [getting, setGetting] = useState<Record<string, number>>({});
  // «Татсан ном»: only the downloaded books; on by itself when the internet goes.
  const [onlyKept, setOnlyKept] = useState(offline);
  // The kind of book shown (null: all), and for tales and horror the language.
  const [genre, setGenre] = useState<Genre | null>(null);
  const [tongue, setTongue] = useState<Tongue>('mn');
  const [wasOffline, setWasOffline] = useState(offline);
  if (offline !== wasOffline) {
    setWasOffline(offline);
    setOnlyKept(offline);
  }
  // The words searched for, and how many cards are drawn: more as the end comes near.
  const [find, setFind] = useState('');
  const [most, setMost] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const load = () =>
    Promise.all([listBooks(uid), keptFiles()]).then(
      ([list, files]) => {
        setMine(list);
        setKept(files);
      },
      () => {
        setMine([]);
        setError('Энэ хөтөч ном хадгалж чадахгүй байна. Нууц горимоос гараад үзээрэй.');
      },
    );
  useEffect(() => {
    void load();
    // `uid` is the only input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  // A book the teacher took off: its download let go of (the space), its marks kept.
  useEffect(() => {
    if (!shared?.length) return;
    const ids = new Set(shared.map((b) => b.id));
    for (const k of kept) if (!ids.has(k)) void dropFile(k).catch(() => {});
    void keepCovers(ids).catch(() => {});
  }, [shared, kept]);
  // The downloaded ones whose text was corrected since, once for each visit.
  const fresh = useRef(false);
  useEffect(() => {
    if (!shared?.length || offline || fresh.current) return;
    fresh.current = true;
    void freshen(shared).catch(() => {});
  }, [shared, offline]);
  useCatchUp(uid, offline ? null : shared, mine, sure ? read : null);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError('');
    for (const f of [...files]) {
      try {
        await uploadBook(f, (done, total) => setBusy(`«${f.name}» хадгалж байна: ${Math.round((done / total) * 100)}%`));
      } catch (e) {
        setError(`«${f.name}»: ${(e as Error).message}`);
      }
    }
    setBusy('');
    await load();
  };
  const removeOwn = async (b: BookEntry) => {
    if (!confirm(`«${b.title}»-г энэ төхөөрөмжөөс устгах уу? Тэмдэглэл нь хамт устна.`)) return;
    await deleteBook(b.id).catch(() => setError('Устгаж чадсангүй.'));
    await load();
  };
  const get = async (b: SharedBook) => {
    setError('');
    setGetting((g) => ({...g, [b.id]: 0}));
    try {
      await entryFor(uid, b);
      await fileOf(b, (done, total) => setGetting((g) => ({...g, [b.id]: done / total})));
      await warmReader(b.format);
      await load();
    } catch (e) {
      setError(e instanceof Error && /зай|бүрэн/.test(e.message) ? e.message : `«${b.title}»-г татаж чадсангүй. Интернэтээ шалгаад дахин оролдоорой.`);
    }
    setGetting(({[b.id]: _, ...g}) => g);
  };
  const free = async (b: SharedBook) => {
    if (!confirm(`«${b.title}»-ийн татсан файлыг утаснаас устгах уу? Тэмдэглэл нь үлдэнэ, дахин нээхэд татна.`)) return;
    await dropFile(b.id).catch(() => setError('Устгаж чадсангүй.'));
    await load();
  };
  const own = mine?.filter((e) => !e.bid) ?? [];
  // The downloaded books: from the class list, or (no internet when the page opened) from this device's records.
  const keptBooks = shared ? shared.filter((b) => kept.has(b.id)) : (mine ?? []).filter((e) => e.bid && kept.has(e.bid)).map(keptCard);
  const all = onlyKept ? keptBooks : shared;
  // How many of each kind (the kinds there are, in GENRES' order); a kind with none here shows all.
  const kinds = all ? (Object.keys(GENRES) as Genre[]).map((g) => [g, all.filter((b) => genreOf(b) === g).length] as const).filter(([, n]) => n) : [];
  const kind = kinds.some(([g]) => g === genre) ? genre : null;
  const ofKind = all && (kind ? all.filter((b) => genreOf(b) === kind) : all);
  const tongues = kind && TWO_TONGUES.includes(kind) && ofKind ? (Object.keys(TONGUES) as Tongue[]).map((t) => [t, ofKind.filter((b) => tongueOf(b) === t).length] as const).filter(([, n]) => n) : [];
  // (A search looks through both languages.)
  const spoken = tongues.length > 1 && !find.trim() ? tongue : null;
  const list = ofKind && findBooks(spoken ? ofKind.filter((b) => tongueOf(b) === spoken) : ofKind, find);
  const total = list?.length ?? 0;
  const more = mine !== null && total > most;
  useEffect(() => {
    if (more && end.current) return whenNear(end.current, 600, () => setMost((n) => n + PAGE));
  }, [more, most]);
  // (Without the internet, only a downloaded one opens.)
  const live = new Set((offline || !shared ? keptBooks : shared).map((b) => b.id));
  // The book being read: the last opened, not finished.
  const going = mine?.find((e) => e.opened && !isFinished(e) && (!e.bid || (live.has(e.bid) && (read?.[e.bid]?.done ?? 0) < e.opened)));
  // Finished, and how long they have read: the way to the page of it.
  const sum = read && sumOf(read);
  const sums = sum ? [sum.books > 0 && `${sum.books} ном`, spent(sum.time)].filter(Boolean).join(' · ') : '';
  const students = admin ? Object.keys(reads ?? {}).length : 0;
  const managed = shared?.find((b) => b.id === manage);
  return (
    <div className="mx-auto max-w-4xl space-y-5 py-4 sm:py-6" data-books>
      <div className="space-y-3">
        <PageHeader title="Ном" />
        {admin && <p className="type-sub">Ангидаа ном нэмнэ. Хэн хэр уншсаныг эндээс харна.</p>}
        {admin && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => pick.current?.click()}
                disabled={!!busy}
                className="btn btn-main"
                data-book-add
              >
                <Plus size={16} /> {busy ? 'Нэмж байна…' : 'Ном нэмэх'}
              </button>
              <span className="type-sub">EPUB, PDF, MOBI, FB2 · {mb(MAX_BOOK)} хүртэл</span>
            </div>
            {busy && (
              <p className="text-sm text-neutral-300" role="status" data-book-busy>
                {busy}
              </p>
            )}
            <input
              ref={pick}
              type="file"
              accept={ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => {
                void add(e.target.files);
                e.target.value = '';
              }}
              data-book-file
            />
          </>
        )}
      </div>
      {error && (
        <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert" data-book-error>
          {error}
        </p>
      )}
      {going && (
        <Link href={hrefOf(going)} className="flex items-center gap-3 rounded-2xl bg-amber-500/10 p-3 hover:bg-amber-500/15" data-book-going={going.bid ?? going.id}>
          <BookCover title={going.title} format={going.format} blob={going.cover} url={going.coverUrl} className="h-16 w-12 shrink-0 rounded-lg" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-amber-300">Үргэлжлүүлэх</span>
            <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{going.title}</span>
            <span className="block text-xs text-neutral-400 [overflow-wrap:anywhere]">
              {Math.round(going.pct * 100)}%{going.chapter ? ` · ${going.chapter}` : ''}
            </span>
            {going.left ? <span className="block text-xs text-neutral-400">Бүлэг дуустал {going.left} мин</span> : null}
          </span>
          <ChevronRight size={18} className="shrink-0 text-neutral-400" />
        </Link>
      )}
      {(sums || (!offline && !!shared?.length)) && (
        <div className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
          {[
            !offline && !!shared?.length && {to: 'pick', icon: Compass, name: 'Ном сонгох', sub: 'Сэдэв, эхний мөрөөр нь'},
            !!sums && {to: 'mine', icon: BookCheck, name: 'Миний уншсан', sub: sums},
          ].map(
            (x) =>
              x && (
                <Link key={x.to} href={`/books?tab=${x.to}`} className="flex min-h-12 items-center gap-3 px-3 py-2.5 hover:bg-neutral-800" {...{[`data-books-${x.to}`]: true}}>
                  <x.icon size={20} className="shrink-0 text-neutral-300" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{x.name}</span>
                    <span className="type-sub tabular-nums">{x.sub}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-neutral-400" />
                </Link>
              ),
          )}
        </div>
      )}
      {offline && (
        <p className="rounded-xl bg-neutral-800/70 px-3 py-2 text-sm text-neutral-300" role="status" data-books-offline>
          {keptBooks.length ? 'Татсан номоо интернэтгүй уншина.' : 'Татсан ном алга. Номын доорх «Татах»-ыг дарж хадгална.'}
        </p>
      )}
      {(kept.size > 0 || offline) && mine !== null && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Аль номыг харуулах" data-books-tabs>
          {[
            [false, 'Бүх ном'],
            [true, `Татсан ном (${keptBooks.length})`],
          ].map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => {
                setOnlyKept(v as boolean);
                setMost(PAGE);
              }}
              aria-pressed={onlyKept === v}
              className="chip"
              data-books-tab={v ? 'kept' : 'all'}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {mine !== null && all && all.length >= FINDABLE && (
        <div className="space-y-2">
          <div className="relative">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" aria-hidden />
            <input
              type="search"
              value={find}
              onChange={(e) => {
                setFind(e.target.value.slice(0, 80));
                setMost(PAGE);
              }}
              aria-label="Ном, зохиолч хайх"
              placeholder="Ном, зохиолч хайх"
              autoComplete="off"
              enterKeyHint="search"
              className="min-h-12 w-full rounded-xl border border-neutral-700 bg-neutral-900 pl-11 pr-3 text-base outline-none placeholder:text-neutral-400 focus:border-blue-500"
              data-books-find
            />
          </div>
          <p role="status" className={find.trim() ? 'type-sub' : 'sr-only'} data-books-found>
            {!find.trim() ? '' : total ? `${total} ном` : 'Ийм ном олдсонгүй.'}
          </p>
        </div>
      )}
      {mine !== null && all && kinds.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Номын төрөл" data-books-genres>
          {[[null, 'Бүгд', all.length] as const, ...kinds.map(([g, n]) => [g, GENRES[g], n] as const)].map(([g, label, n]) => (
            <button
              key={g ?? 'all'}
              type="button"
              onClick={() => {
                setGenre(g);
                setMost(PAGE);
              }}
              aria-pressed={kind === g}
              className="chip"
              data-books-genre={g ?? 'all'}
            >
              {label} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          ))}
        </div>
      )}
      {mine !== null && spoken && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Номын хэл" data-books-tongues>
          {tongues.map(([t, n]) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTongue(t);
                setMost(PAGE);
              }}
              aria-pressed={spoken === t}
              className="chip"
              data-books-tongue={t}
            >
              {TONGUES[t]} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          ))}
        </div>
      )}
      {mine === null || (list === null && !offline) ? (
        <Loading />
      ) : list === null ? (
        <p className="text-sm text-neutral-400" data-books-need-net>
          Интернэт алга. Татсан номоо «Татсан ном» дээр дарж уншина.
        </p>
      ) : find.trim() && !list.length ? (
        <button
          type="button"
          onClick={() => {
            setFind('');
            setGenre(null);
          }}
          className="btn btn-quiet"
          data-books-find-clear
        >
          Бүх номыг харах
        </button>
      ) : onlyKept && !list.length ? (
        <div data-books-none-kept>
          <Empty>Номын доорх «Татах»-ыг дарвал тэр ном энд орж, интернэтгүй ч уншина.</Empty>
        </div>
      ) : !list.length ? (
        <Empty>{admin ? 'Ном алга. Нэмсэн ном сурагчдад шууд харагдана.' : 'Багш ном нэмэхээр энд гарна.'}</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" data-book-list>
          {list.slice(0, most).map((b) => (
            <SharedCard
              key={b.id}
              b={b}
              e={mine.find((e) => e.bid === b.id)}
              over={!!read?.[b.id]?.done}
              kept={kept.has(b.id)}
              getting={getting[b.id]}
              offline={offline}
              readers={admin ? Object.values(reads ?? {}).filter((r) => r[b.id]).length : null}
              star={
                stars && shared && !offline
                  ? {
                      count: starsOf(stars, b.id),
                      mine: !!stars[uid]?.[b.id],
                      onToggle: (on: boolean) => void starBook(uid, b.id, on).catch(() => setError('Од өгч чадсангүй. Интернэтээ шалгаад дахин дараарай.')),
                    }
                  : undefined
              }
              other={live.has(otherTongue(b.id)) ? otherTongue(b.id) : undefined}
              onManage={admin && !offline ? () => setManage(b.id) : undefined}
              onGet={() => void get(b)}
              onFree={() => void free(b)}
            />
          ))}
        </ul>
      )}
      {more && <div ref={end} className="h-px" data-books-more />}
      {own.length > 0 && (
        <section className="space-y-2" data-books-own>
          <h2 className="font-semibold">Өмнө нэмсэн ном</h2>
          <p className="text-xs text-neutral-500">Зөвхөн энэ төхөөрөмж дээр байгаа.</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {own.map((b) => (
              <li key={b.id} className="relative min-w-0" data-book={b.id}>
                <Link href={hrefOf(b)} className="block rounded-2xl bg-neutral-900 p-2 hover:bg-neutral-800">
                  <BookCover title={b.title} format={b.format} blob={b.cover} className="aspect-[3/4] rounded-xl" />
                  <span className="mt-2 line-clamp-2 block text-sm font-semibold leading-snug">{b.title}</span>
                  <Progress e={b} />
                </Link>
                <button type="button" onClick={() => void removeOwn(b)} aria-label={`«${b.title}» устгах`} className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-neutral-200 hover:text-red-300" data-book-remove>
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!admin && shared?.length ? <p className="text-xs text-neutral-500">Татсан ном, тэмдэглэл чинь энэ төхөөрөмжид үлдэнэ. Интернэтгүй ч уншина.</p> : null}
      {admin && students > 0 && <p className="text-xs text-neutral-500">{students} сурагч ном уншиж эхэлсэн.</p>}
      {managed && <ManageSheet b={managed} reads={reads ?? {}} onClose={() => setManage(null)} onError={setError} />}
    </div>
  );
}

/** How far a book is read: a bar and the per cent, «Дууссан» (`done`: finished on another device) or «Шинэ»; its notes counted. */
function Progress({e, done}: {e?: BookEntry; done?: boolean}) {
  const over = done || (!!e && isFinished(e));
  const pct = over ? 100 : Math.round((e?.pct ?? 0) * 100);
  const marks = e?.notes?.length ?? 0;
  return (
    <>
      <span className="mt-1.5 flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
          <span className="block h-full rounded-full bg-amber-400" style={{width: `${pct}%`}} />
        </span>
        <span className="text-xs tabular-nums text-neutral-400">{over ? 'Дууссан' : e?.opened ? `${pct}%` : 'Шинэ'}</span>
      </span>
      {marks > 0 && <span className="mt-1 block text-xs text-neutral-500">{marks} тэмдэглэл</span>}
    </>
  );
}

function SharedCard({
  b,
  e,
  over,
  kept,
  getting,
  offline,
  readers,
  star,
  other,
  onManage,
  onGet,
  onFree,
}: {
  b: SharedBook;
  e?: BookEntry;
  /** Finished, on this device or another. */
  over: boolean;
  kept: boolean;
  getting?: number;
  offline: boolean;
  readers: number | null;
  star?: {count: number; mine: boolean; onToggle: (on: boolean) => void};
  /** The same story in the other language. */
  other?: string;
  onManage?: () => void;
  onGet: () => void;
  onFree: () => void;
}) {
  const card = useRef<HTMLLIElement>(null);
  const cover = useCover(b, card, e?.coverUrl);
  // The language it is in, said where a kind has books in both.
  const tongue = TWO_TONGUES.includes(genreOf(b)) ? tongueOf(b) : null;
  const another = TONGUES[tongueOf(b) === 'mn' ? 'en' : 'mn'];
  return (
    <li ref={card} className="flex min-w-0 flex-col rounded-2xl bg-neutral-900" data-book={b.id}>
      <Link href={`/books?read=${encodeURIComponent(b.id)}`} className="flex flex-1 flex-wrap items-start gap-3 rounded-2xl p-3 hover:bg-neutral-800">
        <BookCover title={b.title} format={b.format} url={cover} className="aspect-[3/4] w-24 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-[1_1_8rem]">
          <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{b.title}</span>
          {b.author && <span className="block text-sm text-neutral-400 [overflow-wrap:anywhere]">{b.author}</span>}
          <span className="block text-sm text-neutral-400" data-book-genre={genreOf(b)}>
            {GENRES[genreOf(b)]}
            {tongue && <span className="font-semibold text-neutral-200"> · {TONGUES[tongue]}</span>}
          </span>
          {b.about && (
            <span className="mt-1.5 block text-sm leading-snug text-neutral-200 [overflow-wrap:anywhere]" data-book-about>
              {tongue ? aboutOf(b.about) : b.about}
            </span>
          )}
          {e?.opened || over ? <Progress e={e} done={over} /> : null}
          {readers ? <span className="mt-1 block text-sm text-neutral-400" data-book-readers>{readers} сурагч уншиж байна</span> : null}
        </span>
      </Link>
      <div className="flex flex-wrap items-center gap-1 px-2 pb-2">
        {star && <StarButton title={b.title} {...star} />}
        {other && (
          <Link href={`/books?read=${encodeURIComponent(other)}`} aria-label={`«${b.title}»: ${another.toLowerCase()} унших`} className={quiet} data-book-other={other}>
            <Languages size={16} aria-hidden /> {another} унших
          </Link>
        )}
        {kept ? (
          <>
            <span className="flex min-h-11 items-center gap-1 px-2 text-sm text-green-300" data-book-kept>
              <Check size={16} aria-hidden /> Татсан
            </span>
            {!onManage && (
              <button type="button" onClick={onFree} aria-label={`«${b.title}»-ийн татсан файлыг утаснаас устгах`} className={`${quiet} ml-auto hover:text-red-300`} data-book-free>
                <Trash2 size={16} />
              </button>
            )}
          </>
        ) : (
          !offline && (
            <button type="button" onClick={onGet} disabled={getting !== undefined} className={quiet} aria-label={`«${b.title}»-г татах`} data-book-get>
              <Download size={16} aria-hidden />
              {getting !== undefined ? `Татаж байна ${Math.round(getting * 100)}%` : `Татах · ${mb(b.size)}`}
            </button>
          )
        )}
        {onManage && (
          <button type="button" onClick={onManage} aria-label={`«${b.title}»: хэн уншсан, тайлбар, устгах`} className={`${quiet} ml-auto`} data-book-manage>
            <Settings2 size={16} />
          </button>
        )}
      </div>
    </li>
  );
}
/** A card's own small buttons. */
const quiet = 'btn btn-text press min-w-11 px-2.5';

/**
 * The yellow star on a book: how many gave it one; a tap gives this user's (the star pops), again takes it back.
 */
function StarButton({title, count, mine, onToggle}: {title: string; count: number; mine: boolean; onToggle: (on: boolean) => void}) {
  const icon = useRef<HTMLSpanElement>(null);
  const tap = () => {
    onToggle(!mine);
    if (!mine && icon.current?.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      icon.current.animate([{transform: 'scale(1)'}, {transform: 'scale(1.8) rotate(-12deg)'}, {transform: 'scale(1)'}], {duration: 420, easing: 'ease-out'});
  };
  return (
    <button
      type="button"
      onClick={tap}
      aria-pressed={mine}
      aria-label={`«${title}»: ${count} од${mine ? ', өгсөн од' : ''}`}
      title={mine ? 'Одоо буцааж авах' : 'Од өгөх'}
      className={`${quiet} font-semibold tabular-nums`}
      data-book-star={mine ? 'mine' : ''}
    >
      <span ref={icon} className="flex">
        <Star size={20} className={mine ? 'fill-amber-400 text-amber-400' : 'text-amber-400'} />
      </span>
      {count > 0 && <span data-book-stars>{count}</span>}
    </button>
  );
}

/** The teacher's sheet for a book: their word on it for the class, who has read how far (and who hasn't begun), delete. */
function ManageSheet({b, reads, onClose, onError}: {b: SharedBook; reads: Reads; onClose: () => void; onError: (e: string) => void}) {
  const users = useAllUsers();
  const admins = useLive('admins', (v) => (v ?? {}) as Record<string, boolean>);
  const [title, setTitle] = useState(b.title);
  const [about, setAbout] = useState(b.about ?? '');
  const [genre, setGenre] = useState(genreOf(b));
  const [saved, setSaved] = useState(false);
  const nameOf = (uid: string) => users?.[uid]?.name || users?.[uid]?.username || 'Нэргүй';
  const read = Object.entries(reads)
    .filter(([, r]) => r[b.id])
    .map(([uid, r]) => ({uid, ...r[b.id]}))
    .sort((x, y) => y.p - x.p || y.at - x.at);
  const not = users && admins ? Object.entries(users).filter(([uid, u]) => u.username && !u.disabled && !admins[uid] && !reads[uid]?.[b.id]) : [];
  const remove = async () => {
    if (!confirm(`«${b.title}»-г ангиас устгах уу? Сурагчдад харагдахаа болино.`)) return;
    try {
      await deleteShared(b.id);
      onClose();
    } catch {
      onError('Устгаж чадсангүй.');
    }
  };
  return (
    <Sheet title={b.title} sub={`${b.format.toUpperCase()} · ${mb(b.size)}`} onClose={onClose}>
      <div className="space-y-4 pb-2" data-book-sheet>
        <form
          className="space-y-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            void saveBook(b.id, title, genre, about).then(
              () => setSaved(true),
              () => onError('Хадгалж чадсангүй.'),
            );
          }}
        >
          <label className="block text-sm text-neutral-400" htmlFor="book-title">
            Номын нэр
          </label>
          <input
            id="book-title"
            value={title}
            onChange={(ev) => {
              setTitle(ev.target.value);
              setSaved(false);
            }}
            maxLength={200}
            required
            className="w-full rounded-xl bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            data-book-title-input
          />
          <label className="block text-sm text-neutral-400" htmlFor="book-genre">
            Төрөл
          </label>
          <select
            id="book-genre"
            value={genre}
            onChange={(ev) => {
              setGenre(ev.target.value as Genre);
              setSaved(false);
            }}
            className="w-full rounded-xl bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            data-book-genre-input
          >
            {(Object.keys(GENRES) as Genre[]).map((g) => (
              <option key={g} value={g}>
                {GENRES[g]}
              </option>
            ))}
          </select>
          <label className="block text-sm text-neutral-400" htmlFor="book-about">
            Сурагчдад хэлэх үг
          </label>
          <textarea
            id="book-about"
            value={about}
            onChange={(ev) => {
              setAbout(ev.target.value);
              setSaved(false);
            }}
            maxLength={500}
            rows={2}
            placeholder="Жишээ нь: 1–3-р бүлгийг баасан гараг гэхэд уншина."
            className="w-full rounded-xl bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            data-book-about-input
          />
          <button type="submit" className="btn btn-main press" data-book-about-save>
            {saved ? 'Хадгалсан' : 'Хадгалах'}
          </button>
        </form>
        <section>
          <h3 className="mb-1.5 text-sm font-semibold">Уншиж байгаа ({read.length})</h3>
          {read.length ? (
            <ul className="divide-y divide-neutral-800 text-sm" data-book-read-list>
              {read.map((r) => (
                <li key={r.uid} className="flex items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{nameOf(r.uid)}</span>
                  <span className="text-xs text-neutral-500">{new Date(r.at).toLocaleDateString('mn-MN', {month: 'numeric', day: 'numeric'})}</span>
                  <span className="w-12 text-right tabular-nums">{r.p >= 99 ? 'Дууссан' : `${r.p}%`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">Одоогоор хэн ч нээгээгүй.</p>
          )}
        </section>
        {not.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-400">Нээгээгүй ({not.length})</summary>
            <p className="mt-1 text-neutral-300" data-book-not-read>
              {not.map(([uid]) => nameOf(uid)).join(', ')}
            </p>
          </details>
        )}
        <button type="button" onClick={() => void remove()} className="btn btn-sm btn-quiet press text-red-300" data-book-delete>
          <Trash2 size={15} /> Ангиас устгах
        </button>
      </div>
    </Sheet>
  );
}

/** What a reader's pages can be asked to do. */
interface Pages {
  next: () => void;
  prev: () => void;
  goTo: (where: string) => void;
  /** The passage selected, marked in a colour: where it is and its words (null: nothing selected). */
  mark?: (color: MarkColor) => {loc: string; text: string} | null;
  unmark?: (loc: string) => void;
  recolor?: (loc: string, color: MarkColor) => void;
  search?: (q: string, found: (label: string, hits: SearchHit[]) => void) => Promise<void>;
  clearSearch?: () => void;
  /** The tapped word no longer coloured. */
  dropWord?: () => void;
}
/** A passage selected in the book, with the sentence around it (for a word's example). */
interface Selected {
  text: string;
  around?: string;
}
interface Where {
  /** How much of the book has been read (1: its story to the end). */
  pct: number;
  /** The place as the reader counts it, which bookmarks and marks are kept by. */
  at?: number;
  loc?: string;
  chapter?: string;
  /** Reading minutes left in the chapter. */
  left?: number;
}

/** A book open: its pages, a bar above (back, bookmark, search, contents, look) and below (back, where, on). */
function Reader({uid, id, admin, tell = true, back = '/books'}: {uid: string; id: string; admin: boolean; tell?: boolean; back?: string}) {
  const [book, setBook] = useState<{entry: BookEntry; file: Blob} | null | {failed: string}>(null);
  const [got, setGot] = useState<{done: number; size: number} | null>(null);
  const [where, setWhere] = useState<Where>({pct: 0});
  const [toc, setToc] = useState<TocItem[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [open, setOpen] = useState<'toc' | 'look' | 'search' | 'end' | null>(null);
  const [editing, setEditing] = useState<BookNote | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [say, setSay] = useState<Selected | null>(null);
  const [word, setWord] = useState<TappedWord | null>(null);
  // That a word can be tapped is said in an English book, until the reader has gone some way on.
  const [tip, setTip] = useState(false);
  const tipped = useRef(false);
  const moves = useRef(0);
  const [look, setLook] = useState<ReadLook>(readLook);
  const [zoom, setZoom] = useState(1);
  const pages = useRef<Pages | null>(null);
  // This user's record of the book on this device, and (for a teacher's book read by a student) how far they've told.
  const key = useRef('');
  const told = useRef<{bid: string; p: number} | null>(null);
  const over = useRef(false);
  // The time they read it, while its pages are in view.
  const reading = book && !('failed' in book) ? book.entry.bid : undefined;
  useReadingTime(uid, reading, tell, [where, open, selected, say, word]);
  const {light} = useTheme();
  useEffect(() => {
    let live = true;
    (async () => {
      // A teacher's book (its id), or one added from this device before (its own id).
      let entry = (await getBook(`${uid}:${id}`)) ?? null;
      if (!entry) {
        const before = await getBook(id);
        if (before && before.uid === uid && !before.bid) entry = before;
      }
      let file: Blob | undefined;
      if (entry && !entry.bid) file = await getFile(entry.id);
      else {
        file = await getFile(`s:${id}`).catch(() => undefined);
        if (!entry || !file) {
          const b = await sharedBook(id);
          if (!b) return live && setBook({failed: 'Ном олдсонгүй. Багш устгасан байх.'});
          entry ??= await entryFor(uid, b);
          file ??= await fileOf(b, (done, total) => live && setGot({done: done / total, size: b.size}));
        }
      }
      if (!live) return;
      if (!entry || !file) return setBook({failed: 'Ном олдсонгүй.'});
      // foliate-js reads a book's kind from its file's name as well.
      if (!(file instanceof File)) file = new File([file], `book.${entry.format}`, {type: file.type});
      key.current = entry.id;
      over.current = isFinished(entry);
      if (entry.bid && !admin && tell) told.current = {bid: entry.bid, p: -1};
      // (Finished on another device.)
      if (entry.bid && tell) void get(ref(db, `reading/${uid}/${entry.bid}/done`)).then((x) => x.exists() && (over.current = true), () => {});
      setBook({entry, file});
      setNotes(entry.notes ?? []);
      setWhere({pct: entry.pct, loc: entry.loc, chapter: entry.chapter});
      void markOpened(entry.id);
    })().catch((e: unknown) => live && setBook({failed: e instanceof Error && /зай|бүрэн/.test(e.message) ? e.message : 'Номыг татаж чадсангүй. Интернэтээ шалгаад дахин нээгээрэй.'}));
    return () => {
      live = false;
    };
  }, [id, uid, admin, tell]);
  // Kept as reading goes, a moment after the page settles, and on leaving the book; a student's per cent told to the
  // teacher when it changes.
  const saved = useRef('');
  const latest = useRef<Where | null>(null);
  const save = ({at: _, ...w}: Where) => {
    const k = JSON.stringify(w);
    if (k === saved.current || !key.current) return;
    saved.current = k;
    void saveProgress(key.current, w).catch(() => {});
    // (Read to its end once: turning back in it doesn't take that away.)
    if (!over.current && w.pct >= DONE) {
      over.current = true;
      if (reading && tell) void tellDone(uid, reading, serverNow()).catch(() => {});
    }
    const pct = over.current ? 1 : w.pct;
    const t = told.current;
    if (t && Math.round(pct * 100) !== t.p) {
      t.p = Math.round(pct * 100);
      void sendRead(uid, t.bid, pct).catch(() => {});
    }
  };
  useEffect(() => {
    if (!book || 'failed' in book) return;
    latest.current = where;
    const t = setTimeout(() => save(where), 800);
    return () => clearTimeout(t);
    // `save` writes `where` for this book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where, book]);
  useEffect(
    () => () => {
      if (latest.current) save(latest.current);
    },
    // On leaving only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    if (tip && ++moves.current > 4) setTip(false);
  }, [where, tip]);
  const dropWord = () => {
    pages.current?.dropWord?.();
    setWord(null);
  };
  const endTip = () => {
    setTip(false);
    wordTold();
  };
  // The arrow keys turn pages.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (open || editing || say || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
      if (e.key === 'Escape') dropWord();
      if (e.key === 'ArrowRight' || e.key === 'PageDown') pages.current?.next();
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') pages.current?.prev();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, editing, say]);
  const keep = (list: BookNote[]) => {
    setNotes(list);
    void saveNotes(key.current, list).catch(() => {});
  };
  if (book === null)
    return got ? (
      <CenterNote title="Ном татаж байна">
        <div className="mx-auto mt-2 h-2 w-56 max-w-full overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-valuenow={Math.round(got.done * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Татаж байна">
          <div className="bar h-full rounded-full bg-amber-400" style={{transform: `translateX(${Math.round(got.done * 100) - 100}%)`}} />
        </div>
        <p className="mt-2 text-sm text-neutral-400" data-book-getting>
          {Math.round(got.done * 100)}% · {mb(got.size)}. Нэг удаа татна.
        </p>
      </CenterNote>
    ) : (
      <Loading />
    );
  if ('failed' in book)
    return (
      <CenterNote title="Нээж чадсангүй" href="/books" go="Ном">
        <p data-book-failed>{book.failed}</p>
      </CenterNote>
    );
  const {entry, file} = book;
  const pdf = entry.format === 'pdf';
  // Read to its end: the next one is offered (a class book's, with the internet to bring it).
  const ended = where.pct >= DONE && !!entry.bid && tell;
  const bar = 'flex items-center gap-0.5 border-neutral-800 bg-page px-1.5';
  const icon = 'rounded-full p-2 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40';
  const changeLook = (l: ReadLook) => {
    setLook(l);
    saveLook(l);
  };
  // A bookmark here: the same page of a PDF, or within a hair of this place in the same chapter.
  const here = notes.find((n) => n.kind === 'bookmark' && (pdf ? n.loc === where.loc : n.chapter === where.chapter && Math.abs(n.pct - (where.at ?? where.pct)) < 0.004));
  const toggleBookmark = () => {
    if (here) return keep(notes.filter((n) => n !== here));
    if (!where.loc) return;
    keep([...notes, {id: crypto.randomUUID(), kind: 'bookmark', loc: where.loc, chapter: where.chapter, pct: where.at ?? where.pct, at: Date.now()}]);
  };
  const mark = (color: MarkColor, withNote = false) => {
    const m = pages.current?.mark?.(color);
    if (!m) return;
    const n: BookNote = {id: crypto.randomUUID(), kind: 'mark', loc: m.loc, text: m.text, color, chapter: where.chapter, pct: where.at ?? where.pct, at: Date.now()};
    keep([...notes, n]);
    setSelected(null);
    if (withNote) setEditing(n);
  };
  return (
    <div className="fixed inset-0 z-[45] flex flex-col bg-page" data-reader={entry.format}>
      <div className={`${bar} relative h-12 shrink-0 border-b pt-[env(safe-area-inset-top)]`}>
        <button type="button" onClick={() => navigate(back)} aria-label="Буцах" className={icon} data-reader-back>
          <ArrowLeft size={20} />
        </button>
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">{entry.title}</p>
        {pdf && (
          <>
            <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.25))} disabled={zoom <= 1} aria-label="Жижигрүүлэх" className={icon}>
              <Minus size={18} />
            </button>
            <span className="w-10 text-center text-xs tabular-nums text-neutral-400">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} disabled={zoom >= 3} aria-label="Томруулах" className={icon}>
              <Plus size={18} />
            </button>
          </>
        )}
        <button type="button" onClick={toggleBookmark} aria-pressed={!!here} aria-label={here ? 'Хавчуургыг авах' : 'Энд хавчуурга хийх'} className={`${icon} ${here ? 'text-amber-300' : ''}`} data-reader-bookmark>
          <Bookmark size={19} fill={here ? 'currentColor' : 'none'} />
        </button>
        {!pdf && (
          <button type="button" onClick={() => setOpen('search')} aria-label="Номоос хайх" className={icon} data-reader-search>
            <Search size={19} />
          </button>
        )}
        <button type="button" onClick={() => setOpen('toc')} aria-label="Гарчиг, тэмдэглэл" className={icon} data-reader-toc>
          <List size={20} />
        </button>
        {!pdf && (
          <button type="button" onClick={() => setOpen('look')} aria-label="Үсэг, мөр" className={icon} data-reader-look>
            <Type size={19} />
          </button>
        )}
        {selected && (
          <div className={`${bar} absolute inset-0 z-10 gap-1.5 border-b px-2 pt-[env(safe-area-inset-top)]`} data-reader-selected>
            {(Object.keys(MARKS) as MarkColor[]).map((c) => (
              <button key={c} type="button" onClick={() => mark(c)} aria-label={`${COLOR_NAMES[c]}аар тодруулах`} className="h-7 w-7 shrink-0 rounded-full ring-2 ring-transparent hover:ring-neutral-400" style={{background: MARKS[c]}} data-mark={c} />
            ))}
            <span className="flex-1" />
            <button type="button" onClick={() => setSay(selected)} className={tool} data-reader-translate>
              <Languages size={17} />
              Орчуулах
            </button>
            {latin(selected.text) && canSpeak() && (
              <button type="button" onClick={() => speak(selected.text.slice(0, 1000))} className={tool} data-reader-speak>
                <Volume2 size={17} />
                Сонсох
              </button>
            )}
            <button type="button" onClick={() => mark('yellow', true)} className={tool} data-mark-note>
              <PenLine size={17} />
              Тэмдэглэл
            </button>
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        {pdf ? (
          <PdfPages file={file} start={entry.loc} zoom={zoom} onWhere={setWhere} onToc={setToc} pages={pages} />
        ) : (
          <FoliatePages
            file={file}
            start={entry.loc}
            look={look}
            dark={!light}
            notes={notes}
            onWhere={setWhere}
            onToc={setToc}
            onSelect={setSelected}
            onWord={(w) => {
              if (!w) return dropWord();
              setWord(w);
              endTip();
            }}
            onEnglish={() => {
              if (tipped.current) return;
              tipped.current = true;
              setTip(wordTip());
            }}
            onShowNote={(loc) => setEditing(notes.find((n) => n.loc === loc) ?? null)}
            pages={pages}
          />
        )}
        {word ? <WordBar word={word} uid={uid} canKeep={!admin && tell} onClose={dropWord} /> : tip && <WordTip onClose={endTip} />}
      </div>
      <div className={`${bar} h-14 shrink-0 border-t pb-[env(safe-area-inset-bottom)]`}>
        <button type="button" onClick={() => pages.current?.prev()} aria-label="Өмнөх хуудас" className={icon} data-reader-prev>
          <ChevronLeft size={22} />
        </button>
        {ended ? (
          <div className="@container min-w-0 flex-1">
            <div className="flex items-center justify-center gap-x-3">
              {/* (Letters made twice as big on a small phone: the button only.) */}
              <span className="sr-only min-w-0 text-sm leading-tight text-neutral-300 @[13rem]:not-sr-only" role="status">
                Уншиж дууслаа
              </span>
              <button type="button" onClick={() => setOpen('end')} className="btn btn-main press px-3 text-xs leading-tight @[13rem]:shrink-0 @[13rem]:whitespace-nowrap @[13rem]:px-4 @[13rem]:text-sm" data-reader-end>
                Дараагийн ном
              </button>
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1 text-center">
            <div className="mx-auto h-1 max-w-md overflow-hidden rounded-full bg-neutral-800">
              <div className="h-full rounded-full bg-amber-400" style={{width: `${Math.round(where.pct * 100)}%`}} />
            </div>
            <p className="mt-1 truncate text-xs text-neutral-400" data-reader-where>
              {Math.round(where.pct * 100)}%{where.chapter ? ` · ${where.chapter}` : ''}
              {where.left ? ` · ${where.left} мин` : ''}
            </p>
          </div>
        )}
        <button type="button" onClick={() => pages.current?.next()} aria-label="Дараах хуудас" className={icon} data-reader-next>
          <ChevronRight size={22} />
        </button>
      </div>
      {open === 'toc' && (
        <ContentsSheet
          toc={toc}
          notes={notes}
          current={where.chapter}
          onClose={() => setOpen(null)}
          onGo={(loc) => {
            setOpen(null);
            pages.current?.goTo(loc);
          }}
          onEdit={(n) => {
            setOpen(null);
            setEditing(n);
          }}
        />
      )}
      {open === 'search' && <SearchSheet pages={pages} onClose={() => setOpen(null)} />}
      {open === 'end' && <EndSheet uid={uid} bid={entry.bid!} title={entry.title} admin={admin} onClose={() => setOpen(null)} />}
      {open === 'look' && (
        <Sheet title="Үсэг, мөр" onClose={() => setOpen(null)}>
          <div className="space-y-4 pb-2" data-reader-looks>
            <Chips label="Үсгийн хэмжээ" items={SIZES.map((s) => [s, <span key={s} style={{fontSize: Math.min(20, s)}}>А</span>])} value={look.size} onChange={(size) => changeLook({...look, size})} />
            <Chips label="Мөр хоорондын зай" items={SPACINGS.map((s, i) => [s, ['Нягт', 'Дунд', 'Сул'][i]])} value={look.spacing} onChange={(spacing) => changeLook({...look, spacing})} />
            <Chips
              label="Унших хэлбэр"
              items={[
                ['paginated', 'Хуудсаар'],
                ['scrolled', 'Гүйлгэж'],
              ]}
              value={look.flow}
              onChange={(flow) => changeLook({...look, flow})}
            />
          </div>
        </Sheet>
      )}
      {say && <TranslateSheet sel={say} uid={uid} canKeep={!admin && tell} onClose={() => setSay(null)} />}
      {editing && (
        <NoteSheet
          note={editing}
          onClose={() => setEditing(null)}
          onSave={(n) => {
            keep(notes.map((x) => (x.id === n.id ? n : x)));
            if (n.color && n.color !== editing.color) pages.current?.recolor?.(n.loc, n.color);
            setEditing(null);
          }}
          onDelete={() => {
            keep(notes.filter((x) => x.id !== editing.id));
            if (editing.kind === 'mark') pages.current?.unmark?.(editing.loc);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

/** A book finished: how long it took, a star for it, the same story in the other language, and three to read next (lib/books nextBooks). */
function EndSheet({uid, bid, title, admin, onClose}: {uid: string; bid: string; title: string; admin: boolean; onClose: () => void}) {
  const shared = useSharedBooks();
  const stars = useStars();
  const {all: read, sure} = useReading(uid);
  const [mine, setMine] = useState<BookEntry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    void listBooks(uid).then(setMine, () => setMine([]));
  }, [uid]);
  const b = shared?.find((x) => x.id === bid);
  const other = b && shared?.find((x) => x.id === otherTongue(bid));
  // (Taken off the shelf since: only the way to the others.)
  const next = shared && mine && (b ? nextBooks(shared, b, new Set([...Object.keys(read ?? {}), ...mine.flatMap((e) => (e.opened && e.bid ? [e.bid] : []))])) : []);
  const took = spent(timeOf(read?.[bid]));
  // (This one may not be told yet.)
  const count = new Set([bid, ...Object.keys(read ?? {}).filter((x) => read![x].done)]).size;
  return (
    <Sheet title="Уншиж дууслаа" sub={title} onClose={onClose}>
      <div className="space-y-5 pb-2" data-reader-next-books>
        {(took || sure) && (
          <p className="text-sm text-neutral-200" data-reader-took>
            {[took && `${took} уншсан.`, sure && (count > 1 ? `Нийт ${count} ном дуусгасан.` : `Дуусгасан анхны ном ${admin ? 'тань' : 'чинь'}.`)].filter(Boolean).join(' ')}
          </p>
        )}
        {b && stars && (
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="text-sm text-neutral-200">Таалагдсан бол од өгөөрэй</span>
            <StarButton
              title={title}
              count={starsOf(stars, bid)}
              mine={!!stars[uid]?.[bid]}
              onToggle={(on) => void starBook(uid, bid, on).catch(() => setError('Од өгч чадсангүй. Интернэтээ шалгаад дахин дараарай.'))}
            />
          </div>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        {!next ? (
          <Loading small />
        ) : (
          <>
            {other && (
              <section className="space-y-2">
                <h3 className="font-semibold">{TONGUES[tongueOf(other)]} унших</h3>
                <ul>
                  <NextBook b={other} wide />
                </ul>
              </section>
            )}
            {next.length > 0 && (
              <section className="space-y-2">
                <h3 className="font-semibold">Дараагийн ном</h3>
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-3">
                  {next.map((x) => (
                    <NextBook key={x.id} b={x} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href="/books?tab=mine" className="btn btn-quiet press flex-1 whitespace-nowrap">
            Миний уншсан
          </Link>
          <Link href="/books" className="btn btn-quiet press flex-1 whitespace-nowrap">
            Бүх ном
          </Link>
        </div>
      </div>
    </Sheet>
  );
}

/** A book to read next: its cover and its name (`wide`: beside the cover). The whole of it opens the book. */
function NextBook({b, wide}: {b: SharedBook; wide?: boolean}) {
  const at = useRef<HTMLLIElement>(null);
  const cover = useCover(b, at);
  return (
    <li ref={at} className="min-w-0">
      <Link href={`/books?read=${encodeURIComponent(b.id)}`} className={`block rounded-xl hover:bg-neutral-800 ${wide ? 'flex items-center gap-3' : ''}`} data-next-book={b.id}>
        <BookCover title={b.title} format={b.format} url={cover} className={`aspect-[3/4] rounded-lg ${wide ? 'w-16 shrink-0' : ''}`} />
        <span className={`block min-w-0 leading-snug [overflow-wrap:anywhere] ${wide ? 'text-sm' : 'mt-1.5 text-xs'}`}>
          <span className="font-medium">{b.title}</span>
          {b.author && <span className="mt-0.5 block text-xs text-neutral-400">{b.author}</span>}
        </span>
      </Link>
    </li>
  );
}

const COLOR_NAMES: Record<MarkColor, string> = {yellow: 'Шар', green: 'Ногоон', blue: 'Цэнхэр', pink: 'Ягаан'};
const tool = 'flex w-[3.6rem] shrink-0 flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] text-neutral-300 hover:bg-neutral-800';
/** English (Latin letters, no Cyrillic): read aloud, translated into Mongolian, a word put into the English notes. */
const latin = (t: string) => /[A-Za-z]/.test(t) && !/[\u0400-\u04FF]/.test(t);


function Chips<T extends string | number>({label, items, value, onChange}: {label: string; items: [T, ReactNode][]; value: T; onChange: (v: T) => void}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm text-neutral-400">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map(([v, l]) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={v === value}
            data-value={String(v)}
            className="chip min-w-11"
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** The contents and one's notes, on two tabs. */
function ContentsSheet({toc, notes, current, onClose, onGo, onEdit}: {toc: TocItem[]; notes: BookNote[]; current?: string; onClose: () => void; onGo: (loc: string) => void; onEdit: (n: BookNote) => void}) {
  const [tab, setTab] = useState<'toc' | 'notes'>(toc.length ? 'toc' : 'notes');
  const sorted = [...notes].sort((a, b) => a.pct - b.pct || a.at - b.at);
  return (
    <Sheet title={tab === 'toc' ? 'Гарчиг' : 'Тэмдэглэл'} onClose={onClose}>
      <div className="seg mb-2" role="tablist" aria-label="Гарчиг эсвэл тэмдэглэл">
        <button type="button" role="tab" aria-selected={tab === 'toc'} onClick={() => setTab('toc')} data-reader-tab="toc">
          Гарчиг
        </button>
        <button type="button" role="tab" aria-selected={tab === 'notes'} onClick={() => setTab('notes')} data-reader-tab="notes">
          Тэмдэглэл ({notes.length})
        </button>
      </div>
      {tab === 'toc' ? (
        toc.length ? (
          <TocList items={toc} current={current} onPick={onGo} />
        ) : (
          <p className="py-3 text-sm text-neutral-400">Энэ номд гарчиг алга.</p>
        )
      ) : !sorted.length ? (
        <p className="py-3 text-sm text-neutral-400">Текст сонгож тодруулна. Дээд талын хавчуургаар газраа тэмдэглэнэ.</p>
      ) : (
        <ul className="divide-y divide-neutral-800 pb-2" data-reader-notes>
          {sorted.map((n) => (
            <li key={n.id} className="flex items-start gap-2 py-2">
              <button type="button" onClick={() => onGo(n.loc)} className="min-w-0 flex-1 text-left" data-reader-note={n.kind}>
                <span className="flex items-center gap-1.5 text-xs text-neutral-400">
                  {n.kind === 'bookmark' ? <Bookmark size={12} className="text-amber-300" /> : <span className="h-2.5 w-2.5 rounded-full" style={{background: MARKS[n.color ?? 'yellow']}} />}
                  {Math.round(n.pct * 100)}%{n.chapter ? ` · ${n.chapter}` : ''}
                </span>
                {n.text && <span className="mt-0.5 line-clamp-2 block text-sm text-neutral-200">{n.text}</span>}
                {n.note && <span className="mt-0.5 block text-sm italic text-amber-100/90">{n.note}</span>}
                {n.kind === 'bookmark' && !n.text && <span className="mt-0.5 block text-sm text-neutral-200">Хавчуурга</span>}
              </button>
              <button type="button" onClick={() => onEdit(n)} aria-label="Засах" className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200">
                <PenLine size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** A marked passage (or a bookmark): its words, a note to it, its colour; deleted from here. */
function NoteSheet({note, onClose, onSave, onDelete}: {note: BookNote; onClose: () => void; onSave: (n: BookNote) => void; onDelete: () => void}) {
  const [text, setText] = useState(note.note ?? '');
  const [color, setColor] = useState<MarkColor | undefined>(note.color);
  return (
    <Sheet title={note.kind === 'bookmark' ? 'Хавчуурга' : 'Тэмдэглэл'} onClose={onClose}>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSave({...note, note: text.trim().slice(0, 2000) || undefined, color});
        }}
        className="space-y-3 pb-2"
        data-note-sheet
      >
        {note.text && <blockquote className="border-l-2 pl-3 text-sm text-neutral-300" style={{borderColor: MARKS[color ?? 'yellow']}}>{note.text}</blockquote>}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Санаагаа бичээрэй" aria-label="Тэмдэглэл" className="w-full rounded-xl bg-neutral-950 px-3 py-2 text-sm outline-none ring-1 ring-neutral-800 focus:ring-blue-500" data-note-text autoFocus />
        {note.kind === 'mark' && (
          <div className="flex items-center gap-2">
            {(Object.keys(MARKS) as MarkColor[]).map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={COLOR_NAMES[c]} className={`h-7 w-7 rounded-full ring-2 ${color === c ? 'ring-neutral-100' : 'ring-transparent'}`} style={{background: MARKS[c]}} />
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <button type="submit" className="btn btn-main press" data-note-save>
            Хадгалах
          </button>
          <button type="button" onClick={onDelete} className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-red-300 hover:bg-red-500/10" data-note-delete>
            <Trash2 size={14} /> Устгах
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** A word or phrase found in the book: each place with the words around it, by chapter; a tap goes there. */
function SearchSheet({pages, onClose}: {pages: React.MutableRefObject<Pages | null>; onClose: () => void}) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{label: string; hits: SearchHit[]}[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  useEffect(() => () => pages.current?.clearSearch?.(), [pages]);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    if (!query || !pages.current?.search) return;
    const me = ++run.current;
    setBusy(true);
    setFound([]);
    await pages.current
      .search(query, (label, hits) => run.current === me && setFound((f) => [...(f ?? []), {label, hits}]))
      .catch(() => {});
    if (run.current === me) setBusy(false);
  };
  const total = found?.reduce((a, g) => a + g.hits.length, 0) ?? 0;
  return (
    <Sheet title="Номоос хайх" onClose={onClose}>
      <form onSubmit={go} className="flex flex-wrap gap-2" data-reader-search-form>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Үг, хэллэг" aria-label="Хайх үг" className="min-w-0 flex-1 rounded-xl bg-neutral-950 px-3 py-2 text-sm outline-none ring-1 ring-neutral-800 focus:ring-blue-500" autoFocus data-reader-search-input />
        <ReadyButton submit busy={busy} missing={!q.trim() && 'Эхлээд хайх үгээ бичээрэй.'} className="btn btn-main press">
          Хайх
        </ReadyButton>
      </form>
      {found !== null && (
        <p className="mt-2 text-xs text-neutral-400" data-reader-search-count>
          {busy ? 'Хайж байна…' : total ? `${total} газар олдлоо` : 'Олдсонгүй'}
        </p>
      )}
      <div className="mt-2 max-h-[55vh] space-y-3 overflow-y-auto pb-2" data-reader-search-results>
        {found?.map((g, i) => (
          <section key={i}>
            {g.label && <h3 className="text-xs font-semibold text-neutral-400">{g.label}</h3>}
            <ul>
              {g.hits.slice(0, 50).map((h) => (
                <li key={h.cfi}>
                  <button
                    type="button"
                    onClick={() => {
                      pages.current?.goTo(h.cfi);
                      onClose();
                    }}
                    className="w-full rounded-lg px-2 py-1.5 text-left text-sm text-neutral-300 hover:bg-neutral-800"
                  >
                    {h.excerpt.pre && `…${h.excerpt.pre}`}
                    <mark className="rounded bg-amber-400/30 px-0.5 text-neutral-50">{h.excerpt.match}</mark>
                    {/[.!?»"]\s*$/.test(h.excerpt.post) ? h.excerpt.post : `${h.excerpt.post}…`}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  );
}

function TocList({items, current, onPick, depth = 0}: {items: TocItem[]; current?: string; onPick: (href: string) => void; depth?: number}) {
  return (
    <ul className={depth ? 'ml-4 border-l border-neutral-800 pl-2' : 'pb-2'} data-reader-toc-list={depth || undefined}>
      {items.map((t, i) => (
        <li key={`${t.href}-${i}`}>
          <button
            type="button"
            onClick={() => onPick(t.href)}
            className={`w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-neutral-800 ${t.label?.trim() === current ? 'font-semibold text-amber-200' : 'text-neutral-200'}`}
          >
            {t.label?.trim() || '—'}
          </button>
          {!!t.subitems?.length && <TocList items={t.subitems} current={current} onPick={onPick} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

/**
 * A selection's ends moved into its text (a whole paragraph picked by the element ends on the element itself, and its
 * place then names no words): the first and last letters of the text in it.
 */
/**
 * A passage translated (lib/translate: Google, asked on the tap), English read aloud, and a word or short phrase from
 * an English book put into the student's own English note «Номоос», with the sentence it stood in, to learn there.
 */
function TranslateSheet({sel, uid, canKeep, onClose}: {sel: Selected; uid: string; canKeep: boolean; onClose: () => void}) {
  const en = latin(sel.text);
  const [t, setT] = useState<Translation | null | undefined>(undefined);
  const [pick, setPick] = useState('');
  const {ready, keep, how} = useKeepWord(uid, canKeep);
  const kept = how(sel.text);
  useEffect(() => {
    let live = true;
    void translate(sel.text, en ? 'en' : 'mn').then((r) => {
      if (!live) return;
      setT(r);
      setPick(r?.text ?? '');
    });
    return () => {
      live = false;
    };
  }, [sel.text, en]);
  const word = en && sel.text.split(/\s+/).length <= 4 && sel.text.length <= 60;
  return (
    <Sheet title="Орчуулга" onClose={onClose}>
      <div className="space-y-3 pb-2" data-translate-sheet>
        <p className="line-clamp-4 rounded-xl bg-neutral-800 px-3 py-2 text-sm text-neutral-200">{sel.text}</p>
        {t === undefined ? (
          <p className="text-sm text-neutral-400">Орчуулж байна…</p>
        ) : t ? (
          <>
            <p className="text-lg font-semibold" data-translate-text>
              {t.text}
            </p>
            {word && t.alts.length > 0 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Өөр утга">
                {[t.text, ...t.alts].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setPick(a)}
                    aria-pressed={a === pick}
                    className="chip"
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-neutral-400">
            Орчуулж чадсангүй.{' '}
            <a href={translateUrl(sel.text, en ? 'en' : 'mn')} target="_blank" rel="noreferrer" className="text-blue-300 underline">
              Google Translate-д нээх
            </a>
          </p>
        )}
        {word && sel.around && <p className="text-xs text-neutral-400">Жишээ: {sel.around}</p>}
        <div className="flex flex-wrap gap-2">
          {en && canSpeak() && (
            <button type="button" onClick={() => speak(sel.text.slice(0, 1000))} className="btn btn-sm btn-quiet press">
              <Volume2 size={15} /> Сонсох
            </button>
          )}
          {word && canKeep && t && kept !== 'done' && (
            <button
              type="button"
              onClick={() => void keep(sel.text, pick, sel.around)}
              disabled={kept === 'saving' || !ready}
              className="btn btn-main press"
              data-translate-keep
            >
              <Plus size={15} /> Англи үгэнд нэмэх
            </button>
          )}
        </div>
        {kept === 'done' && (
          <p className="text-sm text-green-300" role="status" data-translate-kept>
            «Англи хэл»-ний «{FROM_BOOKS}» тэмдэглэлд орлоо.{' '}
            <Link href="/english" className="underline">
              Очих
            </Link>
          </p>
        )}
        {kept === 'failed' && (
          <p className="text-sm text-red-300" role="alert">
            Нэмж чадсангүй. Интернэтээ шалгаарай.
          </p>
        )}
      </div>
    </Sheet>
  );
}

function toText(r: Range, doc: Document): Range {
  if (r.startContainer.nodeType === Node.TEXT_NODE && r.endContainer.nodeType === Node.TEXT_NODE) return r;
  const walk = doc.createTreeWalker(r.commonAncestorContainer, NodeFilter.SHOW_TEXT, {acceptNode: (n) => (r.intersectsNode(n) && n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)});
  const first = walk.nextNode() as Text | null;
  if (!first) return r;
  let last: Text = first;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) last = n as Text;
  const out = doc.createRange();
  out.setStart(first, r.startContainer === first ? r.startOffset : 0);
  out.setEnd(last, r.endContainer === last ? r.endOffset : last.length);
  return out;
}

/** The latest of a value, for handlers set up once. */
function useLatest<T>(v: T) {
  const r = useRef(v);
  r.current = v;
  return r;
}

/**
 * An EPUB (MOBI, FB2, CBZ) shown by foliate-js: its pages cleaned of anything that runs (lib/books cleanMarkup)
 * before they are shown, styled to the look, opened where reading stopped; a selection can be marked, marks drawn
 * on their pages (and a tap on one opens its note); found words outlined.
 */
function FoliatePages({
  file,
  start,
  look,
  dark,
  notes,
  onWhere,
  onToc,
  onSelect,
  onWord,
  onEnglish,
  onShowNote,
  pages,
}: {
  file: Blob;
  start?: string;
  look: ReadLook;
  dark: boolean;
  notes: BookNote[];
  onWhere: (w: Where) => void;
  onToc: (t: TocItem[]) => void;
  onSelect: (s: Selected | null) => void;
  onWord: (w: TappedWord | null) => void;
  /** A page in English is shown. */
  onEnglish: () => void;
  onShowNote: (loc: string) => void;
  pages: React.MutableRefObject<Pages | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<FoliateView | null>(null);
  const [failed, setFailed] = useState(false);
  const where = useLatest(onWhere);
  const select = useLatest(onSelect);
  const word = useLatest(onWord);
  const english = useLatest(onEnglish);
  const show = useLatest(onShowNote);
  const marks = useLatest(notes);
  const style = (v: FoliateView, l: ReadLook, d: boolean) => {
    v.renderer.setAttribute('flow', l.flow);
    v.renderer.setAttribute('gap', isPictures(v.book) ? '0%' : '6%');
    v.renderer.setAttribute('max-inline-size', '720px');
    v.renderer.setStyles?.(bookCss(l, d));
  };
  const first = useLatest({start, look, dark, onToc});
  useEffect(() => {
    let live = true;
    let v: FoliateView | null = null;
    // The passage selected now, on the page where it is.
    let sel: {index: number; range: Range; doc: Document} | null = null;
    // The English word tapped last, coloured on its page (by a key of the found words' kind: a tap on it opens no note).
    const TAPPED = 'foliate-search:tapped';
    let tapped: {range: Range; over?: Overlayer} | null = null;
    const drop = () => {
      tapped?.over?.remove(TAPPED);
      tapped = null;
    };
    /** Where a word is on the screen: from the top of the pages, and whether it can be seen. */
    const placeOf = (r: Range) => {
      const box = host.current!.getBoundingClientRect();
      const frame = r.startContainer.ownerDocument?.defaultView?.frameElement?.getBoundingClientRect();
      const b = r.getBoundingClientRect();
      const [x, y] = [(frame?.left ?? 0) + b.left - box.left, (frame?.top ?? 0) + b.bottom - box.top];
      return {low: y > box.height * 0.55, seen: !!b.width && x + b.width > 0 && x < box.width && y > 0 && y - b.height < box.height};
    };
    (async () => {
      await import('../vendor/foliate-js/view.js');
      const {Overlayer} = await import('../vendor/foliate-js/overlayer.js');
      v = document.createElement('foliate-view') as FoliateView;
      v.style.cssText = 'display:block;width:100%;height:100%';
      host.current!.append(v);
      await v.open(file);
      if (!live) return;
      const it = v;
      // Every page and picture of the book passes here on its way in: anything that runs is taken out.
      it.book.transformTarget?.addEventListener('data', (e) => {
        const d = (e as CustomEvent<{data: unknown; type: string}>).detail;
        const type = d.type;
        d.data = Promise.resolve(d.data)
          .then((x) => (typeof x === 'string' && isMarkup(type) ? cleanMarkup(x, type) : x))
          .catch(() => '');
      });
      const {parts, end} = shareOut(it.book);
      it.addEventListener('relocate', (e) => {
        const d = (e as CustomEvent<RelocateDetail>).detail;
        const left = d.time?.section;
        const at = d.fraction ?? 0;
        // (`at` is the end of the page, but the top of the screen when scrolling: what is on the screen counts as well, and
        // the last line's margin needn't be in sight.)
        const r = it.renderer;
        const seen = at + (r.scrolled && r.viewSize ? ((Math.min(r.viewSize, r.end! + 40) - r.start!) / r.viewSize) * (parts[d.section?.current ?? -1] ?? 0) : 0);
        where.current({pct: seen >= end - 1e-6 ? 1 : seen, at, loc: d.cfi, chapter: d.tocItem?.label?.trim() || undefined, ...(left && left >= 1 ? {left: Math.round(left)} : {})});
        // Gone to another chapter: what was selected in the last is no longer there to mark.
        if (sel && !it.renderer.getContents?.().some((c) => c.doc === sel?.doc)) {
          sel = null;
          select.current(null);
        }
        if (tapped && !placeOf(tapped.range).seen) {
          drop();
          word.current(null);
        }
      });
      // A page loaded: arrows turn pages from inside it too, a selection in it can be marked, a tapped English word told.
      it.addEventListener('load', (e) => {
        const {doc, index} = (e as CustomEvent<{doc: Document; index: number}>).detail;
        doc.addEventListener('keydown', (k) => {
          if (k.key === 'ArrowRight') void it.goRight();
          if (k.key === 'ArrowLeft') void it.goLeft();
          if (k.key === 'Escape') {
            drop();
            word.current(null);
          }
        });
        if (latin(doc.body?.textContent?.slice(0, 3000) ?? '')) english.current();
        doc.addEventListener('click', (c) => {
          const over = it.renderer.getContents?.().find((x) => x.doc === doc)?.overlayer;
          const [mark] = over?.hitTest({x: c.clientX, y: c.clientY}) ?? [];
          // (A link and a marked passage do their own; the end of a selection is no tap.)
          if ((mark && !mark.startsWith('foliate-search:')) || (c.target as Element | null)?.closest?.('a[href]') || doc.getSelection()?.isCollapsed === false) return;
          drop();
          const range = wordAt(doc, c.clientX, c.clientY);
          if (range) {
            over?.add(TAPPED, range, Overlayer.highlight, {color: '#3b82f6'});
            tapped = {range, over};
          }
          word.current(range && tappedOf(range, placeOf(range).low));
        });
        doc.addEventListener('selectionchange', () => {
          const s = doc.getSelection();
          const text = s && !s.isCollapsed ? s.toString().trim() : '';
          if (text && s) {
            drop();
            word.current(null);
            sel = {index, range: toText(s.getRangeAt(0).cloneRange(), doc), doc};
            select.current({text, around: sentenceOf(sel.range)});
          } else if (sel?.doc === doc) {
            sel = null;
            select.current(null);
          }
        });
      });
      // Marks drawn on each page as it comes, in their colours; a tap on one opens its note.
      it.addEventListener('create-overlay', () => {
        for (const n of marks.current) if (n.kind === 'mark') void it.addAnnotation({value: n.loc, color: n.color});
      });
      it.addEventListener('draw-annotation', (e) => {
        const {draw, annotation} = (e as CustomEvent<{draw: (f: unknown, o: unknown) => void; annotation: {color?: MarkColor}}>).detail;
        draw(Overlayer.highlight, {color: MARKS[annotation.color ?? 'yellow']});
      });
      it.addEventListener('show-annotation', (e) => show.current((e as CustomEvent<{value: string}>).detail.value));
      const {start, look, dark, onToc} = first.current;
      style(it, look, dark);
      onToc(it.book.toc ?? []);
      view.current = it;
      pages.current = {
        next: () => void it.next(),
        prev: () => void it.prev(),
        goTo: (loc) => void it.goTo(loc),
        mark: (color) => {
          if (!sel) return null;
          const loc = it.getCFI(sel.index, sel.range);
          const text = sel.range.toString().replace(/\s+/g, ' ').trim().slice(0, 500);
          sel.doc.getSelection()?.removeAllRanges();
          sel = null;
          void it.addAnnotation({value: loc, color});
          return {loc, text};
        },
        unmark: (loc) => void it.deleteAnnotation({value: loc}),
        recolor: (loc, color) => void it.addAnnotation({value: loc, color}),
        search: async (query, found) => {
          for await (const r of it.search({query})) {
            if (r === 'done') break;
            if ('subitems' in r) found(r.label, r.subitems);
          }
        },
        clearSearch: () => it.clearSearch(),
        dropWord: drop,
      };
      await it.init({lastLocation: start ?? null, showTextStart: !start});
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
      pages.current = null;
      try {
        v?.close();
      } catch {
        // (Not opened yet.)
      }
      v?.remove();
      view.current = null;
    };
    // The book opens once; the look follows below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);
  useEffect(() => {
    if (view.current) style(view.current, look, dark);
  }, [look, dark]);
  if (failed) return <p className="p-6 text-center text-sm text-neutral-400">Энэ номыг нээж чадсангүй.</p>;
  // (A tap beside the page's own text closes what a word told, too.)
  return <div ref={host} onClick={() => word.current(null)} className="absolute inset-0" data-reader-pages />;
}

/** The pages of a PDF joined one under another with no gaps, drawn only near where you are (a long book stays light), fit to the width. */
function PdfPages({file, start, zoom, onWhere, onToc, pages}: {file: Blob; start?: string; zoom: number; onWhere: (w: Where) => void; onToc: (t: TocItem[]) => void; pages: React.MutableRefObject<Pages | null>}) {
  const box = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const where = useLatest(onWhere);
  const toc = useLatest(onToc);
  const first = useRef(Number(start) || 1);
  useEffect(() => {
    let live = true;
    let d: PDFDocumentProxy | null = null;
    openPdf(new File([file], 'book.pdf', {type: 'application/pdf'}))
      .then(async (x) => {
        d = x;
        if (!live) return void x.loadingTask.destroy();
        const p1 = (await x.getPage(1)).getViewport({scale: 1});
        setRatio(p1.height / p1.width);
        setDoc(x);
        // The contents: each title with its page.
        const out = (await x.getOutline().catch(() => null)) ?? [];
        const pageOf = async (dest: unknown): Promise<number | null> => {
          try {
            const arr = typeof dest === 'string' ? await x.getDestination(dest) : dest;
            if (!Array.isArray(arr) || !arr[0]) return null;
            return (await x.getPageIndex(arr[0])) + 1;
          } catch {
            return null;
          }
        };
        const walk = async (items: typeof out): Promise<TocItem[]> =>
          Promise.all(items.map(async (o) => ({label: o.title, href: `page:${(await pageOf(o.dest)) ?? 1}`, subitems: o.items?.length ? await walk(o.items) : undefined})));
        if (live) toc.current(await walk(out));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      void d?.loadingTask.destroy();
    };
    // Opened once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);
  // Pages drawn as they come near, let go of when far.
  useEffect(() => {
    const el = box.current;
    if (!doc || !el) return;
    const n = doc.numPages;
    const slots = [...el.querySelectorAll<HTMLDivElement>('[data-pdf-page]')];
    const drawn = new Map<number, HTMLCanvasElement>();
    let current = 1;
    const draw = async (i: number) => {
      if (drawn.has(i)) return;
      const slot = slots[i - 1];
      const canvas = document.createElement('canvas');
      drawn.set(i, canvas);
      try {
        const page = await doc.getPage(i);
        const one = page.getViewport({scale: 1});
        const width = slot.clientWidth;
        const scale = (width / one.width) * Math.min(2, window.devicePixelRatio || 1);
        const vp = page.getViewport({scale});
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        canvas.style.cssText = 'display:block;width:100%;height:100%';
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({canvasContext: ctx, viewport: vp, canvas} as Parameters<typeof page.render>[0]).promise;
        slot.style.aspectRatio = `${one.width} / ${one.height}`;
        if (drawn.get(i) === canvas) slot.replaceChildren(canvas);
        page.cleanup();
      } catch {
        drawn.delete(i);
      }
    };
    const near = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) void draw(Number((e.target as HTMLElement).dataset.pdfPage));
      },
      {root: el, rootMargin: '150% 0px'},
    );
    slots.forEach((s) => near.observe(s));
    const onScroll = () => {
      const mid = el.scrollTop + el.clientHeight / 3;
      let lo = 0;
      let hi = slots.length - 1;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (slots[m].offsetTop <= mid) lo = m;
        else hi = m - 1;
      }
      // At the very end the last page is the one read, however short it is.
      current = el.scrollTop + el.clientHeight >= el.scrollHeight - 2 ? n : lo + 1;
      where.current({pct: n > 1 ? (current - 1) / (n - 1) : 1, loc: String(current), chapter: `${current} / ${n}`});
      // Far pages let go (their drawings are big).
      for (const [i, c] of drawn)
        if (Math.abs(i - current) > 6) {
          drawn.delete(i);
          c.width = c.height = 0;
          slots[i - 1].replaceChildren();
        }
    };
    el.addEventListener('scroll', onScroll, {passive: true});
    const to = (i: number) => {
      const s = slots[Math.min(n, Math.max(1, i)) - 1];
      if (s) el.scrollTo({top: s.offsetTop});
    };
    pages.current = {next: () => to(current + 1), prev: () => to(current - 1), goTo: (loc) => to(Number(loc.replace('page:', '')) || 1)};
    to(first.current);
    first.current = current;
    onScroll();
    return () => {
      near.disconnect();
      el.removeEventListener('scroll', onScroll);
      first.current = current;
      for (const c of drawn.values()) c.width = c.height = 0;
      slots.forEach((s) => s.replaceChildren());
      pages.current = null;
    };
    // Drawn again at another zoom.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, zoom]);
  if (failed) return <p className="p-6 text-center text-sm text-neutral-400">Энэ PDF-ийг нээж чадсангүй.</p>;
  if (!doc) return <Loading />;
  return (
    <div ref={box} tabIndex={0} role="region" aria-label="Номын хуудсууд" className="absolute inset-0 overflow-auto bg-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500" data-reader-pages>
      <div className="mx-auto" style={{width: `${zoom * 100}%`, maxWidth: zoom === 1 ? 900 : undefined}}>
        {Array.from({length: doc.numPages}, (_, i) => (
          <div key={i} data-pdf-page={i + 1} className="w-full bg-white" style={{aspectRatio: `1 / ${ratio}`}} />
        ))}
      </div>
    </div>
  );
}
