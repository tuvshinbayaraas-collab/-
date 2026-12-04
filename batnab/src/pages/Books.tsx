import {ArrowLeft, BookMarked, ChevronLeft, ChevronRight, List, Minus, Plus, Trash2, Type} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist/legacy/build/pdf.mjs';
import Loading from '../components/Loading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import Sheet from '../components/Sheet';
import {
  ACCEPT,
  addBook,
  bookCss,
  cleanMarkup,
  deleteBook,
  getBook,
  getFile,
  isMarkup,
  listBooks,
  markOpened,
  readLook,
  saveLook,
  saveProgress,
  SIZES,
  SPACINGS,
  type BookEntry,
  type ReadLook,
} from '../lib/books';
import {openPdf} from '../lib/pdf';
import {Link, navigate, useLocation} from '../lib/router';
import {useSession} from '../lib/session';
import {useTheme} from '../lib/theme';
import type {FoliateView, RelocateDetail, TocItem} from '../vendor/foliate-js/view';

/**
 * /books «Ном»: books from the user's device (EPUB, PDF, MOBI, FB2, CBZ), kept on it (lib/books) and read here: the
 * list with covers and how far each is read, and the reader (?read=id), which opens where reading stopped.
 */
export default function Books() {
  const session = useSession();
  const q = useLocation().query;
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Ном уншихын тулд нэвтэрнэ үү." />;
  if (!session.admin && (!session.profile || session.profile.disabled)) return <InactiveNote blocked={!!session.profile?.disabled} />;
  const id = q.get('read');
  return id ? <Reader key={id} uid={session.user.uid} id={id} /> : <Library uid={session.user.uid} />;
}

function Library({uid}: {uid: string}) {
  const [books, setBooks] = useState<BookEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = useRef<HTMLInputElement>(null);
  const load = () =>
    listBooks(uid).then(setBooks, () => {
      setBooks([]);
      setError('Энэ хөтөч ном хадгалж чадахгүй байна (нууц горимд байж магадгүй).');
    });
  useEffect(() => {
    void load();
    // `uid` is the only input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError('');
    for (const f of [...files]) {
      try {
        await addBook(uid, f);
      } catch (e) {
        setError(`«${f.name}»: ${(e as Error).message}`);
      }
    }
    setBusy(false);
    await load();
  };
  const remove = async (b: BookEntry) => {
    if (!confirm(`«${b.title}»-г энэ төхөөрөмжөөс устгах уу?`)) return;
    await deleteBook(b.id).catch(() => setError('Устгаж чадсангүй.'));
    await load();
  };
  return (
    <div className="mx-auto max-w-4xl space-y-5 py-4 sm:py-6" data-books>
      <header className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
            <BookMarked size={22} />
          </span>
          <h1 className="text-2xl font-bold">Ном</h1>
        </div>
        <p className="text-sm text-neutral-400">Утсан дээрх номоо нэмээд эндээс уншина. Хаана хүртэл уншсаныг санана.</p>
        <button
          type="button"
          onClick={() => pick.current?.click()}
          disabled={busy}
          className="flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-60"
          data-book-add
        >
          <Plus size={16} /> {busy ? 'Нэмж байна…' : 'Ном нэмэх'}
        </button>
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
      </header>
      {error && (
        <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert" data-book-error>
          {error}
        </p>
      )}
      {books === null ? (
        <Loading />
      ) : !books.length ? (
        <section className="rounded-2xl border border-dashed border-neutral-700 p-6 text-center" data-books-empty>
          <BookMarked size={28} className="mx-auto text-neutral-500" />
          <p className="mt-2 font-semibold">Одоогоор ном алга</p>
          <p className="mt-1 text-sm text-neutral-400">EPUB, PDF, MOBI, FB2 файл нэмж болно.</p>
        </section>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-book-list>
          {books.map((b) => (
            <BookCard key={b.id} b={b} onRemove={() => void remove(b)} />
          ))}
        </ul>
      )}
      <p className="text-xs text-neutral-500">Ном зөвхөн энэ төхөөрөмжид хадгалагдана, сайт руу илгээгдэхгүй.</p>
    </div>
  );
}

function BookCard({b, onRemove}: {b: BookEntry; onRemove: () => void}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!b.cover) return;
    const u = URL.createObjectURL(b.cover);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [b.cover]);
  const pct = Math.round(b.pct * 100);
  return (
    <li className="relative min-w-0" data-book={b.id}>
      <Link href={`/books?read=${encodeURIComponent(b.id)}`} className="group block rounded-2xl bg-neutral-900 p-2 hover:bg-neutral-800">
        <span className="relative block aspect-[3/4] overflow-hidden rounded-xl bg-neutral-800">
          {src ? (
            <img src={src} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full flex-col justify-between p-3">
              <span className="line-clamp-5 text-sm font-semibold text-neutral-200">{b.title}</span>
              <span className="text-xs uppercase text-neutral-500">{b.format}</span>
            </span>
          )}
        </span>
        <span className="mt-2 line-clamp-2 block text-sm font-semibold leading-snug">{b.title}</span>
        {b.author && <span className="block truncate text-xs text-neutral-400">{b.author}</span>}
        <span className="mt-1.5 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
            <span className="block h-full rounded-full bg-amber-400" style={{width: `${pct}%`}} />
          </span>
          <span className="text-xs tabular-nums text-neutral-400">{b.opened ? `${pct}%` : 'Шинэ'}</span>
        </span>
      </Link>
      <button type="button" onClick={onRemove} aria-label={`«${b.title}» устгах`} className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-neutral-200 hover:text-red-300" data-book-remove>
        <Trash2 size={14} />
      </button>
    </li>
  );
}

