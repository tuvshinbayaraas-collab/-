// What students find hard, from the numbers scripts/insights.mjs keeps (insights/{week}), for the weekly report on the
// problems: which questions, topics and bank folders go wrong most, in which of the 9 parts of the syllabus
// (src/tests/skills.ts), with each test question's hint (src/tests/hints.ts: the rule it needs, never its answer), why
// students say they got things wrong, where they asked the teacher, and how much they practised. It only reads, and the
// numbers carry no names. Don't commit what it prints.
//   node check/insights.cjs          the last finished week (Saturday to Friday), next to the one before it, and this one
// INSIGHTS_DB: another database, e.g. the emulator: INSIGHTS_DB='http://127.0.0.1:9000/?ns=rgtbn-bb94f-default-rtdb'
const fs = require('fs');
const path = require('path');

const LIVE = 'https://rgtbn-bb94f-default-rtdb.firebaseio.com/';
const DAY = 864e5;
const WEEK = 7 * DAY;
const ANCHOR = 144e6;
const weekOf = (t) => t - ((t - ANCHOR) % WEEK);
const date = (t) => new Date(t + 8 * 3600e3).toISOString().slice(5, 10).replace('-', '.');
const WHY = {formula: 'Томьёо мартсан', calc: 'Тооцоонд алдсан', read: 'Нөхцөлийг буруу уншсан', guess: 'Таасан', none: 'шалтгаан тэмдэглээгүй'};

