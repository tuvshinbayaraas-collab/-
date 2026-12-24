import {ChevronLeft, ChevronRight} from 'lucide-react';
import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {CARDS, season} from '../lib/ayan';
import {NUMBERS} from '../lib/numberArt';
import NumberCard from './NumberCard';
import Sheet from './Sheet';

/** The cards already looked at, a bit each, on this device. */
const key = (uid: string) => `batnab.ayan.cards.${season.id}.${uid}`;
const readLooked = (uid?: string) => {
  if (!uid) return -1;
  try {
    return Number(localStorage.getItem(key(uid))) || 0;
  } catch {
    return 0;
  }
};

/**
 * The season's number cards (lib/numberArt): `open` of them to look at (a dot on the ones not looked at yet; none without
 * a `uid`: the teacher's), the rest face down, the `next` to be opened a little brighter.
 */
export default function Numbers({uid, open, next}: {uid?: string; open: number; next?: boolean}) {
  const [at, setAt] = useState<number | null>(null);
  const [looked, setLooked] = useState(() => readLooked(uid));
  const show = (n: number) => {
    setAt(n);
    const now = looked | (1 << (n - 1));
    setLooked(now);
    if (!uid) return;
    try {
      localStorage.setItem(key(uid), String(now));
    } catch {
      // (A private window: the dots come back.)
    }
  };
  return (
    <>
      <ol className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-[6px]" data-numbers={open}>
        {NUMBERS.map((_, i) => {
          const n = i + 1;
          return (
            <li key={n}>
              {n <= open ? (
                <button type="button" onClick={() => show(n)} aria-label={`Тооны карт ${n}${looked & (1 << i) ? '' : ', шинэ'}`} className="press relative block w-full">
                  <NumberCard n={n} />
                  {!(looked & (1 << i)) && <span aria-hidden className="absolute -right-[4px] -top-[4px] h-[14px] w-[14px] rounded-full border-2 border-neutral-950 bg-amber-400" />}
                </button>
              ) : (
                <span role="img" aria-label={`${n}: нээгдээгүй`} className="block">
                  <NumberCard n={n} shut className={next && n === open + 1 ? 'bg-neutral-900 text-neutral-400 ring-1 ring-inset ring-neutral-600' : 'bg-neutral-900 text-neutral-600'} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {at !== null && <Viewer n={at} open={open} onGo={show} onClose={() => setAt(null)} />}
    </>
  );
}

/** One card, large, with what it is known for; the opened ones before and after it by the arrows or a swipe. */
function Viewer({n, open, onGo, onClose}: {n: number; open: number; onGo: (n: number) => void; onClose: () => void}) {
  const go = (way: number) => n + way >= 1 && n + way <= open && onGo(n + way);
  const turn = useRef(go);
  turn.current = go;
  useEffect(() => {
    const press = (e: KeyboardEvent) => (e.key === 'ArrowLeft' ? turn.current(-1) : e.key === 'ArrowRight' && turn.current(1));
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  const from = useRef<number | null>(null);
  const up = (e: PointerEvent) => {
    const d = from.current === null ? 0 : e.clientX - from.current;
    from.current = null;
    if (Math.abs(d) > 40) go(d > 0 ? -1 : 1);
  };
  const arrow = (way: number, say: string) => {
    const Icon = way < 0 ? ChevronLeft : ChevronRight;
    const none = n + way < 1 || n + way > open;
    return (
      <button type="button" onClick={() => go(way)} aria-label={say} className={`press flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-neutral-800 ${none ? 'invisible' : ''}`}>
        <Icon size={22} />
      </button>
    );
  };
  return (
    <Sheet title="Тооны карт" sub={`${n}/${CARDS}`} onClose={onClose}>
      <div className="flex items-center justify-center gap-[12px]" data-number-open={n}>
        {arrow(-1, 'Өмнөх карт')}
        <div className="min-w-0 max-w-[240px] flex-1 touch-pan-y select-none" onPointerDown={(e) => (from.current = e.clientX)} onPointerUp={up} onPointerCancel={() => (from.current = null)}>
          <NumberCard key={n} n={n} className="number-in" />
        </div>
        {arrow(1, 'Дараагийн карт')}
      </div>
      <p className="mx-auto mt-4 min-h-[4.5rem] max-w-prose text-center text-[0.9375rem] leading-relaxed [text-wrap:pretty]" aria-live="polite">
        {NUMBERS[n - 1].fact}
      </p>
    </Sheet>
  );
}

/** The cards a day's practice has just opened (components/Ayan AyanNote), each turned over beside its line. */
export function NewNumbers({of}: {of: number[]}) {
  return of.map((n) => (
    <div key={n} className="mt-4 flex items-center gap-4 text-left" data-number-new={n}>
      <NumberCard n={n} className="number-in w-20 shrink-0" />
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-neutral-300 [text-wrap:pretty]">
        <span className="block font-semibold text-neutral-50">Тооны карт {n}</span>
        {NUMBERS[n - 1].fact}
      </p>
    </div>
  ));
}
