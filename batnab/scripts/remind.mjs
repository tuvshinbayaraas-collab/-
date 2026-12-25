// The evening's reminder on the phones: at 19:00 in Mongolia, once a day, to a student who hasn't been on the site that
// day and has notifications on, unless «Оройн сануулга» is off (Тохиргоо: users/{uid}/prefs/remindOff). One line, the
// first of these that is so: homework not done and due tonight or tomorrow; a streak that ends tonight; the friend picked
// for the season has practised today (src/lib/ayan.ts); its gifts not opened yet, or how far the next one is; today's
// practice. Not to one who got something else in the last 2 hours, nor on New Year's Eve. One who doesn't come: 3
// evenings, then once a week 3 times, then no more until they do.
// Run by .github/workflows/batnab-remind.yml. GitHub starts its schedules hours late, so a run that comes before the hour
// (scripts/hours.mjs) waits for it here, sending what is new meanwhile (scripts/push.mjs, every 10 minutes: those are on
// time too, from the afternoon on) and setting a waiting password (scripts/passwords.mjs); one that comes after it, up to
// 21:30, sends at once. The same run is there for the season's first morning, at 10:00.
//   pushState = {reminded: the last evening's date, remind/{uid}: {at, n: how many since they last came}}
// Nothing read is printed (the logs are public): counts only. PUSH_DRY=1, or against the emulators: see scripts/push.mjs.
import {pathToFileURL} from 'node:url';
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {hourFor} from './hours.mjs';
import {setWaiting} from './passwords.mjs';
import {clip, devicesOf, DRY, entries, homework, midnight, num, SEASON, sender, sendPushes, sendTo, val} from './push.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Every evening this many times, then every week up to so many in all. */
const DAILY = 3;
const IN_ALL = 6;
/** The daily practice: its problems (src/pages/Daily.tsx SIZE). */
const PROBLEMS = 5;

const dayOf = (at) => new Date(at + 8 * HOUR).toISOString().slice(0, 10);
/** "23:59" in Mongolia; a time that is midnight, the end of the day before it. */
const until = (at) => (at % DAY === midnight('1970-01-02') % DAY ? '24:00' : new Date(at + 8 * HOUR).toISOString().slice(11, 16));

/** The line for one student: [text, where it leads]. */
async function lineFor(db, uid, cls, stats, work, now) {
  const today = midnight(dayOf(now));
  for (const a of work.theirs(cls).filter((x) => x.due > now && x.due <= today + 2 * DAY).sort((x, y) => x.due - y.due))
    if (!(await work.done(uid, a))) return [`Даалгавар дуусаагүй байна: ${clip(work.title(a), 80)}, ${a.due <= today + DAY ? 'өнөөдөр' : 'маргааш'} ${until(a.due)} хүртэл.`, work.href(a)];
  // As src/lib/stats.ts: a day may be missed if none was in the week before it.
  const free = (missed) => typeof stats?.rest !== 'string' || missed - midnight(stats.rest) >= 7 * DAY;
  const last = typeof stats?.last === 'string' ? midnight(stats.last) : 0;
  const ends = last === today - DAY ? !free(today) : last === today - 2 * DAY && free(today - DAY);
  if (ends && num(stats.streak) >= 2) return [`${stats.streak} өдрийн streak чинь тасрах гэж байна. Өнөөдөр ${PROBLEMS} бодлого хийвэл үлдэнэ.`, '/daily'];
  if (now >= midnight(SEASON.from) && now < midnight(SEASON.to) + DAY) {
    // (A day's practice: its points, twice as many on a feast's days.)
    const ofDay = (at) => SEASON.day * (SEASON.double(Math.round((at - midnight(SEASON.from)) / DAY)) ? 2 : 1);
    const days = entries(stats?.days).filter(([d]) => d >= SEASON.from && d <= SEASON.to);
    const points = Math.max(num(stats?.ayan?.[SEASON.id]), days.reduce((n, [d]) => n + ofDay(midnight(d)), 0));
    const pal = cls && (await val(db, `ayanPal/${SEASON.id}/${cls}/${uid}/to`));
    // (One who hides their profile or has left the class is not in the directory with it.)
    if (typeof pal === 'string' && (await val(db, `people/${pal}/cls`)) === cls) {
      const did = await val(db, `classDays/${cls}/${Math.round((today - midnight('1970-01-01')) / DAY)}/${pal}`);
      const name = did && (await val(db, `classRoster/${cls}/${pal}`));
      if (typeof name === 'string') return [`${clip(name, 40)} өнөөдрийн дасгалаа хийчихсэн. Чамайг хүлээж байна.`, '/daily'];
    }
    const waiting = SEASON.steps.filter((s, i) => points >= s.at && !(num(stats?.ayan?.[`${SEASON.id}g`]) & (1 << i))).length;
    if (waiting) return [`${SEASON.name}: ${waiting} бэлэг чинь нээгээгүй байна.`, '/ayan?gift=1'];
    const next = SEASON.steps.find((s) => points < s.at);
    if (next)
      return [
        points + ofDay(today) < next.at
          ? `${SEASON.name}: ${next.secret ? 'гэнэтийн' : 'дараагийн'} бэлэг хүртэл ${next.at - points} оноо. Өдрийн дасгал ${ofDay(today)} оноо.`
          : `${SEASON.name}: өнөөдрийн дасгалаа хийвэл ${next.secret ? 'гэнэтийн бэлэг нээгдэнэ' : `дараагийн бэлэг нээгдэнэ: ${next.name}`}.`,
        '/daily',
      ];
  }
  return [`Өнөөдрийн дасгал ${PROBLEMS} бодлоготой. Хэдхэн минут болно.`, '/daily'];
}

