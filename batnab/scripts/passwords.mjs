// A new password for a student who forgot theirs. The teacher types it on the student's page («Нууц үг солих»,
// src/lib/passwords.ts); no page can change another account's password, so it waits at passwordResets/{uid}/p, which no
// page can read, and this sets it (Firebase Auth) and takes it out of the database. Whoever is signed in to the account
// is out, an open page at once. What became of it, for the teacher's page:
//   passwordResets/{uid}/s = {at, by} waiting; {at, by, done: ms} set; {at, by, error} not set (src/lib/passwords.ts WHY)
// Never a teacher's account (they have «Нууц үг солих» with the current one, and scripts/setup.mjs), and not one asked
// for more than a day ago (the student may have remembered theirs since).
// Run by .github/workflows/batnab-password.yml, which the site starts with the teacher's GitHub key: within a minute.
// The agent's and the evening's runs look too, should that one not have come. The logs are public: counts only.
import {pathToFileURL} from 'node:url';
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';

const DAY = 86_400_000;

/** The account's password set anew: every device signed in to it is out, an open page at once (src/lib/session.ts stillIn). */
export async function newPassword(db, auth, uid, password) {
  await auth.updateUser(uid, {password});
  await auth.revokeRefreshTokens(uid);
  await db.ref(`users/${uid}/out`).set(Math.floor(Date.now() / 1000) * 1000);
}

/** Why this one can't be done, or null. */
async function against(db, auth, uid, s, now) {
  const is = async (path) => (await db.ref(path).get()).val();
  if (!s || (await is(`admins/${s.by}`)) !== true || (await is(`admins/${uid}`)) === true) return 'no';
  if (!(now - s.at < DAY)) return 'late';
  // (Not a record left without its student: `out` would make a new one.)
  if (typeof (await is(`users/${uid}/username`)) !== 'string') return 'gone';
  const user = await auth.getUser(uid).catch((e) => {
    if (e?.code === 'auth/user-not-found') return null;
    throw e;
  });
  return !user ? 'gone' : user.customClaims?.batnabOwner ? 'no' : null;
}

/** Sets the passwords that wait: how many were set, and how many could not be. */
export async function setPasswords(db, auth, now = Date.now()) {
  const count = {set: 0, not: 0};
  const failed = [];
  for (const [uid, x] of Object.entries((await db.ref('passwordResets').get()).val() ?? {})) {
    if (x?.p === undefined) continue;
    const at = db.ref(`passwordResets/${uid}`);
    // Taken out first: of two runs at once, one gets it.
    let password = null;
    await at.child('p').transaction((v) => {
      password = v;
      return null;
    });
    if (typeof password !== 'string') continue;
    let error = null;
    try {
      error = await against(db, auth, uid, x.s, now);
      if (!error) await newPassword(db, auth, uid, password);
    } catch (e) {
      error = 'failed';
      failed.push(e?.code ?? e?.name ?? 'error');
    }
    count[error ? 'not' : 'set']++;
    // (Not on a newer one, asked for meanwhile.)
    await at.child('s').transaction((s) => (s && s.at === x.s?.at ? {...s, ...(error ? {error} : {done: Date.now()})} : s));
  }
  return {...count, failed};
}

/** The same from another script's run: its trouble never stops that one, and it says something only if there was one. */
export const setWaiting = (db, auth) =>
  setPasswords(db, auth).then(
    (r) => (r.set || r.not) && console.log(`passwords: ${JSON.stringify(r)}`),
    (e) => console.log(`passwords: failed (${e?.code ?? e?.name ?? 'error'})`),
  );

async function main() {
  const PROJECT = 'rgtbn-bb94f';
  const emulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  initializeApp({
    projectId: PROJECT,
    databaseURL: emulator ? `http://${emulator}?ns=${PROJECT}-default-rtdb` : `https://${PROJECT}-default-rtdb.firebaseio.com`,
    ...(emulator ? {} : {credential: applicationDefault()}),
  });
  const r = await setPasswords(getDatabase(), getAuth());
  console.log(`passwords: ${JSON.stringify(r)}`);
  if (r.failed.length) throw new Error('not all set');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(`passwords: failed (${e?.code ?? e?.message ?? 'error'})`);
      process.exit(1);
    },
  );
