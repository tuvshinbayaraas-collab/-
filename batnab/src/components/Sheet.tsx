import {X} from 'lucide-react';
import {useEffect, useId, useState, type ReactNode} from 'react';
import {useBackdrop} from '../lib/backdrop';
import {useSheetMotion} from '../lib/sheetMotion';

/**
 * A panel over the page: slides up from the bottom on a phone (and can be pulled back down by its top), grows a little
 * out of the middle on a wider screen. Escape, ✕ or the backdrop closes it, with the way out animated (lib/sheetMotion).
 * `ask`: asked before it closes (something written in it would be lost); false keeps it open. `stay`: a long one, whose
 * `sheet-top` and `sheet-foot` stay in sight while the rest goes by (index.css; not with very big text or a low screen).
 */
export default function Sheet({title, sub, onClose, children, wide, ask, stay}: {title: string; sub?: string; onClose: () => void; children: ReactNode; wide?: boolean; ask?: () => boolean; stay?: boolean}) {
  const id = useId();
  const {panel, backdrop: shade, close, grab} = useSheetMotion(onClose, ask);
  const backdrop = useBackdrop(close);
  // Closed, the focus goes back to what opened it (read before anything in the panel takes it), not to the page's top.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(
    () => () => {
      if (document.activeElement === document.body && opener?.isConnected) opener.focus({preventScroll: true});
    },
    [opener],
  );
  useEffect(() => {
    // Not when something in the panel took the Escape for itself.
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && close();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]);
  return (
    // (m-0: a column's `space-y-*` around it would leave a strip of the page uncovered.)
    <div className="fixed inset-0 z-50 m-0 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div ref={shade} className="backdrop-in absolute inset-0 bg-black/70" {...backdrop} />
      <div
        ref={panel}
        onClick={(e) => e.stopPropagation()}
        className={`sheet-in relative max-h-[90dvh] w-full ${wide ? 'max-w-4xl' : 'max-w-md'} overflow-y-auto rounded-t-3xl bg-neutral-900 px-sheet pb-[max(1.25rem,env(safe-area-inset-bottom))] text-left sm:rounded-3xl`}
      >
        <div {...grab} className="-mx-sheet touch-none px-sheet pt-3 sm:touch-auto sm:pt-5" data-sheet-grab>
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-700 sm:hidden" />
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 id={id} className="text-lg font-semibold">
                {title}
              </h2>
              {sub && <p className="mt-0.5 text-sm text-neutral-400">{sub}</p>}
            </div>
            <button onClick={close} aria-label="Хаах" className="hit rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className={stay ? 'sheet-stay mt-4' : 'mt-4'}>{children}</div>
      </div>
    </div>
  );
}