/** Sends the evening's reminders. `seen`: when each was last signed in; `told`: who got something else just now. */
export async function remind(db, {now = Date.now(), dry = DRY, seen = async () => ({}), told = new Set()} = {}) {
  const today = dayOf(now);
  if ((await val(db, 'pushState/reminded')) === today) return {skipped: 'sent already'};
  if (today.endsWith('-12-31')) return {skipped: "New Year's Eve"};
  await db.ref('pushState/reminded').set(today);
  const {devices, gone} = await devicesOf(db);
  const admins = (await val(db, 'admins')) ?? {};
  const uids = Object.keys(devices).filter((uid) => admins[uid] !== true);
  const signed = await seen(uids);
  const work = await homework(db, now);
  const send = await sender(db, dry);
  const kept = {};
  const failed = {};
  const count = {here: 0, off: 0, told: 0, resting: 0, reminded: 0, sent: 0};
  for (const uid of uids) {
    const [username, cls, disabled, off, stats, was] = await Promise.all(
      [...['username', 'class', 'disabled', 'prefs/remindOff'].map((k) => `users/${uid}/${k}`), `stats/${uid}`, `pushState/remind/${uid}`].map((p) => val(db, p)),
    );
    if (typeof username !== 'string' || disabled === true) continue;
    if (off === true) {
      count.off++;
      continue;
    }
    // When they were last here: signed in, at a topic or a test, or the end of the last day practised.
    let came = Math.max(num(signed[uid]), typeof stats?.last === 'string' ? Math.min(now, midnight(stats.last) + DAY - 1) : 0);
    if (came < midnight(today)) came = Math.max(came, ...entries(await val(db, `timeOn/${uid}`)).map(([, t]) => num(t?.at)));
    if (came >= midnight(today)) {
      count.here++;
      continue;
    }
    if (told.has(uid)) {
      count.told++;
      continue;
    }
    const n = came > num(was?.at) ? 0 : num(was?.n);
    if (n >= IN_ALL || (n >= DAILY && now - num(was?.at) < 6.5 * DAY)) {
      count.resting++;
      continue;
    }
    const [body, href] = await lineFor(db, uid, typeof cls === 'string' ? cls : undefined, stats, work, now);
    kept[`pushState/remind/${uid}`] = {at: now, n: n + 1};
    count.reminded++;
    // (A phone that is off until tomorrow doesn't get it: «өнөөдөр» would be wrong by then.)
    count.sent += await sendTo(send, uid, devices[uid], {title: 'Batnab', body, href, tag: 'remind'}, gone, failed, Math.round((midnight(today) + DAY - now) / 1000));
  }
  await db.ref().update({...kept, ...gone});
  return {...count, failed};
}

/** When each account's sign-in was last renewed (every hour while the site is open). */
async function signedIn(uids) {
  const out = {};
  try {
    for (let i = 0; i < uids.length; i += 100)
      for (const u of (await getAuth().getUsers(uids.slice(i, i + 100).map((uid) => ({uid})))).users) out[u.uid] = Date.parse(u.metadata.lastRefreshTime ?? u.metadata.lastSignInTime ?? '') || 0;
  } catch (e) {
    console.log(`remind: sign-ins not read (${e?.code ?? e?.name ?? 'error'})`);
  }
  return out;
}

async function main() {
  const PROJECT = 'rgtbn-bb94f';
  const emulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  initializeApp({
    projectId: PROJECT,
    databaseURL: emulator ? `http://${emulator}?ns=${PROJECT}-default-rtdb` : `https://${PROJECT}-default-rtdb.firebaseio.com`,
    ...(emulator ? {} : {credential: applicationDefault()}),
  });
  const db = getDatabase();
  const hour = hourFor(Date.now());
  if (!hour) return console.log('remind: no hour near');
  const told = new Map();
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  for (;;) {
    const at = Date.now();
    await setWaiting(db, getAuth());
    // (A morning is waited for through the night: nothing is sent before it.)
    if (hour.evening || at >= hour.at) {
      const push = () => sendPushes(db).catch((e) => ({to: [], error: e?.code ?? e?.name ?? 'error'}));
      let r = await push();
      // (Another run sent just before the hour: what came with it is still to go.)
      if (r.skipped && at >= hour.at) r = await wait(60_000).then(push);
      for (const uid of r.to) told.set(uid, at);
      if (r.error || r.sent) console.log(r.error ? `push: failed (${r.error})` : `push: ${r.accounts} accounts, ${r.sent} sent`);
    }
    if (at >= hour.at) break;
    await wait(Math.max(1000, Math.min(10 * 60_000, hour.at - Date.now())));
  }
  if (!hour.evening) return;
  const now = Date.now();
  const r = await remind(db, {now, seen: signedIn, told: new Set([...told].filter(([, at]) => at > now - 2 * HOUR).map(([uid]) => uid))});
  console.log(`remind: ${JSON.stringify(r)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(`remind: failed (${e?.code ?? e?.name ?? 'error'})`);
      process.exit(1);
    },
  );
