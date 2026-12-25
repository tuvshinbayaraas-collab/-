import {useEffect} from 'react';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** (`data-near`: only as far as it takes to have all of it in sight.) */
const bring = (el: HTMLElement, smooth: boolean) => el.scrollIntoView({block: 'near' in el.dataset ? 'nearest' : 'start', behavior: smooth && !calm() ? 'smooth' : 'auto'});

/** Pressed on the page itself: down to one of its parts. */
export function goToPart(id: string) {
  const el = document.getElementById(id);
  if (el) bring(el, true);
}

/**
 * Come for a part of the page (`/ayan#town`): there as soon as it is on the page, and again while what is over it is still
 * coming in. A hand on the page ends it.
 */
export function useAnchor() {
  useEffect(() => {
    let stop = () => {};
    const go = () => {
      stop();
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      let [n, still, at] = [0, 0, NaN];
      const topOf = (el: HTMLElement) => Math.round(el.getBoundingClientRect().top + window.scrollY);
      const timer = setInterval(() => {
        const el = document.getElementById(id);
        if (el && topOf(el) !== at) {
          bring(el, false);
          at = topOf(el);
          still = 0;
        } else if (el) still++;
        if (++n > 60 || still > 10) stop();
      }, 100);
      const hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      stop = () => {
        clearInterval(timer);
        hands.forEach((e) => window.removeEventListener(e, stop));
      };
      hands.forEach((e) => window.addEventListener(e, stop, {passive: true}));
    };
    go();
    window.addEventListener('batnab:navigate', go);
    return () => {
      stop();
      window.removeEventListener('batnab:navigate', go);
    };
  }, []);
}
