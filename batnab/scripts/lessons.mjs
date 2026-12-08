// Step lessons («Алхамт хичээл») kept as files in batnab/lessons/*.json, added to the site by the deploy (setup.mjs),
// for when the teacher can't add a file in the dashboard (its «Файлаас оруулах» takes the same files). Each file goes
// in once: lessonImports/{file id} marks it, so a lesson the teacher deletes or renames later is not brought back.
// It only adds (new lesson ids, nothing there is changed), checks every step first, skips a title already on the
// site, and links each lesson to its topic by words in the topic's title («Нэгж 3»), as the dashboard does. Then it
// reads the lessons back with a student's rights (the database rules as for that student: nothing written), so what
// students get is checked too. The logs are public: only counts and lesson titles are printed.
import {readdirSync, readFileSync} from 'node:fs';
import {initializeApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';

const DIR = new URL('../lessons/', import.meta.url);
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const LIMIT = {title: 80, note: 300, text: 3000, ask: 600, why: 2000, t: 300, choiceWhy: 1000, answer: 40};
const SLIDERS = {line: {a: [-3, 3], h: [-5, 5]}, parabola: {a: [-2, 2], h: [-5, 5], k: [-5, 5]}, abs: {a: [-2, 2], h: [-5, 5], k: [-5, 5]}};

const only = (o, keys, where) => {
  const extra = Object.keys(o).filter((k) => !keys.includes(k));
  if (extra.length) throw new Error(`${where}: unknown ${extra.join(',')}`);
};
const text = (v, max, where, need = false) => {
  if (v === undefined && !need) return;
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error(`${where}: text missing or too long`);
};
function shape(s, where) {
  if (!s || !SLIDERS[s.kind]) throw new Error(`${where}: graph kind`);
  only(s, ['kind', 'a', 'h', 'k'], where);
  for (const p of ['a', 'h', 'k']) {
    const r = SLIDERS[s.kind][p];
    if (typeof s[p] !== 'number' || (r ? s[p] < r[0] || s[p] > r[1] : s[p] !== 0)) throw new Error(`${where}: ${p} off its slider`);
  }
}
/** The same checks as the dashboard (lib/lessons stepReady), and nothing the rules would refuse. */
function checkStep(s, where) {
  only(s, ['kind', 'text', 'fig', 'ask', 'choices', 'answer', 'start', 'goal', 'vary', 'why'], where);
  text(s.text, LIMIT.text, where, s.kind === 'read');
  text(s.ask, LIMIT.ask, where, s.kind === 'choice' || s.kind === 'number');
  text(s.why, LIMIT.why, where);
  if (s.fig) shape(s.fig, where);
  if (s.kind === 'read') return;
  if (s.kind === 'choice') {
    const c = s.choices;
    if (!Array.isArray(c) || c.length < 2 || c.length > 6 || c.filter((x) => x.ok === true).length !== 1) throw new Error(`${where}: choices`);
    c.forEach((x) => {
      only(x, ['t', 'ok', 'why'], where);
      text(x.t, LIMIT.t, where, true);
      text(x.why, LIMIT.choiceWhy, where);
    });
  } else if (s.kind === 'number') text(s.answer, LIMIT.answer, where, true);
  else if (s.kind === 'slide') {
    shape(s.start, where);
    shape(s.goal, where);
    if (s.start.kind !== s.goal.kind || typeof s.vary !== 'string' || !/^[ahk]{1,3}$/.test(s.vary)) throw new Error(`${where}: slide`);
  } else throw new Error(`${where}: step kind`);
}

/** The topic a lesson names («Нэгж 3»): its title has those words (not «Нэгж 30»); open ones and originals first. */
function topicFor(words, topics) {
  if (!words) return '';
  const re = new RegExp(`${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9])`, 'i');
  const hits = Object.entries(topics ?? {})
    .filter(([, t]) => typeof t?.title === 'string' && re.test(t.title))
    .sort(([, a], [, b]) => +(b.published === true) - +(a.published === true) || +/хуулбар/.test(a.title) - +/хуулбар/.test(b.title) || a.title.length - b.title.length);
  return hits[0]?.[0] ?? '';
}

/** A student to read as: has a login name, is not a teacher, not turned off (nobody's name is printed). */
async function aStudent(db) {
  const admins = (await db.ref('admins').get()).val() ?? {};
  const users = (await db.ref('users').limitToFirst(40).get()).val() ?? {};
  return Object.keys(users).find((uid) => !admins[uid] && users[uid]?.username && users[uid]?.disabled !== true) ?? null;
}

export async function importLessons(db, options) {
  let files;
  try {
    files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
  } catch {
    return;
  }
  for (const name of files) {
    const file = JSON.parse(readFileSync(new URL(name, DIR), 'utf8'));
    if (file.app !== 'batnab-lessons' || !ID.test(file.id ?? '') || !Array.isArray(file.lessons)) throw new Error(`${name}: not a lessons file`);
    const titles = file.lessons.map((l) => l.title);
    const mark = (await db.ref(`lessonImports/${file.id}`).get()).val();
    if (mark) console.log(`Lessons ${file.id}: added before (${mark.n} lessons), not again`);
    else {
      file.lessons.forEach((l, i) => {
        only(l, ['title', 'note', 'topicTitle', 'published', 'steps'], `${name} #${i + 1}`);
        text(l.title, LIMIT.title, `${name} #${i + 1}`, true);
        text(l.note, LIMIT.note, l.title);
        if (!Array.isArray(l.steps) || !l.steps.length || l.steps.length > 30) throw new Error(`${l.title}: steps`);
        l.steps.forEach((s, k) => checkStep(s, `${l.title} step ${k + 1}`));
      });
      const list = (await db.ref('lessonList').get()).val() ?? {};
      const have = new Set(Object.values(list).map((l) => l?.title?.trim()));
      const fresh = file.lessons.filter((l) => !have.has(l.title.trim()));
      const topics = (await db.ref('topics').get()).val() ?? {};
      const after = Math.max(Date.now(), ...Object.values(list).map((l) => (typeof l?.order === 'number' ? l.order : 0)));
      const write = {};
      fresh.forEach((l, i) => {
        const id = db.ref('lessonList').push().key;
        if (list[id]) throw new Error('lesson id taken');
        const topic = topicFor(l.topicTitle ?? '', topics);
        write[`lessonList/${id}`] = {title: l.title.trim(), ...(l.note ? {note: l.note.trim()} : {}), ...(topic ? {topic} : {}), at: Date.now(), order: after + i + 1, n: l.steps.length, ...(l.published ? {published: true} : {})};
        write[`lessons/${id}/steps`] = l.steps;
        console.log(`  ${l.title}: ${l.steps.length} steps${l.published ? ', published' : ''}${topic ? ', topic linked' : l.topicTitle ? ', no topic found' : ''}`);
      });
      write[`lessonImports/${file.id}`] = {at: Date.now(), n: fresh.length};
      await db.ref().update(write);
      console.log(`Lessons ${file.id}: ${fresh.length} added${fresh.length < titles.length ? `, ${titles.length - fresh.length} already there` : ''}`);
    }

    // As a student: the published lessons and each of this file's lessons' steps, under the rules.
    const uid = await aStudent(db);
    if (!uid) {
      console.log('Lessons: no student account to read as');
      continue;
    }
    const app = initializeApp({...options, databaseAuthVariableOverride: {uid}}, `student-${file.id}`);
    const sdb = getDatabase(app);
    const open = (await sdb.ref('lessonList').orderByChild('published').equalTo(true).get()).val() ?? {};
    const mine = Object.entries(open).filter(([, l]) => titles.includes(l.title));
    let steps = 0;
    const bad = [];
    for (const [id, l] of mine) {
      const st = (await sdb.ref(`lessons/${id}/steps`).get()).val();
      const n = Array.isArray(st) ? st.length : Object.keys(st ?? {}).length;
      steps += n;
      if (n !== l.n) bad.push(l.title);
    }
    const wanted = file.lessons.filter((l) => l.published).length;
    const line = `Lessons ${file.id}, read as a student: ${mine.length}/${wanted} published lessons, ${steps} steps${bad.length ? `; steps missing in ${bad.join(', ')}` : ''}`;
    console.log(mine.length === wanted && !bad.length ? line : `${process.env.GITHUB_ACTIONS ? '::warning::' : 'WARNING: '}${line}`);
  }
}
