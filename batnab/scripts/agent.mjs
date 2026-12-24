// The agent («Agent» in the teacher's dashboard) splits photographed book pages into problems, and (with AGENT_JOBS=all,
// set by the workflow) reads the students' English: the essay a word title needs (englishEssays, lib/essay) and, once a
// month when a student asks, their whole vocabulary (englishReviews, lib/englishReview). Run by
// .github/workflows/batnab-agent.yml; this script does everything that touches the database:
//   plan            the runner was here; a request left behind is marked failed (or tried again); the oldest waiting one
//                   is taken (one at a time): a split's pages go to PAGES_DIR (1.jpg, 2.jpg, …); Claude's instructions
//                   to PROMPT_FILE; outputs `task` (its id) and `schema` (the answer's JSON schema)
//   saved <id>      Claude's answer, read from its run's file (EXEC), checked and kept (a split for the teacher to look
//                   at; an essay let through or sent back; a review for the student)
//   fail <id> <msg> it could not be done (a split: the teacher may try again; a student's: tried again, 3 times)
// Ids: a split's own («abc123»), an essay «e.<uid>.<level>», a review «r.<uid>».
// After one is done (read, failed or found without its pages) and more wait, the next run is started at once with the
// teacher's GitHub key (agentDispatch), so they do not wait for GitHub's schedule, which is often hours late.
// Each plan also sets a waiting password (scripts/passwords.mjs), sends what is new to the phones (scripts/push.mjs) and
// works out the week's problems as numbers for the weekly report (scripts/insights.mjs, at most every 3 hours).
// The repository and the workflow's logs are public: nothing read from the pages is printed. Against the emulators
// (FIREBASE_DATABASE_EMULATOR_HOST) it needs no credentials. Outputs go to $GITHUB_OUTPUT (printed when it isn't set).
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase, ServerValue} from 'firebase-admin/database';
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {updateInsights} from './insights.mjs';
import {setWaiting} from './passwords.mjs';
import {sendPushes} from './push.mjs';

const PROJECT = 'rgtbn-bb94f';
const emulated = !!process.env.FIREBASE_DATABASE_EMULATOR_HOST;
initializeApp({
  projectId: PROJECT,
  databaseURL: emulated ? `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}?ns=${PROJECT}-default-rtdb` : `https://${PROJECT}-default-rtdb.firebaseio.com`,
  ...(emulated ? {} : {credential: applicationDefault()}),
});
const db = getDatabase();
const tasks = db.ref('agentTasks');
const PROMPT = new URL('../agents/split.md', import.meta.url);
const PROMPTS = {essay: new URL('../agents/essay.md', import.meta.url), review: new URL('../agents/review.md', import.meta.url)};
/** The students' jobs too (the workflow that hands over the answer's schema says so). */
const ALL = process.env.AGENT_JOBS === 'all';
/** The teacher's notes read into each split: as many, and as long, as the site lets the teacher keep (lib/agents.ts). */
const MAX_NOTES = 20;
const NOTE_LEN = 300;

/** A request's id (the rules take only these). */
const ID = /^[a-z0-9]{6,24}$/;
const UID = '[A-Za-z0-9]{10,40}';
const ESSAY_ID = new RegExp(`^e\\.(${UID})\\.(w50|w250|w1000)$`);
const REVIEW_ID = new RegExp(`^r\\.(${UID})$`);
/** The word levels with an essay (as lib/essay LEVELS). */
const LEVELS = {
  w50: {name: 'Үгийн анчин', at: 50, need: 50, total: 150, cefr: 'A2'},
  w250: {name: 'Үгийн мэргэн', at: 250, need: 75, total: 250, cefr: 'B1'},
  w1000: {name: 'Үгийн мастер', at: 1000, need: 100, total: 350, cefr: 'B2'},
};
/** A student's job is tried this many times; then they are told to send it again. */
const TRIES = 3;
/** The words of one review, at most (their own lists first). */
const MAX_REVIEW_WORDS = 2000;

