// Types for the parts of foliate-js (view.js) the «Ном» reader uses.
export interface TocItem {
  label: string;
  href: string;
  subitems?: TocItem[];
}
export interface FoliateBook {
  metadata?: {title?: unknown; author?: unknown};
  toc?: TocItem[];
  dir?: string;
  getCover?: () => Promise<Blob | null> | Blob | null;
  transformTarget?: EventTarget;
}
export interface RelocateDetail {
  fraction?: number;
  cfi?: string;
  tocItem?: {label?: string; href?: string} | null;
}
export interface FoliateView extends HTMLElement {
  book: FoliateBook;
  renderer: HTMLElement & {setStyles?: (css: string) => void; next: () => Promise<void>; prev: () => Promise<void>};
  open(file: File | Blob | string): Promise<void>;
  init(o: {lastLocation?: string | null; showTextStart?: boolean}): Promise<void>;
  goTo(target: string | number): Promise<unknown>;
  goToFraction(f: number): Promise<void>;
  goLeft(): Promise<void>;
  goRight(): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  close(): void;
}
export function makeBook(file: File | Blob | string): Promise<FoliateBook>;
