// The season's opening (components/Opening): whether it was seen on this device, by account, and whether it is up now or
// still to come (a new medal waits for it, components/NewMedal).
import {useSyncExternalStore} from 'react';
import {phase, season} from './ayan';

const key = (uid: string) => `batnab.opening.${season.id}.${uid}`;
let up = false;
const heard = new Set<() => void>();
const tell = () => heard.forEach((f) => f());

/** It has begun, and this student has not seen it here. */
export function openingDue(uid: string) {
  if (phase() !== 'on') return false;
  try {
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
export function setOpeningUp(on: boolean) {
  up = on;
  tell();
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
/** Up, or still to come. */
export const useOpeningAhead = (uid: string) => useSyncExternalStore(listen, () => up || openingDue(uid));
