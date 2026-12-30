// Types for the parts of foliate-js (view.js) the «Ном» reader uses.
import type {Overlayer} from './overlayer';

export interface TocItem {
  label: string;
  href: string;
  subitems?: TocItem[];
}
export interface FoliateBook {
  metadata?: {title?: unknown; author?: unknown; subject?: unknown};
  toc?: TocItem[];
  dir?: string;
  /** The book's files in reading order (an EPUB's `id` is the file's place in it). */
  sections?: ({id?: unknown; size?: number; linear?: string} | null)[];
  getCover?: () => Promise<Blob | null> | Blob | null;
  transformTarget?: EventTarget;
}
export interface RelocateDetail {
  fraction?: number;
  /** Which of the book's parts it is in. */
  section?: {current: number; total: number};
  cfi?: string;
  tocItem?: {label?: string; href?: string} | null;
  /** Reading time left (in minutes): in the section and in the book. */
  time?: {section?: number; total?: number};
}
/** A passage found: its place and the words around it. */
export interface SearchHit {
  cfi: string;
  excerpt: {pre: string; match: string; post: string};
}
export type SearchResult = {progress: number} | {label: string; subitems: SearchHit[]} | 'done';
export interface FoliateView extends HTMLElement {
  book: FoliateBook;
  renderer: HTMLElement & {setStyles?: (css: string) => void; next: () => Promise<void>; prev: () => Promise<void>; getContents?: () => {doc: Document; index: number; overlayer?: Overlayer}[]; scrolled?: boolean; start?: number; end?: number; viewSize?: number};
  open(file: File | Blob | string): Promise<void>;
  init(o: {lastLocation?: string | null; showTextStart?: boolean}): Promise<void>;
  goTo(target: string | number): Promise<unknown>;
  goToFraction(f: number): Promise<void>;
  goLeft(): Promise<void>;
  goRight(): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  close(): void;
  getCFI(index: number, range: Range): string;
  addAnnotation(a: {value: string; color?: string}, remove?: boolean): Promise<unknown>;
  deleteAnnotation(a: {value: string}): Promise<unknown>;
  search(o: {query: string}): AsyncGenerator<SearchResult>;
  clearSearch(): void;
}
export function makeBook(file: File | Blob | string): Promise<FoliateBook>;
