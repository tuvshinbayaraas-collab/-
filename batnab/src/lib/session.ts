// Who is signed in: the Firebase user, their profile (users/{uid}, written by the teacher) and whether
// they are the teacher (admins/{uid}). Accounts are username + password; the teacher creates them.
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reload,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import {onValue, ref, set} from 'firebase/database';
import {useSyncExternalStore} from 'react';
import {auth, db} from './firebase';
import type {PrefKey} from './prefs';
import {forgetPushDevice} from './push';

export interface Profile {
  /** Login name, lower case. */
  username: string;
  /** Real name, set by the teacher. */
  name: string;
  /** Set by the student. */
  nickname?: string;
  /** Small JPEG data URL, set by the student. */
  photo?: string;
  /** The frame around the picture (lib/frames), picked by the student. */
  frame?: string;
  /** «Миний тухай»: a few words of their own on their public profile (lib/people). */
  about?: string;
  /** The banner across the top of their profile (lib/banners), picked by the student. */
  banner?: string;
  /** The colour of their name, a sign beside it and a title under it (lib/looks), picked by the student. */
  accent?: string;
  mood?: string;
  title?: string;
  /** The profile's colours and the effect over it (lib/themes), picked by the student. */
  theme?: string;
  effect?: string;
  /** What they chose to show on their card (lib/showcase): up to 4 medals and badges, the ЭЕШ score aimed for, a topic. */
  pins?: string;
  goal?: string;
  fav?: string;
  createdAt?: number;
  /** When the password was last changed (the sign-in that changed it, ms): every sign-in from before is over. */
  out?: number;
  disabled?: boolean;
  /** The class the teacher put the student in (classes/{id}). */
  class?: string;
  /** «Багшийн хариуцагч», set by the teacher: may ask their class a poll (lib/classPolls). */
  lead?: boolean;
  /** The student's own settings (see lib/prefs.ts), what they cleared from the bell's list (lib/notifications), and
   * when each special frame or banner opened to them (lib/cosmetics). */
  prefs?: Partial<Record<PrefKey, boolean>> & {notesCleared?: number; notesHidden?: Record<string, number>; unlocked?: Record<string, number>};
}

export interface Session {
  /** False until the sign-in state and the profile are known (from the database, or as this device kept them). */
  ready: boolean;
  /** The profile and the teacher's mark came from the database this time, not from what this device kept. */
  live: boolean;
  user: User | null;
  profile: Profile | null;
  admin: boolean;
}

let state: Session = {ready: false, live: false, user: null, profile: null, admin: false};
const listeners = new Set<() => void>();
const emit = (s: Session) => {
  state = s;
  remember(s);
  keep(s);
  listeners.forEach((l) => l());
};

// The profile and the teacher's mark as they last came, kept on this device: the next visit shows its pages at once
// with them (the database takes a few seconds to answer on a phone) and puts them right when they come. What may be
// done is still decided by the database's rules.
const KEEP = 'batnab.session';
function kept(uid: string): {profile: Profile; admin: boolean} | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP) ?? 'null');
    return k && k.uid === uid && k.profile && typeof k.profile === 'object' ? {profile: k.profile, admin: k.admin === true} : null;
  } catch {
    return null;
  }
}
function keep(s: Session) {
  if (!s.ready || (s.user && !s.live)) return;
  try {
    if (s.user && s.profile) localStorage.setItem(KEEP, JSON.stringify({uid: s.user.uid, profile: s.profile, admin: s.admin}));
    else localStorage.removeItem(KEEP);
  } catch {
    // (Storage off or full: the next visit waits for the database.)
  }
}

// Who was signed in on this device last time, so a page holds the room a student's bars and greeting take while the
// account is still loading (nothing jumps when it comes). Only for the look: what may be done is read from the session.
const WHO = 'batnab.who';
function lastWho(): string {
  try {
    return localStorage.getItem(WHO) ?? '';
  } catch {
    return '';
  }
}
function remember(s: Session) {
  if (!s.ready) return;
  const student = isStudent(s);
  const who = !s.user ? '' : s.admin ? (student ? 'teacher-student' : 'teacher') : student ? 'student' : '';
  try {
    if (who) localStorage.setItem(WHO, who);
    else localStorage.removeItem(WHO);
  } catch {
    // (Storage off: the bars just come with the account.)
  }
}

/** When this device signed in (ms, by Firebase's clock): the same for as long as the sign-in lasts. */
export const signedInAt = async (user: User) => Date.parse((await user.getIdTokenResult()).authTime);

