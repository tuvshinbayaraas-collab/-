import {lazy, type ComponentType} from 'react';

/** The internet back, or on a line that is there but failed: a little later. */
const again = () => new Promise<void>((go) => (navigator.onLine ? setTimeout(go, 5000) : window.addEventListener('online', () => go(), {once: true})));

/**
 * A part the page can do without (the bell, a count, an ornament, a notice), fetched when it is first shown: when its file
 * can't be fetched the page stays as it is without it, and it is fetched once more when the internet is back.
 * (A plain `lazy` would throw, and what throws outside the page's own error note takes the whole site with it.)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const extra = <T extends ComponentType<any>>(load: () => Promise<{default: T}>) =>
  lazy<T>(() =>
    load()
      .catch(() => again().then(load))
      .catch(() => ({default: (() => null) as unknown as T})),
  );