/** The answer Claude gives for each job (passed to Claude Code as its --json-schema). */
const obj = (properties) => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false});
const strings = (...keys) => ({type: 'array', items: obj(Object.fromEntries(keys.map((k) => [k, {type: 'string'}])))});
const box = obj({x0: {type: 'integer'}, y0: {type: 'integer'}, x1: {type: 'integer'}, y1: {type: 'integer'}});
const SCHEMAS = {
  split: {
    type: 'object',
    properties: {
      problems: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            page: {type: 'integer'},
            num: {type: 'integer'},
            boxes: {type: 'array', items: box},
            text: {type: 'string'},
            choices: {type: 'object', properties: Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map((k) => [k, {type: 'string'}])), additionalProperties: false},
          },
          required: ['page', 'num', 'boxes', 'text'],
          additionalProperties: false,
        },
      },
    },
    required: ['problems'],
    additionalProperties: false,
  },
  essay: obj({ok: {type: 'boolean'}, note: {type: 'string'}, fixes: strings('from', 'to', 'why')}),
  review: obj({
    level: {type: 'string', enum: ['A1', 'A2', 'B1', 'B2', 'C1']},
    summary: {type: 'string'},
    fixes: strings('en', 'mn', 'fix'),
    hard: strings('en', 'tip'),
    next: strings('en', 'mn'),
  }),
};
/** The job stops after 20 minutes: a request still being read after this was left behind. */
const STUCK = 30 * 60_000;
/** What one answer may hold, at most. */
const MAX_PROBLEMS = 80;
const MAX_TEXT = 3000;
const MAX_CHOICE = 500;

