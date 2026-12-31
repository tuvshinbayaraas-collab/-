// «Ном» (/books): the teacher's books for the class, read here. The teacher adds a book (lib: uploadBook); its file goes
// to the database in parts, and each reader's device downloads it once and keeps it (IndexedDB «batnab-books»: `books`
// what each user has done in each book, `files` the files). Where a user is in a book, their marks, notes and bookmarks
// stay on their device; only how far they've read goes to the database, for the teacher's list.
//   books/{bid} = {title, author?, format, size, parts, at, cover? (small JPEG), about? (the teacher's word on it),
//     genre? (GENRES; a book without one is guessed from its name: genreOf)}; a tale is there in two languages (otherTongue)
//   bookIndex/{bid} = the same without the cover (pic: true when it has one): what the page lists, so opening it downloads
//     no pictures (lib/covers gets those as they are seen). Written with the book; scripts/books.mjs puts right what isn't.
//     Where there is none yet, the page lists `books` itself.
//   bookParts/{bid}/{i} = a part of the file (512 KiB, base64), written before the book itself, so none shows half there
//   bookReads/{uid}/{bid} = {p (0–100), at}: how far a student has read it
//   bookStars/{uid}/{bid} = when: a star someone gave the book (one each; tapped again, taken back); everyone sees the count
// Books added from a device before (each user's own, never uploaded) stay on that device and can still be read.
// EPUB, MOBI/AZW3, FB2 and CBZ open with foliate-js (src/vendor/foliate-js), PDF with PDF.js (lib/pdf).
import {get, limitToFirst, orderByKey, push, query, ref, serverTimestamp, set, update} from 'firebase/database';
import {coverOf} from './covers';
import {db} from './firebase';
import {useLive} from './live';
import {openPdf} from './pdf';

export type BookFormat = 'epub' | 'pdf' | 'mobi' | 'fb2' | 'cbz';

