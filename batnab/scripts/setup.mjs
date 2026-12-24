// Run by the deploy workflow with the service account (GOOGLE_APPLICATION_CREDENTIALS):
//  - turns on username/password sign-in (Firebase Auth's Email/Password provider);
//  - creates the teacher account "Admin" with the password from ADMIN_PASSWORD (only if it doesn't exist yet,
//    or when RESET_ADMIN_PASSWORD=true);
//  - while OWNER_PASSWORD is set, the same for a second teacher account "Owner";
//  - a reset signs that account out everywhere, and the lines of where it was signed in (lib/signins.ts) are kept to
//    the last KEEP_SIGN_INS;
//  - makes these the site's only admins;
//  - fills in default settings;
//  - adds the step lessons in lessons/*.json once each (scripts/lessons.mjs), and reads them back as a student;
//  - keeps only the last KEEP_VERSIONS versions of each Hosting site (every deploy stores a full copy of the site,
//    and the Spark plan's Hosting storage is 10 GB); older ones are deleted by Firebase, the code stays in git.
// Against the emulators (FIREBASE_AUTH_EMULATOR_HOST / FIREBASE_DATABASE_EMULATOR_HOST) it needs no credentials.
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {importLessons} from './lessons.mjs';

const PROJECT = 'rgtbn-bb94f';
const ADMIN = 'admin';
const ADMIN_EMAIL = `${ADMIN}@batnab.web.app`;
// The teacher's earlier login name; an account with it is renamed to ADMIN, keeping its password.
const OLD_EMAIL = 'teacher001@batnab.web.app';
const emulated = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
const password = process.env.ADMIN_PASSWORD ?? '';
const OWNER = 'owner';
const OWNER_EMAIL = `${OWNER}@batnab.web.app`;
const ownerPassword = process.env.OWNER_PASSWORD ?? '';
const reset = process.env.RESET_ADMIN_PASSWORD === 'true';

const SITES = ['batnab', '11-6'];
const KEEP_VERSIONS = 20;
const KEEP_SIGN_INS = 40;
const warn = (msg) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `WARNING: ${msg}`);

const options = {
  projectId: PROJECT,
  databaseURL: emulated ? `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}?ns=${PROJECT}-default-rtdb` : `https://${PROJECT}-default-rtdb.firebaseio.com`,
  ...(emulated ? {} : {credential: applicationDefault()}),
};
initializeApp(options);
const auth = getAuth();
const db = getDatabase();

