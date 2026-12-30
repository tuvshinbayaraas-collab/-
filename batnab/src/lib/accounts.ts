// Account changes: the teacher creates, renames, blocks and deletes students; students set their nickname and photo.
import {deleteApp, initializeApp} from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {get, ref, serverTimestamp, set, update} from 'firebase/database';
import {auth, db, emulators, firebaseConfig} from './firebase';
import {emailFor, USERNAME_RE} from './session';
import {classPollPathsOf} from './classPolls';
import {boardPathsOf} from './englishBoard';
import {gamePathsOf} from './games';
import {duelPathsOf} from './duels';
import {pollPathsOf} from './polls';
import {leadPathsOf, outOfClass} from './lead';
import type {Look} from './looksets';
import {changed} from './students';

/**
 * Creates a student's sign-in account and profile (in `classId`, if given). The account is created in a second, throwaway Firebase app so
 * the teacher stays signed in.
 */
export async function createStudent(name: string, username: string, password: string, classId?: string) {
  name = name.trim().replace(/\s+/g, ' ');
  username = username.trim().toLowerCase();
  if (!name || name.length > 60) throw new Error('Нэр оруулна уу (60 хүртэл тэмдэгт).');
  if (!USERNAME_RE.test(username)) throw new Error('Нэвтрэх нэр 3–30 тэмдэгт: латин жижиг үсэг, тоо, _ . -');
  if (password.length < 6) throw new Error('Нууц үг 6 тэмдэгтээс багагүй байна.');

  const app = initializeApp(firebaseConfig, `creator-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  try {
    const a = initializeAuth(app, {persistence: inMemoryPersistence});
    if (emulators) connectAuthEmulator(a, 'http://127.0.0.1:9099', {disableWarnings: true});
    let uid: string;
    try {
      uid = (await createUserWithEmailAndPassword(a, emailFor(username), password)).user.uid;
    } catch (e) {
      if ((e as {code?: string}).code !== 'auth/email-already-in-use') throw e;
      // An account whose profile was never written (or was deleted) can be taken back with its password.
      try {
        uid = (await signInWithEmailAndPassword(a, emailFor(username), password)).user.uid;
      } catch {
        throw e;
      }
      if ((await get(ref(db, `users/${uid}/username`))).exists()) throw e;
    }
    await signOut(a);
    await update(ref(db), {...changed([uid], 'u'), [`users/${uid}`]: {username, name, createdAt: serverTimestamp(), ...(classId ? {class: classId} : {})}});
    return uid;
  } finally {
    await deleteApp(app).catch(() => {});
  }
}

/** A part of a student's record changed by the teacher (with the student's new mark, lib/students). */
const put = (uid: string, key: string, v: unknown) => update(ref(db), {...changed([uid], 'u'), [`users/${uid}/${key}`]: v});
export const renameStudent = (uid: string, name: string) => put(uid, 'name', name.trim().replace(/\s+/g, ' ').slice(0, 60));
export const setBlocked = (uid: string, blocked: boolean) => put(uid, 'disabled', blocked || null);
/** «Ангийн дарга» on or off; taken off, the class leader's frame and banner (lib/frames, lib/banners) go with it. */
export async function setLead(uid: string, lead: boolean) {
  if (lead) return put(uid, 'lead', true);
  const [frame, banner] = await Promise.all(['frame', 'banner'].map(async (k) => (await get(ref(db, `users/${uid}/${k}`)).catch(() => null))?.val()));
  return update(ref(db), {
    ...changed([uid], 'u'),
    [`users/${uid}/lead`]: null,
    // (So that being made a leader again says «… нээгдлээ» again.)
    [`users/${uid}/prefs/unlocked/lead`]: null,
    ...(frame === 'lead' ? {[`users/${uid}/frame`]: null, [`pub/${uid}/frame`]: null, [`people/${uid}/frame`]: null} : {}),
    ...(banner === 'lead' ? {[`users/${uid}/banner`]: null, [`people/${uid}/banner`]: null} : {}),
  });
}
/** Removes the profile and all results. The sign-in account stays but can't do anything without a profile. */
/**
 * The account's record, results, questions, topic answers (with the teacher's marks and their photos, and the times
 * done again), the time counted, their «Ойлголоо» marks, their poll answers, their places on the games' boards and
 * the English season's, and their duels.
 */
export async function deleteStudent(uid: string) {
  const read = async (path: string) => (await get(ref(db, path)).catch(() => null))?.val() ?? null;
  const cls = (await read(`users/${uid}/class`)) as string | null;
  const [pollsNow, classPolls, classVotes, notes, queue, mine, work] = await Promise.all([read('polls'), read('classPolls'), read('classPollVotes'), read('classNotes'), read('helpQueue'), read(`questions/${uid}`), outOfClass(uid, cls)]);
  const duelIds = (await read(`duelsOf/${uid}`)) as Record<string, unknown> | null;
  const duels = Object.fromEntries(await Promise.all(Object.keys(duelIds ?? {}).map(async (did) => [did, (await read(`duels/${did}`)) as {a?: string; b?: string} | null] as const)));
  const polls = Object.keys((pollsNow ?? {}) as Record<string, unknown>);
  return update(ref(db), {
    [`users/${uid}`]: null,
    [`fresh/${uid}`]: null,
    [`passwordResets/${uid}`]: null,
    [`results/${uid}`]: null,
    [`questions/${uid}`]: null,
    [`topicProgress/${uid}`]: null,
    [`topicMarks/${uid}`]: null,
    [`topicWork/${uid}`]: null,
    [`topicRounds/${uid}`]: null,
    [`timeOn/${uid}`]: null,
    [`learnDone/${uid}`]: null,
    [`bookReads/${uid}`]: null,
    [`bookStars/${uid}`]: null,
    [`reading/${uid}`]: null,
    // Their poll answers, ideas and picks.
    ...pollPathsOf(uid, polls),
    // Their class polls (with those polls' votes) and their votes on classmates'.
    ...classPollPathsOf(uid, classPolls, classVotes),
    // How far they were with their class's assignments, the reminders to them, their place on its list; their reports;
    // as a class leader, their notes and explanations; their questions' copies for the leaders.
    ...work,
    ...leadPathsOf(uid, notes, queue, mine),
    ...gamePathsOf(uid),
    // Their duels (the classmate's line for each too).
    ...duelPathsOf(uid, duelIds, duels),
    ...boardPathsOf(uid),
  });
}
export const deleteResult = (uid: string, test: string, id: string) => set(ref(db, `results/${uid}/${test}/${id}`), null);
/** The teacher takes a student's photo down (from the leaderboard podium too; their frame stays). */
export const removePhoto = (uid: string) => update(ref(db), {...changed([uid], 'u'), [`users/${uid}/photo`]: null, [`pub/${uid}/photo`]: null});

function me() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Нэвтэрнэ үү');
  return uid;
}
export const saveNickname = (nickname: string) => set(ref(db, `users/${me()}/nickname`), nickname.trim().replace(/\s+/g, ' ').slice(0, 30) || null);
export const savePhoto = (photo: string | null) => set(ref(db, `users/${me()}/photo`), photo);
/** The frame around the picture (lib/frames), or none. */
export const saveFrame = (frame: string | null) => set(ref(db, `users/${me()}/frame`), frame);
/** The colour of the name, the sign beside it and the title under it (lib/looks); null takes one off. */
export const saveLooks = (l: {accent: string | null; mood: string | null; title: string | null}) =>
  update(ref(db), {[`users/${me()}/accent`]: l.accent, [`users/${me()}/mood`]: l.mood, [`users/${me()}/title`]: l.title});
/** The profile's colours and the effect over it (lib/themes); null takes one off. */
export const saveStyle = (st: {theme: string | null; effect: string | null}) => update(ref(db), {[`users/${me()}/theme`]: st.theme, [`users/${me()}/effect`]: st.effect});
/** A ready look (lib/looksets): frame, banner, colours, effect and the name's colour at once; null takes one off. */
export const saveSet = (l: Look) => update(ref(db), Object.fromEntries(Object.entries(l).map(([k, v]) => [`users/${me()}/${k}`, v])));
/** Some of the looks, and the picture, at once (components/WearButton); null takes one off. */
export const saveSome = (l: Partial<Record<keyof Look | 'mood' | 'title' | 'photo', string | null>>) => update(ref(db), Object.fromEntries(Object.entries(l).map(([k, v]) => [`users/${me()}/${k}`, v])));
/** What the card shows of the student's choosing (lib/showcase): «Showcase», «Зорилго», «Дуртай сэдэв»; null takes it off. */
export const saveShown = (key: 'pins' | 'goal' | 'fav', value: string | null) => set(ref(db, `users/${me()}/${key}`), value);
/** The banner across the top of the profile (lib/banners), or none. */
export const saveBanner = (banner: string | null) => set(ref(db, `users/${me()}/banner`), banner);

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'y', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
};

const digits = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b % 10).join('');

/** A login name from the student's given name (the last word): "Батын Болд" → "bold27". */
export function suggestUsername(name: string) {
  const word = name.trim().split(/\s+/).pop() ?? '';
  const latin = [...word.toLowerCase()].map((ch) => CYRILLIC[ch] ?? ch).join('').replace(/[^a-z0-9]/g, '').slice(0, 12);
  return (latin.length >= 2 ? latin : 'student') + digits(2);
}

/** An easy-to-type password without look-alike characters. */
export function randomPassword(length = 6) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => chars[b % chars.length]).join('');
}