export interface BookEntry {
  /** For a teacher's book: `${uid}:${bid}`. */
  id: string;
  uid: string;
  /** The teacher's book this is (none: one the user added from their device before). */
  bid?: string;
  /** A teacher's book's cover (a data URL). */
  coverUrl?: string;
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
  /** When it was read to its end: it stays finished, wherever in it one looks again. */
  done?: number;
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
function idb() {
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
  return idb().then(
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
/** From here on a book counts as read to its end. */
export const DONE = 0.99;
export const isFinished = (b: Pick<BookEntry, 'pct' | 'done'>) => !!b.done || b.pct >= DONE;
/** How far read, kept as reading goes. */
export const saveProgress = (id: string, p: {pct: number; loc?: string; chapter?: string; left?: number}) =>
  change(id, (b) => ({...b, ...p, pct: Math.min(1, Math.max(0, p.pct)), opened: Date.now(), ...(!b.done && (isFinished(b) || p.pct >= DONE) ? {done: Date.now()} : {})}));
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
async function thumb(src: Blob | HTMLCanvasElement, most = 240): Promise<Blob | undefined> {
  try {
    const img = src instanceof HTMLCanvasElement ? src : await createImageBitmap(src);
    const w = Math.min(most, img.width);
    const h = Math.round((img.height / img.width) * w);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob | undefined>((ok) => c.toBlob((b) => ok(b ?? undefined), 'image/jpeg', most < 240 ? 0.72 : 0.8));
  } catch {
    return undefined;
  }
}

/** Title, author and cover, read from the book itself. */
async function describe(file: File, format: BookFormat, most = 240): Promise<{title: string; author: string; cover?: Blob}> {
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
      return {title: info.Title?.trim() || plain, author: info.Author?.trim() || '', cover: await thumb(c, most)};
    } finally {
      void doc.loadingTask.destroy();
    }
  }
  const {makeBook} = await import('../vendor/foliate-js/view.js');
  const book = await makeBook(file);
  const cover = await Promise.resolve(book.getCover?.()).catch(() => null);
  return {title: text(book.metadata?.title).trim() || plain, author: text(book.metadata?.author).trim(), cover: cover ? await thumb(cover, most) : undefined};
}

/** A teacher's book, as the class sees it. */
export interface SharedBook {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  size: number;
  parts: number;
  at: number;
  cover?: string;
  /** It has a cover, to be fetched (lib/covers). */
  pic?: boolean;
  about?: string;
  genre?: Genre;
}
/** The kinds of book the list can be narrowed to. */
export const GENRES = {lit: 'Уран зохиол', comic: 'Зурагт ном', tale: 'Үлгэр', horror: 'Аймшгийн', math: 'Математик', sci: 'Шинжлэх ухаан', hist: 'Түүх', eng: 'Англи ном', other: 'Бусад'} as const;
export type Genre = keyof typeof GENRES;
const isGenre = (g: unknown): g is Genre => typeof g === 'string' && (Object.keys(GENRES) as string[]).includes(g);
/** A book's kind from its name and author: what a new book gets, and what one without a kind shows. */
export function guessGenre(title: string, author = ''): Genre {
  const t = `${title} ${author}`.toLowerCase();
  if (/математик|алгебр|геометр|тригонометр|бодлогын|\bmath|algebra|geometry|calculus/.test(t)) return 'math';
  if (/физик|хими|биологи|газарзүй|шинжлэх ухаан|physics|chemistry|biology|science/.test(t)) return 'sci';
  if (/аймшг|horror|ghost stor/.test(t)) return 'horror';
  if (/түүх|history/.test(t)) return 'hist';
  if (/үлгэр|fairy ?tale/.test(t)) return 'tale';
  if (/комик|зурагт ном|манга|comic|manga/.test(t)) return 'comic';
  if (/[a-z]/.test(title.toLowerCase()) && !/[а-яөү]/.test(title.toLowerCase())) return 'eng';
  return 'lit';
}
export const genreOf = (b: {title: string; author?: string; genre?: Genre}): Genre => b.genre ?? guessGenre(b.title, b.author);
/** The languages a tale, a horror story or a picture book can be read in. */
export const TONGUES = {mn: 'Монголоор', en: 'Англиар'} as const;
export type Tongue = keyof typeof TONGUES;
/** The kinds with books in both. */
export const TWO_TONGUES: readonly Genre[] = ['comic', 'tale', 'horror'];
/** A book's language: by its id for the ones books/list.json adds («mn-…» in Mongolian; «dracula» is «Дракула» only by name), by its name for the teacher's own. */
export const tongueOf = (b: {id: string; title: string}): Tongue => (/^[a-z]/.test(b.id) ? (b.id.startsWith('mn-') ? 'mn' : 'en') : /[а-яөүё]/i.test(b.title) ? 'mn' : 'en');
/** A book's word without the language it begins with («Монголоор. …»), where the card says the language itself. */
export const aboutOf = (about: string) => about.replace(/^(Монголоор|Англиар)\. /, '');
/** The id of the same story in the other language (books/list.json: «red-cap» in English, «mn-red-cap» in Mongolian). */
export const otherTongue = (bid: string) => (bid.startsWith('mn-') ? bid.slice(3) : `mn-${bid}`);
/** The biggest file a book can be (the database holds them, and every reader downloads it once). */
export const MAX_BOOK = 20 * 1024 * 1024;
const PART = 512 * 1024;
const FORMATS: BookFormat[] = ['epub', 'pdf', 'mobi', 'fb2', 'cbz'];

/** A volume's series and number («Тунгалаг Тамир 2»: the series «тунгалаг тамир», 2; no number: 0). */
function volume(title: string) {
  const m = /^(.*?)\s*(\d{1,3})\s*$/.exec(title);
  return m && m[1] ? {series: m[1].toLowerCase(), n: +m[2]} : {series: title.toLowerCase(), n: 0};
}
/** A title or name typed all in capitals («ТУНГАЛАГ ТАМИР 1»), with a capital first letter on each word instead. */
export function tame(t: string) {
  if (t !== t.toUpperCase() || t === t.toLowerCase() || !/\p{Lu}\P{Lu}*\p{Lu}/u.test(t)) return t;
  return t.toLowerCase().replace(/(^|[\s\-«"'(.])(\p{L})/gu, (_, a: string, c: string) => a + c.toUpperCase());
}

export function parseShared(v: unknown): SharedBook[] {
  const out: SharedBook[] = [];
  for (const [id, x] of Object.entries((v ?? {}) as Record<string, Partial<SharedBook>>)) {
    if (!x || typeof x.title !== 'string' || !FORMATS.includes(x.format as BookFormat) || typeof x.parts !== 'number') continue;
    out.push({id, title: x.title, author: x.author ?? '', format: x.format as BookFormat, size: x.size ?? 0, parts: x.parts, at: x.at ?? 0, cover: x.cover, ...(x.cover || x.pic === true ? {pic: true} : {}), about: x.about, ...(isGenre(x.genre) ? {genre: x.genre} : {})});
  }
  // Newest first; the volumes of a series together, in their order, where its newest volume would be; a story in both
  // languages likewise, the Mongolian first.
  const ids = new Set(out.map((b) => b.id));
  const placeOf = (b: SharedBook) => (ids.has(otherTongue(b.id)) ? {series: `= ${b.id.replace(/^mn-/, '')}`, n: b.id.startsWith('mn-') ? 0 : 1} : volume(b.title));
  const place = new Map(out.map((b) => [b, placeOf(b)]));
  const newest = new Map<string, number>();
  for (const b of out) {
    const s = place.get(b)!.series;
    newest.set(s, Math.max(newest.get(s) ?? 0, b.at));
  }
  return out.sort((a, b) => {
    const x = place.get(a)!;
    const y = place.get(b)!;
    if (x.series !== y.series) return newest.get(y.series)! - newest.get(x.series)! || (x.series < y.series ? -1 : 1);
    return x.n - y.n || b.at - a.at;
  });
}
/** The class's books (newest first, a series' volumes in order), without their covers. */
export function useSharedBooks(on = true): SharedBook[] | null {
  const light = useLive(on ? 'bookIndex' : null, (v) => (v ? parseShared(v) : ('none' as const)));
  const full = useLive(on && light === 'none' ? 'books' : null, parseShared);
  return light === 'none' ? full : light;
}
/** A title or name as it is searched for: ө typed as о and ү as у find it too. */
export const plainName = (t: string) =>
  t
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ө/g, 'о')
    .replace(/ү/g, 'у')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
/** The books whose title or author has every word of `q`. */
export function findBooks<T extends {title: string; author: string}>(list: T[], q: string): T[] {
  const words = plainName(q).split(' ').filter(Boolean);
  return words.length ? list.filter((b) => words.every((w) => plainName(`${b.title} ${b.author}`).includes(w))) : list;
}

/**
 * What to read after `b`: the next volume of its series, then those not opened yet (`opened`: the ones that were) in its
 * language, of its kind first.
 */
export function nextBooks(list: SharedBook[], b: SharedBook, opened: Set<string>, n = 3): SharedBook[] {
  const v = volume(b.title);
  const rank = (x: SharedBook) => {
    const w = volume(x.title);
    return v.n > 0 && w.series === v.series && w.n === v.n + 1 ? 0 : genreOf(x) === genreOf(b) ? 1 : 2;
  };
  return list
    .filter((x) => x.id !== b.id && x.id !== otherTongue(b.id) && !opened.has(x.id) && tongueOf(x) === tongueOf(b))
    .sort((x, y) => rank(x) - rank(y))
    .slice(0, n);
}

/** How far each student has read each book: {uid: {bid: {p, at}}} (the teacher reads it all, a student their own). */
export type Reads = Record<string, Record<string, {p: number; at: number}>>;
export const useReads = (path: string | null) => useLive(path, (v) => (v ?? {}) as Reads);
/** How far a student has read a book now (whole per cent). */
export const sendRead = (uid: string, bid: string, pct: number) => set(ref(db, `bookReads/${uid}/${bid}`), {p: Math.round(Math.min(1, Math.max(0, pct)) * 100), at: serverTimestamp()});

/** Who gave which book a star: {uid: {bid: when}}. */
export type Stars = Record<string, Record<string, number> | null>;
export const useStars = (on = true) => useLive(on ? 'bookStars' : null, (v) => (v ?? {}) as Stars);
export const starsOf = (stars: Stars, bid: string) => Object.values(stars).filter((s) => s?.[bid]).length;
/** A star given to a book, or taken back. */
export const starBook = (uid: string, bid: string, on: boolean) => set(ref(db, `bookStars/${uid}/${bid}`), on ? serverTimestamp() : null);

const toBase64 = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).slice(String(r.result).indexOf(',') + 1));
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });
function fromBase64(s: string) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const TYPES: Record<BookFormat, string> = {epub: 'application/epub+zip', pdf: 'application/pdf', mobi: 'application/x-mobipocket-ebook', fb2: 'application/x-fictionbook+xml', cbz: 'application/vnd.comicbook+zip'};