/** A file of src/tests (plain data, no imports) run as a module: its exports. */
function load(file) {
  const ts = require(require.resolve('typescript', {paths: [path.join(__dirname, '..')]}));
  const src = fs.readFileSync(path.join(__dirname, '../src/tests', file), 'utf8');
  const js = ts.transpileModule(src, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const m = {exports: {}};
  new Function('module', 'exports', js)(m, m.exports);
  return m.exports;
}

async function read(db, from) {
  const url = new URL(db);
  url.pathname = url.pathname.replace(/\/?$/, '/insights.json');
  url.searchParams.set('orderBy', '"$key"');
  url.searchParams.set('startAt', `"${from}"`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`insights: ${res.status} ${await res.text()}`);
  return (await res.json()) ?? {};
}

function report(all, now = Date.now()) {
  const {SKILLS, skillOf} = load('skills.ts');
  const {hintOf} = load('hints.ts');
  const titles = Object.fromEntries([...fs.readFileSync(path.join(__dirname, '../src/tests/index.ts'), 'utf8').matchAll(/\{id: '([0-9A-Za-z]+)', title: '([^']+)'/g)].map((m) => [m[1], m[2]]));
  const strip = (s) => String(s).replace(/\s+/g, ' ').trim();
  const out = [];
  const say = (s = '') => out.push(s);

  // The 9 parts, over every test question with a share: answers wrong / answers.
  const parts = (w) => {
    const by = {};
    for (const kind of ['tests', 'exams'])
      for (const [test, t] of Object.entries(w?.[kind] ?? {}))
        for (const [q, wrong] of Object.entries(t.q ?? {})) {
          const s = skillOf(test, Number(q.slice(1)) - 1);
          if (!s) continue;
          const b = (by[s] ??= {n: 0, w: 0});
          b.n += t.n;
          b.w += (wrong / 100) * t.n;
        }
    return by;
  };

  const week = (start, w, prev, label) => {
    say(`## ${label}: ${date(start)}–${date(start + 6 * DAY)}${w ? `, worked out ${new Date(w.at).toISOString().slice(0, 16)}Z` : ''}`);
    if (!w) return say('No numbers for this week yet (the agent works them out on its runs).\n');
    const p = w.practice ?? {};
    say(`Active students: ${w.students ?? 0}. Daily practice: ${p.days ?? 0} days by ${p.students ?? 0} students; ${p.learned ?? 0} problems learned in the notebook.`);
    const by = parts(w);
    const was = parts(prev);
    const rows = Object.entries(by)
      .map(([s, b]) => ({s, wrong: Math.round((b.w / b.n) * 100), n: b.n, was: was[s] ? Math.round((was[s].w / was[s].n) * 100) : null}))
      .sort((a, b) => b.wrong - a.wrong);
    if (rows.length) {
      say('\nThe 9 parts, % of answers wrong (tests and exams, first tries), the week before in brackets:');
      for (const r of rows) say(`- ${SKILLS[r.s]}: ${r.wrong}% of ${r.n}${r.was !== null ? ` (${r.was}%)` : ''}`);
    }
    for (const kind of ['tests', 'exams']) {
      const ts = Object.entries(w[kind] ?? {});
      if (!ts.length) continue;
      say(`\n${kind === 'tests' ? 'Tests handed in' : 'Exams'} (students, average):`);
      for (const [test, t] of ts.sort()) {
        say(`- ${titles[test] ?? test}: ${t.n} students${t.avg !== undefined ? `, average ${t.avg}%` : t.n < 3 ? ' (too few for shares)' : ', no key yet'}`);
        const hard = Object.entries(t.q ?? {})
          .map(([q, wrong]) => ({no: Number(q.slice(1)), wrong}))
          .filter((x) => x.wrong >= 50)
          .sort((a, b) => b.wrong - a.wrong);
        for (const h of hard) {
          const s = skillOf(test, h.no - 1);
          const hint = hintOf(test, h.no - 1);
          say(`    ${h.no}-р бодлого: ${h.wrong}% wrong${s ? ` · ${SKILLS[s]}` : ''}${hint ? ` · needs: ${strip(hint.hint)}` : ''}`);
        }
      }
    }
    const topics = Object.entries(w.topics ?? {}).sort((a, b) => (b[1].w ?? -1) - (a[1].w ?? -1));
    if (topics.length) {
      say('\nTopics (students this week / ever, % of first answers wrong; problems 50%+ wrong):');
      for (const [, t] of topics) {
        const hard = Object.entries(t.p ?? {})
          .filter(([, x]) => x.w >= 50)
          .sort((a, b) => b[1].w - a[1].w)
          .map(([no, x]) => `${no.slice(1)}-р ${x.w}% of ${x.n}`);
        say(`- ${t.title}: ${t.week}/${t.n}${t.w !== undefined ? `, ${t.w}% wrong` : ''}${hard.length ? `; hard: ${hard.join(', ')}` : ''}`);
      }
    }
    const bank = Object.entries(w.bank ?? {}).sort((a, b) => (a[1].ok ?? 101) - (b[1].ok ?? 101));
    if (bank.length) {
      say('\nProblem bank (answers this week; all answers, % right; the hardest by book number):');
      for (const [, f] of bank) {
        const hard = Object.values(f.hard ?? {}).map((x) => `${x.no ?? '?'}: ${x.ok}% of ${x.n}`);
        say(`- ${f.name}: ${f.week} this week; ${f.n}${f.ok !== undefined ? `, ${f.ok}% right` : ''}${hard.length ? `; hardest ${hard.join(', ')}` : ''}`);
      }
    }
    const why = Object.entries(w.why ?? {}).filter(([, n]) => n);
    if (why.length) say(`\nWhy the week's mistakes happened (the students' own word): ${why.map(([k, n]) => `${WHY[k] ?? k} ${n}`).join(', ')}`);
    const asked = [
      ...Object.entries(w.asked?.t ?? {}).flatMap(([test, qs]) => Object.entries(qs).map(([q, n]) => `${titles[test] ?? test} ${q.slice(1)}-р ×${n}`)),
      ...Object.entries(w.asked?.p ?? {}).flatMap(([tid, ps]) => Object.entries(ps).map(([no, n]) => `${w.topics?.[tid]?.title ?? 'сэдэв'} ${no.slice(1)}-р ×${n}`)),
    ];
    if (asked.length) say(`Asked the teacher about: ${asked.join(', ')}`);
    say('');
  };

  const current = weekOf(now);
  const last = current - WEEK;
  week(last, all[last], all[last - WEEK], 'Last week');
  week(current, all[current], all[last], 'This week so far');
  return out.join('\n');
}

async function summary(db = process.env.INSIGHTS_DB || LIVE, now = Date.now()) {
  const all = await read(db, weekOf(now) - 2 * WEEK);
  return {weeks: all, text: report(all, now)};
}

if (require.main === module)
  summary()
    .then((s) => console.log(s.text))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });

module.exports = {summary, report};
