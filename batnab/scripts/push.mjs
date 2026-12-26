// Notifications on the phones themselves (lib/push.ts keeps each device's address in pushTokens/{uid}/{device}): on
// each run of the agent's workflow (scripts/agent.mjs plan, before anything else), every account with a device gets
// what is new for it since the last time, as the site's own list says it (lib/notifications.ts): a new assignment,
// one due within a day and not done, the teacher's notes, polls and exams, the class leader's reminders and notes,
// the teacher's checks and replies, a leader's explanation, a classmate's duel and how one went, a season's first
// morning, a classmate who picked them as the season's friend; a leader gets classmates' questions; the teacher, new
// questions and mistake reports, and that their account was signed in to on a new device or its password changed
// (lib/signins.ts). The evening's reminder is scripts/remind.mjs, which sends these too while it waits for its hour.
// Older than a day is not sent (a late run doesn't send old news); three at most each run, the rest as one «more». A
// device that no longer takes them is taken off.
//   pushState = {last, users/{uid}: up to when theirs went}   the runner's own (no one else reads or writes it)
// Nothing read is printed (the logs are public): counts only. PUSH_DRY=1 (or against the emulators) writes what
// would go to pushLog/{uid} instead of sending.
import {readFileSync} from 'node:fs';

const DAY = 86_400_000;
const MAX_EACH = 3;
const GONE = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);
const WEEKDAYS = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];

