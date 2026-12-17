// The week's problems as numbers only: what the students find hard, for the weekly report on it (Claude reads it on
// Sundays with check/insights.cjs and writes what to add and how to teach it). Worked out on the agent's runs
// (scripts/agent.mjs plan), at most every 3 hours, for this week and the one before (whose results the students'
// devices clear when they next open the site, so a test keeps the count that had the most students):
//   insights/{week} = {
//     at, students                       when it was worked out; how many active students there are
//     tests/{test}, exams/{test} = {n, avg?, q?: {q<no>: % wrong}}
//                                        students who handed the test in this week (their first try), or took it as
//                                        the week's exam; with its key, the average score (%) and each question's
//                                        share wrong (book order, from 1)
//     topics/{tid} = {title, week, n, w?, p?: {p<no>: {n, w}}}
//                                        students who answered in it this week; all first answers ever: students,
//                                        share wrong (the teacher's mark, else the key), and by problem
//     bank/{fid} = {name, week, n, ok?, hard?: {<pid>: {no?, n, ok}}}
//                                        answers this week; all answers (bankStats, kept by the teacher's
//                                        dashboard): how many, share right, the five hardest
//     why = {formula, calc, read, guess, none}   the reasons students gave for this week's mistakes (the notebook)
//     asked = {t/{test}/{q<no>}, p/{tid}/{p<no>}: n}   questions to the teacher this week, by problem
//     practice = {days, students, learned}       daily practice done this week (days, all students), by how many
//                                        students; problems learned in the notebook
//   }
// Anyone may read it (database.rules.json): no names, ids, answers or right answers. A share is given only once 3 or
// more students have answered (fewer: only how many). Nothing read is printed (the logs are public).
const K = 3;
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const UB = 8 * 3_600_000;
// A Saturday 00:00 in Ulaanbaatar (src/lib/week.ts).
const ANCHOR = 144_000_000;
const TEST = /^[0-9]{1,2}[AB]$/;
const SAFE = /^[A-Za-z0-9_-]{1,40}$/;

const weekOf = (t) => t - ((t - ANCHOR) % WEEK);
const pct = (a, b) => Math.round((a / b) * 100);
const obj = (v) => (v && typeof v === 'object' ? v : {});
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// As the site compares a written answer (src/lib/topics.ts normalize, verdict).
const normalize = (a) => a.trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').slice(0, 40);
const right = (a, key, mark) => (mark && typeof mark.ok === 'boolean' ? mark.ok : typeof key === 'string' && key ? a === key || normalize(a) === key : null);
// A topic's problem numbers, as the site gives them (src/lib/topics.ts problemNos).
function numbers(ps) {
  const first = ps[0]?.no;
  const run = typeof first === 'number' && ps.every((p, i) => p.no === undefined || p.no === first + i);
  return ps.map((_, i) => (run ? first + i : i + 1));
}

/** Each test's answers (one string per student) summed up: how many, and with the key the average and each question. */
function summary(byTest, keys) {
  const out = {};
  for (const [test, answers] of Object.entries(byTest)) {
    const n = answers.length;
    if (n < K) {
      out[test] = {n};
      continue;
    }
    const key = typeof keys[test] === 'string' ? keys[test] : '';
    const qs = [...key].map((k, i) => [k, i]).filter(([k]) => k && k !== '-');
    if (!qs.length) {
      out[test] = {n};
      continue;
    }
    const q = {};
    for (const [k, i] of qs) q[`q${i + 1}`] = pct(answers.filter((a) => a[i] !== k).length, n);
    const avg = Math.round(answers.reduce((s, a) => s + qs.filter(([k, i]) => a[i] === k).length / qs.length, 0) * (100 / n));
    out[test] = {n, avg, q};
  }
  return out;
}