function output(name, value) {
  const text = String(value ?? '');
  if (text.includes('\n')) throw new Error(`output ${name} is more than one line`);
  if (!process.env.GITHUB_OUTPUT) return console.log(`${name}=${text}`);
  appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${text}\n`);
}

const log = (id, text) => tasks.child(`${id}/log`).push({text, at: ServerValue.TIMESTAMP});

/** Claude's instructions for the run, where the workflow tells Claude to read them. */
function writePrompt(prompt) {
  const out = process.env.PROMPT_FILE ?? '.agent/split.md';
  mkdirSync(dirname(out), {recursive: true});
  writeFileSync(out, prompt);
}

/**
 * Moves a split request from new to working in one step, so one the teacher dropped or removed meanwhile is neither
 * started nor brought back. Whether it was claimed.
 */
async function claim(id) {
  const r = await tasks.child(id).transaction((t) => {
    // null: not read yet (it is then called again with the stored value), or removed.
    if (t === null) return null;
    if (t.status !== 'new') return;
    return {...t, status: 'working', startedAt: Date.now(), error: null};
  });
  return r.committed && r.snapshot.val()?.status === 'working';
}

async function plan() {
  await db.ref('agentRunner').set({lastSeen: ServerValue.TIMESTAMP, claude: process.env.CLAUDE === 'true'});
  const now = Date.now();
  const all = Object.entries((await tasks.get()).val() ?? {}).filter(([id, t]) => ID.test(id) && t && typeof t === 'object' && t.kind === 'split');
  for (const [id, t] of all)
    if (t.status === 'working' && (t.startedAt ?? 0) < now - STUCK) {
      await tasks.child(id).update({status: 'failed', error: 'Хугацаа хэтэрч зогссон. Дахин оролдоно уу.'});
      t.status = 'failed';
    }
  // One at a time: the next waits until this one is read.
  if (process.env.CLAUDE !== 'true' || all.some(([, t]) => t.status === 'working')) return;
  const students = ALL ? await studentJobs(now) : [];
  if (students.some((j) => j.working)) return;
  const split = all.filter(([, t]) => t.status === 'new').map(([id, t]) => ({kind: 'split', id, t, at: t.at ?? 0}));
  const next = [...split, ...students].sort((a, b) => a.at - b.at)[0];
  if (!next) return;
  if (next.kind === 'essay') return startEssay(next);
  if (next.kind === 'review') return startReview(next);
  const {id, t} = next;
  // The teacher may have dropped or removed it since the list was read: started only if it is still new.
  if (!(await claim(id))) return 'dropped';
  const pages = Object.values((await db.ref(`agentPages/${id}`).get()).val() ?? {}).filter((p) => typeof p === 'string' && p.startsWith('data:image/jpeg;base64,'));
  if (!pages.length || pages.length !== t.pages) {
    await tasks.child(id).transaction((x) => (x ? {...x, status: 'failed', error: 'Хуудасны зураг дутуу байна. Дахин илгээнэ үү.'} : null));
    return 'dropped';
  }
  await log(id, 'Agent хуудсыг уншиж байна.');
  const dir = process.env.PAGES_DIR ?? '.agent/pages';
  mkdirSync(dir, {recursive: true});
  const files = pages.map((p, n) => {
    const file = join(dir, `${n + 1}.jpg`);
    writeFileSync(file, Buffer.from(p.slice(p.indexOf(',') + 1), 'base64'));
    return file;
  });
  // What the teacher said after checking earlier splits («Шүүмж»): every split follows it, so the agent does better.
  const notes = Object.values((await db.ref('agentNotes').get()).val() ?? {})
    .filter((n) => n && typeof n.text === 'string' && n.text.trim())
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    .slice(-MAX_NOTES)
    .map((n) => `- ${n.text.trim().slice(0, NOTE_LEN).replace(/\s+/g, ' ')}`);
  const told = notes.length
    ? `\n\n## What the teacher has told you\n\nThe teacher checked your earlier splits and asked for this. Follow it whenever it applies (it is about how to split the pages and write the problems, nothing else):\n\n${notes.join('\n')}`
    : '';
  writePrompt(`${readFileSync(PROMPT, 'utf8').trim()}${told}\n\n## The pages\n\n${files.map((f, n) => `- Page ${n + 1}: \`${f}\``).join('\n')}\n`);
  output('task', id);
  output('schema', JSON.stringify(SCHEMAS.split));
}

// ---- the students' jobs

const essayRef = (uid, goal) => db.ref(`englishEssays/${uid}/${goal}`);
const reviewRef = (uid) => db.ref(`englishReviews/${uid}`);
/** Nothing of theirs waits any more: the teacher's site stops starting the agent for them. */
async function doneWith(uid) {
  const [essays, review] = await Promise.all([db.ref(`englishEssays/${uid}`).get(), reviewRef(uid).get()]);
  const waits = Object.values(essays.val() ?? {}).some((e) => e?.status === 'sent') || review.val()?.status === 'sent';
  if (!waits) await db.ref(`agentWaiting/${uid}`).remove();
}
const GIVE_UP = 'Claude уншиж чадсангүй. Дахин илгээнэ үү.';
/** Left as it was asked, for another go (true), or, tried enough, given back. */
async function again(kind, uid, goal) {
  const ref = kind === 'essay' ? essayRef(uid, goal) : reviewRef(uid);
  const x = (await ref.get()).val();
  if (!x || x.status !== 'sent') return false;
  if ((x.tries ?? 0) >= TRIES) {
    await ref.update(kind === 'essay' ? {status: 'back', note: GIVE_UP, fixes: null, startedAt: null, checkedAt: ServerValue.TIMESTAMP} : {status: 'failed', startedAt: null});
    await doneWith(uid);
    return false;
  }
  await ref.update({startedAt: null});
  return true;
}

/** The essays and reviews asked for: each with when, and whether a run is on it now. Ones left behind go again. */
async function studentJobs(now) {
  const [essays, reviews] = await Promise.all([db.ref('englishEssays').get(), db.ref('englishReviews').get()]);
  const jobs = [];
  for (const [uid, mine] of Object.entries(essays.val() ?? {}))
    for (const goal of Object.keys(LEVELS)) {
      const e = mine?.[goal];
      if (new RegExp(`^${UID}$`).test(uid) && e?.status === 'sent' && typeof e.text === 'string') jobs.push({kind: 'essay', uid, goal, x: e, at: e.at ?? 0});
    }
  for (const [uid, r] of Object.entries(reviews.val() ?? {}))
    if (new RegExp(`^${UID}$`).test(uid) && r?.status === 'sent') jobs.push({kind: 'review', uid, x: r, at: r.at ?? 0});
  const out = [];
  for (const j of jobs) {
    const started = j.x.startedAt ?? 0;
    if (started && started >= now - STUCK) out.push({...j, working: true});
    else if (!started) out.push(j);
    else if (await again(j.kind, j.uid, j.goal)) out.push({...j, x: {...j.x, startedAt: null}});
  }
  return out;
}

const words = (text) => (String(text).match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []).length;
/** A student's text inside the tags it is given in: no tag of that name left in it to end them early. */
const inTag = (tag, text) => `<${tag}>\n${String(text).replace(new RegExp(`</?\\s*${tag}\\s*>`, 'gi'), '')}\n</${tag}>`;
const fill = (template, values) => template.replace(/\{([A-Z]+)\}/g, (m, k) => (k in values ? String(values[k]) : m));

async function startEssay({uid, goal, x}) {
  const L = LEVELS[goal];
  const ref = essayRef(uid, goal);
  const used = String(x.words ?? '')
    .split(',')
    .map((w) => w.trim())
    .filter(Boolean);
  // The site counted; counted again here, plainly, so a short one is not sent to Claude.
  if (words(x.text) < L.total || used.length < L.need) {
    await ref.update({status: 'back', note: `Дор хаяж ${L.total} үг, өөрийн ${L.need} үг хэрэгтэй. Нэмээд дахин илгээнэ үү.`, fixes: null, startedAt: null, checkedAt: ServerValue.TIMESTAMP});
    await doneWith(uid);
    return 'dropped';
  }
  await ref.update({startedAt: ServerValue.TIMESTAMP, tries: (x.tries ?? 0) + 1});
  const head = fill(readFileSync(PROMPTS.essay, 'utf8').trim(), {NAME: L.name, AT: L.at, CEFR: L.cefr, TOTAL: L.total, NEED: L.need});
  writePrompt(`${head}\n\n## The student's words the site found in it (${used.length})\n\n${used.join(', ')}\n\n## The essay\n\n${inTag('essay', x.text)}\n`);
  output('task', `e.${uid}.${goal}`);
  output('schema', JSON.stringify(SCHEMAS.essay));
}

