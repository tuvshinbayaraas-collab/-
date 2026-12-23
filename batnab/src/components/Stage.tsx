// The big-screen show: parts one at a time over the whole screen, turned with the arrows or a clicker. For a room of parents:
// the introduction (pages/Intro) and the class as a whole (pages/admin/ClassScreen).
import {ArrowLeft, ArrowRight, Moon, Sun, X} from 'lucide-react';
import {useEffect, useRef, type ReactNode} from 'react';
import {applyTheme, lightSupported, useTheme} from '../lib/theme';

export const Heading = ({children}: {children: ReactNode}) => <h2 className="mb-6 text-balance text-[min(1.5rem,8vw)] font-bold tracking-tight sm:text-3xl lg:mb-8 lg:text-4xl">{children}</h2>;

export interface Part {
  name: string;
  body: ReactNode;
  /** It has a heading of its own. */
  bare?: boolean;
}

/** The parts one at a time over the whole screen, everything as large as the screen lets it. `foot` stays in the corner. */
export function Stage({label, parts, at, onAt, foot}: {label: string; parts: Part[]; at: number; onAt: (i: number | null) => void; foot?: ReactNode}) {
  const box = useRef<HTMLDivElement>(null);
  const last = parts.length - 1;
  const go = useRef<(d: number) => void>(() => {});
  go.current = (d) => onAt(Math.max(0, Math.min(last, at + d)));
  const close = useRef(() => {});
  close.current = () => onAt(null);
  // A projector in a bright room reads better in the light look: for the show only, the device's own look comes back after.
  const {light} = useTheme();
  useEffect(() => () => applyTheme(), []);

  useEffect(() => {
    const root = document.documentElement;
    const was = root.style.fontSize;
    // Laid out for 1240 × 700, then grown to the screen (every size is in rem); a little smaller on a low laptop window.
    const fit = () => (root.style.fontSize = `${Math.max(innerWidth >= 1000 && innerHeight < 700 ? 85 : 100, Math.min(260, Math.min(innerWidth / 1240, innerHeight / 700) * 100))}%`);
    fit();
    addEventListener('resize', fit);
    void root.requestFullscreen?.()?.catch(() => {});
    let full = false;
    const changed = () => {
      if (document.fullscreenElement) full = true;
      else if (full) close.current();
    };
    document.addEventListener('fullscreenchange', changed);
    // The arrows, the space bar, and a clicker (which sends Page Up and Page Down).
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      else if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !(e.target as HTMLElement).closest?.('button'))) go.current(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) go.current(-1);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    box.current?.focus();
    return () => {
      removeEventListener('resize', fit);
      removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', changed);
      root.style.fontSize = was;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  const round = 'flex h-11 w-11 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-800 hover:text-neutral-50 aria-disabled:opacity-30';
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[70] overflow-y-auto bg-page outline-none" data-stage>
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center px-6 pb-16 pt-8">
        <section key={at} className="animate-[fade-in_.35s_var(--ease-out)]">
          {!parts[at].bare && <Heading>{parts[at].name}</Heading>}
          {parts[at].body}
        </section>
      </div>
      {foot && <p className="fixed bottom-5 left-6 flex max-w-[60%] flex-wrap items-center text-sm text-neutral-400">{foot}</p>}
      <div className="fixed bottom-3 right-4 flex items-center gap-1">
        {lightSupported && (
          <button type="button" onClick={() => applyTheme(light ? 'dark' : 'light')} aria-label={light ? 'Бараан дэвсгэр' : 'Цайвар дэвсгэр'} title={light ? 'Бараан дэвсгэр' : 'Цайвар дэвсгэр'} className={round} data-stage-look>
            {light ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>
        )}
        <button type="button" onClick={() => go.current(-1)} aria-disabled={at === 0} aria-label="Өмнөх" className={round}>
          <ArrowLeft className="h-6 w-6" />
        </button>
        <span className="min-w-10 text-center text-sm tabular-nums text-neutral-400" aria-live="polite">
          {at + 1} / {last + 1}
        </span>
        <button type="button" onClick={() => go.current(1)} aria-disabled={at === last} aria-label="Дараах" className={round}>
          <ArrowRight className="h-6 w-6" />
        </button>
        <button type="button" onClick={() => close.current()} aria-label="Хаах" className={round}>
          <X className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
