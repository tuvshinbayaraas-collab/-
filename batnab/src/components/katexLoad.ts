// KaTeX is big, so it comes down only when a text with $math$ is shown (MathText), or ahead of it on the pages that
// surely show problems. Until then the page draws without waiting for it.
import {useSyncExternalStore} from 'react';

interface State {
  katex: (typeof import('./katexFull'))['default'] | null;
  /** Didn't come (no connection, or too slow): formulas show as their source meanwhile. */
  failed: boolean;
  /** On its way. */
  waiting: boolean;
}

let state: State = {katex: null, failed: false, waiting: false};
let pending: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = {...state, ...next};
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export const useKatex = () => useSyncExternalStore(subscribe, () => state);

/** Starts the download (one at a time; a failed one is tried again on the next call): whether KaTeX is here. */
export function loadKatex(): Promise<boolean> {
  if (state.katex) return Promise.resolve(true);
  if (pending) return pending;
  set({waiting: true});
  // A download that hangs: the source is shown, and the formulas still replace it if it arrives.
  const slow = setTimeout(() => set({failed: true, waiting: false}), 10_000);
  return (pending = import('./katexFull').then(
    (m) => {
      clearTimeout(slow);
      set({katex: m.default, failed: false, waiting: false});
      return true;
    },
    (e) => {
      clearTimeout(slow);
      // Not worth a reload (main.tsx), which would interrupt a test: the problem stays readable.
      if (e && typeof e === 'object') (e as {optional?: boolean}).optional = true;
      pending = null;
      set({failed: true, waiting: false});
      return false;
    },
  ));
}

window.addEventListener('online', () => {
  if (state.failed) void loadKatex();
});
