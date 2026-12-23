import {useLayoutEffect, useRef, type ReactNode} from 'react';
import {useKatex} from './katexLoad';

/**
 * Text that keeps to its box. The box's size is set from outside (a fixed height, or a share of one); a problem too long
 * for it gets smaller (down to `min` of its size) instead of growing the box, so the buttons under it never move.
 * `nowrap`: kept on one line. Measured before paint on every render, and again when the box changes size or a font loads.
 */
export default function Fit({children, className = '', nowrap = false, min = 0.5, ...rest}: {children: ReactNode; className?: string; nowrap?: boolean; min?: number} & Record<`data-${string}`, string | boolean>) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const fit = useRef(() => {});
  fit.current = () => {
    const b = box.current;
    const t = inner.current;
    if (!b || !t) return;
    let s = 1;
    t.style.fontSize = '';
    const over = () => t.scrollWidth > t.clientWidth + 1 || t.offsetHeight > b.clientHeight + 1;
    while (s > min && over()) {
      s = Math.max(min, Math.round((s - 0.06) * 100) / 100);
      t.style.fontSize = `${s}em`;
    }
  };
  // Redrawn, and so measured again, when KaTeX arrives and the formulas inside take their size.
  useKatex();
  useLayoutEffect(() => fit.current());
  useLayoutEffect(() => {
    const again = () => fit.current();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    if (box.current) ro?.observe(box.current);
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    fonts?.ready.then(again, () => {});
    fonts?.addEventListener?.('loadingdone', again);
    return () => {
      ro?.disconnect();
      fonts?.removeEventListener?.('loadingdone', again);
    };
  }, []);
  return (
    <div ref={box} className={`flex min-h-0 flex-col justify-center overflow-hidden ${className}`} {...rest}>
      <div ref={inner} className={nowrap ? 'overflow-hidden whitespace-nowrap' : 'overflow-hidden break-words'}>
        {children}
      </div>
    </div>
  );
}