// The password changed on another device: Firebase has ended this sign-in, but a page already open would only find out
// when its hour is up. So it is asked now, and its answer signs this page out, or leaves it in. (A moment later: it may
// be another tab here that changed it, and this one is about to share its new sign-in.)
let asked = 0;
async function stillIn(user: User, out: unknown) {
  if (typeof out !== 'number' || out === asked || (await signedInAt(user)) >= out) return;
  asked = out;
  setTimeout(() => auth.currentUser?.uid === user.uid && void reload(auth.currentUser).catch(() => {}), 3000);
}

let stop: (() => void)[] = [];
onAuthStateChanged(auth, (user) => {
  stop.forEach((f) => f());
  stop = [];
  if (!user) return emit({ready: true, live: false, user: null, profile: null, admin: false});
  const was = kept(user.uid);
  emit(was ? {ready: true, live: false, user, ...was} : {ready: false, live: false, user, profile: null, admin: false});
  let profile: Profile | null | undefined;
  let admin: boolean | undefined;
  const update = () => profile !== undefined && admin !== undefined && emit({ready: true, live: true, user, profile, admin});
  stop.push(
    onValue(
      ref(db, `users/${user.uid}`),
      (s) => ((profile = s.val()), update(), void stillIn(user, profile?.out).catch(() => {})),
      () => ((profile = null), update()),
    ),
    onValue(
      ref(db, `admins/${user.uid}`),
      (s) => ((admin = s.val() === true), update()),
      () => ((admin = false), update()),
    ),
  );
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useSession = () => useSyncExternalStore(subscribe, () => state);
/** The session as it is now, outside a component. */
export const currentSession = () => state;

/** A student who may take tests and save results. */
export const isStudent = (s: Session) => !!s.user && !!s.profile && !s.profile.disabled;

/** What the session is, or while the account loads, what it likely will be (this device's last one): only for the look. */
export function likely(s: Session): {user: boolean; student: boolean; admin: boolean} {
  if (s.ready) return {user: !!s.user, student: isStudent(s), admin: s.admin};
  const who = lastWho();
  return {user: !!s.user || !!who, student: who === 'student' || who === 'teacher-student', admin: who.startsWith('teacher')};
}

/** A student's page layout (their bars along the top and the foot): known, or likely while the account loads. */
export const looksStudent = (s: Session) => {
  const l = likely(s);
  return l.student && !l.admin;
};

// Firebase Auth needs an e-mail address; usernames map to addresses on the site's own domain (nothing is ever sent there).
export const emailFor = (username: string) => `${username.trim().toLowerCase()}@batnab.web.app`;
export const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

export function authError(e: unknown) {
  const code = (e as {code?: string}).code ?? '';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email', 'auth/invalid-login-credentials'].includes(code))
    return 'Нэвтрэх нэр эсвэл нууц үг буруу байна.';
  if (code === 'auth/too-many-requests') return 'Олон удаа буруу орууллаа. Хэдэн минут хүлээгээд дахин оролдоорой.';
  if (code === 'auth/network-request-failed') return 'Интернэтээ шалгаарай.';
  if (code === 'auth/weak-password') return 'Нууц үг хамгийн багадаа 6 тэмдэгт байна.';
  if (code === 'auth/email-already-in-use') return 'Энэ нэвтрэх нэр бүртгэлтэй байна.';
  if (code === 'auth/operation-not-allowed')
    return 'Нэвтрэх нэр, нууц үгээр нэвтрэх тохиргоо идэвхгүй байна (Firebase Console → Authentication → Sign-in method → Email/Password).';
  return (e as Error).message || String(e);
}

export async function logIn(username: string, password: string) {
  await signInWithEmailAndPassword(auth, emailFor(username), password);
}

// This device stops getting the account's notifications first (lib/push).
export const logOut = () => forgetPushDevice().then(() => signOut(auth));

/** The one signed in gives their password again (the sign-in is then a fresh one to the database's rules too). */
export async function provePassword(current: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Нэвтэрнэ үү');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  return user;
}

export async function changePassword(current: string, next: string) {
  const user = await provePassword(current);
  const at = await signedInAt(user);
  await updatePassword(user, next);
  // Every other device is out: the pages open there hear it from here (stillIn).
  if (at) set(ref(db, `users/${user.uid}/out`), at).catch(() => {});
}

/** What the student calls themselves, falling back to the real name. */
export const shownName = (p: Profile | null | undefined) => (p?.nickname?.trim() || p?.name || p?.username || 'Хэрэглэгч').slice(0, 60);
