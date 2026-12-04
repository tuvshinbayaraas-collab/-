// «Ном» (/books): books a user adds from their device and reads here. The book file, its cover and how far it is read
// are kept on that device only (IndexedDB «batnab-books»: `books` the list, `files` the files), under the user's id, so
// two people sharing a phone each see their own; nothing goes to the database and nothing is uploaded. EPUB, MOBI/AZW3,
// FB2 and CBZ open with foliate-js (src/vendor/foliate-js), PDF with PDF.js (lib/pdf).
import {openPdf} from './pdf';

export type BookFormat = 'epub' | 'pdf' | 'mobi' | 'fb2' | 'cbz';

export interface BookEntry {
  id: string;
  uid: string;
  title: string;
  author: string;
  format: BookFormat;
  size: number;
  added: number;
  /** When last opened (0: not yet). */
  opened: number;
  /** A small picture of its cover (JPEG), when it has one. */
  cover?: Blob;
  /** How far read, 0–1. */
  pct: number;
  /** Where reading stopped: an EPUB CFI, or a PDF's page number. */
  loc?: string;
  /** The chapter there. */
  chapter?: string;
  /** The file's name, size and date: the same file added twice is found. */
  sig: string;
  /** Highlights, notes and bookmarks in it. */
  notes?: BookNote[];
  /** Reading minutes left in the chapter where it stopped (EPUB). */
  left?: number;
}

/** The colours a passage can be marked in. */
export const MARKS = {yellow: '#facc15', green: '#4ade80', blue: '#60a5fa', pink: '#f472b6'} as const;
export type MarkColor = keyof typeof MARKS;
/** A passage marked (with a note to it, or none), or a place kept (a bookmark), as Readest keeps them: by CFI (a PDF's by page). */
export interface BookNote {
  id: string;
  kind: 'mark' | 'bookmark';
  /** Where: an EPUB CFI, or a PDF's page number. */
  loc: string;
  /** The passage marked (none for a bookmark). */
  text?: string;
  color?: MarkColor;
  note?: string;
  chapter?: string;
  pct: number;
  at: number;
}
/** The book's notes kept, as they now are. */
export const saveNotes = (id: string, notes: BookNote[]) => change(id, (b) => ({...b, notes}));

/** The kinds of file that can be added (for the file picker). */
export const ACCEPT = '.epub,.pdf,.mobi,.azw,.azw3,.fb2,.cbz,application/epub+zip,application/pdf';

export function formatOf(f: File): BookFormat | null {
  const n = f.name.toLowerCase();
  if (n.endsWith('.epub') || f.type === 'application/epub+zip') return 'epub';
  if (n.endsWith('.pdf') || f.type === 'application/pdf') return 'pdf';
  if (/\.(mobi|azw3?|kf8|prc)$/.test(n)) return 'mobi';
  if (n.endsWith('.fb2') || n.endsWith('.fb2.zip')) return 'fb2';
  if (n.endsWith('.cbz')) return 'cbz';
  return null;
}

const DB = 'batnab-books';
let opening: Promise<IDBDatabase> | null = null;
function db() {
  opening ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('books', {keyPath: 'id'});
      r.result.createObjectStore('files');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}
function run<T>(stores: string[], mode: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((ok, no) => {
        const t = d.transaction(stores, mode);
        const r = f(t);
        t.oncomplete = () => ok((r ? r.result : undefined) as T);
        t.onerror = () => no(t.error);
        t.onabort = () => no(t.error ?? new Error('Хадгалж чадсангүй'));
      }),
  );
}
/** A book's entry read and written back in one go: two saves close together (a note and the place read) can't undo
 * each other, and the list read after a save sees it. */
function change(id: string, f: (b: BookEntry) => BookEntry) {
  return run(['books'], 'readwrite', (t) => {
    const s = t.objectStore('books');
    const r = s.get(id);
    r.onsuccess = () => {
      if (r.result) s.put(f(r.result as BookEntry));
    };
  });
}

