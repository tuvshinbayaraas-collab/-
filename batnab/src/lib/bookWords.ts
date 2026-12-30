// Words of the English books: the one tapped on a page, the sentence it stands in, and put into the reader's own English
// notes to learn there.
import {useState} from 'react';
import {addSet, addWords, useMySets} from './english';

/** The note in «Англи хэл» that words from books go into. */
export const FROM_BOOKS = 'Номоос';

const WORD = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;
/** The English word under a finger (its range on the page), or null: between the lines, in a picture, in Cyrillic. */
export function wordAt(doc: Document, x: number, y: number): Range | null {
  const p = doc.caretPositionFromPoint?.(x, y);
  const r = p ? null : doc.caretRangeFromPoint?.(x, y);
  const node = p?.offsetNode ?? r?.startContainer;
  const at = p?.offset ?? r?.startOffset ?? 0;
  if (node?.nodeType !== Node.TEXT_NODE) return null;
  for (const m of (node.textContent ?? '').matchAll(WORD)) {
    if (m.index > at) break;
    if (m.index + m[0].length < at) continue;
    const w = doc.createRange();
    w.setStart(node, m.index);
    w.setEnd(node, m.index + m[0].length);
    // (The nearest letter is given even for a tap in the margin.)
    if ([...w.getClientRects()].some((b) => x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 6)) return w;
  }
  return null;
}

// A sentence's end: a stop (and what closes a speech), a space, then a capital. Not after «Mr.», «J.».
const END = /[.!?…]+[”’"')\]]*\s+(?=[“‘"'([—]*[\p{Lu}\d])/gu;
const SHORT = /(?:^|[\s(“‘"'—])(?:Mr|Mrs|Ms|Dr|St|No|Esq|Capt|Col|Gen|Prof|Rev|\p{Lu})\.$/u;
/** The sentence a passage of a book stands in: at most `most` letters, or none. */
export function sentenceOf(r: Range, most = 300): string | undefined {
  const start = r.startContainer;
  const block = (start.nodeType === Node.ELEMENT_NODE ? (start as Element) : start.parentElement)?.closest('p, li, blockquote, dd, td, h1, h2, h3, h4, h5, h6, div');
  if (!block) return undefined;
  const one = (t: string) => t.replace(/\s+/g, ' ');
  const before = r.cloneRange();
  before.setStart(block, 0);
  before.setEnd(start, r.startOffset);
  const all = one(block.textContent ?? '').trim();
  const own = one(r.toString()).trim();
  const at = own ? all.indexOf(own, Math.max(0, one(before.toString()).trimStart().length - 1)) : -1;
  if (at < 0) return undefined;
  let from = 0;
  let to = all.length;
  for (const m of all.matchAll(END)) {
    if (SHORT.test(all.slice(0, m.index + 1))) continue;
    const end = m.index + m[0].length;
    if (end <= at) from = end;
    else if (m.index >= at + own.length - 1) {
      to = end;
      break;
    }
  }
  const out = all.slice(from, to).trim();
  return out.length > own.length && out.length <= most ? out : undefined;
}

export interface TappedWord {
  /** As a dictionary has it: a sentence's first word without its capital. */
  text: string;
  /** Its sentence: short enough for an example in the notes, and to translate whole. */
  around?: string;
  sentence?: string;
  /** Low on the screen: what is said of it goes above it. */
  low: boolean;
}
/** A tapped word with its sentence. */
export function tappedOf(r: Range, low: boolean): TappedWord {
  const word = r.toString().replace(/’/g, "'");
  const sentence = sentenceOf(r, 500);
  const first = !!sentence && sentence.replace(/^[^\p{L}]+/u, '').startsWith(r.toString());
  const plain = first && /^\p{Lu}[^\p{Lu}]+$/u.test(word) && !/^I\b/.test(word);
  return {text: plain ? word[0].toLowerCase() + word.slice(1) : word, sentence, around: sentence && sentence.length <= 300 ? sentence : undefined, low};
}

// The words put into the notes since the site was opened, by reader: not twice.
const here = new Set<string>();
/** An English word from a book put into the reader's own note «Номоос» (`on`: a student, on the internet). */
export function useKeepWord(uid: string, on: boolean) {
  const sets = useMySets(on ? uid : null);
  const [now, setNow] = useState<{en: string; how: 'saving' | 'failed'} | null>(null);
  const keep = async (en: string, mn: string, ex?: string) => {
    if (!mn || !sets || here.has(`${uid} ${en}`)) return;
    setNow({en, how: 'saving'});
    try {
      const o = {mine: true as const, uid};
      const sid = sets.find((x) => x.title === FROM_BOOKS && !x.archived)?.id ?? addSet(o, FROM_BOOKS).id;
      await addWords(o, sid, [{en, mn, ...(ex ? {ex} : {})}]);
      here.add(`${uid} ${en}`);
      setNow(null);
    } catch {
      setNow({en, how: 'failed'});
    }
  };
  return {ready: on && !!sets, keep, how: (en: string): '' | 'saving' | 'failed' | 'done' => (here.has(`${uid} ${en}`) ? 'done' : now?.en === en ? now.how : '')};
}

const TIP = 'batnab.books.wordTip';
/** Whether to say that a word can be tapped: in the first three English books opened here, until it is done or put away. */
export function wordTip(): boolean {
  try {
    const n = Number(localStorage.getItem(TIP)) || 0;
    if (n < 3) localStorage.setItem(TIP, String(n + 1));
    return n < 3;
  } catch {
    return false;
  }
}
export function wordTold() {
  try {
    localStorage.setItem(TIP, '3');
  } catch {
    // storage blocked: said again next time
  }
}
