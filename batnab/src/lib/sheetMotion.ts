// How a sheet (components/Sheet, the guide) leaves: it slides back down (on a wider screen it fades and shrinks a
// little) and the backdrop fades, then it closes. On a phone it can be pulled down by its top: it follows the finger,
// and a flick or a pull past a third of its height closes it; otherwise it springs back. Only transform and opacity
// move (index.css), so it stays smooth on a slow phone. Asked for less motion: it just closes.
import {useCallback, useEffect, useRef, type PointerEvent} from 'react';

const DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const matches = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
const still = () => matches('(prefers-reduced-motion: reduce)');
const phone = () => matches('(max-width: 39.99rem)');

interface Drag {
  id: number;
  y: number;
  dy: number;
  /** The last moments of the pull (time, y), for how fast it was let go. */
  marks: [number, number][];
}

/** `ask`: asked first; false keeps it open. */
export function useSheetMotion(onClose: () => void, ask?: () => boolean) {
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const drag = useRef<Drag | null>(null);
  const done = useRef(onClose);
  const may = useRef(ask);
  useEffect(() => {
    done.current = onClose;
    may.current = ask;
  }, [onClose, ask]);

  const close = useCallback(() => {
    if (closing.current) return;
    if (may.current && !may.current()) return false;
    const p = panel.current;
    const b = backdrop.current;
    if (!p || !b || still() || typeof p.animate !== 'function') return done.current();
    closing.current = true;
    const down = phone();
    const from = getComputedStyle(p).transform;
    const time = down ? 260 : 150;
    p.getAnimations().forEach((a) => a.cancel());
    const go = p.animate(
      down
        ? [{transform: from === 'none' ? 'translateY(0)' : from}, {transform: 'translateY(100%)'}]
        : [{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'scale(0.96)'}],
      {duration: time, easing: down ? DRAWER : OUT, fill: 'forwards'},
    );
    b.animate([{opacity: getComputedStyle(b).opacity}, {opacity: 0}], {duration: time, easing: OUT, fill: 'forwards'});
    let called = false;
    const end = () => {
      if (called) return;
      called = true;
      done.current();
    };
    go.finished.then(end, end);
    // In case the page is in the background and the animation never runs.
    setTimeout(end, time + 200);
  }, []);

  const grab = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const p = panel.current;
      if (!p || closing.current || !phone() || e.button !== 0 || drag.current) return;
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select, label')) return;
      p.getAnimations().forEach((a) => a.cancel());
      drag.current = {id: e.pointerId, y: e.clientY, dy: 0, marks: [[e.timeStamp, e.clientY]]};
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      const p = panel.current;
      if (!d || !p || e.pointerId !== d.id) return;
      const raw = e.clientY - d.y;
      // Up past where it sits: a little give, harder the further.
      d.dy = raw >= 0 ? raw : -Math.min(24, Math.sqrt(-raw) * 2);
      d.marks.push([e.timeStamp, e.clientY]);
      if (d.marks.length > 6) d.marks.shift();
      p.style.transform = `translateY(${d.dy}px)`;
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      const p = panel.current;
      drag.current = null;
      if (!d || !p || e.pointerId !== d.id) return;
      const [t0, y0] = d.marks[0];
      const speed = (e.clientY - y0) / Math.max(1, e.timeStamp - t0); // px per ms, the last moments
      if (d.dy > p.offsetHeight / 3 || (d.dy > 24 && speed > 0.3)) {
        if (close() !== false) return;
      }
      const at = d.dy;
      p.style.transform = '';
      if (at && typeof p.animate === 'function') p.animate([{transform: `translateY(${at}px)`}, {transform: 'translateY(0)'}], {duration: 300, easing: DRAWER});
    },
    onPointerCancel: () => {
      const p = panel.current;
      const d = drag.current;
      drag.current = null;
      if (!p || !d) return;
      p.style.transform = '';
      if (d.dy && typeof p.animate === 'function') p.animate([{transform: `translateY(${d.dy}px)`}, {transform: 'translateY(0)'}], {duration: 300, easing: DRAWER});
    },
  };

  return {panel, backdrop, close, grab};
}