/** The user's books on this device, the last read first. */
export async function listBooks(uid: string): Promise<BookEntry[]> {
  const all = await run<BookEntry[]>(['books'], 'readonly', (t) => t.objectStore('books').getAll());
  return all.filter((b) => b.uid === uid).sort((a, b) => (b.opened || b.added) - (a.opened || a.added));
}
export const getBook = (id: string) => run<BookEntry | undefined>(['books'], 'readonly', (t) => t.objectStore('books').get(id));
export const getFile = (id: string) => run<Blob | undefined>(['files'], 'readonly', (t) => t.objectStore('files').get(id));
/** How far read, kept as reading goes. */
export const saveProgress = (id: string, p: {pct: number; loc?: string; chapter?: string; left?: number}) =>
  change(id, (b) => ({...b, ...p, pct: Math.min(1, Math.max(0, p.pct)), opened: Date.now()}));
export const markOpened = (id: string) => change(id, (b) => ({...b, opened: Date.now()}));
export const deleteBook = (id: string) =>
  run(['books', 'files'], 'readwrite', (t) => {
    t.objectStore('books').delete(id);
    t.objectStore('files').delete(id);
  });

/** A string from foliate-js's metadata: a title or name may be a string, a {lang: text} map, or a list of either. */
function text(v: unknown): string {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('name' in o) return text(o.name);
    return text(Object.values(o)[0]);
  }
  return '';
}

/** A cover picture made small (at most 240 px wide), as JPEG. */
async function thumb(src: Blob | HTMLCanvasElement): Promise<Blob | undefined> {
  try {
    const img = src instanceof HTMLCanvasElement ? src : await createImageBitmap(src);
    const w = Math.min(240, img.width);
    const h = Math.round((img.height / img.width) * w);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob | undefined>((ok) => c.toBlob((b) => ok(b ?? undefined), 'image/jpeg', 0.8));
  } catch {
    return undefined;
  }
}

/** Title, author and cover, read from the book itself. */
async function describe(file: File, format: BookFormat): Promise<{title: string; author: string; cover?: Blob}> {
  const plain = file.name.replace(/\.[^.]+$/, '');
  if (format === 'pdf') {
    const doc = await openPdf(file);
    try {
      const info = ((await doc.getMetadata().catch(() => null))?.info ?? {}) as {Title?: string; Author?: string};
      const page = await doc.getPage(1);
      const vp = page.getViewport({scale: 1});
      const view = page.getViewport({scale: 240 / vp.width});
      const c = document.createElement('canvas');
      c.width = Math.round(view.width);
      c.height = Math.round(view.height);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({canvasContext: ctx, viewport: view, canvas: c} as Parameters<typeof page.render>[0]).promise;
      return {title: info.Title?.trim() || plain, author: info.Author?.trim() || '', cover: await thumb(c)};
    } finally {
      void doc.loadingTask.destroy();
    }
  }
  const {makeBook} = await import('../vendor/foliate-js/view.js');
  const book = await makeBook(file);
  const cover = await Promise.resolve(book.getCover?.()).catch(() => null);
  return {title: text(book.metadata?.title).trim() || plain, author: text(book.metadata?.author).trim(), cover: cover ? await thumb(cover) : undefined};
}

/**
 * A book added from the device: read for its title and cover, kept with its file. The same file again is not added
 * twice (its entry is returned). Fails in words when it can't be read or the device has no room.
 */
export async function addBook(uid: string, file: File): Promise<BookEntry> {
  const format = formatOf(file);
  if (!format) throw new Error('Энэ төрлийн файл нээгдэхгүй. EPUB, PDF, MOBI, FB2 файл нэмнэ үү.');
  const sig = `${file.name}|${file.size}|${file.lastModified}`;
  const had = (await listBooks(uid)).find((b) => b.sig === sig);
  if (had) return had;
  const room = await navigator.storage?.estimate?.().catch(() => null);
  if (room?.quota && room.usage !== undefined && file.size > room.quota - room.usage) throw new Error('Төхөөрөмжид зай хүрэлцэхгүй байна.');
  // Kept unless the user clears it (the browser may otherwise free the space when the device runs short).
  void navigator.storage?.persist?.().catch(() => false);
  let about: Awaited<ReturnType<typeof describe>>;
  try {
    about = await describe(file, format);
  } catch (e) {
    if (format === 'pdf' && e instanceof Error && /нууц үг|PDF гэж/.test(e.message)) throw e;
    throw new Error('Энэ номыг уншиж чадсангүй. Файл бүтэн эсэхийг шалгана уу.');
  }
  const entry: BookEntry = {id: crypto.randomUUID(), uid, ...about, format, size: file.size, added: Date.now(), opened: 0, pct: 0, sig};
  await run(['books', 'files'], 'readwrite', (t) => {
    t.objectStore('files').put(file, entry.id);
    t.objectStore('books').put(entry);
  });
  return entry;
}

