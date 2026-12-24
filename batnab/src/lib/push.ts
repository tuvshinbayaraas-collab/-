// Notifications on the phone itself, while the site is closed («push»): each device that turns them on keeps its
// address with the account, and the runner (scripts/push.mjs, in the agent's GitHub run) sends what is new to it.
//   pushTokens/{uid}/{device} = {t: Firebase Cloud Messaging token, at}   the account's own (written and read by it; the
//                               runner reads them all), one per device; taken off when signing out on that device
// An iPhone gets them only from the site added to the home screen (iOS 16.4 and later).
import {ref, remove, serverTimestamp, set} from 'firebase/database';
import {useEffect} from 'react';
import {app, auth, db, emulators} from './firebase';
import {platform, runningAsApp} from './install';

const DEVICE = 'batnab.push.device';
const SAVED = 'batnab.push.saved';

const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      // private window: asked again next visit
    }
  },
};

/** This device's key under the account (made once; lib/signins too). */
export function device() {
  let d = store.get(DEVICE);
  if (!d || !/^[a-z0-9]{8,24}$/.test(d)) {
    d = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join('');
    store.set(DEVICE, d);
  }
  return d;
}

/** Whether this device can get them: 'yes'; 'home' (an iPhone, from the home-screen icon only); 'no'. */
export function pushSupport(): 'yes' | 'home' | 'no' {
  if (typeof Notification !== 'function' || !('serviceWorker' in navigator)) return platform() === 'ios' && !runningAsApp() ? 'home' : 'no';
  if (!('PushManager' in window)) return platform() === 'ios' && !runningAsApp() ? 'home' : 'no';
  return 'yes';
}

/** The device's address from Firebase Cloud Messaging (through the site's own service worker), kept with the account. */
async function register(uid: string) {
  if (emulators || !import.meta.env.PROD) return false;
  const {getMessaging, getToken, isSupported} = await import('firebase/messaging');
  if (!(await isSupported())) return false;
  const reg = await navigator.serviceWorker.ready;
  const t = await getToken(getMessaging(app), {serviceWorkerRegistration: reg});
  if (!t) return false;
  const d = device();
  // Written again when it changes, for another account, or once a week (so the runner knows it is still in use).
  const was = store.get(SAVED)?.split('|') ?? [];
  if (was[0] !== uid || was[1] !== t || !(Date.now() - Number(was[2]) < 7 * 86_400_000)) {
    await set(ref(db, `pushTokens/${uid}/${d}`), {t, at: serverTimestamp()});
    store.set(SAVED, `${uid}|${t}|${Date.now()}`);
  }
  return true;
}

/** Turns them on for the signed-in account on this device (asks the device's permission). The address is saved after,
 * in the background (failing that, again on the next visit: usePushSync). */
export async function turnOnPush() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Нэвтэрнэ үү');
  const p = await Notification.requestPermission();
  if (p === 'granted') register(uid).catch(() => {});
  return p;
}

/** Signing out: this device stops getting the account's (best effort, before the sign-out). */
export async function forgetPushDevice() {
  const uid = auth.currentUser?.uid;
  const d = store.get(DEVICE);
  if (!uid || !d || !store.get(SAVED)) return;
  store.set(SAVED, null);
  await Promise.race([remove(ref(db, `pushTokens/${uid}/${d}`)).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
}

/** Kept as it is on each visit once allowed: the address can change, and another account may sign in here. */
export function usePushSync(uid: string | undefined) {
  useEffect(() => {
    if (!uid || pushSupport() !== 'yes' || Notification.permission !== 'granted') return;
    const t = setTimeout(() => register(uid).catch(() => {}), 4000);
    return () => clearTimeout(t);
  }, [uid]);
}
