// Where a teacher's account is signed in. Each sign-in leaves a line that no one can change or take back, not even the
// account itself (the rules), so someone else in it shows: on the teacher's pages (pages/admin/SignIns), and on their
// phones, sent at once (scripts/push.mjs), as is a changed password.
//   signIns/{uid}/{when it signed in, by its token, in seconds} = {at: when it left the line, d: 'Windows · Chrome',
//                                                                  k: the device's own key (lib/push)}
// The account's own to read. Which devices are the teacher's is kept on each device (`batnab.known`): whoever else is in
// the account can't answer for them.
import {ref, serverTimestamp, set} from 'firebase/database';
import {useMemo, useState} from 'react';
import {auth, db} from './firebase';
import {useLive} from './live';
import {device} from './push';
import {kickPush} from './pushKick';
import {signedInAt, useSession} from './session';

export interface SignIn {
  /** When it signed in (ms). */
  t: number;
  /** The device: 'Windows · Chrome'. */
  d: string;
  k: string;
}

const LEFT = 'batnab.signin';
const KNOWN = 'batnab.known';
const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
const keep = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // (Storage off: written again, or asked again, on the next visit.)
  }
};

/** 'Redmi Note 12 · Chrome' where the browser says the phone's model, else 'Android · Chrome'. */
export async function deviceName() {
  const ua = navigator.userAgent;
  type Hints = {model?: string};
  const hints = (navigator as {userAgentData?: {getHighEntropyValues?: (what: string[]) => Promise<Hints>}}).userAgentData;
  const model = await hints?.getHighEntropyValues?.(['model']).then(
    (h) => h.model?.trim(),
    () => '',
  );
  const system = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    ? 'iPad'
    : /iPhone/.test(ua)
      ? 'iPhone'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /CrOS/.test(ua)
            ? 'Chromebook'
            : /Macintosh/.test(ua)
              ? 'Mac'
              : 'Linux';
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? 'Edge'
    : /OPR\/|OPX\//.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari/.test(ua)
              ? 'Safari'
              : 'Хөтөч';
  return `${(model || system).slice(0, 40)} · ${browser}`;
}

/** This sign-in's line, left once (WorkSync, on a teacher's device). */
export async function leaveSignIn() {
  const user = auth.currentUser;
  if (!user) return;
  const at = (await signedInAt(user)) / 1000;
  const mark = `${user.uid}/${at}`;
  if (read(LEFT) === mark) return;
  try {
    await set(ref(db, `signIns/${mark}`), {at: serverTimestamp(), d: await deviceName(), k: device()});
    // The teacher's phones hear of it now.
    kickPush();
  } catch (e) {
    // (Refused: it is there already, left by another tab.)
    if (!/permission/i.test((e as Error).message)) return;
  }
  keep(LEFT, mark);
}

/** The teacher's password was changed here (components/PasswordSheet): their phones hear of it, and this is a new sign-in. */
export async function passwordChanged() {
  await leaveSignIn();
  kickPush();
}

const parse = (v: unknown): SignIn[] =>
  Object.entries((v ?? {}) as Record<string, {d?: unknown; k?: unknown} | null>)
    .filter(([t, s]) => Number(t) > 0 && typeof s?.d === 'string' && typeof s.k === 'string')
    .map(([t, s]) => ({t: Number(t) * 1000, d: s!.d as string, k: s!.k as string}))
    .sort((a, b) => b.t - a.t);

/** The account's sign-ins, the newest first (null while loading). */
export function useSignInList() {
  const {user, admin} = useSession();
  return useLive(user && admin ? `signIns/${user.uid}` : null, parse);
}

/** The newest sign-in, since the password was last changed, on a device this one doesn't know; and `mine` to say it is the teacher's. */
export function useStranger() {
  const {profile} = useSession();
  const list = useSignInList();
  const [known, setKnown] = useState(() => read(KNOWN).split(',').filter(Boolean));
  const stranger = useMemo(() => {
    const here = device();
    return list?.find((s) => s.k !== here && !known.includes(s.k) && s.t >= (profile?.out ?? 0));
  }, [list, known, profile?.out]);
  const mine = (s: SignIn) => {
    const next = [...known, s.k].slice(-30);
    keep(KNOWN, next.join(','));
    setKnown(next);
  };
  return {stranger, mine};
}