/** One week worked out from what the database holds now. */
function weekFrom(week, d) {
  const {students, results, keys, exams, examAnswers, topics, topicKeys, progress, marks, mistakes, questions, stats, bankFolders, bankStats, bankProblems, bankAnswers} = d;
  const inWeek = (t) => num(t) !== null && weekOf(t) === week;

  // Tests handed in this week: each student's first try.
  const tried = {};
  for (const uid of students)
    for (const [test, byId] of Object.entries(obj(results[uid]))) {
      if (!TEST.test(test)) continue;
      const first = Object.values(obj(byId))
        .filter((r) => r && typeof r.answers === 'string' && inWeek(r.at))
        .sort((a, b) => a.at - b.at)[0];
      if (first) (tried[test] ??= []).push(first.answers);
    }
  // The week's exams (by when they started).
  const sat = {};
  for (const [test, e] of Object.entries(obj(exams))) {
    if (!TEST.test(test) || !inWeek(obj(e).start)) continue;
    for (const uid of students) {
      const a = obj(obj(examAnswers[test])[uid]).answers;
      if (typeof a === 'string' && a.replace(/-/g, '')) (sat[test] ??= []).push(a);
    }
  }

  // Topics: first answers, right or wrong by the teacher's mark or the key.
  const topicOut = {};
  for (const [tid, t] of Object.entries(obj(topics))) {
    if (!SAFE.test(tid) || typeof obj(t).title !== 'string') continue;
    const ps = (Array.isArray(t.problems) ? t.problems : Object.values(obj(t.problems))).filter((p) => p && typeof p.id === 'string');
    const nos = numbers(ps);
    let week = 0;
    let all = 0;
    let graded = 0;
    let wrong = 0;
    const p = {};
    for (const uid of students) {
      const mine = obj(obj(progress[uid])[tid]);
      const said = Object.values(mine).filter((x) => x && typeof x.a === 'string');
      if (!said.length) continue;
      all++;
      if (said.some((x) => inWeek(x.at))) week++;
    }
    ps.forEach((pr, i) => {
      let n = 0;
      let w = 0;
      for (const uid of students) {
        const x = obj(obj(progress[uid])[tid])[pr.id];
        if (!x || typeof x.a !== 'string') continue;
        const ok = right(x.a, obj(topicKeys[tid])[pr.id], obj(obj(marks[uid])[tid])[pr.id]);
        if (ok === null) continue;
        n++;
        if (!ok) w++;
      }
      graded += n;
      wrong += w;
      if (n >= K) p[`p${nos[i]}`] = {n, w: pct(w, n)};
    });
    if (!all) continue;
    topicOut[tid] = {title: t.title.slice(0, 80), week, n: all, ...(graded >= K ? {w: pct(wrong, graded)} : {}), ...(Object.keys(p).length ? {p} : {})};
  }

  // The bank: this week's answers by folder; all of them from bankStats, with the five hardest.
  const bankOut = {};
  const weekly = {};
  for (const uid of students)
    for (const a of Object.values(obj(bankAnswers[uid]))) if (a && typeof a.fid === 'string' && inWeek(a.at)) weekly[a.fid] = (weekly[a.fid] ?? 0) + 1;
  for (const [fid, f] of Object.entries(obj(bankFolders))) {
    if (!SAFE.test(fid) || typeof obj(f).name !== 'string') continue;
    const st = Object.entries(obj(bankStats[fid])).filter(([pid, s]) => SAFE.test(pid) && num(obj(s).n) && num(obj(s).ok) !== null);
    const n = st.reduce((s, [, x]) => s + x.n, 0);
    if (!n && !weekly[fid]) continue;
    const ok = st.reduce((s, [, x]) => s + x.ok, 0);
    const hard = Object.fromEntries(
      st
        .filter(([, x]) => x.n >= K)
        .sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)
        .slice(0, 5)
        .map(([pid, x]) => {
          const no = num(obj(obj(bankProblems[fid])[pid]).no);
          return [pid, {...(no !== null ? {no} : {}), n: x.n, ok: pct(x.ok, x.n)}];
        }),
    );
    bankOut[fid] = {name: f.name.slice(0, 80), week: weekly[fid] ?? 0, n, ...(n >= K ? {ok: pct(ok, n)} : {}), ...(Object.keys(hard).length ? {hard} : {})};
  }

  // The notebook: why this week's mistakes happened, and what was learned.
  const why = {formula: 0, calc: 0, read: 0, guess: 0, none: 0};
  let learned = 0;
  for (const uid of students)
    for (const m of Object.values(obj(mistakes[uid]))) {
      if (!m || typeof m !== 'object') continue;
      if (inWeek(m.at)) why[m.why in why && m.why !== 'none' ? m.why : 'none']++;
      if (inWeek(m.done)) learned++;
    }

  // Questions to the teacher this week, by problem.
  const asked = {};
  for (const uid of students)
    for (const q of Object.values(obj(questions[uid]))) {
      const c = obj(obj(q).ctx);
      if (!inWeek(obj(q).at) || typeof c.t !== 'string' || !SAFE.test(c.t)) continue;
      if (c.s === 't' && TEST.test(c.t) && /^[0-9]{1,2}$/.test(String(c.q))) {
        const at = ((asked.t ??= {})[c.t] ??= {});
        at[`q${Number(c.q) + 1}`] = (at[`q${Number(c.q) + 1}`] ?? 0) + 1;
      } else if (c.s === 'p') {
        const t = obj(topics[c.t]);
        const ps = (Array.isArray(t.problems) ? t.problems : Object.values(obj(t.problems))).filter((p) => p && typeof p.id === 'string');
        const i = ps.findIndex((p) => p.id === c.q);
        const key = i >= 0 ? `p${numbers(ps)[i]}` : 'p0';
        const at = ((asked.p ??= {})[c.t] ??= {});
        at[key] = (at[key] ?? 0) + 1;
      }
    }

  // Daily practice: the days in this week each student finished it.
  const dates = Array.from({length: 7}, (_, i) => new Date(week + UB + i * DAY).toISOString().slice(0, 10));
  let days = 0;
  let practising = 0;
  for (const uid of students) {
    const done = dates.filter((x) => obj(obj(stats[uid]).days)[x] !== undefined).length;
    days += done;
    if (done) practising++;
  }

  return {
    students: students.length,
    tests: summary(tried, keys),
    exams: summary(sat, keys),
    topics: topicOut,
    bank: bankOut,
    why,
    asked,
    practice: {days, students: practising, learned},
  };
}