/** How well a word is known, from its record (lib/englishQuiz unpackSeen, levelOf). */
function known(v) {
  let i = null;
  let w = 0;
  if (typeof v === 'string') {
    const p = v.split(',').map(Number);
    if (p.length === 6 && p.every(Number.isFinite)) [i, w] = [p[0], p[4]];
  } else if (v && typeof v === 'object' && typeof v.i === 'number') [i, w] = [v.i, typeof v.w === 'number' ? v.w : 0];
  return {how: i === null ? 'new' : i >= 180 ? 'mastered' : i >= 21 ? 'learned' : 'learning', w};
}
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\s|]+/g, ' ').trim().slice(0, max) : '');

async function startReview({uid, x}) {
  const ref = reviewRef(uid);
  const [mine, own, learnAll, sets] = await Promise.all(['englishMine', 'englishWords', 'englishLearn'].map((p) => db.ref(`${p}/${uid}`).get()).concat(db.ref('englishSets').get()));
  const learn = learnAll.val() ?? {};
  const lists = [];
  for (const [sid, head] of Object.entries(mine.val() ?? {})) lists.push({title: clean(head?.title, 80) || 'Тэмдэглэл', who: 'own', words: own.val()?.[sid] ?? {}, learn: learn[sid] ?? {}});
  // The class lists they study (the ones they have started).
  for (const [sid, head] of Object.entries(sets.val() ?? {}))
    if (head?.published && learn[sid]) lists.push({title: clean(head.title, 80) || 'Ангийн үгс', who: 'class', words: (await db.ref(`englishSetWords/${sid}`).get()).val() ?? {}, learn: learn[sid]});
  let left = MAX_REVIEW_WORDS;
  const parts = [];
  for (const l of lists) {
    const lines = [];
    for (const [wid, w] of Object.entries(l.words)) {
      if (left <= 0) break;
      const en = clean(w?.en, 100);
      if (!en) continue;
      const k = known(l.learn[wid]);
      lines.push(`${en} | ${clean(w?.mn, 120)} | ${k.how} | ${k.w}`);
      left--;
    }
    if (lines.length) parts.push(`### ${l.title} (${l.who})\n\n${lines.join('\n')}`);
  }
  if (!parts.length) {
    await ref.update({status: 'failed', startedAt: null});
    await doneWith(uid);
    return 'dropped';
  }
  await ref.update({startedAt: ServerValue.TIMESTAMP, tries: (x.tries ?? 0) + 1});
  writePrompt(`${readFileSync(PROMPTS.review, 'utf8').trim()}\n\n## Their words\n\n${inTag('words', parts.join('\n\n'))}\n`);
  output('task', `r.${uid}`);
  output('schema', JSON.stringify(SCHEMAS.review));
}

