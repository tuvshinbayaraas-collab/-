import {Maximize, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {runningAsApp} from '../lib/install';

const OFF = 'batnab.fullscreen.off';

const isPhone = () =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820 && !runningAsApp() && window.top === window;
const off = () => {
  try {
    return sessionStorage.getItem(OFF) === '1';
  } catch {
    return false;
  }
};
const go = () => document.documentElement.requestFullscreen?.({navigationUI: 'hide'}).catch(() => {});

/**
 * A phone opens the site on the whole screen: the browser allows it only on a tap, so the first tap does it. Left (with
 * the back gesture, say), a small «Бүтэн дэлгэц» at the top brings it back; its × puts it away until the tab is closed.
 * An iPhone has no full screen for pages, and an installed app is already on the whole screen: nothing there.
 */
export default function PhoneFullscreen() {
  const [can] = useState(() => isPhone() && document.fullscreenEnabled === true);
  const [left, setLeft] = useState(false);
  const [hidden, setHidden] = useState(off);
  useEffect(() => {
    if (!can) return;
    let asked = false;
    const first = () => {
      if (asked || document.fullscreenElement) return;
      asked = true;
      window.removeEventListener('click', first, true);
      void go();
    };
    const change = () => setLeft(!document.fullscreenElement);
    window.addEventListener('click', first, true);
    document.addEventListener('fullscreenchange', change);
    return () => {
      window.removeEventListener('click', first, true);
      document.removeEventListener('fullscreenchange', change);
    };
  }, [can]);
  if (!can || !left || hidden) return null;
  return (
    <div className="fixed left-1/2 top-[max(0.4rem,env(safe-area-inset-top))] z-[70] flex -translate-x-1/2 items-center rounded-full border border-neutral-700 bg-neutral-900/95 text-xs text-neutral-200 shadow-lg" data-fullscreen-back>
      <button type="button" onClick={() => void go()} className="flex items-center gap-1.5 rounded-l-full py-1.5 pl-3 pr-2 hover:bg-neutral-800">
        <Maximize size={13} />
        Бүтэн дэлгэц
      </button>
      <button
        type="button"
        onClick={() => {
          setHidden(true);
          try {
            sessionStorage.setItem(OFF, '1');
          } catch {
            // no storage: it shows again after a reload
          }
        }}
        aria-label="Хаах"
        className="rounded-r-full py-1.5 pl-1 pr-2.5 text-neutral-400 hover:bg-neutral-800"
        data-fullscreen-off
      >
        <X size={13} />
      </button>
    </div>
  );
}