async function enableEmailSignIn() {
  if (emulated) return;
  try {
    const {access_token: token} = await applicationDefault().getAccessToken();
    const res = await fetch(`https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT}/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired`, {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': PROJECT},
      body: JSON.stringify({signIn: {email: {enabled: true, passwordRequired: true}}}),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
    console.log('Email/password sign-in: enabled');
  } catch (e) {
    warn(`Could not turn on Email/Password sign-in automatically (${e.message}). Turn it on in Firebase Console → Authentication → Sign-in method.`);
  }
}

async function keepVersions() {
  if (emulated) return;
  const {access_token: token} = await applicationDefault().getAccessToken();
  for (const site of SITES) {
    try {
      const res = await fetch(`https://firebasehosting.googleapis.com/v1beta1/sites/${site}/config?updateMask=maxVersions`, {
        method: 'PATCH',
        headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': PROJECT},
        body: JSON.stringify({maxVersions: KEEP_VERSIONS}),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      console.log(`Hosting ${site}: keeps the last ${KEEP_VERSIONS} versions`);
    } catch (e) {
      warn(`Could not set how many versions Hosting site ${site} keeps (${e.message}). Set it in Firebase Console → Hosting → Release storage settings.`);
    }
  }
}

const byEmail = (email) =>
  auth.getUserByEmail(email).catch((e) => {
    if (e.code === 'auth/user-not-found') return null;
    throw e;
  });

/** The password set anew: every device signed in to the account is out, an open page at once (src/lib/session.ts stillIn). */
async function putBack(uid, password) {
  await auth.updateUser(uid, {password});
  await auth.revokeRefreshTokens(uid);
  await db.ref(`users/${uid}/out`).set(Math.floor(Date.now() / 1000) * 1000);
}

/** Only the last lines of where a teacher was signed in. */
async function keepSignIns(uid) {
  const lines = Object.keys((await db.ref(`signIns/${uid}`).get()).val() ?? {}).sort((a, b) => b - a);
  const old = lines.slice(KEEP_SIGN_INS);
  if (old.length) await db.ref(`signIns/${uid}`).update(Object.fromEntries(old.map((t) => [t, null])));
}

async function teacher() {
  let user = await byEmail(ADMIN_EMAIL);
  const old = user ? null : await byEmail(OLD_EMAIL);
  if (old) {
    user = await auth.updateUser(old.uid, {email: ADMIN_EMAIL, displayName: 'Admin'});
    console.log('Teacher001 renamed to Admin');
  }
  if (!user) {
    if (password.length < 6) {
      warn('The teacher account Admin does not exist yet: add the repository secret BATNAB_ADMIN_PASSWORD (at least 6 characters) and run the workflow again.');
      return null;
    }
    user = await auth.createUser({email: ADMIN_EMAIL, password, displayName: 'Admin'});
    console.log('Admin: created');
  } else if (reset) {
    if (password.length < 6) warn('RESET_ADMIN_PASSWORD is set but BATNAB_ADMIN_PASSWORD is missing or shorter than 6 characters.');
    else {
      await putBack(user.uid, password);
      console.log('Admin: password reset');
    }
  } else console.log('Admin: exists');
  if (user.disabled) await auth.updateUser(user.uid, {disabled: false});

  const profile = db.ref(`users/${user.uid}`);
  if (!(await profile.child('username').get()).exists()) {
    await profile.update({username: ADMIN, name: 'Багш', createdAt: Date.now()});
    // (So the teachers' pages, which keep the records, read this one: src/lib/students.ts.)
    await db.ref(`fresh/${user.uid}/u`).set('new');
  } else await profile.update({username: ADMIN});
  return user.uid;
}

// The second teacher "Owner", only while its secret is set (without it, it is no longer a teacher). Only this script
// makes it, and marks it with a custom claim nobody else can set: an account with the login name "owner" that a
// teacher made for a student never gets teacher rights.
async function owner() {
  let user = await byEmail(OWNER_EMAIL);
  if (!ownerPassword) {
    if (user?.customClaims?.batnabOwner) console.log('Owner: no BATNAB_OWNER_PASSWORD, so not a teacher now');
    return null;
  }
  if (ownerPassword.length < 6) {
    warn('BATNAB_OWNER_PASSWORD is shorter than 6 characters: Owner is not a teacher.');
    return null;
  }
  if (user && !user.customClaims?.batnabOwner) {
    warn('A student account already has the login name "owner": it is left as it is and gets no teacher rights.');
    return null;
  }
  if (!user) {
    user = await auth.createUser({email: OWNER_EMAIL, password: ownerPassword, displayName: 'Owner'});
    try {
      await auth.setCustomUserClaims(user.uid, {batnabOwner: true});
    } catch (e) {
      await auth.deleteUser(user.uid);
      throw e;
    }
    console.log('Owner: created');
  } else if (reset) {
    await putBack(user.uid, ownerPassword);
    console.log('Owner: password reset');
  } else console.log('Owner: exists');
  if (user.disabled) await auth.updateUser(user.uid, {disabled: false});

  const profile = db.ref(`users/${user.uid}`);
  if (!(await profile.child('username').get()).exists()) {
    await profile.update({username: OWNER, name: 'Owner', createdAt: Date.now()});
    // (So the teachers' pages, which keep the records, read this one: src/lib/students.ts.)
    await db.ref(`fresh/${user.uid}/u`).set('new');
  } else await profile.update({username: OWNER});
  return user.uid;
}

async function settings() {
  const s = (await db.ref('settings').get()).val() ?? {};
  const patch = {};
  if (typeof s.trial !== 'string') patch.trial = '1A';
  if (typeof s.retakes !== 'boolean') patch.retakes = true;
  if (Object.keys(patch).length) await db.ref('settings').update(patch);
  console.log('Settings:', {...s, ...patch});
}

await enableEmailSignIn();
const admin = await teacher();
const second = await owner();
if (admin) await db.ref('admins').set({[admin]: true, ...(second ? {[second]: true} : {})});
for (const uid of [admin, second]) if (uid) await keepSignIns(uid).catch((e) => warn(`Sign-ins: ${e.message}`));
await settings();
await importLessons(db, options).catch((e) => warn(`Lessons not added: ${e.message}`));
await keepVersions().catch((e) => warn(`Hosting versions: ${e.message}`));
process.exit(0);