/** What a reader's pages can be asked to do. */
interface Pages {
  next: () => void;
  prev: () => void;
  goTo: (href: string) => void;
}
interface Where {
  pct: number;
  loc?: string;
  chapter?: string;
}

/** A book open: its pages, a bar above (back, contents, look) and below (back a page, where, on a page). */
function Reader({uid, id}: {uid: string; id: string}) {
  const [book, setBook] = useState<{entry: BookEntry; file: Blob} | null | 'gone'>(null);
  const [where, setWhere] = useState<Where>({pct: 0});
  const [toc, setToc] = useState<TocItem[]>([]);
  const [open, setOpen] = useState<'toc' | 'look' | null>(null);
  const [look, setLook] = useState<ReadLook>(readLook);
  const [zoom, setZoom] = useState(1);
  const pages = useRef<Pages | null>(null);
  const {light} = useTheme();
  useEffect(() => {
    let live = true;
    Promise.all([getBook(id), getFile(id)])
      .then(([entry, file]) => {
        if (!live) return;
        if (!entry || !file || entry.uid !== uid) return setBook('gone');
        setBook({entry, file});
        setWhere({pct: entry.pct, loc: entry.loc, chapter: entry.chapter});
        void markOpened(id);
      })
      .catch(() => live && setBook('gone'));
    return () => {
      live = false;
    };
  }, [id, uid]);
  // Kept as reading goes, a moment after the page settles, and on leaving the book.
  const saved = useRef('');
  const latest = useRef<Where | null>(null);
  const save = (w: Where) => {
    const key = JSON.stringify(w);
    if (key === saved.current) return;
    saved.current = key;
    void saveProgress(id, w).catch(() => {});
  };
  useEffect(() => {
    if (!book || book === 'gone') return;
    latest.current = where;
    const t = setTimeout(() => save(where), 800);
    return () => clearTimeout(t);
    // `save` writes `where` for this book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where, book, id]);
  useEffect(
    () => () => {
      if (latest.current) save(latest.current);
    },
    // On leaving only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // The arrow keys turn pages.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (open || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') pages.current?.next();
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') pages.current?.prev();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  if (book === null) return <Loading />;
  if (book === 'gone')
    return (
      <CenterNote title="Ном олдсонгүй">
        <p className="text-sm text-neutral-400">Өөр төхөөрөмж дээр нэмсэн бол энд дахин нэмнэ үү.</p>
        <Link href="/books" className="mt-3 inline-block text-amber-300 hover:underline">
          Номын сан руу буцах
        </Link>
      </CenterNote>
    );
  const {entry, file} = book;
  const pdf = entry.format === 'pdf';
  const bar = 'flex items-center gap-1 border-neutral-800 bg-page px-2';
  const icon = 'rounded-full p-2 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40';
  const changeLook = (l: ReadLook) => {
    setLook(l);
    saveLook(l);
  };
  return (
    <div className="fixed inset-0 z-[45] flex flex-col bg-page" data-reader={entry.format}>
      <div className={`${bar} h-12 shrink-0 border-b pt-[env(safe-area-inset-top)]`}>
        <button type="button" onClick={() => navigate('/books')} aria-label="Номын сан руу буцах" className={icon} data-reader-back>
          <ArrowLeft size={20} />
        </button>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{entry.title}</p>
        {pdf && (
          <>
            <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.25))} disabled={zoom <= 1} aria-label="Жижигрүүлэх" className={icon}>
              <Minus size={18} />
            </button>
            <span className="w-11 text-center text-xs tabular-nums text-neutral-400">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} disabled={zoom >= 3} aria-label="Томруулах" className={icon}>
              <Plus size={18} />
            </button>
          </>
        )}
        <button type="button" onClick={() => setOpen('toc')} disabled={!toc.length} aria-label="Гарчиг" className={icon} data-reader-toc>
          <List size={20} />
        </button>
        {!pdf && (
          <button type="button" onClick={() => setOpen('look')} aria-label="Үсэг, мөр" className={icon} data-reader-look>
            <Type size={20} />
          </button>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        {pdf ? (
          <PdfPages file={file} start={entry.loc} zoom={zoom} onWhere={setWhere} onToc={setToc} pages={pages} />
        ) : (
          <FoliatePages file={file} start={entry.loc} look={look} dark={!light} onWhere={setWhere} onToc={setToc} pages={pages} />
        )}
      </div>
      <div className={`${bar} h-14 shrink-0 border-t pb-[env(safe-area-inset-bottom)]`}>
        <button type="button" onClick={() => pages.current?.prev()} aria-label="Өмнөх хуудас" className={icon} data-reader-prev>
          <ChevronLeft size={22} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="mx-auto h-1 max-w-md overflow-hidden rounded-full bg-neutral-800">
            <div className="h-full rounded-full bg-amber-400" style={{width: `${Math.round(where.pct * 100)}%`}} />
          </div>
          <p className="mt-1 truncate text-xs text-neutral-400" data-reader-where>
            {Math.round(where.pct * 100)}%{where.chapter ? ` · ${where.chapter}` : ''}
          </p>
        </div>
        <button type="button" onClick={() => pages.current?.next()} aria-label="Дараах хуудас" className={icon} data-reader-next>
          <ChevronRight size={22} />
        </button>
      </div>
      {open === 'toc' && (
        <Sheet title="Гарчиг" onClose={() => setOpen(null)}>
          <TocList
            items={toc}
            current={where.chapter}
            onPick={(href) => {
              setOpen(null);
              pages.current?.goTo(href);
            }}
          />
        </Sheet>
      )}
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
    </div>
  );
}

function Chips<T extends string | number>({label, items, value, onChange}: {label: string; items: [T, ReactNode][]; value: T; onChange: (v: T) => void}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm text-neutral-400">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {items.map(([v, l]) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={v === value}
            data-value={String(v)}
            className={`min-w-11 rounded-full border px-3 py-1.5 text-sm ${v === value ? 'border-amber-400 bg-amber-500/15 text-amber-100' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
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

/** The latest of a value, for handlers set up once. */
function useLatest<T>(v: T) {
  const r = useRef(v);
  r.current = v;
  return r;
}

/**
 * An EPUB (MOBI, FB2, CBZ) shown by foliate-js: its pages cleaned of anything that runs (lib/books cleanMarkup)
 * before they are shown, styled to the look, opened where reading stopped.
 */
function FoliatePages({file, start, look, dark, onWhere, onToc, pages}: {file: Blob; start?: string; look: ReadLook; dark: boolean; onWhere: (w: Where) => void; onToc: (t: TocItem[]) => void; pages: React.MutableRefObject<Pages | null>}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<FoliateView | null>(null);
  const [failed, setFailed] = useState(false);
  const where = useLatest(onWhere);
  const style = (v: FoliateView, l: ReadLook, d: boolean) => {
    v.renderer.setAttribute('flow', l.flow);
    v.renderer.setAttribute('gap', '6%');
    v.renderer.setAttribute('max-inline-size', '720px');
    v.renderer.setStyles?.(bookCss(l, d));
  };
  const first = useLatest({start, look, dark, onToc});
  useEffect(() => {
    let live = true;
    let v: FoliateView | null = null;
    (async () => {
      await import('../vendor/foliate-js/view.js');
      v = document.createElement('foliate-view') as FoliateView;
      v.style.cssText = 'display:block;width:100%;height:100%';
      host.current!.append(v);
      await v.open(file);
      if (!live) return;
      // Every page and picture of the book passes here on its way in: anything that runs is taken out.
      v.book.transformTarget?.addEventListener('data', (e) => {
        const d = (e as CustomEvent<{data: unknown; type: string}>).detail;
        const type = d.type;
        d.data = Promise.resolve(d.data)
          .then((x) => (typeof x === 'string' && isMarkup(type) ? cleanMarkup(x, type) : x))
          .catch(() => '');
      });
      v.addEventListener('relocate', (e) => {
        const d = (e as CustomEvent<RelocateDetail>).detail;
        where.current({pct: d.fraction ?? 0, loc: d.cfi, chapter: d.tocItem?.label?.trim() || undefined});
      });
      const {start, look, dark, onToc} = first.current;
      style(v, look, dark);
      onToc(v.book.toc ?? []);
      view.current = v;
      const it = v;
      pages.current = {next: () => void it.next(), prev: () => void it.prev(), goTo: (href) => void it.goTo(href)};
      await v.init({lastLocation: start ?? null, showTextStart: !start});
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
  return <div ref={host} className="absolute inset-0" data-reader-pages />;
}

/** The pages of a PDF one under another, drawn only near where you are (a long book stays light), fit to the width. */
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
      current = lo + 1;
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
      if (s) el.scrollTo({top: s.offsetTop - 8});
    };
    pages.current = {next: () => to(current + 1), prev: () => to(current - 1), goTo: (href) => to(Number(href.replace('page:', '')) || 1)};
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
    <div ref={box} tabIndex={0} role="region" aria-label="Номын хуудсууд" className="absolute inset-0 overflow-auto bg-neutral-950 py-2 outline-none" data-reader-pages>
      <div className="mx-auto space-y-2 px-2" style={{width: `${zoom * 100}%`, maxWidth: zoom === 1 ? 900 : undefined}}>
        {Array.from({length: doc.numPages}, (_, i) => (
          <div key={i} data-pdf-page={i + 1} className="w-full bg-white shadow" style={{aspectRatio: `1 / ${ratio}`}} />
        ))}
      </div>
    </div>
  );
}
