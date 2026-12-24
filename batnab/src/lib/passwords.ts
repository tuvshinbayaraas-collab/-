// A student forgot their password: the teacher gives a new one («Нууц үг солих» on the student's page). No page can
// change another account's password, so it is left at passwordResets/{uid}/p, which no page can read, and a run on
// GitHub started with the teacher's key sets it, within a minute (scripts/passwords.mjs), and says so beside it:
//   passwordResets/{uid}/s = {at, by} waiting; {at, by, done: ms} set; {at, by, error} not set (WHY)
import {ref, serverTimestamp, set} from 'firebase/database';
import {REPO, startRun} from './agents';
import {auth, db} from './firebase';
import {useLive} from './live';

/** A student's password, at least and at most this long (as the rules have it). */
export const LEAST = 6;
export const MOST = 64;

/** Where «Run workflow» on GitHub sets it now, when the site can't start it. */
export const RUN_PASSWORD = `${REPO}/actions/workflows/batnab-password.yml`;

export interface Given {
  at: number;
  /** When it was set; 0 while it waits. */
  done: number;
  /** Why it could not be. */
  error: string;
}

const WHY: Record<string, string> = {
  late: 'Нэг хоногийн дотор солигдож амжсангүй. Дахин солино уу.',
  gone: 'Энэ сурагчийн нэвтрэх бүртгэл алга. Шинээр бүртгэнэ үү.',
  no: 'Энэ бүртгэлийн нууц үгийг эндээс солих боломжгүй.',
};

/** The last password given to a student from their page: null while loading, false if none was. */
export const useGiven = (uid: string) =>
  useLive(`passwordResets/${uid}/s`, (v): Given | false => {
    const s = v as {at?: unknown; done?: unknown; error?: unknown} | null;
    if (!s || typeof s.at !== 'number') return false;
    return {at: s.at, done: typeof s.done === 'number' ? s.done : 0, error: typeof s.error === 'string' ? (WHY[s.error] ?? 'Нууц үг солигдсонгүй. Дахин оролдоно уу.') : ''};
  });

/** Leaves the new password to be set and starts the run that does; what it says if that could not be started. */
export async function givePassword(uid: string, password: string): Promise<string> {
  if (!navigator.onLine) throw new Error('Интернэт алга. Холбогдоод дахин оролдоно уу.');
  await set(ref(db, `passwordResets/${uid}`), {p: password, s: {at: serverTimestamp(), by: auth.currentUser?.uid}});
  const r = await startRun('batnab-password.yml').catch(() => null);
  return !r ? 'GitHub-д хүрч чадсангүй.' : !r.ok ? r.error : r.how === 'none' ? 'GitHub түлхүүр хадгалаагүй тул GitHub-ийн ээлжээр солигдоно, хэдэн цаг болж магадгүй.' : '';
}