/**
 * The teacher adds a book for the class: read for its title and cover, its file written in parts, then the book itself
 * (so no student sees it before it's all there). A failure part way takes the parts back out. Kept on this device too.
 */
export async function uploadBook(file: File, step?: (done: number, total: number) => void): Promise<string> {
  const format = formatOf(file);
  if (!format) throw new Error('Энэ төрлийн файл нээгдэхгүй. EPUB, PDF, MOBI, FB2 болно.');
  if (file.size > MAX_BOOK) throw new Error(`Файл ${Math.round(MAX_BOOK / 1048576)} MB-аас том байна.`);
  let about: Awaited<ReturnType<typeof describe>>;
  try {
    about = await describe(file, format, 160);
  } catch (e) {
    if (format === 'pdf' && e instanceof Error && /нууц үг|PDF гэж/.test(e.message)) throw e;
    throw new Error('Энэ номыг уншиж чадсангүй. Файл дутуу байж болно.');
  }
  const bid = push(ref(db, 'books')).key!;
  const parts = Math.max(1, Math.ceil(file.size / PART));
  try {
    for (let i = 0; i < parts; i++) {
      step?.(i, parts);
      await set(ref(db, `bookParts/${bid}/${i}`), await toBase64(file.slice(i * PART, (i + 1) * PART)));
    }
    step?.(parts, parts);
    const cover = about.cover ? `data:image/jpeg;base64,${await toBase64(about.cover)}` : undefined;
    const title = tame(about.title).slice(0, 200) || 'Нэргүй ном';
    const pic = !!cover && cover.length <= 60000;
    const row = {
      title,
      genre: guessGenre(title, about.author),
      ...(about.author ? {author: about.author.slice(0, 200)} : {}),
      format,
      size: file.size,
      parts,
      at: serverTimestamp(),
    };
    // (Not the first in the index: a list with only this one in it would hide the others.)
    const listed = (await get(query(ref(db, 'bookIndex'), orderByKey(), limitToFirst(1)))).exists();
    await update(ref(db), {[`books/${bid}`]: {...row, ...(pic ? {cover} : {})}, ...(listed ? {[`bookIndex/${bid}`]: {...row, ...(pic ? {pic: true} : {})}} : {})});
  } catch (e) {
    await set(ref(db, `bookParts/${bid}`), null).catch(() => {});
    throw new Error(e instanceof Error && /permission/i.test(e.message) ? 'Ном нэмэх эрх алга.' : 'Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоорой.');
  }
  await run(['files'], 'readwrite', (t) => void t.objectStore('files').put(file, `s:${bid}`)).catch(() => {});
  return bid;
}
/** The teacher's name for a book (kept as it was when empty), its kind and their word to the class on it. */
export async function saveBook(bid: string, title: string, genre: Genre, about: string) {
  const now = {...(title.trim() ? {title: title.trim().slice(0, 200)} : {}), genre, about: about.trim().slice(0, 500) || null};
  const listed = (await get(ref(db, `bookIndex/${bid}/at`))).exists();
  await update(ref(db), Object.fromEntries((listed ? ['books', 'bookIndex'] : ['books']).flatMap((at) => Object.entries(now).map(([k, v]) => [`${at}/${bid}/${k}`, v]))));
}
/** A book taken off for the class: its file, how far each read it, its stars. Their marks stay on their devices. */
export async function deleteShared(bid: string) {
  const [reads, stars] = await Promise.all([get(ref(db, 'bookReads')), get(ref(db, 'bookStars'))]).then((x) => x.map((s) => (s.val() ?? {}) as Record<string, Record<string, unknown> | null>));
  const ops: Record<string, null> = {[`books/${bid}`]: null, [`bookIndex/${bid}`]: null, [`bookParts/${bid}`]: null};
  for (const uid of Object.keys(reads)) if (reads[uid]?.[bid]) ops[`bookReads/${uid}/${bid}`] = null;
  for (const uid of Object.keys(stars)) if (stars[uid]?.[bid]) ops[`bookStars/${uid}/${bid}`] = null;
  await update(ref(db), ops);
  await run(['files'], 'readwrite', (t) => void t.objectStore('files').delete(`s:${bid}`)).catch(() => {});
}

