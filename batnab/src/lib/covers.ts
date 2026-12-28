// The class's book covers (lib/books), each fetched once and only when its card comes near the screen: the list itself
// (`bookIndex`) has no pictures in it. Kept on this device in a store of its own (IndexedDB «batnab-covers»: bid → data URL),
// so an open tab with the books' store never holds it up. A cover made again (scripts/books.mjs, `recover`) gets a new
// name here (REDONE), so the phones that have the old one fetch it once more.
import {get, ref} from 'firebase/database';
import {useEffect, useState, type RefObject} from 'react';
import {db} from './firebase';
import {kv} from './kv';

const box = kv<string>('covers');
const REDONE: Record<string, string> = {'jungle-book': 'jungle-book~2'};
const keyOf = (bid: string) => REDONE[bid] ?? bid;
const known = new Map<string, string>();
const asked = new Map<string, Promise<string | null>>();
/** A book's cover (a data URL): from the page, this device, or the database, in that order. */
export function coverOf(bid: string): Promise<string | null> {
  if (known.has(bid)) return Promise.resolve(known.get(bid)!);
  let p = asked.get(bid);
  if (!p) {
    p = (async () => {
      let v: unknown = await box.get(keyOf(bid)).catch(() => null);
      if (typeof v !== 'string') {
        v = (await get(ref(db, `books/${bid}/cover`))).val();
        if (typeof v === 'string') void box.put(keyOf(bid), v).catch(() => {});
      }
      if (typeof v !== 'string') return null;
      known.set(bid, v);
      return v;
    })().finally(() => asked.delete(bid));
    asked.set(bid, p);
  }
  return p;
}
/** The covers of books no longer in the class let go of. */
export async function keepCovers(bids: Set<string>) {
  const keys = new Set([...bids].map(keyOf));
  for (const k of await box.keys()) if (!keys.has(k)) await box.drop(k);
}

/** Calls `f` once `el` is within `margin` px of the screen (at once where that can't be told). */
export function whenNear(el: Element, margin: number, f: () => void) {
  if (typeof IntersectionObserver === 'undefined') {
    f();
    return () => {};
  }
  const io = new IntersectionObserver(
    (seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      io.disconnect();
      f();
    },
    {rootMargin: `${margin}px 0px`},
  );
  io.observe(el);
  return () => io.disconnect();
}
/** A card's cover: the one already there, or fetched when the card (`at`) comes near. */
export function useCover(b: {id: string; cover?: string; pic?: boolean}, at: RefObject<Element | null>, had?: string): string | undefined {
  const there = b.cover ?? (REDONE[b.id] ? undefined : had) ?? known.get(b.id);
  const [got, setGot] = useState<string | null>(null);
  useEffect(() => {
    if (there || !b.pic || !at.current) return;
    let on = true;
    const stop = whenNear(at.current, 300, () => void coverOf(b.id).then((v) => on && setGot(v), () => {}));
    return () => {
      on = false;
      stop();
    };
  }, [there, b.id, b.pic, at]);
  return there ?? got ?? undefined;
}
