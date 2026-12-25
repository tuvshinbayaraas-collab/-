// The welcome guide: a student and the teacher get it once on a device, the first time they open the site; after that, and
// for guests (their front page says the same), only when asked for: «?», the menu's «Заавар», the settings.
import {useSyncExternalStore} from 'react';

export type GuideRole = 'guest' | 'student' | 'teacher';

const hiddenKey = (role: GuideRole) => `batnab.guide.hidden.${role}`;
/** Closed in this visit: with the storage blocked, at least not again now. */
const closed = new Set<GuideRole>();

export function guideHidden(role: GuideRole) {
  if (closed.has(role)) return true;
  try {
    return localStorage.getItem(hiddenKey(role)) === '1';
  } catch {
    return false;
  }
}

let open = false;
const listeners = new Set<() => void>();
const setOpen = (v: boolean) => {
  open = v;
  listeners.forEach((l) => l());
};

export function closeGuide(role: GuideRole) {
  closed.add(role);
  try {
    localStorage.setItem(hiddenKey(role), '1');
  } catch {
    // private mode or blocked storage: it shows again next time
  }
  setOpen(false);
}

export const openGuide = () => setOpen(true);

export const useGuideOpen = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
  );