/** The user's record of a teacher's book on this device, made the first time they open it. */
export async function entryFor(uid: string, b: SharedBook): Promise<BookEntry> {
  const id = `${uid}:${b.id}`;
  const had = await getBook(id);
  if (had) return had;
  const cover = b.cover ?? (b.pic ? await coverOf(b.id).catch(() => null) : null);
  const entry: BookEntry = {id, uid, bid: b.id, title: b.title, author: b.author, format: b.format, size: b.size, added: b.at, opened: 0, pct: 0, sig: `shared:${b.id}`, ...(cover ? {coverUrl: cover} : {})};
  await run(['books'], 'readwrite', (t) => void t.objectStore('books').put(entry));
  return entry;
}
/** A teacher's book from the database, by its id (null: there's none). */
export async function sharedBook(bid: string): Promise<SharedBook | null> {
  const v = (await get(ref(db, `books/${bid}`))).val();
  return v ? (parseShared({[bid]: v})[0] ?? null) : null;
}
/** A teacher's book's file: from this device, or downloaded once (three parts at a time) and kept. `anew`: in place of the one here. */
export async function fileOf(b: SharedBook, step?: (done: number, total: number) => void, anew = false): Promise<Blob> {
  const had = anew ? undefined : await getFile(`s:${b.id}`).catch(() => undefined);
  if (had) return had;
  const room = await navigator.storage?.estimate?.().catch(() => null);
  if (room?.quota && room.usage !== undefined && b.size > room.quota - room.usage) throw new Error('Төхөөрөмжид зай хүрэхгүй байна.');
  void navigator.storage?.persist?.().catch(() => false);
  const parts: Uint8Array[] = new Array(b.parts);
  let next = 0;
  let done = 0;
  step?.(0, b.parts);
  const worker = async () => {
    while (next < b.parts) {
      const i = next++;
      const v = (await get(ref(db, `bookParts/${b.id}/${i}`))).val();
      if (typeof v !== 'string') throw new Error('Номын файл дутуу байна. Багшид хэлээрэй.');
      parts[i] = fromBase64(v);
      step?.(++done, b.parts);
    }
  };
  await Promise.all(Array.from({length: Math.min(3, b.parts)}, worker));
  // A named file: foliate-js tells kinds of book apart by the name too.
  const file = new File(parts as BlobPart[], `${b.id}.${b.format}`, {type: TYPES[b.format]});
  await run(['files'], 'readwrite', (t) => void t.objectStore('files').put(file, `s:${b.id}`)).catch(() => {});
  return file;
}
/**
 * The downloaded books whose text was corrected since (scripts/books.mjs, `again`: the file's size is another one now)
 * downloaded again, one by one; until its new file is all here a book stays as it was. Big ones are left alone.
 */