// The games' titles (src/lib/games.ts: {id: 'sprint', title: 'Хурдан тооцоо', …}).
const GAME_TITLES = Object.fromEntries(
  [...readFileSync(new URL('../src/lib/games.ts', import.meta.url), 'utf8').matchAll(/id: '(\w+)',\s*title: '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const DUEL_PLAY = 300_000;
const DUEL_OPEN = DAY;

// The tests' titles (src/tests/index.ts: {id: '1A', title: 'Тест 1.А', …}).
const TESTS = Object.fromEntries(
  [...readFileSync(new URL('../src/tests/index.ts', import.meta.url), 'utf8').matchAll(/\{id: '([0-9A-Za-z]+)', title: '([^']+)'/g)].map((m) => [m[1], m[2]]),
);

// The season (src/lib/ayan.ts: id: 'w26', name: '…', from: '…', to: '…'; its steps {at: 10, key: '…', name: '…'}; a day's
// points, POINTS; the levels whose gift is a surprise, SURPRISES; and the feasts' days, on which it is twice as many).
const AYAN = readFileSync(new URL('../src/lib/ayan.ts', import.meta.url), 'utf8');
const [, id, name, from, to] = AYAN.match(/id: '(\w+)', name: '([^']+)', from: '([\d-]+)', to: '([\d-]+)'/);
const surprises = JSON.parse(AYAN.match(/SURPRISES = (\[[\d, ]+\]);/)[1]);
const feasts = [...AYAN.matchAll(/\{id: '\w+', name: '([^']+)', over: '[^']+', from: (\d+), to: (\d+)\}/g)].map((m) => ({name: m[1], from: Number(m[2]), to: Number(m[3])}));
export const SEASON = {
  id,
  name,
  from,
  to,
  steps: [...AYAN.matchAll(/at: (\d+), key: '\w+', name: '([^']+)'/g)].map((m, i) => ({at: Number(m[1]), name: m[2], secret: surprises.includes(i + 1)})),
  day: Number(AYAN.match(/POINTS = \{day: (\d+)/)[1]),
  feasts,
  /** Whether a day's practice counts twice on the season's day `i`. */
  double: (i) => feasts.some((f) => i >= f.from && i <= f.to),
};
export const midnight = (day) => Date.parse(`${day}T00:00:00+08:00`);

/** The season's first morning and its ice feast's, for every student (as the bell: src/lib/ayan.ts startNote, iceNote). */
export const MORNINGS = [
  {id: `ay:${id}`, at: midnight(from) + 10 * 3_600_000, text: `${name} эхэллээ. Өдрийн дасгалаа хийгээд эхний бэлгээ нээгээрэй.`, href: '/ayan'},
  ...feasts.slice(1, 2).map((ice) => ({id: `ay:${id}:ice`, at: midnight(from) + ice.from * DAY + 10 * 3_600_000, text: `${ice.name} эхэллээ. Өнөөдөр, маргааш өдрийн дасгалын оноо, карт хоёр дахин.`, href: '/ayan'})),
];

const pad = (n) => String(n).padStart(2, '0');
/** "12.07 (Да) 08:59" in Mongolia's time. */
export function when(ts) {
  const d = new Date(ts + 8 * 3_600_000);
  return `${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())} (${WEEKDAYS[d.getUTCDay()]}) ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
export const clip = (s, n = 160) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const forClass = (classes, cls) => !classes || !Object.keys(classes).length || (!!cls && !!classes[cls]);
export const num = (v) => (typeof v === 'number' ? v : 0);
export const val = async (db, path) => (await db.ref(path).get()).val();
export const entries = (v) => Object.entries(v && typeof v === 'object' ? v : {});

/** When a duel's go is over (src/lib/duels.ts goEnd): its end, or 5 minutes after it began. */
const goEnd = (go, now) => (!go ? undefined : typeof go.end === 'number' ? go.end : now > go.at + DUEL_PLAY ? go.at + DUEL_PLAY : undefined);

/** A duel's notes for one of its players, as src/lib/duels.ts duelNotes (duelState folded in). */
async function duelNotes(id, d, me, now, name) {
  if (!d || typeof d.a !== 'string' || typeof d.b !== 'string' || typeof d.at !== 'number') return [];
  const rival = d.a === me ? d.b : d.a;
  const go = (uid) => (typeof d.p?.[uid]?.at === 'number' ? d.p[uid] : undefined);
  const my = go(me);
  const their = go(rival);
  const title = GAME_TITLES[d.g] ?? d.g;
  const href = `/games/duel/${id}`;
  if (d.no) return d.no.by === d.b && me === d.a ? [{id: `dr:${id}`, at: num(d.no.at), text: `${await name(d.b)} duel-ээс татгалзлаа: ${title}`, href}] : [];
  const open = now < d.at + DUEL_OPEN;
  if (!my && open && me === d.b) return [{id: `du:${id}`, at: d.at, text: `${await name(d.a)} duel-д урилаа: ${title}`, href}];
  const myEnd = goEnd(my, now);
  const theirEnd = goEnd(their, now);
  const mine = num(my?.s);
  const theirs = num(their?.s);
  let outcome;
  let decided;
  let forfeit = false;
  if (myEnd !== undefined && theirEnd !== undefined) {
    outcome = mine > theirs ? 'win' : mine < theirs ? 'lose' : 'draw';
    decided = Math.max(myEnd, theirEnd);
  } else if (!open && (!my || myEnd !== undefined) && (!their || theirEnd !== undefined) && (my || their)) {
    outcome = my ? 'win' : 'lose';
    forfeit = true;
    decided = Math.max(d.at + DUEL_OPEN, myEnd ?? 0, theirEnd ?? 0);
  } else return [];
  // Not to the one who saw it end: the last to finish, or within a minute of the other.
  if (!forfeit && myEnd !== undefined && myEnd + 60_000 >= decided) return [];
  const rn = await name(rival);
  const score = `Чи ${mine}, ${rn} ${theirs}`;
  const text = forfeit
    ? outcome === 'win'
      ? `${rn} тоглоогүй тул duel-д яллаа: ${title}`
      : `Тоглоогүй тул duel-д ялагдлаа: ${title}`
    : outcome === 'win'
      ? `Duel-д яллаа! ${score}`
      : outcome === 'lose'
        ? `Duel-д ялагдлаа. ${score}`
        : `Duel тэнцлээ. ${score}`;
  return [{id: `dr:${id}`, at: decided, text, href}];
}

/** The homework whose time isn't long over: which of it is a student's to do, what it is called, whether they did it. */
export async function homework(db, now) {
  const live = entries(await val(db, 'assignments'))
    .filter(([, a]) => a && (a.kind === 'topic' || a.kind === 'test') && typeof a.due === 'number' && a.due > now - DAY)
    .map(([id, a]) => ({...a, id}));
  // The assignments' topics: title and who may open them; the problems only of those still to do.
  const topics = {};
  for (const ref of new Set(live.filter((a) => a.kind === 'topic').map((a) => a.ref)))
    if (typeof ref === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(ref)) {
      const [title, published, classes] = await Promise.all(['title', 'published', 'classes'].map((k) => val(db, `topics/${ref}/${k}`)));
      if (typeof title === 'string') topics[ref] = {title, published: published === true, classes};
    }
  const problemsOf = {};
  const problems = async (tid) =>
    (problemsOf[tid] ??= val(db, `topics/${tid}/problems`).then((v) => (Array.isArray(v) ? v : Object.values(v ?? {})).map((p) => p?.id).filter((id) => typeof id === 'string')));
  const did = async (uid, a) => {
    if (a.kind === 'test') {
      if (entries(await val(db, `results/${uid}/${a.ref}`)).some(([, r]) => num(r?.at) >= num(a.createdAt))) return true;
      // (Done before Saturday's reset: only its week is known.)
      return entries(await val(db, `history/${uid}`)).some(([week, tests]) => Number(week) + 7 * DAY > num(a.createdAt) && !!tests?.[a.ref]);
    }
    const ps = await problems(a.ref);
    const mine = (await val(db, `topicProgress/${uid}/${a.ref}`)) ?? {};
    return ps.length > 0 && ps.every((p) => mine[p]);
  };
  const known = {};
  return {
    live,
    /** As the site: their class's, and its topic or test there for them to open. */
    theirs: (cls) => live.filter((a) => forClass(a.classes, cls) && (a.kind === 'test' ? TESTS[a.ref] : topics[a.ref]?.published && forClass(topics[a.ref].classes, cls))),
    title: (a) => (a.kind === 'test' ? TESTS[a.ref] : topics[a.ref].title),
    href: (a) => (a.kind === 'topic' ? `/topics/${a.ref}` : `/test/${a.ref}`),
    topicTitle: (tid) => topics[tid]?.title,
    done: (uid, a) => (known[`${uid}/${a.id}`] ??= did(uid, a)),
  };
}

/** What would be on each account's list now (only the kinds sent), by uid. */
async function notesOf(db, users, now) {
  const [work, announcements, polls, exams] = await Promise.all([homework(db, now), ...['announcements', 'polls', 'exams'].map((p) => val(db, p))]);
  const perClass = {};
  const classBits = (cls, lead) =>
    (perClass[`${cls}|${lead}`] ??= Promise.all([val(db, `classReminders/${cls}`), val(db, `classNotes/${cls}`), lead ? val(db, `helpQueue/${cls}`) : null]));
  // Who picked whom for «Найзтайгаа» (src/lib/ayan.ts), while the season is on.
  const near = now >= midnight(SEASON.from) && now < midnight(SEASON.to) + DAY && (await val(db, 'settings/classGoal')) !== false;
  const palsOf = {};
  const pals = (cls) => (palsOf[cls] ??= val(db, `ayanPal/${SEASON.id}/${cls}`));

  let teacherBits;
  const games = (await val(db, 'settings/games')) !== false;
  const names = {};
  const nameOf = (uid) => (names[uid] ??= val(db, `users/${uid}/name`).then((n) => (typeof n === 'string' ? clip(n, 40) : 'Ангийн сурагч')));
  const out = {};
  for (const [uid, u] of Object.entries(users)) {
    const notes = [];
    if (u.admin) {
      const [questions, reports] = await (teacherBits ??= Promise.all([val(db, 'questions'), val(db, 'reports')]));
      for (const [quid, qs] of entries(questions)) {
        const fresh = entries(qs).filter(([, q]) => q && !q.reply && num(q.at) > u.since);
        // Not a deleted or switched-off student's.
        if (!fresh.length || typeof (await val(db, `users/${quid}/username`)) !== 'string' || (await val(db, `users/${quid}/disabled`)) === true) continue;
        const name = (await val(db, `users/${quid}/name`)) ?? 'Сурагч';
        for (const [qid, q] of fresh) notes.push({id: `q:${quid}/${qid}`, at: q.at, text: `Шинэ асуулт: ${clip(name, 40)} · ${clip(q.ctx?.label, 80)}`, href: '/admin?tab=questions'});
      }
      for (const [ruid, byUid] of entries(reports))
        for (const [rid, r] of entries(byUid))
          if (r && !r.done && typeof r.at === 'number') notes.push({id: `rp:${ruid}/${rid}`, at: r.at, text: `Бодлогын алдаа мэдээлсэн: ${clip(r.label, 80)}`, href: '/admin?tab=tasks'});
      // Who is in their account (lib/signins.ts): said whatever was cleared from the list, as whoever else is in it can
      // clear it too. Not to the new device itself.
      const known = new Set();
      for (const [t, s] of entries(await val(db, `signIns/${uid}`))) {
        if (typeof s?.k !== 'string' || known.has(s.k)) continue;
        known.add(s.k);
        notes.push({id: `in:${t}`, at: num(s.at), sure: true, but: s.k, text: `Таны бүртгэлээр шинэ төхөөрөмжөөс нэвтэрсэн: ${clip(s.d, 60)}, ${when(Number(t) * 1000)}. Та биш бол нууц үгээ солино уу.`, href: '/admin?tab=settings'});
      }
      const changed = num(await val(db, `users/${uid}/out`));
      if (changed) notes.push({id: `pw:${changed}`, at: changed, sure: true, text: `Таны нууц үг солигдлоо: ${when(changed)}. Та биш бол GitHub → Actions → Deploy Batnab-аар буцаана.`, href: '/admin?tab=settings'});
      out[uid] = notes;
      continue;
    }
    const cls = u.class;
    const [reminders, classNotes, help] = cls ? await classBits(cls, u.lead) : [null, null, null];
    const [nudges, questions, marks] = await Promise.all([cls ? val(db, `classNudges/${cls}/${uid}`) : null, val(db, `questions/${uid}`), val(db, `topicMarks/${uid}`)]);
    for (const a of work.theirs(cls)) {
      const id = a.id;
      const title = work.title(a);
      const href = work.href(a);
      const due = `${when(a.due)} хүртэл`;
      notes.push({id: `a:${id}`, at: num(a.createdAt), text: `Шинэ даалгавар: ${title} · ${due}`, href});
      if (now >= a.due) continue;
      const r = reminders?.[id];
      const n = nudges?.[id];
      const soon = now >= a.due - DAY;
      if (!soon && !(r && r.by !== uid) && !n) continue;
      if (await work.done(uid, a)) continue;
      if (soon) notes.push({id: `d:${id}`, at: a.due - DAY, text: `Маргаашаас өмнө дуусгах: ${title} · ${due}`, href});
      if (r && r.by !== uid) notes.push({id: `cr:${id}:${r.at}`, at: num(r.at), text: `Ангийн дарга сануулж байна: ${title} · ${due}`, href});
      if (n) notes.push({id: `nu:${id}:${n.at}`, at: num(n.at), text: `Ангийн дарга ${clip(n.name, 40)} сануулж байна: ${title} · ${due}`, href});
    }
    for (const [id, n] of entries(announcements)) if (n && forClass(n.classes, cls)) notes.push({id: `n:${id}`, at: num(n.at), text: `Багшийн мэдээ: ${clip(n.text)}`, href: '/'});
    for (const [id, p] of entries(polls)) if (p && !p.closed && forClass(p.classes, cls)) notes.push({id: `p:${id}`, at: num(p.at), text: `Санал асуулга: ${clip(p.q)}`, href: '/'});
    for (const [nid, n] of entries(classNotes)) if (n && n.by !== uid) notes.push({id: `cn:${nid}:${n.at}`, at: num(n.at), text: `Ангийн дарга ${clip(n.name, 40)}: ${clip(n.text)}`, href: '/'});
    for (const [qid, h] of entries(help))
      if (h && !h.ans && h.uid !== uid) notes.push({id: `hq:${qid}`, at: num(h.at), text: `${clip(h.name, 40) || 'Ангийн сурагч'} асуулт асуулаа: ${clip(h.label, 80)}`, href: '/lead?tab=help'});
    for (const [test, e] of entries(exams)) {
      if (!e || typeof e.start !== 'number' || typeof e.end !== 'number' || now > e.end) continue;
      const title = TESTS[test] ?? test;
      notes.push({id: `e:${test}:${e.start}`, at: num(e.createdAt) || e.start - DAY, text: `Шалгалт товлогдлоо: ${title} · ${when(e.start)}`, href: `/test/${test}`});
      if (now >= e.start) notes.push({id: `s:${test}:${e.start}`, at: e.start, text: `Шалгалт эхэллээ: ${title}`, href: `/test/${test}`});
    }
    if (now < midnight(SEASON.to) + DAY) notes.push(...MORNINGS);
    if (near && cls)
      for (const [who, x] of entries(await pals(cls))) if (x?.to === uid && (await val(db, `people/${who}/cls`)) === cls) notes.push({id: `pl:${who}`, at: num(x.at), text: `${await nameOf(who)} чамайг ${SEASON.name}-ийн найзаараа сонголоо.`, href: '/ayan#pal'});
    // The teacher's checks: one line a topic (how many since the last time).
    for (const [tid, byPid] of entries(marks)) {
      const ats = entries(byPid).map(([, m]) => num(m?.at)).filter((at) => at > (u.since ?? 0) && at <= now);
      if (!ats.length) continue;
      const title = work.topicTitle(tid) ?? (await val(db, `topics/${tid}/title`));
      if (typeof title !== 'string') continue;
      notes.push({id: `mk:${tid}`, at: Math.max(...ats), text: `Багш ${ats.length} хариултыг тань шалгалаа: ${title}`, href: `/topics/${tid}`});
    }
    for (const [qid, q] of entries(questions)) {
      if (q?.reply) notes.push({id: `r:${qid}`, at: num(q.reply.at), text: `Багш асуултад чинь хариуллаа: ${clip(q.ctx?.label, 80)}`, href: '/questions'});
      if (q?.peer) notes.push({id: `pa:${qid}`, at: num(q.peer.at), text: `Ангийн дарга ${clip(q.peer.name, 40)} асуултад чинь тайлбар бичлээ: ${clip(q.ctx?.label, 80)}`, href: '/questions'});
    }
    // Duels of the last two days: an invitation, how one went, a no.
    if (games)
      for (const [did, at] of entries(await val(db, `duelsOf/${uid}`)))
        if (num(at) > now - 2 * DAY && /^[A-Za-z0-9_-]{1,40}$/.test(did)) notes.push(...(await duelNotes(did, await val(db, `duels/${did}`), uid, now, nameOf)));
    out[uid] = notes;
  }
  return out;
}

/** Firebase Cloud Messaging, or (dry) a note of what would go. */
export async function sender(db, dry) {
  if (dry)
    return async (uid, tokens, message, ttl) => {
      await db.ref(`pushLog/${uid}`).push({...message, n: tokens.length, ttl});
      return tokens.map(() => null);
    };
  const {getMessaging} = await import('firebase-admin/messaging');
  const m = getMessaging();
  return async (uid, tokens, message, ttl) => {
    const r = await m.sendEachForMulticast({tokens, data: message, webpush: {headers: {Urgency: 'high', TTL: String(ttl)}}});
    return r.responses.map((x) => (x.success ? null : (x.error?.code ?? 'error')));
  };
}

/** Whether to write what would go to pushLog instead of sending it. */
export const DRY = !!process.env.PUSH_DRY || !!process.env.FIREBASE_DATABASE_EMULATOR_HOST;

/** Each account's devices, and the addresses to take off: a device once (signed in to another account since: the newest one keeps it). */
export async function devicesOf(db) {
  const byToken = new Map();
  const gone = {};
  for (const [uid, devices] of entries(await val(db, 'pushTokens')))
    for (const [device, d] of entries(devices)) {
      if (typeof d?.t !== 'string') continue;
      const was = byToken.get(d.t);
      if (!was || num(d.at) > was.at) {
        if (was) gone[`pushTokens/${was.uid}/${was.device}`] = null;
        byToken.set(d.t, {uid, device, at: num(d.at)});
      } else gone[`pushTokens/${uid}/${device}`] = null;
    }
  const devices = {};
  for (const [t, d] of byToken) (devices[d.uid] ??= []).push({t, ...d});
  return {devices, gone};
}

/**
 * One message to all of an account's devices: how many got it; a device that takes no more goes to `gone`, why others
 * didn't to `failed`. `ttl`: how long it waits for a phone that is off (seconds; a day).
 */
export async function sendTo(send, uid, devices, message, gone, failed, ttl = DAY / 1000) {
  const errors = await send(uid, devices.map((d) => d.t), message, ttl);
  errors.forEach((e, i) => {
    if (e && GONE.has(e)) gone[`pushTokens/${uid}/${devices[i].device}`] = null;
    // Why not (the codes only, for the log): e.g. the service account not allowed to send.
    else if (e) failed[e] = (failed[e] ?? 0) + 1;
  });
  return errors.filter((e) => !e).length;
}

/** Sends what is new to every device (the agent's run, and scripts/remind.mjs while it waits). `to`: the accounts that got something. */
export async function sendPushes(db, {dry = DRY} = {}) {
  const now = Date.now();
  const state = (await val(db, 'pushState')) ?? {};
  // Two runs at once (a schedule and a start from the site): one is enough.
  if (num(state.last) > now - 45_000) return {skipped: true, to: []};
  await db.ref('pushState/last').set(now);
  const {devices, gone} = await devicesOf(db);
  const admins = (await val(db, 'admins')) ?? {};
  const users = {};
  for (const uid of Object.keys(devices)) {
    const [username, cls, disabled, lead, name, cleared] = await Promise.all(
      ['username', 'class', 'disabled', 'lead', 'name', 'prefs/notesCleared'].map((k) => val(db, `users/${uid}/${k}`)),
    );
    const admin = admins[uid] === true;
    if (!admin && (typeof username !== 'string' || disabled === true)) continue;
    // From when they last got theirs (the first time: when they turned it on), a day back at most.
    const last = Math.max(num(state.users?.[uid]) || Math.min(...devices[uid].map((d) => d.at)), now - DAY);
    users[uid] = {admin, class: typeof cls === 'string' ? cls : undefined, lead: lead === true, name: typeof name === 'string' ? name : undefined, last, since: Math.max(last, num(cleared))};
  }
  const all = await notesOf(db, users, now);
  const send = await sender(db, dry);
  const done = {};
  const failed = {};
  const to = [];
  let sent = 0;
  for (const [uid, u] of Object.entries(users)) {
    const fresh = (all[uid] ?? []).filter((n) => n.at > (n.sure ? u.last : u.since) && n.at <= now + 60_000).sort((a, b) => Number(!!b.sure) - Number(!!a.sure) || b.at - a.at);
    done[`pushState/users/${uid}`] = now;
    if (!fresh.length) continue;
    const list = fresh.length > MAX_EACH ? [...fresh.slice(0, MAX_EACH - 1), {id: 'more', text: `Бас ${fresh.length - MAX_EACH + 1} шинэ мэдэгдэл байна`, href: u.admin ? '/admin' : '/'}] : fresh;
    to.push(uid);
    for (const n of list) {
      const theirs = devices[uid].filter((d) => d.device !== n.but);
      if (theirs.length) sent += await sendTo(send, uid, theirs, {title: 'Batnab', body: n.text, href: n.href, tag: n.id}, gone, failed);
    }
  }
  await db.ref().update({...done, ...gone});
  return {accounts: Object.keys(users).length, sent, removed: Object.keys(gone).length, failed, to};
}
