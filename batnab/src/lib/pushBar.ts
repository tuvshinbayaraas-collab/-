// The «Мэдэгдэл унтраатай» line at the top of the site (components/PushAsk): hidden on this device by the teacher's X
// or from «Тохиргоо» (notifications are turned on per device, so this is kept per device too).
import {useSyncExternalStore} from 'react';

const KEY = 'batnab.push.hide';
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
let hidden = read();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  // Another tab of the site changed it.
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    hidden = read();
    l();
  };
  addEventListener('storage', other);
  return () => {
    listeners.delete(l);
    removeEventListener('storage', other);
  };
};

export const usePushBarHidden = () => useSyncExternalStore(subscribe, () => hidden);

export function hidePushBar(on: boolean) {
  hidden = on;
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // private window: for this visit
  }
  listeners.forEach((l) => l());
}
