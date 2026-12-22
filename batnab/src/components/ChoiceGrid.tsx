import {Children, useLayoutEffect, useRef, type CSSProperties, type ReactNode} from 'react';

/**
 * A problem's choice buttons in equal columns, as many as fit the widest one, so a lone last choice keeps its column's
 * width. The widest is measured (a formula's font comes late, the text may be 200%); until then, one to a row. A column
 * is never wider than the card: a choice wider than that wraps, or scrolls inside its own button (`ChoiceText`).
 */
export default function ChoiceGrid({floor, label, className = '', children}: {floor: string; label?: string; className?: string; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid || typeof ResizeObserver === 'undefined') return;
    const buttons = [...grid.children] as HTMLElement[];
    const fit = () => {
      if (grid.checkVisibility?.({contentVisibilityAuto: true}) === false) return;
      for (const b of buttons) b.style.width = 'max-content';
      const widest = Math.max(0, ...buttons.map((b) => b.offsetWidth));
      for (const b of buttons) b.style.width = '';
      // 0: not laid out. (A card off screen is skipped by the first line, measured when it comes near.)
      if (widest) grid.style.setProperty('--cell', `${widest + 1}px`);
    };
    // Also called when first observed, before the first paint.
    const seen = new ResizeObserver(fit);
    for (const b of buttons) for (const part of b.children) seen.observe(part);
    document.fonts?.addEventListener('loadingdone', fit);
    return () => {
      seen.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    };
  }, [count]);
  return (
    <div
      ref={ref}
      role={label ? 'group' : undefined}
      aria-label={label}
      data-choices
      style={{'--floor': floor} as CSSProperties}
      className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(var(--floor),var(--cell,100%))),1fr))] [&>*]:min-h-11 [&>*]:min-w-0 ${className}`}
    >
      {children}
    </div>
  );
}

/** What a choice says, beside its letter: it stays inside the button. */
export function ChoiceText({children}: {children: ReactNode}) {
  // (The padding keeps a root sign's last pixels from making it scroll.)
  return <span className="-m-1 min-w-0 max-w-full overflow-x-auto overflow-y-hidden p-1 [overflow-wrap:anywhere]">{children}</span>;
}