/** A Claude Code run's last word (its execution file: the SDK's messages), or null. */
function resultOf(file) {
  try {
    const messages = JSON.parse(readFileSync(file, 'utf8'));
    return (Array.isArray(messages) ? messages : []).findLast((m) => m && m.type === 'result') ?? null;
  } catch {
    return null;
  }
}

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** One problem as kept: its page from 0, a number, 1–3 boxes in thousandths of the page, its text and choices. */
function problemOf(p, pages) {
  if (!p || typeof p !== 'object') return null;
  const page = int(p.page, 1, pages);
  if (page === null) return null;
  const boxes = (Array.isArray(p.boxes) ? p.boxes : [])
    .slice(0, 3)
    .map((b) => ({x0: int(b?.x0, 0, 1000), y0: int(b?.y0, 0, 1000), x1: int(b?.x1, 0, 1000), y1: int(b?.y1, 0, 1000)}))
    .filter((b) => b.x0 !== null && b.y0 !== null && b.x1 !== null && b.y1 !== null && b.x1 - b.x0 >= 5 && b.y1 - b.y0 >= 5);
  if (!boxes.length) return null;
  const choices = Object.fromEntries(['A', 'B', 'C', 'D', 'E'].flatMap((k) => (text(p.choices?.[k], MAX_CHOICE) ? [[k, text(p.choices[k], MAX_CHOICE)]] : [])));
  return {page: page - 1, num: int(p.num, 1, 9999) ?? 1, boxes, text: text(p.text, MAX_TEXT), ...(Object.keys(choices).length ? {choices} : {})};
}

/** Up to `max` of an answer's list, each with these keys as short strings (those with the first one empty left out). */
const listOf = (v, max, keys, len = 300) =>
  (Array.isArray(v) ? v : [])
    .map((x) => Object.fromEntries(keys.map((k) => [k, text(x?.[k], len)])))
    .filter((x) => x[keys[0]])
    .slice(0, max);

async function savedEssay(uid, goal) {
  const ref = essayRef(uid, goal);
  const e = (await ref.get()).val();
  if (!e || e.status !== 'sent') return;
  const answer = resultOf(process.env.EXEC ?? '')?.structured_output;
  const note = text(answer?.note, 1500);
  if (typeof answer?.ok !== 'boolean' || !note) return again('essay', uid, goal);
  const fixes = listOf(answer.fixes, 10, ['from', 'to', 'why']);
  await ref.update({status: answer.ok ? 'ok' : 'back', note, fixes: fixes.length ? fixes : null, startedAt: null, checkedAt: ServerValue.TIMESTAMP});
  await doneWith(uid);
}

async function savedReview(uid) {
  const ref = reviewRef(uid);
  const r = (await ref.get()).val();
  if (!r || r.status !== 'sent') return;
  const answer = resultOf(process.env.EXEC ?? '')?.structured_output;
  const level = ['A1', 'A2', 'B1', 'B2', 'C1'].includes(answer?.level) ? answer.level : null;
  const summary = text(answer?.summary, 1500);
  if (!level || !summary) return again('review', uid);
  await ref.update({
    status: 'done',
    level,
    summary,
    fixes: listOf(answer.fixes, 15, ['en', 'mn', 'fix']),
    hard: listOf(answer.hard, 8, ['en', 'tip']),
    next: listOf(answer.next, 20, ['en', 'mn'], 120),
    startedAt: null,
    doneAt: ServerValue.TIMESTAMP,
  });
  await doneWith(uid);
}

