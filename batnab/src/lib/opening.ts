// The season's opening (components/Opening): by itself the first time a student comes in after the season has begun (once a
// device, by account), and again when asked for on the season's page. While it is up or still to come, what else would open
// over the page waits (components/NewMedal, PushAsk).
import {useSyncExternalStore} from 'react';
import {phase, season} from './ayan';
import {emulators} from './firebase';

const key = (uid: string) => `batnab.opening.${season.id}.${uid}`;
let up = false;
let asked = false;
let closed = 0;
const heard = new Set<() => void>();
const tell = () => heard.forEach((f) => f());
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};

/** The season has begun, and this student has not seen its opening here. */
export function openingDue(uid: string) {
  if (phase() !== 'on') return false;
  try {
    // (The checks, on the emulators, ask for it where they want it.)
    if (emulators && !localStorage.getItem('batnab.opening.try')) return false;
    return localStorage.getItem(key(uid)) === null;
  } catch {
    // (Nothing can be kept here: it would come every time.)
    return false;
  }
}
export function noteOpening(uid: string) {
  try {
    localStorage.setItem(key(uid), '1');
  } catch {
    // no storage
  }
  tell();
}
/** Asked for again. */
export function askOpening() {
  asked = true;
  tell();
}
export function setOpeningUp(on: boolean) {
  if (up && !on) closed = Date.now();
  if (!on) asked = false;
  up = on;
  tell();
}
export const useOpeningAsked = () => useSyncExternalStore(listen, () => asked);
/** Up, or still to come. */
export const useOpeningAhead = (uid: string | undefined) => useSyncExternalStore(listen, () => up || (!!uid && openingDue(uid)));
/** Just over: the season's page comes in part by part. */
export const useArrival = () => useSyncExternalStore(listen, () => closed > 0 && Date.now() - closed < 20_000);