/**
 * Works out this week and the one before and keeps them in insights/{week}; not again within 3 hours. A test keeps
 * the count with the most students (results are cleared after their week).
 */
export async function updateInsights(db, now = Date.now()) {
  const thisWeek = weekOf(now);
  const before = thisWeek - WEEK;
  const kept = obj((await db.ref('insights').orderByKey().startAt(String(before)).get()).val());
  if (num(obj(kept[thisWeek]).at) !== null && now - kept[thisWeek].at < 3 * 3_600_000) return {skipped: true};
  const paths = ['users', 'admins', 'results', 'keys', 'exams', 'examAnswers', 'topics', 'topicKeys', 'topicProgress', 'topicMarks', 'mistakes', 'questions', 'stats', 'bankFolders', 'bankStats', 'bankProblems', 'bankAnswers'];
  const v = Object.fromEntries(await Promise.all(paths.map(async (p) => [p, obj((await db.ref(p).get()).val())])));
  const students = Object.entries(v.users)
    .filter(([uid, u]) => !v.admins[uid] && typeof obj(u).username === 'string' && obj(u).disabled !== true)
    .map(([uid]) => uid);
  const d = {
    students,
    results: v.results,
    keys: v.keys,
    exams: v.exams,
    examAnswers: v.examAnswers,
    topics: v.topics,
    topicKeys: v.topicKeys,
    progress: v.topicProgress,
    marks: v.topicMarks,
    mistakes: v.mistakes,
    questions: v.questions,
    stats: v.stats,
    bankFolders: v.bankFolders,
    bankStats: v.bankStats,
    bankProblems: v.bankProblems,
    bankAnswers: v.bankAnswers,
  };
  const ops = {};
  for (const week of [before, thisWeek]) {
    const fresh = weekFrom(week, d);
    const old = obj(kept[week]);
    for (const part of ['tests', 'exams'])
      for (const [test, s] of Object.entries(obj(old[part]))) if ((num(obj(s).n) ?? 0) > (fresh[part][test]?.n ?? 0)) fresh[part][test] = s;
    ops[`insights/${week}`] = {at: now, ...fresh};
  }
  await db.ref().update(ops);
  return {weeks: 2, students: students.length};
}