export async function freshen(books: SharedBook[]) {
  const kept = await keptFiles();
  for (const b of books) {
    if (!kept.has(b.id) || b.size > 2 * 1024 * 1024) continue;
    const had = await getFile(`s:${b.id}`);
    if (had && had.size !== b.size) await fileOf(b, undefined, true);
  }
}
/** Which teacher's books are downloaded on this device. */
export const keptFiles = () => run<IDBValidKey[]>(['files'], 'readonly', (t) => t.objectStore('files').getAllKeys()).then((ks) => new Set(ks.map(String).filter((k) => k.startsWith('s:')).map((k) => k.slice(2))));
/** A downloaded teacher's book let go of (its marks and place stay; it downloads again when opened). */
export const dropFile = (bid: string) => run(['files'], 'readwrite', (t) => void t.objectStore('files').delete(`s:${bid}`));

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

/** What stands after a book's story: notes on the text, lists of pictures, who made the file and its licence… */
const BACK = /(^|\/)(endnotes|loi|colophon|uncopyright|copyright|imprint)[^/]*$/i;
/** …and in the books made for the site (scripts/books.mjs) what its ending means, and a last chapter on where the words are from. */
const ABOUT = /^(Төгсгөлийн тайлбар|Орчуулгын тухай|Зургийн тухай|About this book)$/;
/** A book of pictures made for the site (scripts/books.mjs): shown from one edge of the screen to the other, its words with margins of their own. */
export const isPictures = (book?: {metadata?: {subject?: unknown}}) => [book?.metadata?.subject].flat().some((s) => (s as {name?: unknown} | null | undefined)?.name === 'Picture book' || s === 'Picture book');
/** How a book is shared out: how much of the whole each of its parts is (0–1), and how far into it the story ends. */
export function shareOut(book: {sections?: ({id?: unknown; size?: number; linear?: string} | null)[]; toc?: {label?: string; href?: string}[] | null}) {
  const all = book.sections ?? [];
  const sizes = all.map((s) => (s && s.linear !== 'no' && s.size ? s.size : 0));
  const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
  const total = sum(sizes) || 1;
  const about = new Set((book.toc ?? []).flatMap((t) => (ABOUT.test(t.label?.trim() ?? '') ? [t.href?.split('#')[0]] : [])));
  const after = (id: string) => BACK.test(id) || about.has(id);
  let n = all.length;
  while (n > 0 && (!sizes[n - 1] || after(String(all[n - 1]?.id)))) n--;
  return {parts: sizes.map((x) => x / total), end: n > 0 ? sum(sizes.slice(0, n)) / total : 1};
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
    return {size: SIZES.includes(v.size!) ? v.size! : 18, spacing: SPACINGS.includes(v.spacing!) ? v.spacing! : 1.6, flow: v.flow === 'paginated' ? 'paginated' : 'scrolled'};
  } catch {
    return {size: 18, spacing: 1.6, flow: 'scrolled'};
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
    /* (A word can be tapped: an iPhone tells of a tap only on what looks pressable.) */
    @media (hover: none) { body > * { cursor: pointer; -webkit-tap-highlight-color: transparent; } }
    ${
      dark
        ? `html, body { background: #171717 !important; color: #e5e5e5 !important; }
    body *:not(img):not(svg):not(svg *) { color: inherit !important; background-color: transparent !important; border-color: #404040 !important; }
    a, a * { color: #93c5fd !important; }`
        : `html, body { background: #fff !important; color: #171717 !important; }`
    }
  `;
}