async function saved(id) {
  const e = ESSAY_ID.exec(id);
  if (e) return savedEssay(e[1], e[2]);
  const r = REVIEW_ID.exec(id);
  if (r) return savedReview(r[1]);
  const t = (await tasks.child(id).get()).val();
  if (!t) return;
  const run = resultOf(process.env.EXEC ?? '');
  const answer = run?.structured_output;
  const problems = (Array.isArray(answer?.problems) ? answer.problems : []).map((p) => problemOf(p, t.pages)).filter(Boolean).slice(0, MAX_PROBLEMS);
  const cost = Number(run?.total_cost_usd);
  const spent = cost > 0 && cost < 100 ? Math.round(((Number(t.spent) || 0) + cost) * 10000) / 10000 : (t.spent ?? null);
  if (!problems.length) {
    await tasks.child(id).update({status: 'failed', spent, error: run?.structured_output ? 'Хуудаснаас дугаартай бодлого олдсонгүй. Зураг тод, бүтэн эсэхийг шалгаад дахин илгээнэ үү.' : 'Agent хуудсыг уншиж чадсангүй. Дахин оролдоно уу.'});
    await log(id, 'Амжилтгүй боллоо.');
    return;
  }
  await tasks.child(id).update({status: 'review', spent, error: null, result: {problems, at: ServerValue.TIMESTAMP}});
  await log(id, `${problems.length} бодлого хуваалаа. Таны шалгахыг хүлээж байна.`);
}

async function fail(id, message) {
  const e = ESSAY_ID.exec(id);
  if (e) return again('essay', e[1], e[2]);
  const r = REVIEW_ID.exec(id);
  if (r) return again('review', r[1]);
  await tasks.child(id).update({status: 'failed', error: String(message || 'Алдаа гарлаа.').slice(0, 1500)});
  await log(id, 'Амжилтгүй боллоо.');
}

/** Whether any job waits for a run (a student's, only where this workflow does them). */
async function waiting() {
  if (Object.entries((await tasks.get()).val() ?? {}).some(([id, t]) => ID.test(id) && t && t.kind === 'split' && t.status === 'new')) return true;
  return ALL && (await studentJobs(Date.now())).some((j) => !j.working);
}

/**
 * The next run, started now while requests wait (with the teacher's key; without one, GitHub's schedule takes them).
 * The key is never printed: only whether GitHub took it.
 */
async function next() {
  const token = (await db.ref('agentDispatch/token').get()).val();
  if (typeof token !== 'string' || !token || !(await waiting())) return;
  const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  const repo = process.env.GITHUB_REPOSITORY ?? 'tuvshinbayaraas-collab/-';
  try {
    const r = await fetch(`${api}/repos/${repo}/actions/workflows/batnab-agent.yml/dispatches`, {
      method: 'POST',
      headers: {Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json'},
      body: JSON.stringify({ref: 'main'}),
    });
    console.log(r.status === 204 ? 'next run: started' : `next run: not started (${r.status})`);
  } catch {
    console.log('next run: not started');
  }
}

const [cmd, id, arg] = process.argv.slice(2);
const job = {plan, saved, fail}[cmd];
if (!job || (cmd !== 'plan' && !ID.test(id ?? '') && !ESSAY_ID.test(id ?? '') && !REVIEW_ID.test(id ?? ''))) {
  console.error('usage: agent.mjs plan | saved <id> | fail <id> <message>');
  process.exit(2);
}
try {
  // A new password the teacher gave a student, should its own run not have come (scripts/passwords.mjs).
  if (cmd === 'plan') await setWaiting(db, getAuth());
  // What is new goes to the phones (scripts/push.mjs); its trouble never stops the agent.
  if (cmd === 'plan')
    await sendPushes(db).then(
      (r) =>
        console.log(
          r.skipped
            ? 'push: just sent'
            : `push: ${r.accounts} accounts, ${r.sent} sent, ${r.removed} devices off${Object.keys(r.failed).length ? `, not sent: ${Object.entries(r.failed).map(([c, n]) => `${c} ×${n}`).join(', ')}` : ''}`,
        ),
      (e) => console.log(`push: failed (${e?.code ?? e?.name ?? 'error'})`),
    );
  // The week's problems as numbers for the weekly report (scripts/insights.mjs); its trouble never stops the agent.
  if (cmd === 'plan')
    await updateInsights(db).then(
      (r) => console.log(r.skipped ? 'insights: worked out lately' : `insights: ${r.weeks} weeks worked out`),
      (e) => console.log(`insights: failed (${e?.code ?? e?.name ?? 'error'})`),
    );
  const took = await (cmd === 'plan' ? plan() : job(id, arg));
  // Done with one (or the one taken could not be read): the next, if any wait. Not while one is being read.
  if (cmd !== 'plan' || took === 'dropped') await next();
  process.exit(0);
} catch (e) {
  console.error(e);
  process.exit(1);
}