const MARKUP = ['application/xhtml+xml', 'text/html', 'image/svg+xml'];
/** Whether a book's resource is a page (or SVG) to clean before it is shown. */
export const isMarkup = (type: string) => MARKUP.includes(type);
/**
 * A book's page with nothing in it that runs: its scripts, frames and plug-ins taken out, «on…» handlers and
 * «javascript:» links dropped, and a policy at its head that blocks any script left (books are shown in the site's
 * own origin, so a script in one could act as the reader).
 */
export function cleanMarkup(str: string, type: string): string {
  const doc = new DOMParser().parseFromString(str, type as DOMParserSupportedType);
  if (doc.querySelector('parsererror'))
    return str
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
      .replace(/<script\b[^>]*\/>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
  for (const el of doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, base')) el.remove();
  for (const el of doc.querySelectorAll('*'))
    for (const a of [...el.attributes])
      if (/^on/i.test(a.name) || (/(^|:)(href|src|action|formaction|data)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttributeNode(a);
  const head = type === 'image/svg+xml' ? null : doc.querySelector('head');
  if (head) {
    const meta = doc.createElementNS(head.namespaceURI ?? 'http://www.w3.org/1999/xhtml', 'meta');
    meta.setAttribute('http-equiv', 'Content-Security-Policy');
    meta.setAttribute('content', "script-src 'none'; object-src 'none'");
    head.prepend(meta);
  }
  return type === 'text/html' ? `<!DOCTYPE html>\n${doc.documentElement.outerHTML}` : new XMLSerializer().serializeToString(doc);
}

/** How a reader shows books: letter size, line spacing, pages or scrolling (kept on the device). */
export interface ReadLook {
  size: number;
  spacing: number;
  flow: 'paginated' | 'scrolled';
}
const LOOK = 'batnab.books.look';
export const SIZES = [14, 16, 18, 21, 24];
export const SPACINGS = [1.4, 1.6, 1.9];
export function readLook(): ReadLook {
  try {
    const v = JSON.parse(localStorage.getItem(LOOK) ?? '{}') as Partial<ReadLook>;
    return {size: SIZES.includes(v.size!) ? v.size! : 18, spacing: SPACINGS.includes(v.spacing!) ? v.spacing! : 1.6, flow: v.flow === 'scrolled' ? 'scrolled' : 'paginated'};
  } catch {
    return {size: 18, spacing: 1.6, flow: 'paginated'};
  }
}
export function saveLook(l: ReadLook) {
  try {
    localStorage.setItem(LOOK, JSON.stringify(l));
  } catch {
    // (A private window: kept for this visit only.)
  }
}
/** The book's pages styled to the look: its letters and lines, and the site's colours on a dark page. */
export function bookCss(l: ReadLook, dark: boolean) {
  return `
    html { color-scheme: ${dark ? 'dark' : 'light'}; }
    html, body { font-size: ${l.size}px !important; }
    p, li, blockquote, dd, div { line-height: ${l.spacing}; }
    pre { white-space: pre-wrap !important; }
    img, svg, video { max-width: 100%; height: auto; }
    ${
      dark
        ? `html, body { background: #171717 !important; color: #e5e5e5 !important; }
    body *:not(img):not(svg):not(svg *) { color: inherit !important; background-color: transparent !important; border-color: #404040 !important; }
    a, a * { color: #93c5fd !important; }`
        : `html, body { background: #fff !important; color: #171717 !important; }`
    }
  `;
}
