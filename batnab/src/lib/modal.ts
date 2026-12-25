import {useEffect, useRef, useState, type RefObject} from 'react';

/** Something over the whole screen: the page behind stays where it is, the keys stay in here, Escape leaves (and what was in focus is again). */
export function useModal(box: RefObject<HTMLElement | null>, onEscape: () => void) {
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const leave = useRef(onEscape);
  leave.current = onEscape;
  useEffect(() => {
    const el = box.current!;
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    el.focus({preventScroll: true});
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return leave.current();
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
      const at = all.indexOf(document.activeElement as HTMLElement);
      if (!all.length || (e.shiftKey ? at > 0 : at >= 0 && at < all.length - 1)) return;
      e.preventDefault();
      all[e.shiftKey ? all.length - 1 : 0].focus();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.documentElement.style.overflow = was;
      if (opener?.isConnected) opener.focus({preventScroll: true});
    };
  }, [box, opener]);
}
