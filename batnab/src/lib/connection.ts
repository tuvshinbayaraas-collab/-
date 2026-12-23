// Whether the database is reachable right now (`.info/connected`), shared by everyone who asks. The device can be
// online while the database isn't (a network that blocks it, the server unreachable), and pages then wait on it.
import {goOffline, goOnline, onValue, ref} from 'firebase/database';
import {useEffect, useState, useSyncExternalStore} from 'react';
import {db} from './firebase';

let connected = false;
const listeners = new Set<() => void>();
onValue(ref(db, '.info/connected'), (s) => {
  connected = s.val() === true;
  listeners.forEach((l) => l());
});

// A tab left out of sight lets go of its database connection after a while and takes it again as soon as it's looked
// at (what was written meanwhile waits on the device and goes then). The free database plan takes 100 connections at
// once for the whole site: tabs and phones forgotten in the background would hold them from students who are working.
// Not during a test or the live contest: their pages tell the teacher, through the connection, when a student leaves.
const IDLE_MS = 5 * 60 * 1000;
const keepOn = () => /^\/(test|live)(\/|$)/.test(location.pathname);
let idle = 0;
let letGo = false;
let resting = false;

/** For a page that has all it needs (/eej, opened by a whole room of parents at once): its connection goes to someone who is working. */
export function rest() {
  resting = true;
  goOffline(db);
  return () => {
    resting = false;
    goOnline(db);
  };
}
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    clearTimeout(idle);
    if (document.visibilityState === 'hidden') {
      // (A test can make the wait short.)
      const wait = (window as {__batnabIdleMs?: number}).__batnabIdleMs ?? IDLE_MS;
      idle = window.setTimeout(() => {
        if (document.visibilityState !== 'hidden' || keepOn()) return;
        letGo = true;
        goOffline(db);
      }, wait);
    } else if (letGo) {
      letGo = false;
      if (!resting) goOnline(db);
    }
  });

export const useDbConnected = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => connected || resting,
  );

/** True once the database has been out of reach for `ms` (a short drop isn't worth a message). */
export function useDbLost(ms = 6000) {
  const up = useDbConnected();
  const [lost, setLost] = useState(false);
  useEffect(() => {
    setLost(false);
    if (up) return;
    const t = setTimeout(() => setLost(true), ms);
    return () => clearTimeout(t);
  }, [up, ms]);
  return lost;
}

const onLine = (l: () => void) => {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => {
    window.removeEventListener('online', l);
    window.removeEventListener('offline', l);
  };
};
/** No internet: the device says so, or the database has been out of reach for `ms`. */
export function useOffline(ms = 4000) {
  const lost = useDbLost(ms);
  const online = useSyncExternalStore(onLine, () => navigator.onLine);
  return !online || lost;
}
