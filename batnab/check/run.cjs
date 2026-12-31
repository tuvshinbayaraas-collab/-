// The site's own check, on local emulators with made-up data (never the live site or its data).
//   npm run check            small: typecheck, build, every page as a student (phone, dark) and the teacher (computer,
//                            light): no page errors or error screens, axe (serious and critical), no sideways scroll at 320px.
//   npm run check -- --big   also both looks for both, 200% text, the database rules' main locks, the page counts
//                            (lib/usage), the week's problem numbers (scripts/insights.mjs), the agent runner's start
//                            of a request (scripts/agent.mjs) and a few flows (answer a
//                            problem, the problem cards' equal choice columns and helper row, the notebook, its hint before answering and «Яагаад алдсан бэ?» after it, the class goal,
//                            the home page's one filled button, /daily (its set,
//                            one problem at a time, why one went wrong), the home page, the topics page and a topic before the
//                            database answers (a topic's answers late: its map folded on a phone), change the profile and
//                            undo, the «Ойлголоо» marks, a game's best per account on a shared phone,
//                            the teacher's key sheet when a key changes elsewhere, a test taken: its answers kept and stored
//                            once, the number bar and the sticky bar, the page left counted, the score, the finished page
//                            (short, no sideways scroll, no tap under 44px), the teacher's preview, the results page with a
//                            week's attempts: short, the list first, six rows and «Бүгдийг харах», folds, keys held back, the
//                            games page with its duels and boards: short, no tap under 44px, a long name wrapping, nothing wrong
//                            shown while its data is late, its heading at once, nothing written by opening it, the invite
//                            sheet's «Invite» with nobody chosen: quiet, not disabled or faded, 44px, 4.5:1 in both looks,
//                            and pressed it says what is missing and writes nothing; playing: «Цаггүй дасгал», the slips again, the
//                            place in the class, only the class's scores read, «Өнцөг ол»'s pictures measured; «Англи хэл»: a
//                            note, its words, a typed quiz; the profile page (/profile) with 9 medals
//                            and 11 badges: short, drawn at once with a pulse for what is still coming (never «Одоогоор амжилт
//                            алга» before it has come, the name unchanged, even with the database 5s late), «Амжилтууд» folded,
//                            the first 3 medals, no tap under 44px, no sideways scroll, both looks and every profile colour,
//                            and what others see of the same student as before, the badges' strip at the picture's side inside the
//                            card at 320px and 200% text); «Профайл засах» (/profile?edit=1) and its sheets: short (412px: 1270px or
//                            less, rows 62px or less), tiles showing the picks, the focus back to what opened a sheet, no tap under 44px and nothing cut with «…» in the page and every sheet (the
//                            picture's and its crop view too), no sideways scroll (320px, 200% text), both looks; nothing written
//                            («Хадгалах», «Арилгах», Enter) before the database has answered: quiet button, one line, the sheet and
//                            what was typed kept, and written once it has; nothing locked, open or titled before what is earned has
//                            come (a tap says it is being looked up; a pulse for the titles) and right when it has; «Идэвх», the badge to
//                            go for next, a classmate's streak and «Duel» on their profile, «Бэлэн загвар» and its undo; the picture's
//                            «Хадгалах» and the password's «Солих» quiet (aria-disabled, not faded) and saying why when pressed;
//                            the problem bank (/bank) with 12 answers: short (400px or less at 412px), the daily card one line near the top,
//                            «Миний ахиц» one folded line opening to the same numbers, no tap under 44px, headings in order, no name cut
//                            with «…», no sideways scroll, drawn at once with the database 5s late and nothing wrong shown, the ЭЕШ table
//                            opening a folder, the teacher's preview, an answer and the daily streak written only once the session is live;
//                            at 320px with 200% text the main student pages don't scroll sideways at all;
//                            the student's questions (/questions): problems folded, freshest answer first, nothing written before live;
//                            notifications asked once, after the day's practice or a gift, not on the first visit; the streak's one day off a week, «Winter Pass» (/ayan) before, in and after its days: the points
//                            counted and kept, a reward put on, the home card, the teacher's list; the phones'
//                            notifications (scripts/push.mjs) and the evening's reminder (scripts/remind.mjs): to whom and which line;
//                            a teacher's sign-ins and a changed password (lib/signins, lib/session); a new password the
//                            teacher gives a student who forgot theirs (scripts/passwords.mjs);
//                            notes the student's buttons under 44px (not a failure: the list to work down).
//   CHECK_SEASON=1 …         the same with «Winter Pass» on (it began yesterday), whatever the day is.
// Needs firebase-tools (npx fetches it) and Playwright with its Chromium. Exit code 1 when anything failed.
const {spawn, execSync} = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {chromium, devices} = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const BIG = process.argv.includes('--big');
// The big check in two halves of about the same length, to run at the same time on two copies of the site (each with its
// own ports): --big --part=1 and --big --part=2.
const PART = Number(process.argv.find((x) => x.startsWith('--part='))?.slice(7) ?? 0);
const B = 'http://localhost:3458';
const DB = 'http://127.0.0.1:9000';
const NS = 'ns=rgtbn-bb94f-default-rtdb';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const PASS = 'check-only-1';
const DAY = 864e5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const failed = [];
const check = (name, ok, more = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !more ? '' : ' :: ' + String(more).slice(0, 600)}`);
  if (!ok) (fails++, failed.push(name));
};
const note = (text) => console.log(`     ${text}`);

// ---- servers: the emulators and the site (started here unless already up), stopped at the end
const started = [];
const up = async (url) => {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
};
async function serve(name, url, cmd, args, env = {}) {
  if (await up(url)) return note(`${name}: already running`);
  const p = spawn(cmd, args, {cwd: ROOT, env: {...process.env, ...env}, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
  let log = '';
  p.stdout.on('data', (d) => (log += d));
  p.stderr.on('data', (d) => (log += d));
  started.push(p);
  for (let i = 0; i < 120; i++) {
    if (await up(url)) return note(`${name}: started`);
    if (p.exitCode !== null) break;
    await sleep(1000);
  }
  throw new Error(`${name} did not start:\n${log.slice(-2000)}`);
}
function stop() {
  for (const p of started)
    try {
      process.kill(-p.pid, 'SIGTERM');
    } catch {
      // already gone
    }
}

// ---- the database, as its owner (the emulator only)
const owner = async (method, p, body) => {
  const said = await fetch(`${DB}/${p}.json?${NS}`, {method, headers: {Authorization: 'Bearer owner'}, body: body === undefined ? undefined : JSON.stringify(body)}).then((r) => r.json());
  // (Topics written from outside the teacher's page: without their signatures, students' pages read them whole.)
  if (method !== 'GET' && /^topics(\/|$)/.test(p)) await owner('DELETE', 'topicSigs');
  // (And a student's record or answers: without its mark, the teacher's page would show what it keeps, src/lib/students.)
  const of = method !== 'GET' && /^(users|topicProgress)(?:\/([^/]+))?/.exec(p);
  if (of) for (const uid of of[2] ? [of[2]] : Object.keys(body ?? {})) await owner('PUT', `fresh/${uid}/${of[1] === 'users' ? 'u' : 'p'}`, `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  return said;
};
// As a signed-in person (their token) or no one: the status code (200 allowed, 401 refused).
const as = (token, method, p, body) =>
  fetch(`${DB}/${p}.json?${NS}${token ? `&auth=${token}` : ''}`, {method, body: body === undefined ? undefined : JSON.stringify(body)}).then((r) => r.status);
async function account(u) {
  const go = (what) =>
    fetch(`${AUTH}:${what}?key=fake`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({email: `${u}@batnab.web.app`, password: PASS, returnSecureToken: true})}).then((x) => x.json());
  const r = await go('signUp');
  return r.localId ? r : go('signInWithPassword');
}
// The notebook's id for a problem (lib/mistakes mistakeId).
const mid = (s, t, q) => {
  let h = 0x811c9dc5;
  for (const ch of `${t}/${q}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return `${s}${h.toString(36)}`;
};

async function seed() {
  const [T, A, C] = await Promise.all(['chkt', 'chk1', 'chk2'].map(account));
  const now = Date.now();
  for (const p of ['topics/CHK', 'topicKeys/CHK', 'assignments/chkA', 'announcements/chkN', `questions/${A.localId}`, `topicProgress/${A.localId}`, `mistakes/${A.localId}`, `results/${A.localId}`, `people/${A.localId}`])
    await owner('DELETE', p);
  await owner('PUT', `admins/${T.localId}`, true);
  await owner('PATCH', 'classes', {CA: {name: '11_1', createdAt: now}, CB: {name: '11_2', createdAt: now}});
  await owner('PUT', `users/${T.localId}`, {username: 'chkt', name: 'Шалгах Багш'});
  await owner('PUT', `users/${A.localId}`, {username: 'chk1', name: 'Нэг Сурагч', class: 'CA', nickname: 'Нэгээ', about: 'Шалгах бичвэр.'});
  await owner('PUT', `users/${C.localId}`, {username: 'chk2', name: 'Хоёр Сурагч', class: 'CB'});
  await owner('PATCH', 'settings', {leaderboard: true, games: true});
  // A topic of made-up problems, and its (made-up) answers.
  await owner('PUT', 'topics/CHK', {
    title: 'Шалгах сэдэв',
    published: true,
    order: now,
    createdAt: now,
    lesson: [{t: 'text', text: 'Хичээл $a^2+b^2=c^2$'}],
    problems: [
      {id: 'c1', kind: 'choice', k: true, text: 'Нэгдүгээр: $2+2=?$', choices: {A: '3', B: '4', C: '5'}},
      {id: 'c2', kind: 'answer', k: true, text: 'Хоёрдугаар: $5\\cdot 5=?$'},
      {id: 'c3', kind: 'choice', k: true, text: 'Гуравдугаар: $1+5=?$', choices: {A: '6', B: '7'}},
    ],
  });
  await owner('PUT', 'topicKeys/CHK', {c1: 'B', c2: '25', c3: 'A'});
  await owner('PUT', 'assignments/chkA', {kind: 'topic', ref: 'CHK', due: now + DAY, createdAt: now - 1000, classes: {CA: true}});
  await owner('PUT', 'announcements/chkN', {text: 'Шалгах мэдэгдэл', at: now - 1000});
  await owner('PUT', `questions/${A.localId}/chkQ`, {text: 'Яагаад?', at: now - 5000, ctx: {s: 'p', t: 'CHK', q: 'c1', label: 'Шалгах сэдэв · 1-р бодлого'}, reply: {text: 'Ингэнэ.', at: now - 1000}});
  // One answered wrong days ago: in the notebook, due now.
  await owner('PUT', `topicProgress/${A.localId}/CHK`, {c3: {a: 'B', at: now - 5 * DAY}});
  await owner('PUT', `mistakes/${A.localId}/${mid('p', 'CHK', 'c3')}`, {s: 'p', t: 'CHK', q: 'c3', box: 0, next: now - 1000, at: now - 5 * DAY});
  return {T, A, C};
}

// ---- the browser side
const AXE = (() => {
  let file;
  try {
    file = require.resolve('axe-core/axe.min.js', {paths: [ROOT]});
  } catch {
    const dir = path.join(os.tmpdir(), 'batnab-check');
    file = path.join(dir, 'node_modules/axe-core/axe.min.js');
    if (!fs.existsSync(file)) execSync(`npm i --prefix ${dir} --no-audit --no-fund axe-core@4.10.3`, {stdio: 'ignore'});
  }
  return fs.readFileSync(file, 'utf8');
})();

// `local`: what this phone already keeps (localStorage key → text), set at every page load, before the site's code runs.
// CHECK_SEASON=1: every page as while «Winter Pass» is on (lib/ayan), whatever the day is: it began yesterday.
const SEASON_FROM = process.env.CHECK_SEASON ? new Date(Date.now() + 8 * 3600e3 - 86_400_000).toISOString().slice(0, 10) : null;
// (It has begun, by that or by the day itself: «Чарга» and its achievement are out.)
const BEGUN = !!SEASON_FROM || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10) >= /id: 'w\d+', name: '[^']+', from: '([\d-]+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/lib/ayan.ts'), 'utf8'))[1];
async function login(b, user, device, theme, local = {}) {
  const ctx = await b.newContext({...device, colorScheme: theme});
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(({t, local, season}) => {
    localStorage.setItem('batnab.theme', t);
    for (const k of ['guest', 'student', 'teacher']) localStorage.setItem('batnab.guide.hidden.' + k, '1');
    // (`check.push`: the flow of the notifications' question: nothing answered yet, and the device can still be asked.
    // Headless Chromium says «denied» by itself.)
    if (!local['check.push']) {
      localStorage.setItem('batnab.push.asked', '1');
      localStorage.setItem('batnab.push.hide', '1');
    } else Object.defineProperty(Notification, 'permission', {get: () => 'default'});
    if (season) localStorage.setItem('batnab.ayan.from', season);
    for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v);
    // (A flow that goes on to another day of the season keeps it from then on.)
    const moved = sessionStorage.getItem('check.from');
    if (moved) localStorage.setItem('batnab.ayan.from', moved);
    // The phone's first tap asks for the whole screen, which a resized window refuses (`local`: 'check.full' keeps it).
    if (!localStorage.getItem('check.full')) Element.prototype.requestFullscreen = undefined;
  }, {t: theme, local, season: SEASON_FROM});
  await page.goto(`${B}/login`);
  await page.fill('input[autocomplete=username]', user);
  await page.fill('input[type=password]', PASS);
  await page.click('form button:has-text("Нэвтрэх")');
  await page.waitForURL((x) => !x.pathname.startsWith('/login'), {timeout: 30000});
  return page;
}

const BROKEN = /Алдаа гарлаа|Хуудсыг ачаалж чадсангүй|Хуудас олдсонгүй/;
// Buttons and links a finger can't reach 44px each way (CLAUDE.md), with the `hit` reach counted; an inline link in
// running text is left out (WCAG 2.5.8). A note, not a failure: the list to work down. `scope`: the box to look in (a
// selector; the page's `main` leaves out the shell's header and footer).
const smallTaps = (page, scope = 'body') =>
  page.evaluate((scope) => {
    const out = new Set();
    for (const e of document.querySelector(scope).querySelectorAll('button, a[href], [role=button], [role=tab], [role=radio], input:not([type=hidden]), select, summary')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('[aria-hidden=true],[inert]')) continue;
      if (r.width >= 43.5 && r.height >= 43.5) continue;
      const after = getComputedStyle(e, '::after');
      if (after.content !== 'none' && after.position === 'absolute') continue;
      if (e.tagName === 'A' && getComputedStyle(e).display === 'inline' && /\S/.test((e.parentElement.innerText || '').replace(e.innerText, ''))) continue;
      out.add(`${Math.round(r.width)}x${Math.round(r.height)} «${(e.innerText || e.getAttribute('aria-label') || e.title || '').trim().slice(0, 20).replace(/\s+/g, ' ')}»`);
    }
    return [...out];
  }, scope);

/** Text squeezed into a column a few letters wide: more lines than it has words. */
const squeezed = (page) =>
  page.evaluate(() => {
    const bad = [];
    const walk = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); ) {
      const t = n.data.trim();
      if (t.length < 5 || n.parentElement.closest('.katex, svg, option, [hidden], pre')) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const lines = new Set([...r.getClientRects()].filter((x) => x.width && x.height).map((x) => Math.round(x.top))).size;
      if (lines > t.split(/[\s-]+/).length + 2) bad.push(`${lines} lines «${t.slice(0, 30)}»`);
    }
    return bad;
  });

// The teacher's pages on a phone: every button, list and field at least 44px, no text squeezed into a narrow column, and a
// button that can't work yet says in one line what is missing (none is dead); a student's page has the way to their sheet.
async function teacherPhoneFlow(b, o) {
  const p = await login(b, 'chkt', devices['Pixel 7'], 'dark');
  const [small, tight] = [[], []];
  await seedResults(o);
  for (const u of [...TABS.map((t) => `/admin?tab=${t}`), ...['', '&view=questions', '&view=students', '&view=copies'].map((v) => `/admin?tab=overview&test=8A${v}`), '/admin?tab=overview&test=1A', `/admin/student/${o.A.localId}`, '/admin/topic/CHK', '/admin/topic/CHK?results', '/admin/report', '/live']) {
    await p.goto(B + u);
    await p.locator('main h1').first().waitFor({timeout: 15000});
    await until(() => p.locator('main .animate-spin').count(), (n) => !n, 8000);
    await sleep(700);
    const at = u.replace(o.A.localId, 'A');
    // (A tick box counts with its label, which is the 44px.)
    for (const x of (await smallTaps(p, 'main')).filter((x) => !/^(1[36]x1[36]|1x1|2[04]x2[04]) «»/.test(x))) small.push(`${at}: ${x}`);
    for (const w of [412, 360]) {
      await p.setViewportSize({width: w, height: 839});
      await sleep(120);
      for (const x of await squeezed(p)) tight.push(`${at} ${w}px: ${x}`);
    }
    await p.setViewportSize({width: 412, height: 839});
  }
  await p.goto(`${B}/admin?tab=overview&test=8A`);
  const picked = p.locator('main a[aria-current=page]', {hasText: 'Тест 8.А'});
  await picked.waitFor({timeout: 15000});
  await sleep(300);
  const at = await picked.boundingBox();
  check('flow: teacher on a phone: the picked test is in view among the tests', !!at && at.x >= 0 && at.x + at.width <= 412, JSON.stringify(at));
  await clearResults(o);
  check('flow: teacher on a phone: no tap under 44px on any of the pages', !small.length, small.slice(0, 12).join('; '));
  check('flow: teacher on a phone: no text squeezed into a narrow column', !tight.length, tight.slice(0, 12).join('; '));
  const said = [];
  for (const [u, button, line] of [
    ['/admin?tab=tasks', 'Зарлах', 'Зарлалаа бичээрэй.'],
    ['/admin?tab=tasks', 'Асуулга илгээх', 'Асуултаа бичээрэй.'],
    ['/admin?tab=code', 'Нэмэх', 'Бодлогын нэрийг бичээрэй.'],
    ['/live', 'Тэмцээн нээх', 'Сэдвээ сонгоорой.'],
  ]) {
    await p.goto(B + u);
    const btn = p.locator('main').getByRole('button', {name: button, exact: true});
    await btn.waitFor({timeout: 15000});
    await btn.click({force: true});
    const ok = await p.locator('main [role=status]', {hasText: line}).waitFor({timeout: 3000}).then(() => true, () => false);
    if (!ok) said.push(`${u} «${button}»`);
  }
  check('flow: teacher on a phone: a button that can\'t work yet says what is missing', !said.length, said.join('; '));
  await p.goto(`${B}/admin/student/${o.A.localId}`);
  await p.locator('[data-for-parents]').click({timeout: 15000});
  const sheet = await p.locator(`[data-parent-sheet="${o.A.localId}"]`).waitFor({timeout: 15000}).then(() => true, () => false);
  check('flow: teacher on a phone: from a student\'s page to their sheet for the parents', sheet, p.url());
  check('flow: teacher on a phone: no page errors', !p.errs.length, p.errs.join(' | '));
  await p.context().close();
}

async function sweep(page, url, label, {text200 = false, taps = false} = {}) {
  page.errs.length = 0;
  await page.goto(B + url);
  await page.locator('main').waitFor();
  await sleep(2200);
  const main = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  check(`${label}: opens, no page errors`, !page.errs.length && !BROKEN.test(main), page.errs.join(' | ') || main.slice(0, 200));
  await page.addScriptTag({content: AXE}).catch(() => {});
  // The cards off screen are drawn (and their choices measured, with the fonts in) when they come near: here all at once,
  // so each is looked at as it is seen.
  const drawn = await page.addStyleTag({content: '*{content-visibility:visible!important}'});
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await sleep(200);
  const ax = await page.evaluate(async () => {
    const r = await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']});
    return r.violations.map((v) => ({id: v.id, impact: v.impact, where: v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}));
  });
  await drawn.evaluate((e) => e.remove());
  const bad = ax.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  check(`${label}: axe`, !bad.length, bad.map((v) => `${v.id}(${v.impact}) ${v.where}`).join(' ## '));
  for (const v of ax.filter((v) => !bad.includes(v))) note(`${label}: axe ${v.impact}: ${v.id} ${v.where}`);
  const tight = await squeezed(page);
  check(`${label}: no text squeezed into a narrow column`, !tight.length, tight.slice(0, 5).join('; '));
  if (taps) {
    const t = await smallTaps(page);
    if (t.length) note(`${label}: under 44px (${t.length}): ${t.slice(0, 5).join(', ')}`);
  }
  const vp = page.viewportSize();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  // What sticks out past the right edge: boxes whose parent fits, and lines of text (a long word in a box that fits).
  const why = () =>
    page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ').slice(0, 4).join('.')}`;
      const held = (e) => {
        for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) return true;
        return false;
      };
      const out = new Set();
      for (const e of document.querySelectorAll('body *')) {
        const r = e.getBoundingClientRect();
        if (r.width && r.right > W + 1 && e.parentElement.getBoundingClientRect().right <= W + 1 && getComputedStyle(e).position !== 'fixed' && !held(e)) out.add(`${name(e)} «${(e.innerText || '').slice(0, 24).replace(/\s+/g, ' ')}»`);
      }
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode()); ) {
        if (!n.textContent.trim() || held(n)) continue;
        const g = document.createRange();
        g.selectNodeContents(n);
        if ([...g.getClientRects()].some((q) => q.right > W + 1)) out.add(`${name(n.parentElement)} «${n.textContent.trim().slice(0, 24)}»`);
      }
      return [...out].slice(0, 4).join(' ## ');
    });
  await page.setViewportSize({width: 320, height: 640});
  await sleep(400);
  const w320 = await wide();
  let w200 = 0;
  let where = w320 > 1 ? await why() : '';
  if (text200) {
    await page.setViewportSize({width: 390, height: 664});
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(500);
    w200 = await wide();
    if (w200 > 1) where += ` 200%: ${await why()}`;
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  }
  await page.setViewportSize(vp);
  await sleep(200);
  check(`${label}: no sideways scroll at 320px${text200 ? ' / 200% text' : ''}`, w320 <= 1 && w200 <= 1, `${JSON.stringify({w320, w200})} ${where}`);
}

const STUDENT = (o) => [
  '/',
  '/topics',
  '/topics/CHK',
  '/daily',
  '/tasks',
  '/ayan',
  '/mistakes',
  '/results',
  '/leaderboard',
  '/people',
  '/profile',
  '/profile?edit=1',
  `/u/${o.C.localId}`,
  '/settings',
  '/questions',
  '/games',
  '/english',
  '/books',
  '/code',
  '/learn',
  '/lessons',
  '/videos',
  '/bank',
  '/promo',
  '/live',
  '/test/1A',
  '/credits',
];
const TABS = ['overview', 'exams', 'students', 'topics', 'bank', 'video', 'lessons', 'code', 'tasks', 'questions', 'keys', 'agent', 'settings'];
const TEACHER = (o) => [...TABS.map((t) => `/admin?tab=${t}`), `/admin/student/${o.A.localId}`, '/admin/topic/CHK', '/ayan', '/admin/report', '/admin/report?view=tasks', '/admin/report?task=chkA', '/admin/report?view=parents', '/admin/report?view=screen', '/admin/report?view=parents&s=all', '/topics', '/topics/CHK', '/profile', '/people', '/settings', '/eej'];

async function rules(o) {
  const a = o.A.idToken;
  check('rules: no one signed in reads no one\'s profile', (await as(null, 'GET', `users/${o.A.localId}`)) === 401);
  check('rules: a student reads their own profile, not another\'s', (await as(a, 'GET', `users/${o.A.localId}`)) === 200 && (await as(a, 'GET', `users/${o.C.localId}`)) === 401);
  check('rules: a student can\'t make themselves the teacher', (await as(a, 'PUT', `admins/${o.A.localId}`, true)) === 401 && (await owner('GET', `admins/${o.A.localId}`)) === null);
  check('rules: a topic\'s answers: not all of them, only the one already answered', (await as(a, 'GET', 'topicKeys/CHK')) === 401 && (await as(a, 'GET', 'topicKeys/CHK/c1')) === 401 && (await as(a, 'GET', 'topicKeys/CHK/c3')) === 200);
  check('rules: a student can\'t write another\'s results or the settings', (await as(a, 'PUT', `results/${o.C.localId}/1A/x`, {answers: 'A', seconds: 1, at: 1})) === 401 && (await as(a, 'PUT', 'settings/leaderboard', false)) === 401);
  check('rules: a student reads another\'s notebook or answers: no', (await as(a, 'GET', `mistakes/${o.C.localId}`)) === 401 && (await as(a, 'GET', `topicProgress/${o.C.localId}`)) === 401);
  // The page counts (lib/usage): anyone reads them, a student adds one at a time, no one signed out writes.
  const n = `usage/${new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10)}/chk-rules/n`;
  const was = (await owner('GET', n)) ?? 0;
  check('rules: page counts: anyone reads, a student adds one, not more', (await as(null, 'GET', 'usage')) === 200 && (await as(a, 'PUT', n, was + 1)) === 200 && (await as(a, 'PUT', n, was + 5)) === 401 && (await as(null, 'PUT', n, was + 2)) === 401);
  // «Showcase», «Зорилго», «Дуртай сэдэв» (lib/showcase): a student writes their own, from the ready values only; in the
  // directory only what their profile has.
  const kept = {users: await owner('GET', `users/${o.A.localId}`), people: await owner('GET', `people/${o.A.localId}`)};
  const put = (path, v, t = a) => as(t, 'PUT', path, v);
  const mine = (k) => `users/${o.A.localId}/${k}`;
  const pins4 = 'b:first,m:1797004800000_1A,b:streak30,m:en_1797004800000';
  check('rules: showcase: a student writes their own pins (up to 4), goal and topic', (await put(mine('pins'), pins4)) === 200 && (await put(mine('pins'), 'b:first')) === 200 && (await put(mine('goal'), '800')) === 200 && (await put(mine('fav'), 'solid')) === 200);
  check('rules: showcase: not another\'s, not signed out', (await put(`users/${o.C.localId}/pins`, 'b:first')) === 401 && (await put(`users/${o.C.localId}/goal`, '500')) === 401 && (await put(`users/${o.C.localId}/fav`, 'geo')) === 401 && (await put(mine('pins'), 'b:first', null)) === 401);
  const bad = {pins: [`${pins4},b:perfect`, '', 'x:first', 'b:Ab', 'b:a', 'm:', 'b:first,', 'm:' + 'a'.repeat(41), 5], goal: ['650', '700+', 700, ''], fav: ['chem', 'Geo', 1, '']};
  const let_ = [];
  for (const [k, values] of Object.entries(bad)) for (const v of values) if ((await put(mine(k), v)) !== 401) let_.push(`${k}=${v}`);
  check('rules: showcase: a fifth pin and wrong values are refused', !let_.length, let_.join(', '));
  await owner('PUT', `people/${o.A.localId}`, {name: 'Нэгээ', cls: 'CA'});
  const theirs = (k) => `people/${o.A.localId}/${k}`;
  check('rules: showcase: the directory takes only what the profile has', (await put(theirs('pins'), 'b:first')) === 200 && (await put(theirs('goal'), '800')) === 200 && (await put(theirs('fav'), 'solid')) === 200 && (await put(theirs('pins'), 'b:perfect')) === 401 && (await put(theirs('goal'), '500')) === 401 && (await put(theirs('fav'), 'geo')) === 401 && (await put(theirs('goal'), '800', o.C.idToken)) === 401);
  // A look in a student's own two colours (lib/own): just its form, for each of the four parts, and only their own.
  const pair = 'c0ea5e9-a855f7';
  const ownLooks = {theme: [pair], accent: [pair], frame: [`${pair}-double`], banner: [`${pair}-khee`]};
  const refused = [];
  for (const [k, vs] of Object.entries(ownLooks)) if ((await put(mine(k), vs[0])) !== 200) refused.push(`${k} ${vs[0]} not taken`);
  const badLooks = {theme: [`${pair}-khee`, 'c0ea5e9', 'c0EA5E9-a855f7', 'c0ea5e9-a855f', '#0ea5e9', 'c0ea5e9-a855f7;x'], accent: [`${pair}-flow`, 'cred-blue'], frame: [pair, `${pair}-`, `${pair}-a`, `${pair}-toolongname`, `${pair}-x1`], banner: [pair, `${pair}-url(x)`, `${pair}-KHEE`]};
  for (const [k, vs] of Object.entries(badLooks)) for (const v of vs) if ((await put(mine(k), v)) !== 401) refused.push(`${k} ${v} taken`);
  if ((await put(`users/${o.C.localId}/theme`, pair)) !== 401) refused.push("another's taken");
  if ((await put(theirs('theme'), pair)) !== 200 || (await put(theirs('theme'), 'cffffff-000000')) !== 401) refused.push('the directory');
  check("rules: own colours: just their form (two colours, a pattern or a ring where one belongs), one's own only, in the directory only what the profile has", !refused.length, refused.join(', '));
  // A season's looks and points, the streak's day off, the evening reminder's switch (lib/ayan, lib/stats, scripts/remind.mjs).
  // (The ids of every look a level gives, as lib/ayan lists them.)
  const gives = [...fs.readFileSync(path.join(ROOT, 'src/lib/ayan.ts'), 'utf8').matchAll(/gives: \{([^}]+)\}/g)].flatMap((m) => [...m[1].matchAll(/(\w+): '(\w+)'/g)].map((x) => (x[1] === 'avatar' ? ['photo', `avatar:${x[2]}`] : [x[1], x[2]])));
  const looks = [...gives, ['prefs/remindOff', true]];
  const said = [];
  for (const [k, v] of looks) if ((await put(mine(k), v)) !== 200) said.push(`${k} ${v}`);
  check('rules: season: every look of its road and the reminder switch are taken', gives.length === 35 && !said.length, `${gives.length}; ${said.join()}`);
  const stats = await owner('GET', `stats/${o.A.localId}`);
  await owner('DELETE', `stats/${o.A.localId}/ayan`);
  const points = (v, of = 'w26', who = o.A.localId) => put(`stats/${who}/ayan/${of}`, v);
  const got = [await points(40), await points(85), await points(80), await points(1001), await points(90.5), await points('99'), await points(10, 'w99'), await points(10, 'w26', o.C.localId)];
  check('rules: season: a student keeps their own points, only more of them, up to 1000', got.join() === '200,200,401,401,401,401,401,401', got.join());
  const gifts = [await points(5, 'w26g'), await points(7, 'w26g'), await points(3, 'w26g'), await points(2 ** 29 - 1, 'w26g'), await points(2 ** 29, 'w26g'), await points(1.5, 'w26g'), await points(1, 'w26x'), await points(1, 'w26g', o.C.localId)];
  check('rules: season: the gifts opened: their own, only more of them, 29 at most', gifts.join() === '200,200,401,200,401,401,401,401', gifts.join());
  const towns = [await points(1, 'w26c'), await points(3, 'w26c'), await points(2, 'w26c'), await points(4, 'w26c'), await points(1.5, 'w26c'), await points(1, 'w26c', o.C.localId)];
  check("rules: season: the ice town's stars: their own, only more of them, three at most", towns.join() === '200,200,401,401,401,401', towns.join());
  // Where one is, for the class's road: by the points the database has, one's own, in one's own class; read by the class.
  const road = (v, who = o.A.localId, cls = 'CA', of = 'w26') => put(`ayanRoad/${of}/${cls}/${who}`, v);
  const placed = [await road(307), await road(308), await road(3), await road(300), await road(325), await road(2105), await road(305.5), await road('305'), await road(305, o.C.localId), await road(305, o.A.localId, 'CB'), await road(305, o.A.localId, 'CA', 'x26')];
  check("rules: season: a student's place on the road: no further than their points, their own, in their own class", placed.join() === `200,401,200,${Array(8).fill(401)}`, placed.join());
  const reads = async () => [await as(a, 'GET', 'ayanRoad/w26/CA'), await as(o.C.idToken, 'GET', 'ayanRoad/w26/CA'), await as(null, 'GET', 'ayanRoad/w26/CA'), await as(a, 'GET', 'ayanRoad/w26')].join();
  const open = await reads();
  const board = await owner('GET', 'settings/leaderboard');
  await owner('PUT', 'settings/leaderboard', false);
  const closed = await reads();
  await (board === null ? owner('DELETE', 'settings/leaderboard') : owner('PUT', 'settings/leaderboard', board));
  await owner('PUT', mine('prefs/profileHidden'), true);
  const unseen = [await road(305), await as(a, 'DELETE', `ayanRoad/w26/CA/${o.A.localId}`)].join();
  await owner('DELETE', mine('prefs/profileHidden'));
  check('rules: season: the road is read by the class alone, not with the boards off; one who hides their profile only comes off it', open === '200,401,401,401' && closed === '401,401,401,401' && unseen === '401,200', `${open} | ${closed} | ${unseen}`);
  // The friend picked for the season: one of one's own class who can be seen, one's own to pick; read by the two alone.
  const mates = {chkp1: {class: 'CA'}, chkp2: {class: 'CB'}, chkp3: {class: 'CA', prefs: {profileHidden: true}}, chkp4: {class: 'CA', disabled: true}, chkp5: {class: 'CA'}};
  await owner('PATCH', '', Object.fromEntries(Object.entries(mates).map(([u, x]) => [`users/${u}`, {username: u, name: u, ...x}])));
  const pal = (to, more = {}, who = o.A.localId, cls = 'CA', of = 'w26') => put(`ayanPal/${of}/${cls}/${who}`, {to, at: {'.sv': 'timestamp'}, ...more});
  const picks = [await pal('chkp1'), await pal('chkp5'), await pal(o.A.localId), await pal('chkp2'), await pal('chkp3'), await pal('chkp4'), await pal('nobody'), await pal('chkp1', {at: 5}), await pal('chkp1', {x: 1}), await pal('chkp1', {}, 'chkp5'), await pal('chkp2', {}, o.A.localId, 'CB'), await pal('chkp1', {}, o.A.localId, 'CA', 'x26')];
  check("rules: season: the friend picked: any of one's own class who can be seen, not oneself, only one's own to set", picks.join() === `200,200,${Array(10).fill(401)}`, picks.join());
  await owner('PATCH', 'ayanPal/w26/CA', {chkp1: {to: o.A.localId, at: 5}, chkp5: {to: 'chkp1', at: 6}});
  const asked = (by, is) => `ayanPal/w26/CA.json?${NS}&orderBy=${encodeURIComponent(JSON.stringify(by))}&equalTo=${encodeURIComponent(JSON.stringify(is))}`;
  const query = async (t, by, is) => {
    const r = await fetch(`${DB}/${asked(by, is)}&auth=${t}`);
    return [r.status, r.ok ? Object.keys((await r.json()) ?? {}).join() : ''].join(':');
  };
  const pals = [await as(a, 'GET', `ayanPal/w26/CA/${o.A.localId}`), await as(a, 'GET', 'ayanPal/w26/CA'), await as(a, 'GET', 'ayanPal/w26/CA/chkp5'), await as(null, 'GET', `ayanPal/w26/CA/${o.A.localId}`), await query(a, 'to', o.A.localId), await query(a, 'to', 'chkp1'), await query(a, 'at', 5), await query(o.C.idToken, 'to', o.C.localId), await as(a, 'DELETE', `ayanPal/w26/CA/${o.A.localId}`)];
  check('rules: season: who picked whom: one\'s own, and those who picked them; nobody else\'s; it can be taken back', pals.join() === '200,401,401,401,200:chkp1,401:,401:,401:,200', pals.join());
  await owner('PATCH', '', {'ayanPal/w26/CA': null, ...Object.fromEntries(Object.keys(mates).map((u) => [`users/${u}`, null]))});
  const rest = [await put(`stats/${o.A.localId}/rest`, '2026-12-27'), await put(`stats/${o.A.localId}/rest`, 'x'), await put(`stats/${o.C.localId}/rest`, '2026-12-27')];
  check("rules: streak: the day off is a date, one's own", rest.join() === '200,401,401', rest.join());
  const hills = [];
  for (const [v, who = o.A.localId] of [['301'], ['3'.repeat(24)], ['3'.repeat(25)], ['4'], [''], [301], [['3']], ['3', o.C.localId]]) hills.push(await put(`stats/${who}/sled`, v));
  check("rules: «Чарга»: the stars of its 24 hills, one's own", hills.join() === '200,200,401,401,401,401,401,401', hills.join());
  await (stats === null ? owner('DELETE', `stats/${o.A.localId}`) : owner('PUT', `stats/${o.A.localId}`, stats));
  // The streak on a profile card: read of a student who is in the directory, by the signed-in; the rest of their numbers never.
  const other = o.C.localId;
  const [was2, dir2] = [await owner('GET', `stats/${other}`), await owner('GET', `people/${other}`)];
  await owner('PUT', `stats/${other}`, {streak: 4, best: 9, last: '2026-12-23', rest: '2026-12-20', days: {'2026-12-23': 5}});
  const sees = async (t = a) => (await Promise.all(['streak', 'last', 'rest', 'best', 'days'].map((k) => as(t, 'GET', `stats/${other}/${k}`)))).join();
  await owner('PUT', `people/${other}`, {name: '@chk2', cls: 'CB'});
  const [shown, out] = [await sees(), await sees(null)];
  await owner('DELETE', `people/${other}`);
  const hidden = await sees();
  check("rules: streak: another's is read while they are in the directory, not the record or the days; not signed out, not of a hidden profile", shown === '200,200,200,401,401' && out === '401,401,401,401,401' && hidden === '401,401,401,401,401', `${shown} | ${out} | ${hidden}`);
  await (was2 === null ? owner('DELETE', `stats/${other}`) : owner('PUT', `stats/${other}`, was2));
  await (dir2 === null ? owner('DELETE', `people/${other}`) : owner('PUT', `people/${other}`, dir2));
  await owner('PUT', mine('disabled'), true);
  const shut = [await put(mine('pins'), 'b:perfect'), await put(mine('goal'), '500'), await put(mine('fav'), 'geo')];
  await owner('DELETE', mine('disabled'));
  check('rules: showcase: a disabled student changes none of them', shut.every((x) => x === 401), shut.join());
  check('rules: showcase: a student takes their own off', (await as(a, 'DELETE', mine('pins'))) === 200 && (await as(a, 'DELETE', mine('goal'))) === 200 && (await as(a, 'DELETE', mine('fav'))) === 200);
  for (const [k, v] of Object.entries(kept)) await (v === null ? owner('DELETE', `${k}/${o.A.localId}`) : owner('PUT', `${k}/${o.A.localId}`, v));
  // The class goal (lib/classGoal): a student adds their own day, today's or yesterday's, once, to their own class; the
  // class reads it, no one else does.
  const day = Math.floor((Date.now() + 8 * 3600e3) / DAY);
  const ts = {'.sv': 'timestamp'};
  const mark = (d, cls = 'CA', uid = o.A.localId) => `classDays/${cls}/${d}/${uid}`;
  await owner('DELETE', `classDays/CA/${day}/${o.A.localId}`);
  await owner('DELETE', `classDays/CA/${day - 1}/${o.A.localId}`);
  check('rules: class goal: the class reads its days, not another\'s, not signed out', (await as(a, 'GET', 'classDays/CA')) === 200 && (await as(a, 'GET', 'classDays/CB')) === 401 && (await as(null, 'GET', 'classDays/CA')) === 401 && (await as(a, 'GET', 'classDays')) === 401);
  check('rules: class goal: today\'s and yesterday\'s day, once each', (await as(a, 'PUT', mark(day), ts)) === 200 && (await as(a, 'PUT', mark(day), ts)) === 401 && (await as(a, 'DELETE', mark(day))) === 401 && (await as(a, 'PUT', mark(day - 1), ts)) === 200);
  check('rules: class goal: not an older or a later day, not another class or student, only the server\'s time', (await as(a, 'PUT', mark(day - 2), ts)) === 401 && (await as(a, 'PUT', mark(day + 1), ts)) === 401 && (await as(a, 'PUT', mark(day, 'CB'), ts)) === 401 && (await as(a, 'PUT', mark(day, 'CA', o.C.localId), ts)) === 401 && (await as(o.C.idToken, 'PUT', mark(day, 'CB', o.C.localId), 123)) === 401);
  await owner('PUT', 'settings/classGoal', false);
  const off = await as(o.C.idToken, 'PUT', mark(day, 'CB', o.C.localId), ts);
  await owner('DELETE', 'settings/classGoal');
  check('rules: class goal: nothing is added while the teacher has it off', off === 401 && (await as(o.C.idToken, 'PUT', mark(day, 'CB', o.C.localId), ts)) === 200);
  await owner('DELETE', `classDays/CA/${day}/${o.A.localId}`);
  await owner('DELETE', `classDays/CA/${day - 1}/${o.A.localId}`);
  await owner('DELETE', 'classDays/CB');
  // The week's problem numbers (scripts/insights.mjs): anyone reads them, only the teacher (the agent) writes.
  check('rules: problem numbers: anyone reads, a student or no one signed in can\'t write', (await as(null, 'GET', 'insights')) === 200 && (await as(a, 'PUT', 'insights/1797004800000/at', 1)) === 401 && (await as(null, 'PUT', 'insights/1797004800000/at', 1)) === 401);
  // The «Ойлголоо» marks (lib/learn): a student marks their own problems, only with true and only a real number of a real
  // test, and takes a mark back; reads their own marks; the teacher reads and writes all. Not another's, not signed out,
  // not a disabled student.
  const [A, C] = [o.A.localId, o.C.localId];
  const dn = (uid, t, n) => `learnDone/${uid}/${t}/${n}`;
  await owner('DELETE', 'learnDone');
  check('rules: «Ойлголоо»: a student marks their own problem, only with true, only a real number of a real test', (await as(a, 'PUT', dn(A, '1A', 3), true)) === 200 && (await owner('GET', dn(A, '1A', 3))) === true && (await as(a, 'PUT', dn(A, '1A', 4), false)) === 401 && (await as(a, 'PUT', dn(A, '1A', 0), true)) === 401 && (await as(a, 'PUT', dn(A, '1A', 100), true)) === 401 && (await as(a, 'PUT', dn(A, 'zz', 1), true)) === 401);
  check('rules: «Ойлголоо»: a student takes their own mark back', (await as(a, 'DELETE', dn(A, '1A', 3))) === 200 && (await owner('GET', dn(A, '1A', 3))) === null);
  check('rules: «Ойлголоо»: not another student\'s marks, not signed out', (await as(a, 'PUT', dn(C, '1A', 1), true)) === 401 && (await as(null, 'PUT', dn(A, '1A', 1), true)) === 401 && (await owner('GET', `learnDone/${C}`)) === null);
  await owner('PUT', dn(C, '1A', 2), true);
  check('rules: «Ойлголоо»: a student reads their own marks, not another\'s, not all; the teacher reads and writes all', (await as(a, 'GET', `learnDone/${A}`)) === 200 && (await as(a, 'GET', `learnDone/${C}`)) === 401 && (await as(a, 'GET', 'learnDone')) === 401 && (await as(null, 'GET', `learnDone/${A}`)) === 401 && (await as(o.T.idToken, 'GET', 'learnDone')) === 200 && (await as(o.T.idToken, 'PUT', dn(A, '1A', 5), true)) === 200);
  await owner('PUT', `users/${A}/disabled`, true);
  const blocked = await as(a, 'PUT', dn(A, '1A', 6), true);
  await owner('DELETE', `users/${A}/disabled`);
  check('rules: «Ойлголоо»: a disabled student marks nothing', blocked === 401 && (await as(a, 'PUT', dn(A, '1A', 6), true)) === 200);
  await owner('DELETE', 'learnDone');
}

// The pages opened in the sweeps were counted for the student, not for the teacher, and check/usage.cjs reads them.
async function usage() {
  const s = await require('./usage.cjs').summary(7, `${DB}/?${NS}`);
  const topics = s.rows.find((r) => r.place === 'topics');
  check('usage: pages a student opened are counted, the teacher\'s not', !!topics && topics.u >= 1 && topics.n >= 1 && !s.rows.some((r) => r.place.startsWith('admin')), s.text.slice(0, 400));
}

// Holds back what one page's database says about `what` (a word of a path, or a pattern for several) by `ms`: a query's push and its «ok» reply are held
// together, in order (held apart, the SDK would take the early reply for an empty answer); the rest goes through at once.
// Gives back the set of queries asked about `what` (empty: nothing was asked, so nothing held). `sent` (an array), if given, takes
// what the page sends up (see watchSocket: a listen is `q`, a write `p`, `m` or `o`).
async function holdBack(page, what, ms = 6000, sent = null) {
  const asked = new Set();
  const has = (text) => (what instanceof RegExp ? what.test(text) : text.includes(what));
  await page.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((msg) => {
      try {
        const j = JSON.parse(msg);
        if (sent && ['q', 'p', 'm', 'o'].includes(j.d?.a)) sent.push({a: j.d.a, p: String(j.d.b?.p), ...(j.d.b?.q ? {some: j.d.b.q} : {}), keys: Object.keys(j.d.b?.d ?? {}).join(',')});
        if (j.d?.a === 'q' && has(String(j.d.b?.p))) asked.add(j.d.r);
      } catch {
        // not JSON: passed on as it is
      }
      server.send(msg);
    });
    // (A big message comes as its count, then that many parts: held or passed on as one, so nothing gets in between.)
    let parts = null;
    let left = 0;
    server.onMessage((msg) => {
      if (parts) {
        parts.push(msg);
        if (--left) return;
      } else if (typeof msg === 'string' && /^\d{1,6}$/.test(msg) && +msg > 0) {
        parts = [msg];
        left = +msg;
        return;
      }
      const frames = parts ?? [msg];
      const whole = parts ? parts.slice(1).join('') : msg;
      parts = null;
      let hold = typeof whole === 'string' && has(whole);
      try {
        if (asked.has(JSON.parse(whole).d?.r)) hold = true;
      } catch {
        // not JSON
      }
      const pass = () => frames.forEach((f) => ws.send(f));
      if (hold) setTimeout(pass, ms);
      else pass();
    });
  });
  // The pages above that were cut off before their websocket opened left the SDK's note that websockets failed, and it then
  // starts with long polling, which this can't hold back: take the note away, so this page uses a websocket only.
  await page.addInitScript(() => localStorage.removeItem('firebase:previous_websocket_failure'));
  return asked;
}

// What a part of the page says, in one line; nothing when it isn't there (a check then fails, it doesn't wait or throw).
const textOf = (loc) => loc.innerText({timeout: 3000}).then((x) => x.replace(/\s+/g, ' '), () => '');

// The problem cards (a topic's and the notebook's): choices in equal columns, a lone last one no wider, each inside its
// button; the helper buttons one quiet row under «Шалгах», the notebook's among them; right: «Зөв!».
async function cardsFlow(b, o) {
  const A = o.A.localId;
  const now = Date.now();
  const paths = ['topics/CHKC', 'topicKeys/CHKC', `mistakes/${A}/${mid('p', 'CHKC', 'k1')}`, `mistakes/${A}/${mid('t', '1A', '0')}`, 'keys/1A', `mistakeTests/${A}/1A`, `topicProgress/${A}/CHKC`];
  const was = {};
  for (const x of paths) was[x] = await owner('GET', x);
  const choices = {A: '$12\\sqrt{3}+5$', B: '$7\\sqrt{2}$', C: '$-4$', D: '$\\frac{5\\pi}{6}$', E: '$10\\sqrt{5}-1$'};
  // Every card's choices: the widths' spread, choices whose content sticks out of the button, rows of each («4+1»).
  const measure = (pg) =>
    pg.evaluate(() => {
      const cards = new Map();
      for (const x of document.querySelectorAll('main button[aria-pressed]'))
        if (/^[АБВГД]$/.test(x.firstElementChild?.textContent.trim() ?? '')) cards.set(x.parentElement, [...(cards.get(x.parentElement) ?? []), x]);
      return [...cards.values()].map((bs) => {
        const boxes = bs.map((x) => x.getBoundingClientRect());
        const rows = {};
        for (const r of boxes) rows[Math.round(r.top)] = (rows[Math.round(r.top)] ?? 0) + 1;
        const out = bs.filter((x, i) => [...x.children].some((c) => c.getBoundingClientRect().right > boxes[i].right + 1)).length;
        return {spread: Math.round(Math.max(...boxes.map((r) => r.width)) - Math.min(...boxes.map((r) => r.width))), out, rows: Object.values(rows).join('+')};
      });
    });
  // Equal, inside their buttons, and five never as 4 + 1 (3 + 2 takes the same rows).
  const even = (m, n) => m.length === n && m.every((c) => c.spread <= 1 && !c.out && c.rows !== '4+1');
  // The helper buttons of the card holding `text`: their tops against «Шалгах», their size and background.
  const helpers = (pg, text, names) =>
    pg.locator('main ol > li', {hasText: text}).evaluate((li, names) => {
      const all = [...li.querySelectorAll('button')];
      const send = all.find((x) => x.innerText.trim() === 'Шалгах').getBoundingClientRect();
      return names.map((n) => {
        const x = all.find((e) => (e.getAttribute('aria-label') ?? e.innerText).trim().startsWith(n));
        if (!x) return null;
        const s = getComputedStyle(x);
        return {below: x.getBoundingClientRect().top >= send.bottom, top: Math.round(x.getBoundingClientRect().top), size: s.fontSize, bg: s.backgroundColor};
      });
    }, names);
  const quietRow = (h) => h.every((x) => x && x.below && x.top === h[0].top && x.size === '12px' && x.bg === 'rgba(0, 0, 0, 0)');
  try {
    await owner('PUT', 'topics/CHKC', {title: 'Картын сэдэв', published: true, order: now + 1, createdAt: now, problems: [{id: 'k1', kind: 'choice', k: true, text: 'Таван сонголт:', choices, sol: 'Эхлээд хялбарчил. Дараа нь бод.'}]});
    await owner('PUT', 'topicKeys/CHKC', {k1: 'B'});
    await owner('PUT', 'keys/1A', 'ABCDE'.repeat(6));
    await owner('PUT', `mistakeTests/${A}/1A`, true);
    // Answered wrong before (the student may read its key in the notebook).
    await owner('PUT', `topicProgress/${A}/CHKC`, {k1: {a: 'A', at: now - 5 * DAY}});
    for (const [s, t, q] of [['p', 'CHKC', 'k1'], ['t', '1A', '0']]) await owner('PUT', `mistakes/${A}/${mid(s, t, q)}`, {s, t, q, box: 0, next: now - 1000, at: now - 5 * DAY});
    const p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    await p.goto(`${B}/mistakes`);
    await p.getByText('Таван сонголт').waitFor({timeout: 15000});
    await p.locator('main ol > li', {hasText: 'log'}).first().waitFor({timeout: 15000});
    await sleep(1500);
    const nb = await measure(p);
    check('flow: cards: the notebook (a test question, a topic problem): choices equal, inside their buttons, never 4 + 1', nb.length >= 2 && even(nb, nb.length), JSON.stringify(nb));
    // The whole test too: thirty cards of short and long choices.
    const whole = await p.context().newPage();
    await whole.goto(`${B}/test/1A`);
    await whole.locator('[data-choices]').first().waitFor({timeout: 15000});
    await sleep(2500);
    const seen = (await measure(whole)).slice(0, 4);
    await whole.close();
    check('flow: cards: a test: choices equal, inside their buttons, never 4 + 1', seen.length === 4 && even(seen, 4), JSON.stringify(seen));
    const mine = await helpers(p, 'Таван сонголт', ['Яагаад алдсан бэ?', 'Тэмдэглэл нэмэх', 'Багшаас асуух']);
    check('flow: cards: the notebook: «Яагаад алдсан бэ?», «Тэмдэглэл», «Багшаас асуух» one quiet row in the card, under «Шалгах»', quietRow(mine), JSON.stringify(mine));
    // «Сануулга» before answering: opened, a right answer keeps the box; not opened, it goes up.
    const nbCard = (text) => p.locator('main ol > li', {hasText: text});
    const hintButton = (text) => nbCard(text).getByRole('button', {name: 'Сануулга', exact: true});
    const entry = (s, t, q) => owner('GET', `mistakes/${A}/${mid(s, t, q)}`);
    const solve = async (text, nth) => {
      await nbCard(text).locator('button[aria-pressed]').nth(nth).click();
      await nbCard(text).getByRole('button', {name: /^Шалгах/}).click();
    };
    for (const [text, shown] of [['log', 'Тодорхойлолт'], ['Таван сонголт', 'Эхлээд хялбарчил.']]) {
      await hintButton(text).click({timeout: 5000}).catch(() => {});
      await sleep(500);
      const t = await textOf(nbCard(text));
      check(`flow: hint first: the notebook (${text}): «Сануулга» before answering shows the hint and one line, no more`, t.includes(shown) && t.includes('Сануулгатай зөв бодвол шат ахихгүй.') && !t.includes('Дараа нь бод.'), t);
    }
    await solve('log', 0);
    await solve('Таван сонголт', 1);
    const kept = await until(async () => [await entry('t', '1A', '0'), await entry('p', 'CHKC', 'k1')], (v) => v.every((m) => m?.next > now + DAY / 2));
    check('flow: hint first: right after the hint: the box stays, back later, said so', kept.every((m) => m?.box === 0 && m.next > Date.now() && !m.done) && (await p.getByText(/^Сануулгатай тул шат ахисангүй\./).count()) === 2, JSON.stringify(kept) + ` said ${await p.getByText(/^Сануулгатай тул шат ахисангүй\./).count()} `);
    await owner('PUT', `mistakes/${A}/${mid('t', '1A', '0')}`, {s: 't', t: '1A', q: '0', box: 0, next: now - 1000, at: now - 5 * DAY});
    await p.goto(`${B}/mistakes`);
    await nbCard('log').first().waitFor({timeout: 15000});
    await sleep(1500);
    await solve('log', 0);
    const up1 = await until(() => entry('t', '1A', '0'), (m) => m?.box === 1);
    check('flow: hint first: right without it: up a box', up1?.box === 1, JSON.stringify(up1));
    // «Яагаад алдсан бэ?» on a card solved right: with no reason yet it asks, one tap saves it and says what to do; with
    // one it doesn't ask.
    for (const [s, t, q, why] of [['t', '1A', '0'], ['p', 'CHKC', 'k1', 'calc']]) await owner('PUT', `mistakes/${A}/${mid(s, t, q)}`, {s, t, q, box: 0, next: now - 1000, at: now - 5 * DAY, ...(why ? {why} : {})});
    await p.goto(`${B}/mistakes`);
    await nbCard('log').first().waitFor({timeout: 15000});
    await nbCard('Таван сонголт').waitFor({timeout: 15000});
    await sleep(1500);
    const asked = (text) => nbCard(text).getByRole('group', {name: 'Яагаад алдсан бэ?'});
    const early = await p.getByRole('group', {name: 'Яагаад алдсан бэ?'}).count();
    await solve('log', 0);
    await asked('log').waitFor({timeout: 8000}).catch(() => {});
    const offered = await asked('log').locator('button').allInnerTexts();
    const guess = asked('log').getByRole('button', {name: 'Таасан', exact: true});
    await guess.click({timeout: 3000}).catch(() => {});
    const saved = await until(() => entry('t', '1A', '0'), (m) => m?.why === 'guess');
    // The chosen one tapped again: the reason stays.
    await guess.click({timeout: 3000}).catch(() => {});
    await sleep(800);
    const after = await textOf(asked('log'));
    const pressed = await guess.getAttribute('aria-pressed', {timeout: 3000}).catch(() => null);
    const still = await entry('t', '1A', '0');
    check(
      'flow: why: solved right, no reason yet: the card asks, one tap saves it (the same again keeps it) and shows the advice',
      !early && offered.length === 4 && saved?.why === 'guess' && still?.why === 'guess' && pressed === 'true' && after.includes('Сэдвийнх нь хичээлийг дахин уншаарай.'),
      `${early} ${JSON.stringify(offered)} ${JSON.stringify(saved)} ${JSON.stringify(still)} ${pressed} ${after}`,
    );
    await solve('Таван сонголт', 1);
    await nbCard('Таван сонголт').getByText(/^Зөв!/).waitFor({timeout: 8000}).catch(() => {});
    await sleep(800);
    const has = await textOf(nbCard('Таван сонголт'));
    check('flow: why: solved right with a reason already: not asked', /Зөв!/.test(has) && has.includes('Шалтгаан: Тооцоонд алдсан') && (await asked('Таван сонголт').count()) === 0, has);
    await owner('DELETE', `topicProgress/${A}/CHKC`);
    await p.goto(`${B}/topics/CHKC`);
    await p.getByText('Таван сонголт').waitFor({timeout: 15000});
    await sleep(1500);
    const top = await measure(p);
    check('flow: cards: a topic: five choices equal, the lone last one no wider', even(top, 1) && /\+1$/.test(top[0].rows), JSON.stringify(top));
    const ask = await helpers(p, 'Таван сонголт', ['Багшаас асуух']);
    check('flow: cards: a topic: «Багшаас асуух» quiet, under «Шалгах»', quietRow(ask), JSON.stringify(ask));
    check('flow: hint first: a topic page has no «Сануулга»', (await p.getByRole('button', {name: 'Сануулга', exact: true}).count()) === 0);
    const card = p.locator('main ol > li').first();
    await card.locator('button[aria-pressed]').nth(1).click();
    await card.getByRole('button', {name: 'Шалгах', exact: true}).click();
    const said = await card.getByText(/^Зөв!/).innerText({timeout: 8000}).catch(() => '');
    check('flow: cards: a right answer says «Зөв!», no more', said.trim() === 'Зөв!', said || (await textOf(card)));
    check('flow: cards: no page errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  } finally {
    for (const x of paths) await (was[x] === null ? owner('DELETE', x) : owner('PUT', x, was[x]));
  }
}

// The notebook's line for the commonest reason (3 or more mistakes still there): which and how many, and «Давтах» for
// exactly those.
async function commonWhyFlow(b, o) {
  const A = o.A.localId;
  const now = Date.now();
  const paths = ['topics/CHKW', 'topicKeys/CHKW', `mistakes/${A}`, `topicProgress/${A}/CHKW`];
  const was = {};
  for (const x of paths) was[x] = await owner('GET', x);
  const names = ['нэг', 'хоёр', 'гурав', 'дөрөв', 'тав', 'зургаа'];
  const text = (i) => `Шалтгааны бодлого ${names[i - 1]}`;
  // 1, 2 due and 3, 4 not, for the same reason; 5 due for another; 6 the same reason but learned.
  const entry = (i, why, more = {}) => [mid('p', 'CHKW', `w${i}`), {s: 'p', t: 'CHKW', q: `w${i}`, box: 0, next: now + (i === 3 || i === 4 ? 3 * DAY : -1000), at: now - (20 - i) * DAY, why, ...more}];
  const book = (list) => owner('PUT', `mistakes/${A}`, Object.fromEntries(list));
  let p;
  try {
    await owner('PUT', 'topics/CHKW', {title: 'Шалтгааны сэдэв', published: true, order: now + 1, createdAt: now, problems: names.map((_, i) => ({id: `w${i + 1}`, kind: 'choice', k: true, text: text(i + 1), choices: {A: '1', B: '2'}}))});
    await owner('PUT', 'topicKeys/CHKW', Object.fromEntries(names.map((_, i) => [`w${i + 1}`, 'A'])));
    // (The learned one's too: opening the page must leave it learned.)
    await owner('PUT', `topicProgress/${A}/CHKW`, Object.fromEntries(names.map((_, i) => [`w${i + 1}`, {a: 'B', at: now - 5 * DAY}])));
    const others = [entry(5, 'read'), entry(6, 'calc', {box: 3, done: now - DAY})];
    await book([entry(1, 'calc'), entry(2, 'calc'), ...others]);
    p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    const open = async () => {
      await p.goto(`${B}/mistakes`);
      await p.getByText(text(1)).first().waitFor({timeout: 15000});
      await sleep(1500);
    };
    const line = p.getByText(/^Тооцоонд алдсан: \d+ алдаа$/);
    const again = p.getByRole('button', {name: /^Давтах/});
    const back = p.getByRole('button', {name: 'Буцах', exact: true});
    await open();
    const learned = await owner('GET', `mistakes/${A}/${mid('p', 'CHKW', 'w6')}`);
    check('flow: mistakes: opening the page leaves a learned one (wrong first answer in its topic) learned', !!learned?.done && learned.box === 3, JSON.stringify(learned));
    check('flow: common reason: with 2 the same (a learned one not counted): no line', (await line.count()) === 0 && (await again.count()) === 0);
    await book([entry(1, 'calc'), entry(2, 'calc'), entry(3, 'calc'), entry(4, 'calc'), ...others]);
    await open();
    const said = await line.innerText({timeout: 5000}).catch(() => '');
    check('flow: common reason: 3 or more the same: one line, which and how many', said === 'Тооцоонд алдсан: 4 алдаа', said);
    const read = () => owner('GET', `mistakes/${A}`);
    const before = JSON.stringify(await read());
    const shown = async () => (await p.locator('main ol > li').allInnerTexts()).map((t) => names.findIndex((_, i) => t.includes(text(i + 1))) + 1);
    const pressed = () => p.locator('main button[aria-pressed="true"]', {hasText: /Өнөөдөр давтах|Дэвтэрт|Сурсан/}).count();
    await p.getByRole('button', {name: /Дэвтэрт/}).click();
    await again.click({timeout: 5000}).catch(() => {});
    await sleep(1000);
    const first = await shown();
    const inView = await pressed();
    await p.getByRole('button', {name: /^Дараагийн 1 бодлого/}).click({timeout: 5000}).catch(() => {});
    await sleep(1000);
    const all = await shown();
    check('flow: common reason: «Давтах»: those problems only, due first, three at a time, no tile pressed', String(first) === '1,2,3' && String(all) === '1,2,3,4' && inView === 0, JSON.stringify({first, all, inView}));
    await back.click({timeout: 5000}).catch(() => {});
    await sleep(800);
    const tab = await p.getByRole('button', {name: /Дэвтэрт/}).getAttribute('aria-pressed');
    check('flow: common reason: «Буцах»: the tab that was open', tab === 'true' && (await again.count()) === 1 && (await p.locator('main ol > li').count()) === 0, tab);
    check('flow: common reason: opening and closing writes nothing to the notebook', JSON.stringify(await read()) === before);
    await again.click({timeout: 5000}).catch(() => {});
    const card = (i) => p.locator('main ol > li', {hasText: text(i)});
    const solve = async (i) => {
      await card(i).locator('button[aria-pressed]').first().click({timeout: 5000}).catch(() => {});
      await card(i).getByRole('button', {name: 'Шалгах', exact: true}).click({timeout: 5000}).catch(() => {});
      await card(i).getByText(/^Зөв!/).waitFor({timeout: 8000}).catch(() => {});
    };
    await solve(3);
    await sleep(1500);
    check('flow: common reason: one not due solved there is practice: nothing written', (await card(3).getByText(/^Зөв!/).count()) === 1 && JSON.stringify(await read()) === before);
    await solve(1);
    const up = await until(() => owner('GET', `mistakes/${A}/${mid('p', 'CHKW', 'w1')}`), (m) => m?.box === 1);
    check('flow: common reason: a due one solved there counts, and stays with its outcome', up?.box === 1 && (await p.locator('main [role=group]', {hasText: text(1)}).getByText(/^Шат 1\/4\./).count()) === 1, JSON.stringify(up));
    await p.getByRole('button', {name: /Өнөөдөр давтах/}).click();
    await sleep(800);
    check('flow: common reason: a tile leaves the review', (await back.count()) === 0 && (await again.count()) === 1);
    // All of them answered: what was done, then what is still due today; that done too: what to do next.
    // (Other topics' mistakes the page has put in by itself: learned, so that only 5 is left.)
    for (const [id, m] of Object.entries(await read())) if (m.t !== 'CHKW') await owner('PATCH', `mistakes/${A}/${id}`, {done: Date.now()});
    const end = p.locator('[data-mistakes-end]');
    const ended = () => textOf(end);
    await again.click({timeout: 5000}).catch(() => {});
    const tip = await p.getByText('Алхам бүрээ бичээд эцэст нь шалгаарай.', {exact: true}).count();
    await p.getByRole('button', {name: /^Дараагийн 1 бодлого/}).click({timeout: 5000}).catch(() => {});
    const early = await end.count();
    for (const i of [1, 2, 3, 4]) await solve(i);
    const said4 = await ended();
    await end.getByRole('button').click({timeout: 5000}).catch(() => {});
    await card(5).waitFor({timeout: 8000}).catch(() => {});
    const toDue = [await p.getByRole('button', {name: /Өнөөдөр давтах/}).getAttribute('aria-pressed'), await end.count(), String(await shown())];
    await solve(5);
    const saidDue = await ended();
    const nextUp = await p.locator('[data-mistakes-end] [data-next-up]').count();
    check(
      'flow: common reason: with its advice; at the end how many were done and what is still due; that done too, what to do next',
      tip === 1 && early === 0 && /^4 бодлого давтлаа, бүгд зөв\. Өнөөдөр давтах 1 бодлого$/.test(said4) && toDue[0] === 'true' && toDue[1] === 0 && toDue[2] === '5' && /^Өнөөдрийн давталт дууслаа\. Дараагийнх нь /.test(saidDue) && nextUp === 1,
      JSON.stringify({tip, early, said4, toDue, saidDue, nextUp}),
    );
    await again.click({timeout: 5000}).catch(() => {});
    const wide = {};
    for (const w of [320, 390]) {
      await p.setViewportSize({width: w, height: 700});
      await p.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      await sleep(700);
      wide[w] = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await p.evaluate(() => (document.documentElement.style.fontSize = ''));
    }
    check('flow: common reason: 320px and 390px with 200% text: no sideways scroll', Object.values(wide).every((w) => w <= 1) && (await line.count()) === 1, JSON.stringify(wide));
    check('flow: common reason: no page errors', !p.errs.length, p.errs.join(' | '));
  } finally {
    await p?.context().close();
    for (const x of paths) await (was[x] === null ? owner('DELETE', x) : owner('PUT', x, was[x]));
  }
}

async function flows(b, o) {
  const p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
  // Answer a problem: saved, and right or wrong said.
  await p.goto(`${B}/topics/CHK`);
  await p.getByText('Нэгдүгээр').first().waitFor();
  await sleep(1500);
  const first = p.locator('main ol > li').first();
  await first.getByRole('button', {name: /^B\b|4/}).first().click();
  await first.getByRole('button', {name: 'Шалгах', exact: true}).click();
  await sleep(1500);
  const saved = await owner('GET', `topicProgress/${o.A.localId}/CHK/c1`);
  check('flow: a problem answered is saved', saved && saved.a === 'B', JSON.stringify(saved));
  // The notebook lists the one answered wrong.
  await p.goto(`${B}/mistakes`);
  await p.locator('main').waitFor();
  await sleep(2000);
  check('flow: the notebook lists the problem missed', /Гуравдугаар/.test(await p.locator('main').innerText()));
  // A topic picked, then all of its problems solved while another topic has one left: «Бүх сэдэв» is still there to clear it.
  const now2 = Date.now();
  const other = `mistakes/${o.A.localId}/${mid('p', 'CHK2', 'd1')}`;
  await owner('PUT', 'topics/CHK2', {title: 'Хоёр дахь сэдэв', published: true, order: now2 + 1, createdAt: now2, lesson: [{t: 'text', text: 'Хичээл'}], problems: [{id: 'd1', kind: 'answer', k: true, text: 'Дөрөвдүгээр: $3+3=?$'}]});
  await owner('PUT', 'topicKeys/CHK2', {d1: '6'});
  await owner('PUT', other, {s: 'p', t: 'CHK2', q: 'd1', box: 0, next: now2 - 1000, at: now2 - 6 * DAY});
  await p.goto(`${B}/mistakes`);
  await p.locator('main').waitFor();
  await sleep(2000);
  await p.locator('main details summary', {hasText: 'Шүүлтүүр ба шалтгаан'}).click();
  await p.getByRole('button', {name: /^Хоёр дахь сэдэв · /}).click();
  await owner('PUT', other, {s: 'p', t: 'CHK2', q: 'd1', box: 3, next: now2 + 30 * DAY, at: now2 - 6 * DAY, done: now2});
  await sleep(1500);
  const all = p.getByRole('button', {name: 'Бүх сэдэв'});
  const back = await all.waitFor({timeout: 3000}).then(() => true, () => false);
  const smallThere = await smallTaps(p, 'main details');
  check('flow: the notebook: a picked topic with nothing left still shows «Бүх сэдэв», in reach of a finger', back && !smallThere.length, smallThere.join(', '));
  await all.click({timeout: 3000}).catch(() => {});
  await sleep(800);
  check('flow: the notebook: «Бүх сэдэв» clears the topic and lists the other topic\'s problem', /Гуравдугаар/.test(await textOf(p.locator('main'))));
  for (const x of ['topics/CHK2', 'topicKeys/CHK2', other]) await owner('DELETE', x);
  // The class goal: a classmate's day with their name; a day already practised (on another phone, say) goes in for the
  // class from the home page.
  const day = Math.floor((Date.now() + 8 * 3600e3) / DAY);
  const date = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  await owner('PUT', 'classRoster/CA', {[o.A.localId]: 'Нэг Сурагч', chkf: 'Шалгах Найз'});
  await owner('PUT', `classDays/CA/${day}/chkf`, Date.now());
  await owner('PUT', `stats/${o.A.localId}`, {streak: 1, best: 1, last: date, days: {[date]: 5}});
  await p.goto(`${B}/`);
  const card = p.locator('[data-class-goal]');
  await card.waitFor();
  await sleep(2500);
  const added = await owner('GET', `classDays/CA/${day}/${o.A.localId}`);
  const today = p.locator('[data-today]');
  const said = await today.innerText();
  check('flow: class goal: the day practised goes in for the class, the card says so', typeof added === 'number' && (await today.getAttribute('data-today')) === 'done' && /Ангидаа 1 өдөр нэмсэн/.test(said) && /Ангийн зорилго/.test(said), said.slice(0, 300));
  await card.getByRole('button', {name: 'Хэн нэмсэн'}).click();
  const list = p.locator('[data-class-goal-list]');
  await list.waitFor();
  const who = await list.innerText();
  check('flow: class goal: «Хэн нэмсэн» lists who added days', /Чи/.test(who) && /Шалгах Найз/.test(who), who);
  await p.keyboard.press('Escape');
  await sleep(600);
  // The home page's one filled button (README «Дизайн»): none once the day is done; the daily card's while it is not;
  // a running exam's instead of it. No 🔥 (the streak is a line icon).
  const filled = () => p.locator('main :is(.btn-main, a.bg-blue-500, button.bg-blue-500)').allInnerTexts();
  const home = () => textOf(p.locator('main'));
  const doneButtons = await filled();
  const yesterday = new Date(Date.now() + 8 * 3600e3 - DAY).toISOString().slice(0, 10);
  await owner('PUT', `stats/${o.A.localId}`, {streak: 1, best: 1, last: yesterday, days: {[yesterday]: 5}});
  await sleep(1500);
  const todoButtons = await filled();
  const todoText = await home();
  check('flow: home: no filled button once the day is done, one (the daily card\'s «Эхлэх») while it is not', doneButtons.length === 0 && todoButtons.length === 1 && (await p.locator('[data-today="todo"] .btn-main').count()) === 1, `${JSON.stringify(doneButtons)} ${JSON.stringify(todoButtons)}`);
  await owner('PUT', 'exams/1B', {start: Date.now() - 60000, end: Date.now() + 3600e3, createdAt: Date.now()});
  await sleep(2000);
  const examButtons = await filled();
  check('flow: home: a running exam has the filled button instead, the daily card\'s is quiet', examButtons.length === 1 && (await p.locator('a.card-main[href="/test/1B"] .btn-main').count()) === 1 && (await p.locator('[data-today="todo"] .btn-quiet').count()) === 1, JSON.stringify(examButtons));
  const [examBox, dailyBox] = [await p.locator('[data-exam-now] a[href="/test/1B"]').boundingBox(), await p.locator('[data-today]').boundingBox()];
  check('flow: home: a running exam stands above the daily card', !!examBox && !!dailyBox && examBox.y < dailyBox.y, JSON.stringify([examBox, dailyBox]));
  await owner('DELETE', 'exams/1B');
  // «Өдрийн дасгал»: the numbers say how far today's set is (two of these three are already answered), the one left is on the screen.
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`batnab.daily.${o.A.localId}.${date}`, JSON.stringify({items: ['n:CHK/c1', 'n:CHK/c2', 'n:CHK/c3'], done: []})]);
  await p.goto(`${B}/daily`);
  const steps = () => p.locator('[data-daily-steps] button').evaluateAll((all) => all.map((x) => (/хийсэн/.test(x.getAttribute('aria-label')) ? 'done' : 'todo') + (x.getAttribute('aria-current') ? '*' : '')).join());
  const at = await until(steps, (v) => v === 'done,todo*,done', 8000);
  check('flow: daily: two of three done elsewhere: ticked, the one left on the screen', at === 'done,todo*,done' && /2\/3/.test(await textOf(p.locator('main header'))), at);
  const dailyText = await textOf(p.locator('main'));
  check('flow: home and daily: no 🔥, the streak is an icon with a name', !/🔥/.test(todoText + dailyText) && /Streak 1/.test(todoText) && (await p.getByRole('button', {name: /^Streak 1 өдөр/}).count()) === 1, `${todoText.slice(0, 150)} | ${dailyText.slice(0, 150)}`);
  // Come back to it: the one to do is on the screen, one done before a tap away. The last one answered: what it
  // earned and what to do next stand right under it. (Answered again, «a:», so the topic's own answers stay as they are.)
  const today1 = `batnab.daily.${o.A.localId}.${date}`;
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [today1, JSON.stringify({items: ['n:CHK/c2', 'a:CHK/c1'], done: ['n:CHK/c2']})]);
  await p.reload();
  const forms = p.locator('main ol > li').filter({visible: true});
  const again = [await until(steps, (v) => v === 'done,todo*', 15000), await textOf(forms)];
  await p.locator('[data-daily-steps] button').first().click();
  again.push(await steps(), await textOf(forms));
  await p.locator('[data-daily-steps] button').last().click();
  check('flow: daily: come back to it: the next one is on the screen, one done before a tap away', again[0] === 'done,todo*' && /Нэгдүгээр/.test(again[1]) && again[2] === 'done*,todo' && /Хоёрдугаар/.test(again[3]) && (await forms.count()) === 1, JSON.stringify(again));
  await forms.first().locator('form button', {hasText: '4'}).click();
  await forms.first().getByRole('button', {name: 'Шалгах', exact: true}).click();
  const fin = p.locator('[data-daily-end]');
  await fin.locator('[data-next-up]').waitFor({timeout: 15000}).catch(() => {});
  const [lastAt, finAt] = [await forms.first().boundingBox(), await fin.boundingBox().catch(() => null)];
  check('flow: daily: the last one answered: done, and the next homework to go to, right under it', !!finAt && finAt.y > lastAt.y + lastAt.height && finAt.y - lastAt.y - lastAt.height < 40 && /дууслаа/.test(await textOf(fin)) && /Дараагийн даалгавар/.test(await textOf(fin)), `${JSON.stringify([lastAt, finAt])} ${await textOf(fin).catch(() => '')}`);
  await p.evaluate((k) => localStorage.removeItem(k), today1);
  await owner('PUT', `stats/${o.A.localId}`, {streak: 1, best: 1, last: date, days: {[date]: 5}});
  await p.goto(`${B}/`);
  await p.locator('[data-home-tests]').waitFor();
  // Opened again with the database slow to answer (a phone far from it): the home page and its tests show at once,
  // from the profile this device kept (lib/session), not after the database.
  const slow = await p.context().newPage();
  await slow.routeWebSocket(/127\.0\.0\.1:9000/, async (ws) => {
    await sleep(5000);
    ws.connectToServer();
  });
  const t0 = Date.now();
  await slow.goto(`${B}/`);
  const shown = await slow
    .locator('[data-home-tests]')
    .waitFor({timeout: 4000})
    .then(() => Date.now() - t0, () => null);
  check('flow: a student opening the site again sees the home page before the database answers', shown !== null, `not within 4s`);
  // The topics page the same way: its frame (the heading and the loading note) shows at once.
  const t1 = Date.now();
  await slow.goto(`${B}/topics`);
  const frame = await slow
    .locator('[data-topics] h1')
    .waitFor({timeout: 4000})
    .then(() => Date.now() - t1, () => null);
  check('flow: a student opening /topics again sees the page before the database answers', frame !== null, `not within 4s`);
  // The topic page the same way: its frame (the page's box and the way back) shows at once, the title and the problems later.
  const t2 = Date.now();
  await slow.goto(`${B}/topics/CHK`);
  const topicFrame = await slow
    .locator('[data-topic]')
    .getByRole('link', {name: 'Сэдвүүд'})
    .waitFor({timeout: 4000})
    .then(() => Date.now() - t2, () => null);
  check('flow: a student opening /topics/CHK again sees the page and its way back before the database answers', topicFrame !== null, `not within 4s`);
  await slow.close();
  // The list comes at once but the student's answers (topicProgress) 6s later: a topic they have begun shows no count, no
  // bar and above all no «Шинэ» until their answers are there (a pulse in the count's place), then how many they've
  // answered; «Дэлгэрэнгүй» adds what the topic holds. The answers' push and its «ok» reply are held together, in order:
  // held apart, the SDK would take the early reply for an empty answer and show a false «Шинэ».
  const late = await p.context().newPage();
  const asked = await holdBack(late, 'topicProgress');
  // (What this device last saw of their answers doesn't have this topic: begun on another one.)
  await late.addInitScript((uid) => localStorage.setItem('batnab.done', JSON.stringify({uid, n: {OTHER: 1}})), o.A.localId);
  await late.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('[data-topics]')?.textContent?.includes('Шинэ')) window.__newPill = true;
    }).observe(document, {childList: true, subtree: true, characterData: true});
  });
  const answered = Object.keys((await owner('GET', `topicProgress/${o.A.localId}/CHK`)) ?? {}).length;
  await late.goto(`${B}/topics`);
  const row = late.locator('[data-topics-list] li', {hasText: 'Шалгах сэдэв'});
  const listed = await row.waitFor({timeout: 5000}).then(() => true, () => false);
  const early = listed ? (await row.innerText()).replace(/\s+/g, ' ') : '';
  check('flow: /topics: a topic on screen before the student\'s answers come shows no «Шинэ» and no count', listed && !/Шинэ|\d+\/\d+/.test(early) && (await row.locator('.animate-pulse').count()) === 1 && asked.size > 0, `listed: ${listed}; asked: ${asked.size}; the row: ${early}`);
  const counted = await row
    .getByText(/^\d+\/\d+$/)
    .waitFor({timeout: 15000})
    .then(() => true, () => false);
  const rowText = counted ? (await row.innerText()).replace(/\s+/g, ' ') : '';
  check('flow: /topics: a topic begun shows how many are answered, and was never called «Шинэ»', answered > 0 && rowText.includes(`${answered}/3`) && !rowText.includes('Шинэ') && !(await late.evaluate(() => window.__newPill)), `${answered} answered; the row: ${rowText}`);
  await late.getByRole('button', {name: 'Дэлгэрэнгүй'}).click();
  check('flow: /topics: «Дэлгэрэнгүй» shows what the topic holds', await row.getByText('3 бодлого').waitFor({timeout: 3000}).then(() => true, () => false), (await row.innerText().catch(() => '')).replace(/\s+/g, ' '));
  await late.close();
  // The topic page with the same answers 6s late: the title and the lesson show at once (the lesson folded: this device
  // knows the topic is under way); the problems, the count and the map wait for the answers (drawn from none, a topic begun
  // would look new). Then they come, the ones answered folded with their answers, the map in one line on a phone (a tap opens it).
  const answers = Object.keys((await owner('GET', `topicProgress/${o.A.localId}/CHK`)) ?? {}).length;
  const wait = await p.context().newPage();
  wait.errs = [];
  wait.on('pageerror', (e) => wait.errs.push(e.message));
  const asked2 = await holdBack(wait, 'topicProgress');
  await wait.goto(`${B}/topics/CHK`);
  const topic = wait.locator('[data-topic]');
  const lesson = await topic.getByText('Хичээл').first().waitFor({timeout: 5000}).then(() => true, () => false);
  const early2 = lesson ? await textOf(topic) : '';
  check(
    'flow: /topics/CHK: answers late: the lesson shows, no problem and no «Бодлого» list yet',
    lesson && asked2.size > 0 && !/Нэгдүгээр|Бодлогууд$|\d+\/\d+/.test(early2) && (await wait.locator('main ol > li').count()) === 0 && (await wait.getByRole('heading', {name: 'Бодлого', exact: true}).count()) === 0,
    `lesson: ${lesson}; asked: ${asked2.size}; the page: ${early2}`,
  );
  const lessonFold = topic.locator('h2').getByRole('button', {name: 'Хичээл'});
  const wasFolded = await lessonFold.getAttribute('aria-expanded', {timeout: 2000}).catch(() => null);
  const saved1 = wait.locator('main ol > li').first();
  const folds1 = wait.locator('[data-answered]');
  const came = await folds1.waitFor({timeout: 15000}).then(() => true, () => false);
  const toDo1 = await wait.locator('main ol > li:not([hidden])').count();
  await folds1.click({timeout: 3000}).catch(() => {});
  // (Whether it was right comes a moment after the answers: its key is read once they are here.)
  await saved1.getByText('Зөв!').waitFor({timeout: 5000}).catch(() => {});
  const saved1Text = came ? (await saved1.innerText()).replace(/\s+/g, ' ') : '';
  const map = wait.getByRole('button', {name: /^Бодлогууд/});
  const count = came ? await textOf(map) : '';
  check('flow: /topics/CHK: then the problems come: those to do in sight, the answered ones folded with their answers, how many in the map', came && answers > 0 && toDo1 === 3 - answers && /Зөв!/.test(saved1Text) && count.includes(`${answers}/3`), `${answers} answered; ${toDo1} in sight; the first: ${saved1Text.slice(0, 120)}; the map: ${count}`);
  check('flow: /topics/CHK: the lesson of a topic under way is folded from the start, and stays so when the answers come', wasFolded === 'false' && (await lessonFold.getAttribute('aria-expanded', {timeout: 2000}).catch(() => null)) === 'false', String(wasFolded));
  const cells = wait.locator('[role=list][aria-label=Бодлогууд] button');
  const expanded = () => map.getAttribute('aria-expanded', {timeout: 3000}).catch(() => null);
  const folded = (await expanded()) === 'false' && (await cells.count()) === 0 && (wait.viewportSize()?.width ?? 0) < 1024;
  await map.click({timeout: 3000}).catch(() => {});
  const opened = (await expanded()) === 'true' && (await cells.count()) === 3;
  check('flow: /topics/CHK: on a phone the map is folded to one line, and a tap opens it', folded && opened, `folded: ${folded}; opened: ${opened}; ${await map.innerText().catch(() => '')}`.replace(/\s+/g, ' '));
  // A mistake learned since doesn't come back into the notebook because its topic was opened again (its old, wrong answer
  // is only shown); one never put there does.
  const wrongOnes = [`mistakes/${o.A.localId}/${mid('p', 'CHK', 'c3')}`, `topicProgress/${o.A.localId}/CHK/c3`];
  const wereThey = await Promise.all(wrongOnes.map((x) => owner('GET', x)));
  await owner('PUT', wrongOnes[1], {a: 'B', at: Date.now() - 5 * DAY});
  await owner('PUT', wrongOnes[0], {s: 'p', t: 'CHK', q: 'c3', box: 3, next: Date.now() + DAY, at: Date.now() - 20 * DAY, done: Date.now() - DAY});
  for (const all of [false, true]) {
    await p.goto(`${B}/topics/CHK`);
    await p.locator('main ol > li:not([hidden])').first().waitFor({timeout: 20000}).catch(() => {});
    if (all) await p.locator('[data-answered]').click({timeout: 8000}).catch(() => {});
    await sleep(1500);
  }
  const learned = await owner('GET', wrongOnes[0]);
  await owner('DELETE', wrongOnes[0]);
  await p.goto(`${B}/topics/CHK`);
  const put = await until(() => owner('GET', wrongOnes[0]), (v) => v?.box === 0, 10000);
  check('flow: /topics/CHK: opening a topic again leaves a learned mistake learned; one missing from the notebook goes in', !!learned?.done && learned.box === 3 && put?.box === 0, JSON.stringify([learned, put]));
  for (const [i, x] of wrongOnes.entries()) await (wereThey[i] === null ? owner('DELETE', x) : owner('PUT', x, wereThey[i]));
  check('flow: /topics/CHK: no page errors', !wait.errs.length, wait.errs.join(' | '));
  await wait.close();
  // The teacher's ?missed with the answers 6s late: the lesson is not part of that view, so it never shows, not even until the
  // answers come.
  const teacher = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
  const missed = await teacher.context().newPage();
  await holdBack(missed, 'topicProgress');
  await missed.addInitScript(() => {
    // (The answers the teacher's first page may have kept on this device by now would come at once: as on a new device.)
    const open = indexedDB.open.bind(indexedDB);
    IDBFactory.prototype.open = (name, v) => {
      if (name === 'batnab-answers') throw new Error('nothing kept');
      return open(name, v);
    };
    new MutationObserver(() => {
      if (document.querySelector('[data-topic]')?.textContent?.includes('Хичээл')) window.__lesson = true;
    }).observe(document, {childList: true, subtree: true, characterData: true});
  });
  await missed.goto(`${B}/topics/CHK?missed`);
  const framed = await missed.locator('[data-topic] h1').waitFor({timeout: 5000}).then(() => true, () => false);
  const wasLoading = framed && /Бодлогуудыг ачаалж байна/.test(await textOf(missed.locator('[data-topic]')));
  await missed.waitForFunction(() => !/Бодлогуудыг ачаалж байна/.test(document.querySelector('main')?.innerText ?? ''), null, {timeout: 20000}).catch(() => {});
  await sleep(300);
  check('flow: /topics/CHK?missed: the teacher never sees the lesson, and the missed problems come with the answers', wasLoading && !(await missed.evaluate(() => window.__lesson)) && (await missed.locator('main ol > li').count()) >= 1, `${wasLoading}; ${(await textOf(missed.locator('main'))).slice(0, 200)}`);
  await teacher.context().close();
  // The profile: as others see it; change the nickname, back to the view, undo.
  await p.goto(`${B}/profile`);
  await p.locator('[data-profile-view]').waitFor();
  await p.getByRole('button', {name: 'Профайл засах'}).click();
  await p.locator('[data-profile-done]').waitFor();
  await p.locator('main button:has-text("Nickname")').first().click();
  const sheet = p.locator('[role=dialog]').last();
  await sheet.waitFor();
  await sleep(700);
  await sheet.getByLabel('Nickname').fill('Шинэ хоч');
  await sheet.getByRole('button', {name: 'Хадгалах'}).click();
  await p.locator('[data-profile-undo]').waitFor();
  await p.locator('[data-profile-done]').click();
  await p.locator('[data-profile-view]').waitFor();
  await sleep(800);
  check('flow: profile changed, shown at once on the view', (await owner('GET', `users/${o.A.localId}/nickname`)) === 'Шинэ хоч' && /Шинэ хоч/.test(await p.locator('main').innerText()));
  await p.locator('[data-profile-undo]').getByRole('button', {name: /Буцаах/}).click();
  await sleep(1500);
  check('flow: «Буцаах» puts it back', (await owner('GET', `users/${o.A.localId}/nickname`)) === 'Нэгээ');
  check('flow: no page errors', !p.errs.length, p.errs.join(' | '));
  await p.context().close();
}

// Waits (up to `ms`) until `pred` holds for what `read` gives back; the last thing read either way.
async function until(read, pred, ms = 6000) {
  const end = Date.now() + ms;
  let v = await read();
  while (!pred(v) && Date.now() < end) {
    await sleep(100);
    v = await read();
  }
  return v;
}

// «Сурах»: the «Ойлголоо» marks are kept on the account (lib/learn): a mark kept on the phone moves into it, a tap saves
// it, another phone and the teacher see it.
// «Аниме» (/promo): the rules (Owner's alone; a code lets in one person, until it is closed), then the way through it:
// the code form, Owner's codes and shows, in by the link, a bunny.net video going on from where it was stopped.
async function promoFlow(b, o) {
  const [A, a, c, t] = [o.A.localId, o.A.idToken, o.C.idToken, o.T.idToken];
  const phone = devices['Pixel 7'];
  const O = await account('chko');
  await owner('PUT', `admins/${O.localId}`, true);
  await owner('PUT', `users/${O.localId}`, {username: 'chko', name: 'Шалгах Эзэн'});
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/rgtbn-bb94f/accounts:update', {method: 'POST', headers: {'content-type': 'application/json', Authorization: 'Bearer owner'}, body: JSON.stringify({localId: O.localId, customAttributes: JSON.stringify({batnabOwner: true})})});
  const own = (await account('chko')).idToken;
  const NODES = ['promoCodes', 'promoMembers', 'promoShows', 'promoSeen'];
  const clear = () => Promise.all(NODES.map((n) => owner('DELETE', n)));
  const now = {'.sv': 'timestamp'};
  const come = (token, uid, code) => as(token, 'PATCH', '', {[`promoCodes/${code}/by`]: uid, [`promoMembers/${uid}`]: {code, at: now}});
  const show = {title: 'Цуврал', at: 1, eps: {e1: {url: 'https://example.com/1.mp4', n: 1}}};
  const pages = [];
  const open = async (...x) => {
    const p = await login(b, ...x);
    pages.push(p);
    return p;
  };
  try {
    await clear();
    const made = [await as(own, 'PUT', 'promoCodes/CHECKAAA', {name: 'Нэг', at: now}), await as(own, 'PUT', 'promoCodes/CHECKBBB', {name: 'Хоёр', at: now}), await as(own, 'PUT', 'promoShows/s1', show), await as(own, 'GET', 'promoCodes'), await as(own, 'GET', 'promoShows')];
    check('rules: promo: Owner makes codes and shows and reads them', made.every((x) => x === 200), made.join());
    const others = [];
    for (const [who, token] of [['teacher', t], ['student', a], ['no one', null]]) {
      for (const n of ['promoCodes', 'promoMembers', 'promoShows', 'promoCodes/CHECKAAA']) if ((await as(token, 'GET', n)) !== 401) others.push(`${who} reads ${n}`);
      if ((await as(token, 'PUT', 'promoCodes/CHECKCCC', {name: 'x', at: now})) !== 401) others.push(`${who} makes a code`);
      if ((await as(token, 'PUT', 'promoShows/s2', show)) !== 401) others.push(`${who} makes a show`);
    }
    check('rules: promo: another teacher, a student, no one signed in: reads none of it, makes none of it', !others.length, others.join(', '));
    const half = [await as(a, 'PUT', 'promoCodes/CHECKAAA/by', A), await as(a, 'PUT', `promoMembers/${A}`, {code: 'CHECKAAA', at: now}), await come(a, A, 'CHECKZZZ'), await come(a, o.C.localId, 'CHECKAAA'), await come(null, A, 'CHECKAAA')];
    check('rules: promo: not in with half of it, a code that isn\'t there, for someone else, or signed out', half.every((x) => x === 401), half.join());
    await owner('PUT', `users/${A}/disabled`, true);
    const shut = await come(a, A, 'CHECKAAA');
    await owner('DELETE', `users/${A}/disabled`);
    const inn = await come(a, A, 'CHECKAAA');
    check('rules: promo: in with a code (not a disabled student)', shut === 401 && inn === 200 && (await as(a, 'GET', 'promoShows')) === 200, `${shut},${inn}`);
    const used = [await come(c, o.C.localId, 'CHECKAAA'), await as(c, 'GET', 'promoShows'), await as(a, 'GET', 'promoCodes'), await as(a, 'PUT', 'promoShows/s2', show), await as(a, 'DELETE', 'promoCodes/CHECKAAA'), await as(a, 'DELETE', 'promoCodes/CHECKAAA/by')];
    check('rules: promo: a used code lets no one else in; a member changes neither codes nor shows', used.every((x) => x === 401), used.join());
    // What a friend already in, or someone with half a right, could still try.
    const C = o.C.localId;
    const pry = [];
    for (const [who, token] of [['friend', a], ['student', c], ['teacher', t]])
      for (const n of ['promoCodes', 'promoCodes/CHECKAAA', 'promoCodes/CHECKAAA/name', 'promoCodes/CHECKAAA/by', 'promoCodes/CHECKBBB', 'promoMembers', who === 'friend' ? `promoMembers/${C}` : `promoMembers/${A}`, 'promoSeen', 'promoPins', 'promoOpen', 'promoSecret'])
        if ((await as(token, 'GET', n)) !== 401) pry.push(`${who} reads ${n}`);
    const along = {[`promoCodes/CHECKBBB/by`]: C, [`promoMembers/${C}`]: {code: 'CHECKBBB', at: now}};
    for (const [what, more] of [['«Secret»', {'promoCodes/CHECKBBB/secret': true}], ['another name', {'promoCodes/CHECKBBB/name': 'x'}], ['a show', {'promoShows/s9': show}], ['the one in thrown out', {[`promoMembers/${A}`]: null}]])
      if ((await as(c, 'PATCH', '', {...along, ...more})) !== 401) pry.push(`a code used takes ${what} along`);
    check('rules: promo: no one learns the codes, who has one or who is in; a code used takes nothing else along', !pry.length, pry.join(', '));
    await owner('PUT', `users/${A}/disabled`, true);
    const blocked = [await as(a, 'GET', 'promoShows'), await as(a, 'PUT', `promoSeen/${A}/e1`, {t: 1, at: now})];
    await owner('DELETE', `users/${A}/disabled`);
    await owner('DELETE', `admins/${O.localId}`);
    const mark = [await as(own, 'GET', 'promoCodes'), await as(own, 'GET', 'promoShows'), await as(own, 'PUT', 'promoShows/s9', show)];
    await owner('PUT', `admins/${O.localId}`, true);
    check('rules: promo: a friend blocked is out at once; Owner\'s mark opens nothing without the teacher\'s place', blocked.join() === '401,401' && mark.join() === '401,401,401', `${blocked} ${mark}`);
    const place = {t: 10, d: 100, at: now};
    const marks = [await as(a, 'PUT', `promoSeen/${A}/e1`, place), await as(a, 'GET', `promoSeen/${A}`), await as(a, 'PUT', `promoSeen/${o.C.localId}/e1`, place), await as(c, 'PUT', `promoSeen/${o.C.localId}/e1`, place), await as(c, 'GET', `promoSeen/${A}`), await as(a, 'PUT', `promoSeen/${A}/e1`, {...place, t: -1})];
    check('rules: promo: a member keeps their own place, no one else\'s', marks.join() === '200,200,401,401,401,401', marks.join());
    const bad = [await as(own, 'PUT', 'promoShows/s3', {...show, eps: {e1: {url: 'http://example.com/1.mp4', n: 1}}}), await as(own, 'PUT', 'promoShows/s3', {...show, more: 1}), await as(own, 'PUT', 'promoCodes/abc', {name: 'x', at: now})];
    check('rules: promo: only https links, no other fields, a whole code', bad.every((x) => x === 401), bad.join());
    await as(own, 'DELETE', 'promoCodes/CHECKAAA');
    check('rules: promo: the code closed: out at once', (await as(a, 'GET', 'promoShows')) === 401 && (await as(a, 'PUT', `promoSeen/${A}/e1`, place)) === 401);
    await clear();

    // bunny.net's player, stood in for by a page that speaks player.js.
    const player = `<script>
      const say = (event, value, listener) => parent.postMessage(JSON.stringify({context: 'player.js', version: '0.0.11', event, value, listener}), '*');
      addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'addEventListener' && m.value === 'timeupdate') window.tell = (s) => say('timeupdate', {seconds: s, duration: 1000}, m.listener); });
      window.end = () => say('ended', {}, 'batnab-end');
      say('ready', {});
    </script>`;
    // Its picture of a video, given or (as from an address not let in) not.
    const picture = (p, give) =>
      p.route('https://video.bunnycdn.com/**', (r) => (give ? r.fulfill({contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify({thumbnail_url: 'https://pictures.example/1.png'})}) : r.abort()));
    const bunny = (p) => p.route('https://player.mediadelivery.net/**', (r) => r.fulfill({contentType: 'text/html', body: player}));
    const [stu, boss, tea] = await Promise.all([open('chk1', phone, 'dark'), open('chko', phone, 'light'), open('chkt', phone, 'dark')]);
    await Promise.all([picture(stu, true), picture(boss, false)]);
    await stu.route('https://pictures.example/**', (r) => r.fulfill({path: path.join(__dirname, '../public/icons/apple-touch-icon.png')}));
    const go = (p) => p.getByRole('button', {name: 'Орох', exact: true});
    const more = async (p) => {
      await p.locator('[data-tab=more]').click();
      const n = await p.locator('[data-bar-sheet] a[href="/promo"]').count();
      await p.keyboard.press('Escape');
      return n;
    };
    await stu.goto(`${B}/promo`);
    await go(stu).click();
    const empty = await textOf(stu.locator('#promo-say'));
    await stu.getByLabel('Код').fill('авс');
    await go(stu).click();
    const few = await textOf(stu.locator('#promo-say'));
    await stu.getByLabel('Код').fill('checkzzz');
    await go(stu).click();
    await stu.getByText('Код буруу эсвэл өөр хүн ашигласан байна').waitFor({timeout: 8000});
    check('flow: promo: the form says what is missing, and that a code is wrong; no menu entry before', /Кодоо бичнэ/.test(empty) && /5 нь дутуу/.test(few) && (await more(stu)) === 0, `${empty} | ${few}`);
    // Another teacher: nothing of it on the dashboard or in the menu, only the form at its address.
    await tea.goto(`${B}/admin?tab=video`);
    await tea.locator('[data-video-tab]').waitFor();
    const dash = await tea.locator('a[href="/promo"]').count();
    await tea.goto(`${B}/promo`);
    await tea.locator('[data-promo-form]').waitFor({timeout: 10000});
    check('flow: promo: another teacher sees none of it, only the form', dash === 0 && !/Аниме|Найзуудын код|Цуврал/.test(await textOf(tea.locator('body'))));

    await boss.goto(`${B}/promo`);
    await boss.getByLabel('Найзын нэр').fill('Бат');
    await boss.getByRole('button', {name: 'Код үүсгэх'}).click();
    await boss.locator('[data-promo-code]').waitFor({timeout: 8000});
    const code = await boss.locator('[data-promo-code]').getAttribute('data-promo-code');
    await boss.getByRole('button', {name: 'Цуврал нэмэх'}).click();
    const form = boss.locator('[data-promo-edit]');
    await form.getByLabel('Нэр', {exact: true}).fill('Уулын зам');
    const id = (n) => `00000000-1111-2222-3333-44444444444${n}`;
    // A list pasted as it is: «{link, link}», each an episode.
    await form.locator('textarea').fill(`{https://player.mediadelivery.net/play/1/${id(1)}, https://player.mediadelivery.net/play/1/${id(2)},  https://player.mediadelivery.net/play/1/${id(3)}}`);
    const list = await textOf(form.locator('[data-promo-count]'));
    check('flow: promo: links pasted as a list on one line: each is an episode', list === '3 анги', list);
    await form.locator('textarea').fill('линкгүй');
    const wrong = await textOf(form.locator('[data-promo-count]'));
    // As bunny.net gives it («(id) (link)»), and with a name.
    await form.locator('textarea').fill(`(${id(1)})  (https://player.mediadelivery.net/play/1/${id(1)})\nТөгсгөл https://player.mediadelivery.net/play/1/${id(2)}`);
    const count = await textOf(form.locator('[data-promo-count]'));
    await form.getByRole('button', {name: 'Хадгалах'}).click();
    await boss.locator('[data-promo-on] a').waitFor({timeout: 8000});
    const [sid, kept] = Object.entries((await owner('GET', 'promoShows')) ?? {})[0] ?? [];
    const eps = Object.values(kept?.eps ?? {}).sort((x, y) => x.n - y.n);
    check('flow: promo: Owner makes a code and a show, a line for each episode, bunny.net\'s own «(id) (link)» read', /^[A-HJKMNP-Z2-9]{8}$/.test(code) && /1-р мөрөнд линк алга/.test(wrong) && count === '2 анги' && eps.length === 2 && !eps[0].title && eps[0].url === `https://player.mediadelivery.net/play/1/${id(1)}` && eps[1].title === 'Төгсгөл', JSON.stringify({code, wrong, count, kept}));

    await bunny(stu);
    await stu.goto(`${B}/promo?code=${code.toLowerCase()}`);
    await go(stu).click();
    await stu.locator('[data-promo-on] a').waitFor({timeout: 8000});
    check('flow: promo: in by the link with one tap; the code leaves the address, the menu has the place', !/code=/.test(stu.url()) && (await more(stu)) === 1, stu.url());
    // The only show: its episodes on the first page. Its picture is bunny.net's own; not given one, a drawn sky.
    const pic = await until(() => stu.locator('[data-promo-on]').evaluate((e) => [...e.closest('[data-promo] > div').querySelectorAll('img')].some((i) => i.naturalWidth > 0 && !i.className.includes('opacity-0'))), (x) => x);
    const top = (p) => p.locator('[data-promo] > div').first().locator('[data-sky]').count();
    const skies = [await stu.locator('[data-promo-ep]').count(), await top(stu), await top(boss)];
    check('flow: promo: one show: its episodes at once; its picture from bunny.net, else a drawn sky', pic && skies.join() === '2,0,1', `${pic} ${skies} ${await stu.locator('[data-promo] img').evaluateAll((x) => x.map((i) => `${i.src} ${i.naturalWidth} ${i.className}`).join())}`);
    await stu.locator('[data-promo-on] a').click();
    const frame = () => stu.frames().find((f) => f.url().includes('mediadelivery'));
    const play = async () => {
      await stu.getByRole('button', {name: /тоглуулах/i}).click();
      await until(async () => (await frame()?.evaluate(() => typeof window.tell).catch(() => '')) ?? '', (x) => x === 'function');
    };
    const seen = async () => Object.values((await owner('GET', `promoSeen/${A}`)) ?? {})[0] ?? null;
    await play();
    await frame().evaluate(() => window.tell(100));
    const s1 = await until(seen, (x) => x?.t === 100);
    await stu.reload();
    await stu.locator('[data-promo-start]').waitFor({timeout: 10000});
    const resume = await textOf(stu.getByRole('button', {name: /: тоглуулах/i}));
    await play();
    const src = frame().url();
    check('flow: promo: a bunny.net video plays on the page and goes on from where it was stopped', s1?.t === 100 && s1.d === 1000 && /1:40 дээрээс/.test(resume) && src.includes(`/embed/1/${id(1)}`) && /[?&]t=100\b/.test(src), JSON.stringify({s1, resume, src}));
    await frame().evaluate(() => window.tell(950));
    const s2 = await until(seen, (x) => x?.done === true);
    await stu.locator('[data-promo-next].btn-main').waitFor({timeout: 5000}).catch(() => {});
    const next = await stu.locator('[data-promo-next].btn-main').count();
    // Its end: the next one comes up, waits when told to, plays at once when tapped.
    await frame().evaluate(() => window.end());
    const after = stu.locator('[data-promo-after]');
    await after.waitFor({timeout: 5000}).catch(() => {});
    const says = await textOf(after).catch(() => '');
    await after.getByRole('button', {name: 'Болих'}).click();
    const gone = (await after.count()) === 0;
    await stu.locator('[data-promo-next]').click();
    const second = await until(async () => frame()?.url() ?? '', (x) => x.includes(id(2)));
    check('flow: promo: at its end the next episode comes up; gone on to, it plays at once', /Дараагийн анги.*Төгсгөл/s.test(says) && gone && second.includes(`/embed/1/${id(2)}`), JSON.stringify({says, gone, second}));
    await stu.goto(`${B}/promo`);
    await stu.locator('[data-promo-on=on]').waitFor({timeout: 8000}).catch(() => {});
    const on = await textOf(stu.locator('[data-promo-on]')).catch(() => '');
    check('flow: promo: near the end it is watched, and the next episode is what to go on with', s2?.done === true && next === 1 && /Төгсгөл/.test(on), JSON.stringify({s2, next, on}));
    // A long show: its episodes in parts of 50, the one with the episode on open.
    await owner('PUT', 'promoShows/long', {title: 'Маш урт нэртэй, олон ангитай нэг цуврал', at: 5, eps: Object.fromEntries(Array.from({length: 120}, (_, i) => [`l${i + 1}`, {url: `https://player.mediadelivery.net/play/1/${id(3)}`, n: i + 1}]))});
    await stu.goto(`${B}/promo?show=long&ep=l73`);
    await stu.locator('[data-promo-ep="73"]').waitFor({timeout: 8000}).catch(() => {});
    const part = async () => [await stu.locator('[data-promo-ep]').count(), await stu.locator('[data-promo-ep]').first().getAttribute('data-promo-ep')].join();
    const p1 = await part();
    // The whole screen (in a window a computer's size: one made a phone's refuses it): nothing dark over the picture, the
    // way out seen a moment and when its top edge is touched; the next episode comes without leaving it.
    const wide = await open('chk1', {viewport: {width: 1280, height: 800}}, 'dark', {'check.full': '1'});
    await Promise.all([bunny(wide), picture(wide, false)]);
    await wide.goto(`${B}/promo?show=long&ep=l73`);
    await wide.getByRole('button', {name: /тоглуулах/i}).click();
    const inner = () => wide.frames().find((f) => f.url().includes('mediadelivery'));
    await until(async () => (await inner()?.evaluate(() => typeof window.end).catch(() => '')) ?? '', (x) => x === 'function');
    await wide.locator('[data-video-big]').click();
    const exit = wide.locator('[data-video-exit]');
    await exit.waitFor({timeout: 5000}).catch(() => {});
    const seenNow = () => (exit.count().then((n) => (n ? exit.evaluate((e) => getComputedStyle(e).opacity) : '')));
    const bars = await wide.locator('[data-video-bar]').count();
    const hides = (await until(seenNow, (x) => x === '0')) === '0';
    const fills = await wide.locator('[data-player]').evaluate((e) => [Math.round(e.getBoundingClientRect().height) === innerHeight, Math.round(e.getBoundingClientRect().width) === innerWidth].join());
    await inner().evaluate(() => window.end());
    await wide.locator('[data-promo-after]').getByRole('button', {name: /Үзэх/}).click();
    const on74 = await until(async () => (/ep=l74/.test(wide.url()) ? wide.locator('[data-player] iframe').count() : 0), (x) => x === 1);
    const whole = await wide.evaluate(() => !!document.fullscreenElement && !!document.querySelector('[data-video-exit]'));
    await until(seenNow, (x) => x === '0');
    await wide.mouse.move(500, 20);
    const shows = (await until(seenNow, (x) => x === '1')) === '1';
    await exit.click({timeout: 5000}).catch(() => {});
    const left = await until(() => wide.evaluate(() => !document.fullscreenElement), (x) => x);
    check('flow: promo: the whole screen: only the picture; the way out fades and comes back; the next episode without leaving it', bars === 0 && hides && fills === 'true,true' && on74 === 1 && whole && shows && left, JSON.stringify({bars, hides, fills, on74, whole, shows, left}));
    await stu.getByRole('button', {name: '101–120'}).click();
    check('flow: promo: a long show in parts of 50, the one with the episode on open', p1 === '50,51' && (await part()) === '20,101', `${p1} ${await part()}`);
    await sweep(stu, '/promo', 'promo: a friend, dark /promo', {text200: true, taps: true});
    await sweep(stu, `/promo?show=${sid}`, 'promo: a friend, dark, a show', {text200: true, taps: true});
    await sweep(stu, '/promo?show=long&ep=l73', 'promo: a friend, dark, a long show', {text200: true, taps: true});
    await sweep(boss, '/promo', 'promo: Owner, light /promo', {text200: true, taps: true});

    // Closed while the friend has the page open: back to the form, and the code opens nothing any more.
    await stu.goto(`${B}/promo`);
    await stu.locator('[data-promo-show]').first().waitFor({timeout: 8000});
    await boss.goto(`${B}/promo`);
    await boss.getByRole('button', {name: 'Бат: код хаах'}).click();
    await stu.locator('[data-promo-form]').waitFor({timeout: 8000});
    check('flow: promo: Owner closes the code: the friend\'s open page goes back to the form, the menu entry is gone', (await owner('GET', 'promoCodes')) === null && (await owner('GET', 'promoMembers')) === null && (await more(stu)) === 0);
    check('flow: promo: no page errors', pages.every((p) => !p.errs.length), pages.flatMap((p) => p.errs).join(' | '));
  } finally {
    await Promise.all(pages.map((p) => p.context().close()));
    await clear();
    await owner('DELETE', `admins/${O.localId}`);
    await owner('DELETE', `users/${O.localId}`);
  }
}

// Owner, signed in: a teacher whose token has the mark.
async function ownerIn() {
  const O = await account('chko');
  await owner('PUT', `admins/${O.localId}`, true);
  await owner('PUT', `users/${O.localId}`, {username: 'chko', name: 'Шалгах Эзэн'});
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/rgtbn-bb94f/accounts:update', {method: 'POST', headers: {'content-type': 'application/json', Authorization: 'Bearer owner'}, body: JSON.stringify({localId: O.localId, customAttributes: JSON.stringify({batnabOwner: true})})});
  const own = (await account('chko')).idToken;
  return {O, own};
}

// «Аниме» with many shows: found by name and by kind, picked among at the top, gone on with; and Owner's editing of them,
// an episode at a time, with everyone's place in it kept.
async function shelfFlow(b, o) {
  const [A, a] = [o.A.localId, o.A.idToken];
  const {O, own} = await ownerIn();
  const clear = () => Promise.all(['promoCodes', 'promoMembers', 'promoShows', 'promoSeen'].map((n) => owner('DELETE', n)));
  const now = Date.now();
  const url = (k) => `https://example.com/${k}.mp4`;
  const eps = (k, n) => Object.fromEntries(Array.from({length: n}, (_, i) => [`${k}x${i + 1}`, {url: url(`${k}-${i + 1}`), n: i + 1}]));
  const pages = [];
  const page = async (...x) => {
    const p = await login(b, ...x);
    pages.push(p);
    return p;
  };
  try {
    await clear();
    await owner('PUT', 'promoCodes', {SHELFAAA: {name: 'Нэг', at: 1, by: A}});
    await owner('PUT', `promoMembers/${A}`, {code: 'SHELFAAA', at: 1});
    const kinds = ['action', 'comedy', 'sport'];
    const old = now - 40 * 86400000;
    await owner('PUT', 'promoShows', Object.fromEntries(Array.from({length: 30}, (_, i) => [`m${i + 1}`, {title: i === 6 ? 'Далайн түүх' : `Цуврал ${i + 1}`, at: old - i * 1000, eps: eps(`m${i + 1}`, i === 1 ? 120 : 3), kinds: {[kinds[i % 3]]: true}, ...(i === 4 ? {added: now - 1000} : {})}])));
    await owner('PUT', `promoSeen/${A}`, {m2x73: {t: 500, d: 1400, at: now - 1000}, m3x1: {t: 1400, d: 1400, done: true, at: now - 2000}, m4x2: {t: 300, d: 1400, at: now - 3000}});
    const s = {title: 'x', at: 1, eps: eps('q', 1)};
    const rules = [await as(own, 'PUT', 'promoShows/q', {...s, added: 2, up: 3, kinds: {drama: true}}), await as(own, 'PUT', 'promoShows/q', {...s, kinds: {'Drama': true}}), await as(own, 'PUT', 'promoShows/q', {...s, kinds: {drama: 'x'}}), await as(own, 'PUT', 'promoShows/q', {...s, up: 'x'}), await as(a, 'PUT', 'promoShows/m1/up', 5), await as(own, 'DELETE', 'promoShows/q')];
    check('rules: promo: a show\'s kinds and order: Owner\'s, and only as they should be', rules.join() === '200,401,401,401,401,200', rules.join());

    const phone = devices['Pixel 7'];
    const [stu, boss] = await Promise.all([page('chk1', phone, 'dark'), page('chko', phone, 'light')]);
    const ids = (p) => p.locator('[data-promo-show]').evaluateAll((x) => x.map((e) => e.dataset.promoShow).join());
    await stu.goto(`${B}/promo`);
    await stu.locator('[data-promo-show]').first().waitFor({timeout: 10000});
    const all = (await ids(stu)).split(',');
    const going = await stu.locator('[data-promo-going]').evaluateAll((x) => x.map((e) => `${e.dataset.promoGoing} ${new URL(e.href).searchParams.get('ep')}`).join());
    const mark = await textOf(stu.locator('[data-promo-show=m5]'));
    const topIs = () => stu.locator('[data-promo-on] h2').innerText();
    const first = `${await topIs()} ${new URL(await stu.locator('[data-promo-on] a').evaluate((e) => e.href)).searchParams.get('ep')}`;
    check('flow: shelf: the one to go on with at the top, the others being watched in a row, then all, the one given episodes first', all.length === 24 && all.slice(0, 3).join() === 'm5,m1,m2' && going === 'm3 m3x2,m4 m4x2' && first === 'Цуврал 2 m2x73' && /Шинэ анги/.test(mark), JSON.stringify({n: all.length, all: all.slice(0, 3), going, first, mark}));
    await stu.locator('[data-promo-picks] button').nth(2).click();
    const pick = [await topIs(), await stu.locator('[data-promo-picks] [aria-pressed=true]').count(), await stu.locator('[data-promo-picks] button').count()];
    check('flow: shelf: another is looked at in the top by its small poster', pick.join() === 'Цуврал 1,1,5', pick.join());
    await stu.locator('[data-promo-more]').click();
    const more = (await ids(stu)).split(',').length;
    await stu.locator('[data-promo-find]').fill('далай');
    const found = await ids(stu);
    await stu.locator('[data-promo-find]').fill('байхгүй нэр');
    const none = [await ids(stu), await stu.getByText('Ийм цуврал олдсонгүй.').count()];
    await stu.getByRole('button', {name: 'Бүгдийг харах'}).click();
    await stu.locator('[data-promo-kinds]').getByRole('button', {name: 'Comedy'}).click();
    const funny = (await ids(stu)).split(',');
    check('flow: shelf: all shown on a tap; found by name, by kind; nothing found says so, with a way back', more === 30 && found === 'm7' && none.join() === ',1' && funny.length === 10 && funny.includes('m2'), JSON.stringify({more, found, none, funny}));
    // Into one and back: the list as it was left.
    await stu.locator('[data-promo-show]').last().scrollIntoViewIfNeeded();
    const y = await stu.evaluate(() => scrollY);
    await stu.locator('[data-promo-show]').last().click();
    await stu.locator('[data-promo-page]').waitFor({timeout: 8000});
    const others = (await ids(stu)).split(',');
    await stu.getByRole('link', {name: 'Аниме', exact: true}).first().click();
    await stu.locator('[data-promo-find]').waitFor({timeout: 8000});
    await sleep(300);
    const back = [(await ids(stu)).split(',').length, Math.abs((await stu.evaluate(() => scrollY)) - y) < 60];
    check('flow: shelf: a show has the others of its kind under it; back from it the list is as it was left', y > 200 && others.length === 10 && others.slice(0, 9).every((x) => funny.includes(x)) && back.join() === '10,true', JSON.stringify({y, others, back}));
    await sweep(stu, '/promo', 'shelf: a friend, dark, many shows', {text200: true, taps: true});
    await sweep(boss, '/promo', 'shelf: Owner, light, many shows', {text200: true, taps: true});

    // Owner edits one episode of 120 from its poster: its name, link and place; one out and back; two more at the end.
    await boss.goto(`${B}/promo`);
    let asked = 0;
    boss.on('dialog', () => asked++);
    await boss.getByRole('button', {name: 'Засах: Цуврал 2', exact: true}).last().click();
    const form = boss.locator('[data-promo-edit]');
    const save = form.getByRole('button', {name: 'Хадгалах'});
    await save.click();
    const same = await form.getByText('Юу ч өөрчлөөгүй байна.').count();
    await form.getByRole('button', {name: '51–100'}).click();
    await form.locator('[data-promo-edit-ep="73"]').click();
    const card = form.locator('[data-promo-edit-one]');
    await card.getByLabel('Ангийн нэр').fill('Шинэ нэр');
    await card.getByLabel('Линк').fill('юу ч биш');
    await save.click();
    const wrong = await form.getByRole('status').filter({hasText: '73-р ангид линк алга.'}).count();
    await card.getByLabel('Линк').fill(url('new'));
    await card.getByLabel('Дугаар').fill('2');
    await card.getByLabel('Дугаар').press('Enter');
    const moved = await textOf(form.locator('[data-promo-edit-ep][aria-pressed=true]'));
    await form.locator('[data-promo-edit-ep="5"]').click();
    await card.getByRole('button', {name: 'Ангийг хасах'}).click();
    await form.getByRole('button', {name: 'Буцаах'}).click();
    await form.locator('[data-promo-edit-ep="1"]').click();
    await card.getByRole('button', {name: 'Ангийг хасах'}).click();
    await form.locator('textarea').fill(`${url('a')}\nТөгсгөл ${url('b')}`);
    const count = await textOf(form.locator('[data-promo-count]'));
    await form.getByRole('button', {name: 'Drama'}).click();
    await boss.addScriptTag({content: AXE});
    const ax = await boss.evaluate(async () => (await window.axe.run(document.querySelector('[role=dialog]'), {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map((v) => `${v.id} ${v.nodes[0].target}`));
    // Closed by its ✕ with all this in it: asked first (and here kept, as the answer is no).
    await boss.evaluate(() => ((window.wasConfirm = window.confirm), (window.confirm = () => ((window.askedFirst = true), false))));
    await boss.getByRole('dialog').getByRole('button', {name: 'Хаах'}).click();
    await sleep(500);
    const kept = (await boss.evaluate(() => (window.confirm = window.wasConfirm) && window.askedFirst === true)) && (await form.count()) === 1;
    await save.click();
    await form.waitFor({state: 'detached', timeout: 8000});
    const m2 = await owner('GET', 'promoShows/m2');
    const list = Object.entries(m2.eps).sort(([, x], [, z]) => x.n - z.n);
    const nums = list.every(([, x], i) => x.n === i + 1);
    check('flow: shelf: Owner changes one episode among 120: named, given another link, moved, one taken out, two added, each keeping its id', same === 1 && wrong === 1 && moved === '2' && /^2 анги нэмэгдэнэ, нийт 121$/.test(count) && list.length === 121 && nums && list[0][0] === 'm2x73' && list[0][1].title === 'Шинэ нэр' && list[0][1].url === url('new') && list[1][0] === 'm2x2' && !m2.eps.m2x1 && list[120][1].title === 'Төгсгөл' && m2.added > now && m2.at === old - 1000 && Object.keys(m2.kinds).join() === 'comedy,drama', JSON.stringify({same, wrong, moved, count, n: list.length, nums, first: list[0], second: list[1]?.[0], last: list.at(-1), added: m2.added, kinds: m2.kinds}));
    check('flow: shelf: the edit form: axe; what was written isn\'t lost without asking', !ax.length && kept, `${ax.join(' | ')} ${kept}`);
    const up = async () => (await ids(boss)).split(',').slice(0, 2).join();
    const added = await until(up, (x) => x.startsWith('m2'));
    await boss.getByRole('button', {name: 'Засах: Цуврал 10', exact: true}).last().click();
    await form.getByRole('checkbox', {name: 'Жагсаалтын эхэнд гаргах'}).check();
    await save.click();
    await form.waitFor({state: 'detached', timeout: 8000});
    check('flow: shelf: a show given episodes comes first; so does the one Owner puts there; nothing asked for nothing', added.startsWith('m2') && (await until(up, (x) => x === 'm10,m2')) === 'm10,m2' && !asked, `${added} ${await up()} ${asked}`);
    check('flow: shelf: no page errors', pages.every((p) => !p.errs.length), pages.flatMap((p) => p.errs).join(' | '));
  } finally {
    await Promise.all(pages.map((p) => p.context().close()));
    await clear();
    await owner('DELETE', `admins/${O.localId}`);
    await owner('DELETE', `users/${O.localId}`);
  }
}

// «Secret» in «Аниме»: shows behind a 4-digit code each one sets for themselves and gives every time. The rules hold it
// (what the page only hides could be read around it), then the way through it on the page.
async function secretFlow(b, o) {
  const [A, a, C, c, t] = [o.A.localId, o.A.idToken, o.C.localId, o.C.idToken, o.T.idToken];
  const {O, own} = await ownerIn();
  const clear = () => Promise.all(['promoCodes', 'promoMembers', 'promoShows', 'promoSecret', 'promoPins', 'promoOpen', 'promoSeen'].map((n) => owner('DELETE', n)));
  const now = {'.sv': 'timestamp'};
  const [h1, h2] = ['1'.repeat(64), '2'.repeat(64)];
  // Signed in long ago: the token as it was then (the emulator takes it unsigned).
  const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const old = (uid) => {
    const s = Math.floor(Date.now() / 1000);
    return `${b64({alg: 'none', typ: 'JWT'})}.${b64({iss: 'https://securetoken.google.com/rgtbn-bb94f', aud: 'rgtbn-bb94f', auth_time: s - 86400, iat: s, exp: s + 3600, sub: uid, user_id: uid, firebase: {identities: {}, sign_in_provider: 'password'}})}.`;
  };
  const newPin = (token, uid, h) => as(token, 'PATCH', '', {[`promoPins/${uid}`]: {h, at: now}, [`promoOpen/${uid}`]: {h, at: now, n: 0}});
  const open = (token, uid, h, n) => as(token, 'PUT', `promoOpen/${uid}`, {h, at: now, n});
  const look = (token) => as(token, 'GET', 'promoSecret');
  const show = {title: 'Нууц цуврал', at: 1, eps: {x1: {url: 'https://example.com/1.mp4', n: 1}, x2: {url: 'https://example.com/2.mp4', n: 2}}};
  const pages = [];
  const page = async (...x) => {
    const p = await login(b, ...x);
    pages.push(p);
    return p;
  };
  try {
    await clear();
    await owner('PUT', 'promoCodes', {SECRETAA: {name: 'Нэг', at: 1, by: A, secret: true}, SECRETBB: {name: 'Хоёр', at: 1, by: C}});
    await owner('PUT', 'promoMembers', {[A]: {code: 'SECRETAA', at: 1}, [C]: {code: 'SECRETBB', at: 1}});
    const put = [await as(own, 'PUT', 'promoSecret/s9', show), await as(t, 'PUT', 'promoSecret/s8', show), await as(a, 'PUT', 'promoSecret/s8', show)];
    check('rules: secret: only Owner puts shows in', put.join() === '200,401,401', put.join());
    const before = [await look(a), await look(own), await look(t), await look(null), await as(a, 'GET', 'promoSecret/s9/title'), await open(a, A, h1, 1), await look(a)];
    check('rules: secret: closed to everyone (Owner too) before their own code is set', before.join() === '401,401,401,401,401,200,401', before.join());
    await owner('DELETE', 'promoOpen');
    const set = [await newPin(t, o.T.localId, h1), await newPin(a, C, h1), await as(a, 'PATCH', '', {[`promoPins/${A}`]: {h: '1234', at: now}}), await newPin(a, A, h1), await look(a), await look(c)];
    check('rules: secret: one sets their own code only, and is in; no one else is by it', set.join() === '401,401,401,200,200,401', set.join());
    // Not picked by Owner: a code of their own opens nothing, and they can't pick themselves; picked, it does.
    const out = [await newPin(c, C, h1), await open(c, C, h1, 1), await as(c, 'PUT', 'promoCodes/SECRETBB/secret', true), await as(t, 'PUT', 'promoCodes/SECRETBB/secret', true), await as(c, 'GET', 'promoCodes/SECRETAA/secret'), await as(c, 'GET', 'promoCodes/SECRETBB/secret')];
    out.push(await as(own, 'PUT', 'promoCodes/SECRETBB/secret', true), await newPin(c, C, h1), await look(c), await as(own, 'DELETE', 'promoCodes/SECRETBB/secret'), await look(c), await open(c, C, h1, 0), await as(c, 'GET', 'promoShows'));
    check('rules: secret: only for the friends Owner picks, until they are picked no more', out.join() === '401,401,401,401,401,200,200,200,200,200,401,401,200', out.join());
    const peek = [await as(a, 'GET', `promoPins/${A}`), await as(a, 'GET', `promoPins/${A}/h`), await as(a, 'GET', `promoOpen/${A}/h`), await as(t, 'GET', `promoPins/${A}`), await as(own, 'GET', 'promoPins'), await as(a, 'GET', `promoPins/${A}/at`), await as(a, 'GET', `promoOpen/${A}/n`)];
    check('rules: secret: the code is read by no one', peek.join() === '401,401,401,401,401,200,200', peek.join());
    const lock = [await open(a, A, '', 0), await look(a), await open(a, A, h2, 1), await look(a), await open(a, A, h2, 0), await open(a, A, h1, 2), await look(a), await open(a, A, h1, 0)];
    check('rules: secret: locked, a wrong code opens nothing, the right one does', lock.join() === '200,401,200,401,401,200,200,200', lock.join());
    const guesses = [await open(a, A, h2, 1), await open(a, A, h2, 1), await open(a, A, h2, 2), await open(a, A, h2, 3), await open(a, A, h2, 4), await open(a, A, h2, 5), await open(a, A, h1, 6), await open(a, A, h2, 0), await look(a)];
    await owner('PUT', `promoOpen/${A}/at`, Date.now() - 61000);
    guesses.push(await open(a, A, h1, 6), await look(a));
    check('rules: secret: after five wrong codes one try a minute, and the count can\'t be put back', guesses.join() === '200,401,200,200,200,200,401,401,401,200,200', guesses.join());
    await open(a, A, h1, 0);
    await owner('PUT', `promoOpen/${A}/at`, Date.now() - 16 * 60000);
    check('rules: secret: closed again by itself after 15 minutes', (await look(a)) === 401);
    // (Signed in anew here: in the whole check the first sign-in is long past the five minutes.)
    const was = old(A);
    const change = [await as(was, 'GET', `promoPins/${A}/at`), await newPin(was, A, h2), await as(was, 'DELETE', `promoPins/${A}`), await newPin((await account('chk1')).idToken, A, h2), await look(a)];
    check('rules: secret: a new code only from inside, or just after the password', change.join() === '200,401,401,200,200' && (await newPin(was, A, h1)) === 200, change.join());
    await owner('DELETE', 'promoCodes/SECRETAA');
    check('rules: secret: the promo code closed, this is too', (await look(a)) === 401 && (await open(a, A, h1, 0)) === 401);
    await clear();

    await owner('PUT', 'promoCodes', {SECRETAA: {name: 'Нэг', at: 1, by: A}});
    await owner('PUT', `promoMembers/${A}`, {code: 'SECRETAA', at: 1});
    await owner('PUT', 'promoShows/s1', {...show, title: 'Ил цуврал', eps: {o1: show.eps.x1}});
    const phone = devices['Pixel 7'];
    const [stu, boss] = await Promise.all([page('chk1', phone, 'dark'), page('chko', phone, 'light')]);
    const pin = (p) => p.locator('#promo-pin');
    const mode = (p, m) => p.locator(`[data-promo-pin=${m}]`).waitFor({timeout: 8000});
    const says = (p, what) => p.locator('#promo-pin-say').filter({hasText: what}).waitFor({timeout: 8000}).then(() => true, () => false);
    const inside = (p) => p.getByRole('heading', {level: 1, name: 'Secret'}).and(p.locator('[data-promo] h1')).waitFor({timeout: 8000}).then(() => true, () => false);
    // Owner: their own code first, then a show put in it.
    await boss.goto(`${B}/promo`);
    await boss.locator('[data-promo-secret]').click();
    await mode(boss, 'new');
    await pin(boss).pressSequentially('4321');
    await boss.getByText('Кодоо дахин бичнэ үү').waitFor();
    await pin(boss).pressSequentially('4322');
    const apart = await says(boss, 'Хоёр код таарсангүй');
    await pin(boss).pressSequentially('4321');
    await boss.getByText('Кодоо дахин бичнэ үү').waitFor();
    await pin(boss).pressSequentially('4321');
    const bossIn = await inside(boss);
    await boss.getByRole('button', {name: 'Цуврал нэмэх'}).click();
    const form = boss.locator('[data-promo-edit]');
    await form.getByLabel('Нэр', {exact: true}).fill('Нууц цуврал');
    await form.locator('textarea').fill('https://example.com/1.mp4\nhttps://example.com/2.mp4');
    const ticked = await form.getByRole('checkbox', {name: /Secret дотор/}).isChecked();
    await form.getByRole('button', {name: 'Хадгалах'}).click();
    await boss.locator('[data-promo-on] a').waitFor({timeout: 8000});
    const at = [Object.values((await owner('GET', 'promoSecret')) ?? {})[0]?.title, Object.keys((await owner('GET', 'promoShows')) ?? {}).join()];
    check('flow: secret: Owner sets a code (written twice, the same), and what is added inside stays inside', apart && bossIn && ticked && at.join() === 'Нууц цуврал,s1', JSON.stringify({apart, bossIn, ticked, at}));

    // A friend not picked: nothing says there is such a place, and its address is the shows everyone in sees. Picked:
    // it is there at once.
    await stu.goto(`${B}/promo?secret=1`);
    await stu.locator('[data-promo]').waitFor({timeout: 10000});
    const hidden = (await stu.locator('[data-promo-secret], [data-promo-pin]').count()) === 0 && !/secret/i.test(await textOf(stu.locator('body')));
    await boss.goto(`${B}/promo`);
    const tick = boss.getByRole('checkbox', {name: 'Нэг: Secret харуулах'});
    await tick.click();
    await stu.goto(`${B}/promo`);
    const there = await stu.locator('[data-promo-secret]').waitFor({timeout: 10000}).then(() => true, () => false);
    check('flow: secret: a friend sees it only when Owner picks them', hidden && there && (await tick.isChecked()), JSON.stringify({hidden, there}));
    // A friend picked: nothing of it outside; their own code; asked for every time.
    const outside = await textOf(stu.locator('main'));
    await stu.locator('[data-promo-secret]').click();
    await mode(stu, 'new');
    for (const again of ['Кодоо дахин бичнэ үү', '']) {
      await pin(stu).pressSequentially('1357');
      if (again) await stu.getByText(again).waitFor();
    }
    const first = await inside(stu);
    const sees = await textOf(stu.locator('main'));
    await stu.getByRole('link', {name: 'Буцах: Аниме'}).click();
    await stu.locator('[data-promo-secret]').click();
    await mode(stu, 'give');
    const shut = (await until(() => owner('GET', `promoOpen/${A}/h`), (x) => x === '')) === '';
    await pin(stu).press('Enter');
    const none = await says(stu, '4 оронтой тоогоо');
    await pin(stu).pressSequentially('1111');
    const wrong = await says(stu, 'Код буруу байна');
    await pin(stu).pressSequentially('1357');
    const second = await inside(stu);
    await stu.reload();
    await mode(stu, 'give');
    check('flow: secret: a friend sets their own code, then is asked for it every time', !/Нууц цуврал/.test(outside) && first && /Нууц цуврал/.test(sees) && shut && none && wrong && second, JSON.stringify({outside: outside.slice(0, 80), first, shut, none, wrong, second}));

    // Forgotten: the account's password, then a new one.
    await stu.getByRole('button', {name: 'Кодоо мартсан уу?'}).click();
    await mode(stu, 'password');
    await pin(stu).fill('buruu-uug');
    await stu.getByRole('button', {name: 'Үргэлжлүүлэх'}).click();
    const bad = await says(stu, /нууц үг|буруу/i);
    await pin(stu).fill(PASS);
    await stu.getByRole('button', {name: 'Үргэлжлүүлэх'}).click();
    await mode(stu, 'new');
    for (const again of ['Кодоо дахин бичнэ үү', '']) {
      await pin(stu).pressSequentially('2468');
      if (again) await stu.getByText(again).waitFor();
    }
    check('flow: secret: a forgotten code is set anew after the password', bad && (await inside(stu)));
    // An episode in it; the page out of sight for over a minute: locked.
    await stu.locator('[data-promo-ep="2"]').click();
    await stu.locator('[data-promo-page]').waitFor({timeout: 8000});
    const back = await textOf(stu.locator('[data-promo-page] a').first());
    await stu.evaluate(() => {
      const real = Date.now;
      const see = (v) => {
        Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => v});
        document.dispatchEvent(new Event('visibilitychange'));
      };
      see('hidden');
      Date.now = () => real() + 61000;
      see('visible');
      Date.now = real;
    });
    const locked = await stu.locator('[data-promo-pin=give]').waitFor({timeout: 8000}).then(() => true, () => false);
    check('flow: secret: its episodes play in it; away for a minute, it is locked', back === 'Secret' && locked, `${back} ${locked}`);
    await sweep(stu, '/promo?secret=1', 'secret: a friend, dark, the code asked for', {text200: true, taps: true});
    await sweep(boss, '/promo?secret=1', 'secret: Owner, light, the code asked for', {text200: true, taps: true});

    // Picked no more, with it open: back to the shows everyone in sees.
    await stu.goto(`${B}/promo?secret=1`);
    await mode(stu, 'give');
    await pin(stu).pressSequentially('2468');
    const again = await inside(stu);
    await boss.goto(`${B}/promo`);
    await tick.click();
    const sentOut = await stu.getByRole('heading', {level: 1, name: 'Аниме'}).waitFor({timeout: 8000}).then(() => true, () => false);
    check('flow: secret: picked no more, the friend is out of it at once', again && sentOut && (await stu.locator('[data-promo-secret], [data-promo-pin]').count()) === 0 && !/Нууц цуврал/.test(await textOf(stu.locator('body'))), JSON.stringify({again, sentOut}));

    // Out of it, to where everyone in sees it.
    await boss.goto(`${B}/promo?secret=1`);
    await mode(boss, 'give');
    await pin(boss).pressSequentially('4321');
    await boss.locator('[data-promo-on] a').click();
    await boss.getByRole('button', {name: 'Засах'}).click();
    await boss.locator('[data-promo-edit]').getByRole('checkbox', {name: /Secret дотор/}).uncheck();
    await boss.locator('[data-promo-edit]').getByRole('button', {name: 'Хадгалах'}).click();
    const moved = await until(() => owner('GET', 'promoSecret'), (x) => x === null);
    check('flow: secret: Owner moves a show out of it, whole', moved === null && Object.keys((await owner('GET', 'promoShows')) ?? {}).length === 2);
    check('flow: secret: no page errors', pages.every((p) => !p.errs.length), pages.flatMap((p) => p.errs).join(' | '));
  } finally {
    await Promise.all(pages.map((p) => p.context().close()));
    await clear();
    await owner('DELETE', `admins/${O.localId}`);
    await owner('DELETE', `users/${O.localId}`);
  }
}

async function learnFlow(b, o) {
  const A = o.A.localId;
  const old = `batnab.learn.${A}.1A`;
  await owner('PUT', 'learn/1A', {1: {a: 'B', rule: 'Шалгах дүрэм', steps: ['Эхний алхам', 'Хоёр дахь алхам']}, 2: {a: 'A', steps: ['Нэг алхам']}});
  await owner('PUT', 'learnIndex/1A', {n: 2, at: Date.now()});
  await owner('DELETE', `learnDone/${A}`);
  try {
    // A phone that still keeps problem 2 on the device (marks were kept there before).
    const p = await login(b, 'chk1', devices['Pixel 7'], 'dark', {[old]: '[2]'});
    await p.goto(`${B}/learn/1A?n=1`);
    await p.locator('[data-done]').first().waitFor({timeout: 15000});
    const moved = await until(() => owner('GET', `learnDone/${A}/1A/2`), (v) => v === true);
    await sleep(500);
    check('flow: «Ойлголоо»: a mark kept on the phone moves into the account and leaves the phone', moved === true && (await p.evaluate((k) => localStorage.getItem(k), old)) === null);
    await p.locator('[data-done]').first().click();
    const tapped = await until(() => owner('GET', `learnDone/${A}/1A/1`), (v) => v === true);
    check('flow: «Ойлголоо»: a tap saves the mark in the account', tapped === true && (await p.locator('[data-done]').first().getAttribute('aria-pressed')) === 'true');
    check('flow: «Ойлголоо»: no page errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
    // Another phone, nothing kept on it: both marks are there.
    const q = await login(b, 'chk1', devices['iPhone 13'], 'dark');
    await q.goto(`${B}/learn/1A?n=1`);
    await q.locator('[data-done]').first().waitFor({timeout: 15000});
    const shown = await until(() => q.locator('[data-learn-progress]').innerText(), (v) => /2\s*\/\s*2/.test(v));
    check('flow: «Ойлголоо»: another phone shows both marks', (await q.locator('[data-done]').first().getAttribute('aria-pressed')) === 'true' && /2\s*\/\s*2/.test(shown), shown);
    await q.context().close();
    // The teacher sees how many students understood each problem (of a test someone took: the problems' page needs it).
    await owner('PUT', `results/${A}/1A/chkL`, {answers: 'A'.repeat(30), seconds: 60, at: Date.now()});
    const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
    await t.goto(`${B}/admin?tab=overview&test=1A&view=questions&q=1`);
    await t.locator('main').waitFor();
    const text = await until(() => t.locator('main').innerText().then((x) => x.replace(/\s+/g, ' ')), (v) => /«Сурах»-д ойлгосон: 1 сурагч/.test(v), 8000);
    check('flow: «Ойлголоо»: the teacher sees how many understood a problem', /«Сурах»-д ойлгосон: 1 сурагч/.test(text), text.slice(0, 300));
    await t.context().close();
  } finally {
    for (const p of ['learn/1A', 'learnIndex/1A', `learnDone/${A}`, `results/${A}/1A`]) await owner('DELETE', p);
  }
}

// The games' best on a phone is kept per account: on a phone two students share, the second doesn't get the first's.
async function gameFlow(b, o) {
  const A = o.A.localId;
  const record = (p) => until(() => p.locator('main').innerText().then((x) => x.replace(/\s+/g, ' ')), (v) => /Рекорд: 300/.test(v), 5000);
  const open = async (user, local) => {
    const p = await login(b, user, devices['Pixel 7'], 'dark', local);
    await p.goto(`${B}/games/sprint`);
    await p.locator('main').waitFor();
    await sleep(2500);
    return p;
  };
  // Student 1's own best, kept on this phone.
  const own = await open('chk1', {[`batnab.game.${A}.sprint`]: '300'});
  const ownText = await record(own);
  check('flow: game record: a student sees their own best kept on the phone', /Рекорд: 300/.test(ownText), ownText.slice(0, 200));
  await own.context().close();
  // Student 2 on the same phone: the phone holds student 1's best, and the old key from before it was per account.
  const other = await open('chk2', {[`batnab.game.${A}.sprint`]: '300', 'batnab.game.sprint': '300'});
  const otherText = await record(other);
  check('flow: game record: another student on the same phone does not get it', !/Рекорд/.test(otherText), otherText.slice(0, 200));
  check('flow: game record: no page errors', !other.errs.length, other.errs.join(' | '));
  await other.context().close();
  // The old key (it can't be told whose it is) is not read.
  const stale = await open('chk1', {'batnab.game.sprint': '300'});
  const staleText = await record(stale);
  check('flow: game record: the old key from before it was per account is not read', !/Рекорд/.test(staleText), staleText.slice(0, 200));
  await stale.context().close();
}

// The teacher's answer keys: the sheet follows a key changed elsewhere (another tab, another device); real edits stay,
// with a notice that the stored key changed meanwhile, and saving then is the teacher's choice.
async function keysFlow(b) {
  const K0 = 'ABCDE'.repeat(6);
  const at = (k, i, c) => k.slice(0, i) + c + k.slice(i + 1);
  const read = (p) =>
    p.evaluate(() => {
      let draft = '';
      for (let i = 1; i <= 30; i++) {
        const on = document.querySelector(`[role=radiogroup][aria-label="${i}-р бодлогын зөв хариулт"] [role=radio][aria-checked=true]`);
        draft += on ? 'ABCDE'[['А', 'Б', 'В', 'Г', 'Д'].indexOf(on.textContent.trim())] : '-';
      }
      const bar = [...document.querySelectorAll('div.fixed.bottom-0')].map((d) => d.innerText.replace(/\s+/g, ' ')).find((x) => x.includes('хадгалаагүй')) ?? null;
      const notice = [...document.querySelectorAll('[role=alert]')].map((a) => a.innerText).find((x) => x.includes('өөр төхөөрөмж')) ?? null;
      return {draft, bar, notice};
    });
  const tap = (p, i, ci) => p.locator(`[role=radiogroup][aria-label="${i + 1}-р бодлогын зөв хариулт"] [role=radio]`).nth(ci).click();
  const barButton = (p, name) => p.locator('div.fixed.bottom-0').getByRole('button', {name, exact: true});
  await owner('PUT', 'keys/8A', K0);
  const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
  try {
    await t.goto(`${B}/admin?tab=keys&test=8A`);
    await t.locator('[role=radiogroup][aria-label="1-р бодлогын зөв хариулт"]').waitFor({timeout: 20000});
    await sleep(600);
    // Changed elsewhere while nothing is edited here: the new key shows, with no «хадгалаагүй» bar.
    const K1 = at(K0, 0, 'B');
    await owner('PUT', 'keys/8A', K1);
    let s = await until(() => read(t), (v) => v.draft === K1);
    await sleep(400);
    s = await read(t);
    check('flow: key sheet: a key changed elsewhere shows on an unedited sheet, no unsaved bar', s.draft === K1 && !s.bar && !s.notice, JSON.stringify(s));
    // An edit here, then a change elsewhere: the edit stays, the notice says the key changed meanwhile.
    await tap(t, 4, 0);
    const mine = at(K1, 4, 'A');
    s = await until(() => read(t), (v) => v.draft === mine && !!v.bar);
    const edited = s.draft === mine && /1 өөрчлөлт хадгалаагүй/.test(s.bar ?? '') && !s.notice;
    const K2 = at(K1, 9, 'B');
    await owner('PUT', 'keys/8A', K2);
    s = await until(() => read(t), (v) => !!v.notice);
    check('flow: key sheet: an edit stays when the key changes elsewhere, with a notice and the count of what saving changes', edited && s.draft === mine && /2 өөрчлөлт хадгалаагүй/.test(s.bar ?? '') && !!s.notice, JSON.stringify(s));
    // «Болих» takes the stored key, and later changes elsewhere load again.
    await barButton(t, 'Болих').click();
    s = await until(() => read(t), (v) => v.draft === K2 && !v.bar);
    const back = s.draft === K2 && !s.bar && !s.notice;
    const K3 = at(K2, 14, 'A');
    await owner('PUT', 'keys/8A', K3);
    s = await until(() => read(t), (v) => v.draft === K3);
    await sleep(400);
    s = await read(t);
    check('flow: key sheet: «Болих» takes the stored key, and a later change elsewhere loads with no bar', back && s.draft === K3 && !s.bar && !s.notice, JSON.stringify(s));
    // Saving after a change elsewhere is the teacher's choice: the sheet's key is stored, the notice goes.
    await tap(t, 19, 0);
    const kept = at(K3, 19, 'A');
    await owner('PUT', 'keys/8A', at(K3, 24, 'A'));
    s = await until(() => read(t), (v) => !!v.notice);
    const warned = s.draft === kept && !!s.notice;
    await barButton(t, 'Хадгалах').click();
    s = await until(() => read(t), (v) => !v.bar && !v.notice);
    check('flow: key sheet: «Хадгалах» after a change elsewhere stores the sheet\'s key', warned && (await owner('GET', 'keys/8A')) === kept && s.draft === kept && !s.bar && !s.notice, JSON.stringify(s));
    check('flow: key sheet: no page errors', !t.errs.length, t.errs.join(' | '));
  } finally {
    await t.context().close();
    await owner('DELETE', 'keys/8A');
  }
}

// The test page (TestPage) at /test/1A, with a made-up key (never a real one): a student's attempt is kept on the device
// (order, choices, «Дараа эргэх») and stored once when handed in, even after a reload; the number bar's jump lands under
// the sticky bar (at 412px and 320px); the sticky bar stays short; the page left is counted; no right or wrong, no key,
// while answering; the score and «Зөвхөн алдсанаа харах» after; the finished page doesn't scroll sideways (320px, 200%
// text), is short, and has no tap under 44px; the teacher's preview writes nothing and shows the right answers. Guards
// what a change to how the page looks must keep.
async function testFlow(b, o) {
  const [A, T] = [o.A.localId, o.T.localId];
  const N = 30;
  const KEY = 'ABCDE'.repeat(6); // made up: question i's right choice is i % 5
  const mine = `batnab.attempt.${A}.1A`;
  const right = (i) => i % 5;
  const stored = (pg, k) => pg.evaluate((x) => JSON.parse(localStorage.getItem(x) ?? 'null'), k);
  const mainText = (pg) => textOf(pg.locator('main'));
  const answered = async (pg) => +((await mainText(pg)).match(/(\d+)\s*\/\s*30/)?.[1] ?? -1);
  // The bar that sticks above the questions (the number bar's nearest sticky box), and the head's text.
  const bar = (pg) =>
    pg.evaluate(() => {
      for (let e = document.querySelector('button[aria-label^="1-р бодлого"]'); e; e = e.parentElement)
        if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) return {bottom: e.getBoundingClientRect().bottom, height: e.getBoundingClientRect().height, text: e.innerText.replace(/\s+/g, ' ')};
      return null;
    });
  // Where the choices of the question shown at place `pos` are among its buttons: the ones that start with a letter (the
  // «Дараа эргэх» button isn't one). textContent, for a card not yet laid out has no innerText.
  const choicesOf = (pg, pos) => pg.evaluate((n) => [...document.querySelectorAll(`#q${n} button`)].flatMap((x, i) => (/^[АБВГД]$/.test(x.firstElementChild?.textContent.trim() ?? '') ? [i] : [])), pos);
  const tap = async (pg, pos, k) => {
    const at = await choicesOf(pg, pos);
    await pg.locator(`#q${pos} button`).nth(at[Math.min(k, at.length - 1)]).click();
    return at.length;
  };
  const flagButton = (pg, pos) => pg.locator(`#q${pos}`).getByRole('button', {name: /^Дараа эргэ(х|нэ)$/});
  const cell = (pg, n) => pg.locator(`button[aria-label^="${n}-р бодлого"]`);
  // Where the question of number `n` lands after a tap on its number, against the bottom of the sticky bar.
  const land = async (pg, n) => {
    await cell(pg, n).click();
    await settle(pg);
    return {n, ...(await pg.evaluate((n) => ((r) => ({top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight}))(document.getElementById(`q${n - 1}`).getBoundingClientRect()), n)), bar: Math.round((await bar(pg)).bottom)};
  };
  // The page wider than the screen, by how much (0: fits). Every card is laid out first (a card not yet scrolled to is
  // skipped and holds back what sticks out of it; after a tap on a number they all are).
  const wide = (pg) => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const sideways = async (pg) => {
    await pg.addStyleTag({content: 'ol > li { content-visibility: visible !important; }'});
    const vp = pg.viewportSize();
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(400);
    const w320 = await wide(pg);
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(500);
    const w200 = await wide(pg);
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  // Taps under 44px in the page's own part (the shell's header and footer have their own list: the sweeps' notes).
  const noSmall = async (pg, what) => {
    const small = await smallTaps(pg, 'main');
    check(`flow: test: no tap under 44px in the test page: ${what}`, !small.length, small.slice(0, 8).join(', '));
  };
  // A smooth scroll has come to rest.
  const settle = async (pg) => {
    let last = -1;
    await sleep(150);
    for (let i = 0; i < 40; i++) {
      const y = await pg.evaluate(() => Math.round(scrollY));
      if (y === last) return;
      last = y;
      await sleep(150);
    }
  };
  // How many green and red things the question cards show (what colour they are, whatever the class that gives it).
  const tints = (pg) =>
    pg.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d', {willReadFrequently: true});
      const rgba = (css) => {
        g.clearRect(0, 0, 1, 1);
        g.fillStyle = '#000';
        g.fillStyle = css;
        g.fillRect(0, 0, 1, 1);
        return [...g.getImageData(0, 0, 1, 1).data];
      };
      const kind = ([r, gr, bl, a]) => (a < 60 ? null : gr > 100 && gr > r * 1.3 && gr > bl * 1.3 ? 'green' : r > 120 && r > gr * 1.8 && r > bl * 1.8 ? 'red' : null);
      const n = {green: 0, red: 0};
      for (const card of document.querySelectorAll('[id^=q]')) {
        if (!/^q\d+$/.test(card.id)) continue;
        for (const e of [card, ...card.querySelectorAll('*')]) {
          const s = getComputedStyle(e);
          const shadow = s.boxShadow.match(/^(.*?\))\s+-?\d/)?.[1];
          const seen = new Set([s.color, s.backgroundColor, s.borderTopColor, shadow].filter(Boolean).map((x) => kind(rgba(x))).filter(Boolean));
          for (const k of seen) n[k]++;
        }
      }
      return n;
    });
  // The page hidden, as a phone does when another app comes up (document.visibilityState is what the page reads).
  const visibility = (pg, state) =>
    pg.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', {get: () => v, configurable: true});
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  const open = async (pg) => {
    await pg.goto(`${B}/test/1A`);
    await pg.locator('#q29').waitFor({state: 'attached', timeout: 20000});
    await sleep(1500);
  };
  // What the emulator holds that this flow changes (the leaderboard and the time on each question come with handing in a
  // test), put back at the end.
  const keep = [`mistakes/${A}`, `mistakeTests/${A}`, 'settings/trial', 'leaderboard', `pub/${A}`, `timeOn/${A}`, `results/${T}`, `testLive/${T}`];
  const was = {};
  for (const x of keep) was[x] = await owner('GET', x);
  // (A test with questions in the notebook keeps its key readable too: mistakeTests.)
  for (const x of [`results/${A}/1A`, `testLive/${A}`, `mistakeTests/${A}/1A`]) await owner('DELETE', x);
  await owner('PUT', 'keys/1A', KEY);
  // Anyone may read the trial test's key (1A, unless the teacher names another): with another one, 1A's key opens only to
  // a student who has handed the test in.
  await owner('PUT', 'settings/trial', '8A');
  let p;
  let t;
  try {
    p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    const said = [];
    p.on('dialog', (d) => said.push(d.message()));
    await open(p);
    // 30 cards, the attempt kept on the device: the questions in a shuffled order, nothing answered, the choices' order.
    let a = await stored(p, mine);
    const cards = await p.evaluate((n) => Array.from({length: n}, (_, i) => !!document.getElementById(`q${i}`)).every(Boolean), N);
    const perm = Array.isArray(a?.order) && a.order.length === N && [...a.order].sort((x, y) => x - y).every((x, i) => x === i);
    check('flow: test: 30 cards, the attempt kept on the device (a shuffled order, nothing answered, the choices\' order)', cards && perm && a.answers?.length === N && a.answers.every((x) => x === null) && Array.isArray(a.perms), JSON.stringify(a).slice(0, 300));
    await noSmall(p, 'a fresh test (the student)');
    // A figure on the whole screen (ZoomView, a layer over the page): its close and zoom buttons are 44px too. Esc closes it.
    await p.locator('main [aria-label="Зургийг томруулж харах"]').first().click();
    await p.locator('[role=dialog]').waitFor({timeout: 5000});
    const zoomSmall = await smallTaps(p, '[role=dialog]');
    check('flow: test: no tap under 44px in the zoom of a figure', !zoomSmall.length, zoomSmall.join(', '));
    await p.keyboard.press('Escape');
    await p.locator('[role=dialog]').waitFor({state: 'detached', timeout: 5000});
    const order = a.order;
    const want = Array(N).fill(null); // the book's choice for each question, by what was tapped
    const book = (pos, k) => a.perms?.[order[pos]]?.[k] ?? k;
    // The second choice shown: kept as the book's choice it stands for; tapped again, taken back; another one replaces it.
    const q0 = order[0];
    await tap(p, 0, 1);
    a = await until(() => stored(p, mine), (x) => x.answers[q0] !== null, 3000);
    const one = a.answers[q0] === book(0, 1) && (await until(() => answered(p), (v) => v === 1, 3000)) === 1;
    await tap(p, 0, 1);
    a = await until(() => stored(p, mine), (x) => x.answers[q0] === null, 3000);
    const off = a.answers[q0] === null && (await until(() => answered(p), (v) => v === 0, 3000)) === 0;
    await tap(p, 0, 1);
    await tap(p, 0, 2);
    a = await until(() => stored(p, mine), (x) => x.answers[q0] === book(0, 2), 3000);
    want[q0] = book(0, 2);
    const swapped = a.answers[q0] === book(0, 2) && (await until(() => answered(p), (v) => v === 1, 3000)) === 1;
    check('flow: test: a tap on the second choice is kept as the book\'s choice, again takes it back, another replaces it, the head\'s count follows', one && off && swapped, JSON.stringify({one, off, swapped, answers: a.answers[q0], book1: book(0, 1), book2: book(0, 2)}));
    // «Дараа эргэх»: in the attempt, counted in the head, said in the number's label; again takes it off.
    const q3 = order[3];
    await flagButton(p, 3).click();
    a = await until(() => stored(p, mine), (x) => (x.flags ?? []).includes(q3), 3000);
    const on = (a.flags ?? []).includes(q3) && /\b1 дараа эргэх/.test((await bar(p))?.text ?? '') && /дараа эргэх/.test((await cell(p, 4).getAttribute('aria-label')) ?? '');
    await flagButton(p, 3).click();
    a = await until(() => stored(p, mine), (x) => !(x.flags ?? []).includes(q3), 3000);
    const gone = !(a.flags ?? []).includes(q3) && !/дараа эргэх/.test((await bar(p))?.text ?? '') && !/дараа эргэх/.test((await cell(p, 4).getAttribute('aria-label')) ?? '');
    check('flow: test: «Дараа эргэх» goes in the attempt, the head and the number\'s label, and again takes it off', on && gone, JSON.stringify({on, gone, flags: a.flags, bar: await bar(p)}));
    // One mark stays for the reload and for handing in.
    const q5 = order[5];
    await flagButton(p, 5).click();
    await until(() => stored(p, mine), (x) => (x.flags ?? []).includes(q5), 3000);
    // The page left (another app): counted once, in the attempt and for the teacher's live view; back, the time away.
    await visibility(p, 'hidden');
    a = await until(() => stored(p, mine), (x) => x.leaves === 1, 3000);
    const live = await until(() => owner('GET', `testLive/${A}`), (v) => v?.leaves === 1 && v?.out > 0, 5000);
    await sleep(600);
    await visibility(p, 'visible');
    const back = await until(() => owner('GET', `testLive/${A}`), (v) => v?.out === 0, 5000);
    a = await stored(p, mine);
    await p.evaluate(() => delete document.visibilityState);
    check('flow: test: the page left once is counted once (the attempt and testLive), then back', a.leaves === 1 && a.away > 0 && live?.leaves === 1 && live?.out > 0 && back?.leaves === 1 && back?.out === 0, JSON.stringify({attempt: [a.leaves, a.away], live, back}));
    // A reload keeps the order, the answers and the marks, and the page shows them.
    const snap = (x) => JSON.stringify([x.order, x.answers, x.flags ?? []]);
    const before = snap(a);
    await p.reload();
    await p.locator('#q29').waitFor({state: 'attached', timeout: 20000});
    await sleep(1500);
    a = await stored(p, mine);
    check('flow: test: a reload keeps the order, the answers and the «Дараа эргэх» marks, and the page shows them', snap(a) === before && (await answered(p)) === 1 && /\b1 дараа эргэх/.test((await bar(p))?.text ?? '') && /дараа эргэх/.test((await cell(p, 6).getAttribute('aria-label')) ?? ''), `${before} ${snap(a)} ${JSON.stringify(await bar(p))}`);
    // The sticky bar on a phone (412px: the time, one «Дараа эргэх»): short. It was 129px; a taller bar takes the screen
    // from the questions.
    const barNow = await bar(p);
    check('flow: test: the sticky bar is 129px or less at 412px (the time, one «Дараа эргэх»)', barNow.height <= 129, JSON.stringify(barNow));
    // The number bar: a tap on a number brings its question onto the screen, under the sticky bar (not behind it), with a
    // «Дараа эргэх» marked, at 412px, and at 320px where the head may fold onto more lines.
    const lands = [];
    for (const n of [17, 30, 1, 9, 25]) lands.push(await land(p, n));
    check('flow: test: a tap on a number brings its question onto the screen', lands.every((x) => x.top < x.vh && x.bottom > x.bar), JSON.stringify(lands));
    check('flow: test: a tap on a number leaves its question under the sticky bar, not behind it (412px, one «Дараа эргэх»)', lands.every((x) => x.top >= x.bar - 1), JSON.stringify(lands));
    const phone = p.viewportSize();
    await p.setViewportSize({width: 320, height: 640});
    await sleep(400);
    const narrow = [await land(p, 30), await land(p, 1)];
    await p.setViewportSize(phone);
    await sleep(300);
    check('flow: test: the same at 320px, the last number and the first (one «Дараа эргэх»)', narrow.every((x) => x.top >= x.bar - 1), JSON.stringify(narrow));
    // Twenty answered, some right and some wrong (by the made-up key); ten left.
    for (let pos = 1; pos < 20; pos++) {
      const qi = order[pos];
      const rightAt = a.perms?.[qi] ? a.perms[qi].indexOf(right(qi)) : right(qi);
      const k = pos % 2 ? rightAt : rightAt === 0 ? 1 : 0;
      await tap(p, pos, k);
      want[qi] = book(pos, k);
    }
    a = await until(() => stored(p, mine), (x) => JSON.stringify(x.answers) === JSON.stringify(want), 4000);
    const colours = await tints(p);
    const text = await mainText(p);
    check('flow: test: while answering, no green or red and no right answer on the cards, and the student can\'t read the key', JSON.stringify(a.answers) === JSON.stringify(want) && (await answered(p)) === 20 && !colours.green && !colours.red && !/Зөв хариулт|Энэ бодлого дээр алдсан/.test(text) && (await as(o.A.idToken, 'GET', 'keys/1A')) === 401 && (await as(null, 'GET', 'keys/1A')) === 401, JSON.stringify({colours, answered: await answered(p), key: await as(o.A.idToken, 'GET', 'keys/1A')}));
    await noSmall(p, '20 answered, some «Дараа эргэх» marked');
    // Handed in with questions left: asked first (the dialog says so), then stored once, as tapped.
    await p.getByRole('button', {name: 'Дуусгах', exact: true}).click();
    const asked = said.at(-1) ?? '';
    const stored1 = await until(() => owner('GET', `results/${A}/1A`), (v) => !!v, 8000);
    const ids = Object.keys(stored1 ?? {});
    const text1 = ids.length ? stored1[ids[0]].answers : '';
    const code = want.map((x) => (x === null ? '-' : 'ABCDE'[x])).join('');
    a = await until(() => stored(p, mine), (x) => !!x.resultId, 5000);
    check('flow: test: «Дуусгах» with questions left asks first, then stores one result with the answers tapped', /хариулаагүй/.test(asked) && !!a.finished && ids.length === 1 && text1 === code && a.resultId === ids[0], JSON.stringify({asked, finished: a.finished, ids, text1, code, resultId: a.resultId}));
    // Not stored a second time: not while the page stays, not after a reload.
    await sleep(3000);
    const n1 = Object.keys((await owner('GET', `results/${A}/1A`)) ?? {}).length;
    await p.reload();
    await p.locator('#q29').waitFor({state: 'attached', timeout: 20000});
    await sleep(3000);
    const n2 = Object.keys((await owner('GET', `results/${A}/1A`)) ?? {}).length;
    const again = await stored(p, mine);
    check('flow: test: the result is stored once: not twice after 3s, not after a reload', n1 === 1 && n2 === 1 && again.resultId === ids[0] && again.finished === a.finished, JSON.stringify({n1, n2, resultId: again.resultId, finished: [a.finished, again.finished]}));
    // The score is the key's, the wrong ones are listed and can be picked out; the student is not shown the right answer.
    const score = want.filter((x, i) => x === right(i)).length;
    const wrongTapped = want.filter((x, i) => x !== null && x !== right(i)).length;
    const missed = N - score;
    const head = await until(() => mainText(p), (v) => new RegExp(`Миний оноо\\s*${score}\\s*/\\s*${N}`).test(v), 8000);
    const marked = await tints(p);
    const lines = (await mainText(p)).includes(`${missed} бодлого дээр алдсан`);
    await p.getByRole('button', {name: 'Зөвхөн алдсанаа харах'}).click();
    await sleep(500);
    const only = await p.locator('main ol > li').count();
    await p.getByRole('button', {name: 'Бүх бодлогыг харах'}).click();
    await sleep(500);
    const allBack = await p.locator('main ol > li').count();
    const fin = await mainText(p);
    check('flow: test: after handing in the score is the key\'s, «Зөвхөн алдсанаа харах» lists just the missed, no right answer is shown', new RegExp(`Миний оноо\\s*${score}\\s*/\\s*${N}`).test(head) && lines && only === missed && allBack === N && !/Зөв хариулт:/.test(fin) && marked.green > 0 && marked.red > 0, JSON.stringify({score, missed, only, allBack, marked, head: head.slice(0, 200)}));
    // The finished page on a phone: short (the first question not far down), nothing under 44px (the topics' fold shut,
    // then open), and no sideways scroll at 320px or at 200% text. (The student is on the dark look.)
    await p.evaluate(() => scrollTo(0, 0));
    await sleep(600);
    const q0Top = await p.evaluate(() => Math.round(document.getElementById('q0').getBoundingClientRect().top + scrollY));
    check('flow: test: the finished page puts its first question 700px down or less at 412px (the score, the topics shut)', q0Top <= 700, `q0 at ${q0Top}px`);
    await noSmall(p, 'finished (the student)');
    const fold = p.locator('main details > summary');
    if (await fold.count()) {
      await fold.first().click();
      await sleep(300);
      await noSmall(p, 'finished, the topics open (the student)');
      await fold.first().click();
    }
    const side = await sideways(p);
    check('flow: test: the finished page doesn\'t scroll sideways at 320px or at 200% text (the student)', side.w320 <= 1 && side.w200 <= 1, JSON.stringify(side));
    const readKey = await as(o.A.idToken, 'GET', 'keys/1A');
    const notebook = await until(() => owner('GET', `mistakes/${A}`), (v) => Object.values(v ?? {}).filter((m) => m?.t === '1A').length === wrongTapped, 8000);
    const listed = Object.values(notebook ?? {}).filter((m) => m?.t === '1A').length;
    check('flow: test: once handed in the student reads the key, and the questions answered wrong go into the notebook', readKey === 200 && wrongTapped > 0 && listed === wrongTapped, JSON.stringify({readKey, wrongTapped, listed}));
    // One of them learned since, the finished page opened again: it stays learned.
    const lid = Object.keys(notebook ?? {}).find((x) => notebook[x]?.t === '1A');
    if (lid) {
      await owner('PATCH', `mistakes/${A}/${lid}`, {box: 3, done: Date.now() + 1000});
      await p.reload();
      const back = await until(() => mainText(p), (v) => /Дахин өгөх|Зөв/.test(v), 10000);
      await sleep(2500);
      const kept = await owner('GET', `mistakes/${A}/${lid}`);
      check('flow: test: its finished page opened again leaves a question learned since learned', !!kept?.done && kept.box === 3 && back.length > 100, JSON.stringify(kept));
    }
    // The teacher's preview: says so, writes no result and no live entry, shows the right answers at the end.
    t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
    await open(t);
    const saysSo = /дүн хадгалагдахгүй/.test(await mainText(t));
    await tap(t, 0, 1);
    await tap(t, 1, 2);
    await sleep(2500);
    const during = [await owner('GET', `testLive/${T}`), await owner('GET', `results/${T}`)];
    await t.getByRole('button', {name: 'Дуусгах', exact: true}).click();
    const shown = await until(() => mainText(t), (v) => /Зөв хариулт:/.test(v), 8000);
    await sleep(2000);
    const after = [await owner('GET', `testLive/${T}`), await owner('GET', `results/${T}`)];
    await noSmall(t, 'finished (the teacher\'s preview)');
    const sideT = await sideways(t);
    check('flow: test: the finished preview doesn\'t scroll sideways at 320px or at 200% text (the teacher)', sideT.w320 <= 1 && sideT.w200 <= 1, JSON.stringify(sideT));
    const students = Object.keys((await owner('GET', `results/${A}/1A`)) ?? {}).length;
    check('flow: test: the teacher\'s preview says «дүн хадгалагдахгүй», writes nothing to results or testLive, and shows «Зөв хариулт:» at the end', saysSo && JSON.stringify(during) === JSON.stringify([was[`testLive/${T}`], was[`results/${T}`]]) && JSON.stringify(after) === JSON.stringify(during) && students === 1 && /Зөв хариулт:/.test(shown), JSON.stringify({saysSo, during, after, students}));
    check('flow: test: no page errors (the student, the teacher)', !p.errs.length && !t.errs.length, [...p.errs, ...t.errs].join(' | '));
  } finally {
    await p?.context().close();
    await t?.context().close();
    for (const x of ['keys/1A', `results/${A}/1A`, `testLive/${A}`]) await owner('DELETE', x);
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// A week's attempts for «Миний дүн»: 7 at four tests (3 at 1A, one of them perfect; 2 at 2A; 1 each at 3A and 4A), each
// with different answers, all in the last half minute (the page shows only this week's: a few minutes back could fall before the
// week's reset), and made-up keys (never real ones). seedResults puts them in, clearResults takes
// all of it out again (learnFlow and testFlow count results/A/1A).
const RESULT_KEYS = {'1A': 'ABCDE'.repeat(6), '2A': 'BCDEA'.repeat(6), '3A': 'CDEAB'.repeat(6), '4A': 'DEABC'.repeat(6)};
async function seedResults(o) {
  const now = Date.now();
  // [test, id, seconds ago, how many of the first answers are wrong]; the newest first: 1A is perfect, 4A is the oldest.
  const tries = [
    ['1A', 'chkR1', 3, 0],
    ['2A', 'chkR2', 6, 7],
    ['1A', 'chkR3', 9, 4],
    ['3A', 'chkR4', 12, 11],
    ['2A', 'chkR5', 15, 13],
    ['1A', 'chkR6', 18, 9],
    ['4A', 'chkR7', 21, 16],
  ];
  const wrong = (key, n, shift) => [...key].map((c, i) => (i < n ? 'ABCDE'[('ABCDE'.indexOf(c) + 1 + ((i + shift) % 4)) % 5] : c)).join('');
  for (const [t, k] of Object.entries(RESULT_KEYS)) await owner('PUT', `keys/${t}`, k);
  for (const [i, [t, id, ago, n]] of tries.entries()) await owner('PUT', `results/${o.A.localId}/${t}/${id}`, {answers: wrong(RESULT_KEYS[t], n, i), seconds: 900 + 97 * i, at: now - ago * 1000});
}
async function clearResults(o) {
  await owner('DELETE', `results/${o.A.localId}`);
  for (const t of Object.keys(RESULT_KEYS)) await owner('DELETE', `keys/${t}`);
}

// What «Тоглоом» (/games) shows, made up: today's challenge tried (420, second place) with 6 days in a row; this round's boards in
// sprint, g24 and graph from students of two classes (tf and ees empty); and student 1's duels: one invitation, two going (one with
// a long classmate name), five over (2 won, 1 lost, 1 drawn, 1 turned down). seedGames puts them in and gives back what was there,
// clearGames puts that back (other flows read stats/A and the class roster, and count the rest).
const GAME_IDS = ['sprint', 'g24', 'graph', 'tf', 'ees', 'angle'];
// (As lib/games dailyGame: «Өнцөг ол» joined the day's challenge on day 20811.)
const dayGame = (day) => (day < 20811 ? GAME_IDS[day % 5] : GAME_IDS[(day - 20811 + 5) % 6]);
const LONG_NAME = 'Баярмагнайцэцэгмөнхтөгөлдөр Цогтсайхан';
const gameDay = () => Math.floor((Date.now() + 8 * 3600e3) / DAY);
const gameRound = () => String(Date.now() - ((Date.now() - 144_000_000) % (14 * DAY)));
async function seedGames(o) {
  const [A, day, round, now, H] = [o.A.localId, gameDay(), gameRound(), Date.now(), 3600e3];
  const today = dayGame(day);
  const was = {};
  for (const x of [`stats/${A}`, `gameTries/${A}`, `duelsOf/${A}`, 'classRoster/CA', `gameScores/${round}`, `gameDaily/${day}`]) was[x] = await owner('GET', x);
  const who = {[A]: ['Нэгээ', 'CA'], chkg1: ['Дорж', 'CA'], chkg2: ['Болд', 'CB'], chkg3: ['Тулга', 'CB'], chkg4: ['Сарнай', 'CA'], chkg6: ['Оюу', 'CB']};
  const entry = (uid, s, g) => ({s, at: now - 600e3, name: who[uid][0], cls: who[uid][1], ...(g ? {g} : {})});
  const board = (scores) => Object.fromEntries(Object.entries(scores).map(([uid, s]) => [uid, entry(uid, s)]));
  await owner('PUT', `gameScores/${round}`, {
    sprint: board({[A]: 340, chkg1: 410, chkg2: 520, chkg3: 300, chkg4: 280, chkg6: 450}),
    g24: board({[A]: 90, chkg1: 120, chkg3: 100}),
    graph: board({chkg4: 60, chkg3: 70}),
  });
  await owner('PUT', `gameDaily/${day}`, Object.fromEntries(Object.entries({[A]: 420, chkg1: 500, chkg2: 380}).map(([uid, s]) => [uid, entry(uid, s, today)])));
  await owner('PUT', `gameTries/${A}`, {[day]: {g: today, at: now - H, s: 420}});
  await owner('PATCH', `stats/${A}`, {gameStreak: 6, gameBestStreak: 9, gameLast: day});
  await owner('PUT', 'classRoster/CA', {
    [A]: 'Нэг Сурагч',
    chkg1: 'Дорж',
    chkg4: 'Сарнай',
    chkg5: LONG_NAME,
    ...Object.fromEntries(['Анар', 'Билгүүн', 'Гэрэл', 'Дөлгөөн', 'Ундраа', 'Мөнх', 'Тэмүүлэн'].map((n, i) => [`chkh${i}`, n])),
  });
  const go = (at, s) => ({at, s, end: at + 70e3});
  const duels = {
    chkd1: {a: 'chkg1', b: A, g: 'g24', at: now - 1 * H},
    chkd2: {a: A, b: 'chkg4', g: 'sprint', at: now - 2 * H, p: {[A]: go(now - 2 * H + 60e3, 310)}},
    chkd3: {a: A, b: 'chkg5', g: 'tf', at: now - 3 * H},
    chkd4: {a: A, b: 'chkg1', g: 'sprint', at: now - 5 * H, p: {[A]: go(now - 5 * H + 60e3, 400), chkg1: go(now - 5 * H + 90e3, 350)}},
    chkd5: {a: 'chkg4', b: A, g: 'g24', at: now - 6 * H, p: {[A]: go(now - 6 * H + 60e3, 80), chkg4: go(now - 6 * H + 90e3, 120)}},
    chkd6: {a: A, b: 'chkg1', g: 'graph', at: now - 7 * H, p: {[A]: go(now - 7 * H + 60e3, 50), chkg1: go(now - 7 * H + 90e3, 50)}},
    chkd7: {a: A, b: 'chkg4', g: 'ees', at: now - 8 * H, no: {by: 'chkg4', at: now - 8 * H + 60e3}},
    chkd8: {a: 'chkg5', b: A, g: 'tf', at: now - 9 * H, p: {[A]: go(now - 9 * H + 60e3, 12), chkg5: go(now - 9 * H + 90e3, 9)}},
  };
  for (const [id, d] of Object.entries(duels)) await owner('PUT', `duels/${id}`, d);
  await owner('PUT', `duelsOf/${A}`, Object.fromEntries(Object.entries(duels).map(([id, d]) => [id, d.at])));
  return was;
}
async function clearGames(o, was) {
  for (let i = 1; i <= 8; i++) await owner('DELETE', `duels/chkd${i}`);
  for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
}

// «Чарга» (/games/sled; src/games/sled): a hill is a graph whose numbers the student sets, for the sled to pass three flags. The first
// hill on a phone (its road moves as its number is turned; gone wrong: by how much a flag was missed, and the same numbers again
// aren't a try; done: stars, kept in stats/{uid}/sled and never fewer after), one whose road comes only with «Явах» (the road
// tried stays, dotted; a hint from the second miss, the answer from the fourth), then every hill at 320px, done with its right
// numbers; its card on /games, its quest and points on Winter Pass, its achievement; the teacher's isn't kept; shut with the games.
async function sledFlow(b, o) {
  const A = o.A.localId;
  const phone = devices['Pixel 7'];
  const quick = {...phone, reducedMotion: 'reduce'};
  const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const from = (n) => ({'batnab.ayan.from': day(n)});
  const paths = [`stats/${A}`, `people/${A}`, 'ayanRoad', `stats/${o.T.localId}`];
  const was = {};
  for (const x of paths) was[x] = await owner('GET', x);
  const pages = [];
  const enter = async (user, device, theme, local) => {
    const p = await login(b, user, device, theme, local);
    pages.push(p);
    return p;
  };
  const kept = (v) => until(() => owner('GET', `stats/${A}/sled`), (x) => x === v, 8000);
  const open = async (p, hill) => {
    await p.locator('[data-map]').click();
    await p.locator(`[data-open="${hill}"]`).click();
    await p.locator(`[data-hill="${hill}"]`).waitFor({timeout: 5000});
  };
  /** Goes, and waits for how it ended: the stars, or '' for a miss. */
  const go = async (p, twice = false) => {
    await p.locator('[data-go-button]').click();
    if (twice) await p.locator('[data-go-button]').click();
    const end = p.locator('[data-missed], [data-done]').first();
    await end.waitFor({timeout: 12000});
    return (await end.getAttribute('data-done')) ?? '';
  };
  /** Turns the hill's numbers to the right ones: found by the game's own functions from what the flags say. */
  const solve = async (p) => {
    const hill = Number(await p.locator('[data-hill]').getAttribute('data-hill')) - 1;
    const flags = await p.locator('[data-flag] .sled-cloth text').allTextContents();
    const plan = await p.evaluate(
      async ([hill, flags]) => {
        const g = await import('/src/games/sled.ts');
        const num = (t) => {
          t = t.replace('−', '-').replace(',', '.');
          if (!t.includes('π')) return +t;
          const [a, d] = t.replace('π', '').split('/');
          return ((a === '' ? 1 : +a) * Math.PI) / (d ? +d : 1);
        };
        const at = flags.map((t) => t.slice(1, -1).split(';').map((x) => num(x.trim())));
        const step = (list, v) => list.findIndex((x) => Math.abs(x - v) < 1e-9);
        for (let s = 0; s < 400; s++) {
          const h = g.hillAt(hill, s);
          if (h.flags.every(([x, y], k) => Math.abs(x - at[k][0]) < 0.01 && Math.abs(y - at[k][1]) < 0.01)) return h.dials.map((d) => [d.id, step(d.list, h.right[d.id]), step(d.list, h.first[d.id])]);
        }
        return null;
      },
      [hill, flags],
    );
    if (!plan) throw new Error(`hill ${hill + 1}: no numbers for ${flags.join()}`);
    // (Where a dial stands: to its foot first, then up.)
    for (const [id, right] of plan) {
      const down = p.locator(`[data-turn="${id}-"]`);
      while ((await down.getAttribute('aria-disabled')) !== 'true') await down.click();
      for (let n = 0; n < right; n++) await p.locator(`[data-turn="${id}+"]`).click();
    }
  };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  try {
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-1), days: {[day(-1)]: 5}});
    // (Out since the season began.)
    let p = await enter('chk1', phone, 'dark', from(-1));
    await p.goto(`${B}/games`);
    const card = p.locator('[data-sled-card]');
    await card.waitFor({timeout: 15000});
    const fresh = [await card.getAttribute('data-sled-card'), await textOf(card)];
    await card.click();
    await p.locator('[data-flag="3"]').waitFor({timeout: 15000});
    await p.locator('.katex').first().waitFor({timeout: 10000});
    check('flow: sled: its card on /games (nothing done yet: no count), and it opens at the first hill', fresh[0] === '0' && /Чарга/.test(fresh[1]) && !/0\/24|Давсан/.test(fresh[1]) && (await p.locator('[data-hill]').getAttribute('data-hill')) === '1' && (await p.locator('main h1').count()) === 1, fresh.join('; '));
    // The road moves with the number, from the arrow keys too.
    const road = () => p.locator('#sled-snow').getAttribute('d');
    const settle = async () => {
      let d = await road();
      return until(road, (x) => x === d || ((d = x), false), 3000);
    };
    const [flat, first] = [await settle(), await textOf(p.locator('[data-tex]'))];
    await p.locator('[data-turn="b+"]').focus();
    await p.keyboard.press('ArrowUp');
    await until(road, (d) => d !== flat, 2000);
    const [raised, second] = [await settle(), await textOf(p.locator('[data-tex]'))];
    check('flow: sled: turning a number moves the road and the function, by the arrow keys too', raised !== flat && second !== first, `${first} → ${second}`);
    // Gone wrong: the flag and by how much; the same numbers again are no try.
    const one = await go(p);
    const missed = await textOf(p.locator('[data-missed]'));
    await p.locator('[data-go-button]').click();
    const again = await textOf(p.locator('[data-missed]'));
    check('flow: sled: a miss says which flag and by how much, on the scene too; the same numbers again only say to change them', one === '' && /тугийн доогуур .*нэгжээр өнгөрлөө\.$/.test(missed) && (await p.locator('[data-off]').count()) === 1 && /Тоогоо өөрчлөөд дахин яв\.$/.test(again), `${missed}; ${again}`);
    await solve(p);
    const two = await go(p);
    check('flow: sled: done on the second try: two stars, all three flags passed, what it shows in a line, and it is kept', two === '2' && (await p.locator('[data-flag][data-on]').count()) === 3 && /огтолно/.test(await textOf(p.locator('[data-fact]'))) && (await kept('2')) === '2', `${two}; ${await textOf(p.locator('[data-fact]'))}`);
    // Again from the start: three stars; «Явах» pressed on the way goes straight to the end.
    await p.locator('[data-again]').click();
    await p.locator('[data-go-button]').waitFor({timeout: 5000});
    await solve(p);
    await settle();
    const t0 = Date.now();
    const three = await go(p, true);
    const took = Date.now() - t0;
    check('flow: sled: «Дахин», right at once: three stars; «Явах» pressed again on the way goes to its end', three === '3' && took < 1500 && (await kept('3')) === '3', `${three}; ${took}ms`);
    const small = await smallTaps(p, 'main');
    await p.locator('[data-next]').click();
    await p.locator('[data-hill="2"]').waitFor({timeout: 5000});
    check('flow: sled: the next hill opens; no tap under 44px, no page errors', !small.length && !(await smallTaps(p, 'main')).length && !p.errs.length, `${small.join()}; ${p.errs.join(' | ')}`);

    // A hill whose road comes with «Явах»: missed four times over.
    // (Left open, it would write the season's points back below: with CHECK_SEASON it is on it too.)
    await p.context().close();
    p = await enter('chk1', quick, 'dark', from(-1));
    await p.goto(`${B}/games/sled`);
    await p.locator('[data-hill]').waitFor({timeout: 15000});
    const begins = await p.locator('[data-hill]').getAttribute('data-hill');
    await open(p, 3);
    const say = await textOf(p.locator('[data-say]'));
    const seen = [];
    for (const turn of [null, 'k-', 'k+', 'k-']) {
      if (turn) await p.locator(`[data-turn="${turn}"]`).click();
      if (turn) seen.push(await p.locator('[data-before]').count());
      seen.push(await go(p), (await p.locator('[data-help]').count()) + 2 * (await p.locator('[data-answer]').count()));
      if (await p.locator('[data-help]').count()) await p.locator('[data-help]').click();
    }
    const hint = await textOf(p.locator('[data-hint]'));
    await p.locator('[data-answer]').click();
    const told = await textOf(p.locator('[data-say]'));
    const last = await go(p);
    check('flow: sled: a hill from its flags alone: opened at the first not done; the road tried before stays; a hint from the second miss, the answer from the fourth, one star with it', begins === '2' && /^Гурван тугийн цэгээс/.test(say) && seen.join() === ',0,1,,1,1,,0,1,,2' && /\$|туг/.test(hint) && /гурван тугаар гарна/.test(told) && last === '1' && (await kept('301')) === '301', `${begins}; ${say}; ${seen.join()}; ${hint}; ${told}; ${last}`);
    await p.locator('[data-map]').click();
    const list = p.locator('[role=dialog]');
    await list.waitFor({timeout: 5000});
    const names = await list.locator('[data-open]').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
    check('flow: sled: the list of hills: all 24 can be opened, with the stars of those done', names.length === 24 && names[0] === '1-р уул, 3 од' && names[1] === '2-р уул' && names[2] === '3-р уул, 1 од' && /Давсан нь: 2\/24/.test(await textOf(list)) && !(await smallTaps(p, '[role=dialog]')).length, names.slice(0, 4).join('; '));
    await p.keyboard.press('Escape');
    // Every hill, with other numbers each time: the right ones pass all three flags, and those it begins with don't.
    const sound = await p.evaluate(async () => {
      const g = await import('/src/games/sled.ts');
      const bad = [];
      for (let i = 0; i < 24; i++)
        for (let s = 0; s < 25; s++) {
          const h = g.hillAt(i, `check${s}`);
          if (!g.passedAll(g.ride(h, h.right)) || g.passedAll(g.ride(h, h.first))) bad.push(`${i + 1}/${s}`);
        }
      return bad;
    });
    check('flow: sled: 25 of each hill: its right numbers pass all the flags, those it begins with never', !sound.length, sound.join());
    // On the narrowest phone each hill fits, and can be done.
    await p.setViewportSize({width: 320, height: 640});
    const off = [];
    for (let i = 1; i <= 24; i++) {
      await open(p, i);
      await solve(p);
      const fits = await p.evaluate(() => {
        const box = document.querySelector('[data-scene]').getBoundingClientRect();
        const out = [];
        for (const t of document.querySelectorAll('.sled-cloth')) {
          const r = t.getBoundingClientRect();
          if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`flag ${t.textContent}`);
        }
        for (const t of document.querySelectorAll('[data-tex] .katex, [data-dial] output .katex')) if (t.parentElement.closest('div').scrollWidth > t.parentElement.closest('div').clientWidth + 1) out.push(`cut ${t.textContent.slice(0, 12)}`);
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('sideways');
        return out;
      });
      const end = await go(p);
      if (end !== '3' || fits.length) off.push(`${i}: ${end || 'missed'} ${fits.join()}`);
    }
    check('flow: sled: every hill at 320px: nothing cut or sideways, and the right numbers do it at once', !off.length, off.join('; '));
    await p.locator('[data-next]').click();
    const all = await textOf(p.locator('[role=dialog]'));
    check('flow: sled: after the last one, the list; all are kept', /24\/24/.test(all) && (await kept('3'.repeat(24))) === '3'.repeat(24), all.slice(0, 60));
    check('flow: sled: its achievement is on the profile', /(^|,)sled(,|$)/.test((await until(() => owner('GET', `people/${A}/badges`), (v) => /sled/.test(v ?? ''), 12000)) ?? ''), String(await owner('GET', `people/${A}/badges`)));
    await sweep(p, '/games/sled', 'student dark /games/sled', {text200: true, taps: true});
    // Winter Pass: a star for 3, 10 and 24 hills, ten points each, while it is on; shut with the games.
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-1), days: {[day(-1)]: 5}});
    await p.goto(`${B}/`);
    const points = (v) => until(async () => Number(await p.locator('[data-ayan]').getAttribute('data-points', {timeout: 3000}).catch(() => -1)), v, 12000);
    const [none, got] = [await points((v) => v >= 10), []];
    for (const [n, by] of [[2, 0], [3, 10], [10, 20], [24, 30]]) {
      await owner('PUT', `stats/${A}/sled`, '1'.repeat(n));
      got.push((await points((v) => v === none + by)) - none);
    }
    await p.goto(`${B}/ayan`);
    const quest = await until(() => textOf(p.locator('[data-quest="sled"]')), (v) => /24\/24/.test(v), 15000);
    const isDone = await p.locator('[data-quest="sled"]').getAttribute('data-done');
    check('flow: sled: its quest on Winter Pass, ten points for 3, 10 and 24 hills', got.join() === '0,10,20,30' && /24\/24 уул/.test(quest) && isDone === 'true' && (await wide(p)) === 0, `${none}; ${got.join()}; ${quest}`);
    const over = await enter('chk1', quick, 'light', from(-22));
    // (The other page is past the season meanwhile: still on it, it would put its points back.)
    const on = await p.evaluate(() => localStorage.getItem('batnab.ayan.from'));
    const at = (f) => p.evaluate((x) => sessionStorage.setItem('check.from', x), f);
    await at(day(-22));
    await p.goto(`${B}/settings`);
    await owner('DELETE', `stats/${A}/ayan`);
    await over.goto(`${B}/ayan`);
    const after = await until(() => over.locator('[data-level]').first().getAttribute('data-level', {timeout: 3000}).catch(() => ''), (v) => v !== '', 15000);
    check('flow: sled: hills done once the season is over bring it no points', after === '0', after);
    await at(on);
    await sweep(over, '/games/sled', 'student light /games/sled', {taps: true});
    await owner('PUT', 'settings/games', false);
    await over.goto(`${B}/games/sled`);
    const shut = await over.getByText('Тоглоом түр хаалттай').first().waitFor({timeout: 12000}).then(() => true, () => false);
    await p.goto(`${B}/ayan`);
    await p.locator('[data-quest="topic"]').first().waitFor({timeout: 15000});
    await until(() => p.locator('[data-quest="sled"]').count(), (n) => n === 0, 5000);
    check('flow: sled: shut with the games, and no quest then', shut && !(await over.locator('[data-scene]').count()) && !(await p.locator('[data-quest="sled"]').count()), String(shut));
    await owner('PUT', 'settings/games', true);
    // The teacher's: the same game, nothing kept.
    const t = await enter('chkt', {viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'}, 'light');
    await t.goto(`${B}/games/sled`);
    await t.locator('[data-flag="3"]').waitFor({timeout: 15000});
    await solve(t);
    const theirs = await go(t);
    await sleep(800);
    const seat = await t.evaluate(() => [...document.querySelectorAll('[data-scene], [data-next]')].map((x) => x.getBoundingClientRect()).every((r) => r.top >= 0 && r.bottom <= innerHeight));
    check("flow: sled: the teacher's: the scene and its buttons on one screen, nothing kept", theirs === '3' && seat && JSON.stringify(await owner('GET', `stats/${o.T.localId}`)) === JSON.stringify(was[`stats/${o.T.localId}`]) && (await wide(t)) === 0, `${theirs}; ${seat}`);
    check('flow: sled: no page errors', pages.every((x) => !x.errs.length), pages.flatMap((x) => x.errs).join(' | '));
  } finally {
    await owner('PUT', 'settings/games', true);
    for (const x of pages) await x.context().close().catch(() => {});
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// «Англи хэл»: a note of one's own, its words, and a quiz of typing them: what is missing is said (no button goes grey without
// a word), a word typed wrong is typed right before going on, the count at the end.
async function englishFlow(b, o) {
  const C = o.C.localId;
  const mine = ['englishMine', 'englishWords', 'englishLearn', 'englishDays', 'englishStats'].map((x) => `${x}/${C}`);
  for (const p of mine) await owner('DELETE', p);
  const p = await login(b, 'chk2', devices['Pixel 7'], 'dark');
  try {
    await p.goto(`${B}/english?tab=notes`);
    const name = p.locator('[data-new-set]');
    await name.or(p.locator('[data-new-set-open]')).first().waitFor({timeout: 10000});
    if (!(await name.count())) await p.locator('[data-new-set-open]').click();
    const says = [];
    const said = async (loc) => says.push(await textOf(loc.first()));
    await p.getByRole('button', {name: 'Үүсгэх'}).click();
    await said(p.locator('main', {hasText: 'нэрийг нь бич'}).getByText('нэрийг нь бич'));
    await name.fill('Шалгах тэмдэглэл');
    await name.press('Enter');
    await p.locator('[data-add-word]').waitFor({timeout: 8000});
    const add = p.locator('[data-add]');
    await add.click();
    await said(p.locator('[data-add-word] [role=status]'));
    await p.locator('[data-en]').fill('apple');
    await add.click();
    await said(p.locator('[data-add-word] [role=status]'));
    await p.locator('[data-mn]').fill('алим');
    await p.locator('[data-mn]').press('Enter');
    for (const [en, mn] of [['window', 'цонх'], ['river', 'гол']]) {
      await p.locator('[data-en]').fill(en);
      await p.locator('[data-mn]').fill(mn);
      await p.locator('[data-mn]').press('Enter');
    }
    const kept = await until(() => owner('GET', `englishWords/${C}`), (v) => Object.values(Object.values(v ?? {})[0] ?? {}).length === 3, 6000);
    check('flow: english: a note of one\'s own and its words kept', Object.values(Object.values(kept ?? {})[0] ?? {}).map((w) => w.en).sort().join() === 'apple,river,window', JSON.stringify(kept));
    await p.locator('[data-quiz-open]').first().click();
    await p.getByText('Бичиж хариулах', {exact: true}).click();
    await p.locator('[data-quiz-start]').click();
    const typed = p.locator('[data-typed]');
    await typed.waitFor({timeout: 8000});
    await p.locator('[data-check]').click();
    await said(p.locator('[data-quiz] form [role=status]'));
    const WORDS = {алим: 'apple', цонх: 'window', гол: 'river'};
    const now = async () => WORDS[/(алим|цонх|гол)/.exec(await textOf(p.locator('[data-quiz]')))?.[1]];
    // The first one wrong: «Дараах» leads to the box until the word is typed right.
    const one = await now();
    await typed.fill('wrongword');
    await p.locator('[data-check]').click();
    const next = p.locator('[data-next]');
    await next.waitFor({timeout: 4000});
    await next.click({force: true});
    const stays = (await p.locator('[data-retype]').count()) === 1 && (await p.locator('[data-retype]').evaluate((e) => e === document.activeElement));
    const small = await smallTaps(p, '[data-quiz]');
    await p.locator('[data-retype]').fill(one);
    await next.click();
    for (let i = 0; i < 2; i++) {
      await until(() => typed.inputValue().catch(() => 'x'), (v) => v === '', 4000);
      await typed.fill(await now());
      await p.locator('[data-check]').click();
      await sleep(1800);
    }
    const score = await until(() => textOf(p.locator('[data-score]')), (v) => !!v, 6000);
    check('flow: english: every form says what is missing', says.length === 4 && /нэрийг нь бич/.test(says[0]) && says[1] === 'Англи үгээ бичээрэй.' && says[2] === 'Монгол утгыг нь бичээрэй.' && says[3] === 'Хариугаа бичээрэй.', JSON.stringify(says));
    check('flow: english: a word typed wrong is typed right before going on, then the count', stays && score === '2 / 3', JSON.stringify({stays, score, one}));
    check('flow: english: the quiz: no tap under 44px, no page errors', !small.length && !p.errs.length, JSON.stringify({small, errs: p.errs}));
  } finally {
    await p.context().close().catch(() => {});
    for (const x of mine) await owner('DELETE', x);
  }
}

// Playing: «Цаггүй дасгал» (no clock, nothing written, a slip waits to be read, the slips given again), the class's place after a
// game, a tap meant for the game just over not starting another, only the class's scores read, and «Өнцөг ол»'s pictures measured.
async function playFlow(b, o) {
  const [A, a, round] = [o.A.localId, o.A.idToken, gameRound()];
  const was = await seedGames(o);
  const stats = await owner('GET', `stats/${A}/games`);
  const now = {'.sv': 'timestamp'};
  const phone = devices['Pixel 7'];
  const pages = [];
  try {
    const put = (g, s) => as(a, 'PUT', `gameScores/${round}/${g}/${A}`, {s, at: now, name: 'Нэгээ', cls: 'CA'});
    const scores = [await put('angle', 12), await put('angle', 11), await put('angle', 501), await put('other', 5), await as(a, 'PUT', `stats/${A}/games/angle`, {lv: 2, best: 12})];
    check('flow: play: rules: a score in «Өнцөг ол» is taken, not a lower one, one past the ceiling or one in no game', scores.join() === '200,401,401,401,200', scores.join());
    await owner('DELETE', `gameScores/${round}/angle`);

    const p = await login(b, 'chk1', phone, 'dark');
    pages.push(p);
    const sent = [];
    await watchSocket(p, sent);
    // What only a whole board could tell is read when it is asked for.
    const whole = () => sent.filter((x) => x.a === 'q' && !x.some && new RegExp(`^/gameScores/\\d+/\\w+$`).test(x.p)).map((x) => x.p);
    await p.goto(`${B}/games`);
    await p.locator('[data-game-tile=sprint]', {hasText: 'Дорж (410)'}).waitFor({timeout: 10000});
    const part = sent.filter((x) => x.a === 'q' && x.some?.i === 'cls').length;
    check('flow: play: the list of games reads the class\'s scores only', part >= GAME_IDS.length && !whole().length, JSON.stringify({part, whole: whole()}));
    await p.goto(`${B}/games/sprint`);
    await p.locator('[data-game-board] li').first().waitFor();
    const before = whole().length;
    await p.getByRole('tab', {name: 'Бүгд'}).click();
    const all = await until(() => textOf(p.locator('[data-game-board]')), (v) => /Болд/.test(v), 5000);
    check('flow: play: a game\'s board: the class first, everyone\'s when asked for', before === 0 && whole().length === 1 && /Болд.*520/.test(all) && /Медаль авахад 411 оноо хэрэгтэй/.test(all), JSON.stringify({before, after: whole(), all: all.slice(0, 200)}));

    // The first three with their pictures: read once, whichever list they are in.
    const pictures = () => sent.filter((x) => x.a === 'q' && /^\/?pub\//.test(x.p)).length;
    const three = await p.locator('[data-top-three] li').count();
    const link = await p.locator('[data-top-three] a').first().getAttribute('href');
    await sleep(500);
    const once = pictures();
    await p.getByRole('tab', {name: 'Миний анги'}).click();
    await sleep(500);
    await p.getByRole('tab', {name: 'Бүгд'}).click();
    await p.locator('[data-top-three]', {hasText: 'Болд'}).waitFor({timeout: 5000}).catch(() => {});
    await sleep(500);
    check('flow: play: the first three of a board side by side with their pictures, each leading to their profile, read once', three === 3 && /^\/u\/\w+$/.test(link) && once > 0 && pictures() === once, JSON.stringify({three, link, once, again: pictures()}));

    // Practice, without a clock.
    const writes = () => sent.filter((x) => x.a !== 'q' && !/^\/?usage\//.test(x.p) && /gameScores|gameTries|gameDaily|games/.test(`${x.p} ${x.keys}`));
    const answer = (t) => {
      const [, x, op, y] = /^(\d+) ([+−]) (\d+)$/.exec(t) ?? [];
      return op === '+' ? Number(x) + Number(y) : Number(x) - Number(y);
    };
    const sum = () => textOf(p.locator('[data-sum]'));
    const type = async (n) => {
      for (const c of String(Math.abs(n))) await p.getByRole('button', {name: c, exact: true}).click();
    };
    const sizes = () => smallTaps(p);
    await p.locator('[data-free]').click();
    await p.locator('[data-practice]').waitFor();
    await p.getByRole('button', {name: 'OK', exact: true}).click();
    const asked = await textOf(p.locator('[data-typed]'));
    const first = await sum();
    await type(answer(first) === 7 ? 8 : 7);
    await p.getByRole('button', {name: 'OK', exact: true}).click();
    const slip = p.locator('[data-slip]');
    await slip.waitFor();
    await sleep(2500);
    const said = await textOf(slip);
    const waits = (await slip.count()) === 1 && (await sum()) === first;
    const small = await sizes();
    check('flow: play: practice: no clock, OK with nothing written says so, and a slip waits with the right answer until «Цааш»', !(await p.locator('[data-time-bar]').count()) && asked === 'Хариугаа бич' && waits && said.includes(`Зөв нь: ${answer(first)}`), JSON.stringify({asked, waits, said, first}));
    const wide = {};
    for (const [w, big] of [[320, false], [412, true]]) {
      await p.setViewportSize({width: w, height: 860});
      const css = big ? await p.addStyleTag({content: 'html{font-size:200%!important}'}) : null;
      await sleep(300);
      wide[w] = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (css) await css.evaluate((e) => e.remove());
    }
    await p.setViewportSize(phone.viewport);
    check('flow: play: practice: no tap under 44px, nothing sideways at 320px or 200% text', !small.length && Object.values(wide).every((x) => x <= 0), JSON.stringify({small, wide}));
    await slip.getByRole('button', {name: 'Цааш'}).press('Enter');
    await until(sum, (v) => v !== first, 3000);
    await type(answer(await sum()));
    await until(() => textOf(p.locator('[data-practice-tally]')), (v) => /1 зөв, 1 алдсан/.test(v), 3000);
    await p.getByRole('button', {name: 'Дуусгах'}).click();
    const tally = await textOf(p.locator('[data-tally]'));
    await p.waitForTimeout(1000);
    await p.locator('[data-again]').click();
    await p.locator('[data-practice]').waitFor();
    const same = await sum();
    const of = await textOf(p.locator('[data-practice]'));
    await type(answer(same));
    const end = await until(() => textOf(p.locator('[data-tally]')), (v) => /зөв/.test(v), 4000);
    check('flow: play: practice: the count, then the slip given again, over by itself when it is right; nothing written', /^2 бодлогоос 1 зөв$/.test(tally) && same === first && /^1 \/ 1 0 зөв/.test(of) && /^1 бодлогоос 1 зөв$/.test(end) && !writes().length, JSON.stringify({tally, same, first, of, end, writes: writes()}));

    // Each game in practice: a wrong answer, its explanation, the same problem again.
    const seen = {};
    for (const [g, choice] of [['graph', '[data-choice]'], ['ees', '[data-ees-choice]'], ['angle', '[data-angle-choice]'], ['tf', null], ['g24', null]]) {
      await p.goto(`${B}/games/${g}`);
      await p.locator('[data-free]').click();
      await p.locator('[data-practice]').waitFor();
      if (g === 'g24') {
        await p.getByRole('button', {name: 'Нэмэх'}).click();
        seen.first = await textOf(p.locator('main'));
        await p.getByRole('button', {name: 'Аргыг харах'}).click();
      } else {
        for (let i = 0; i < 12 && !(await slip.count()); i++) {
          await (choice ? p.locator(choice).first() : p.getByRole('button', {name: 'Зөв', exact: true})).click();
          await sleep(700);
        }
      }
      await slip.waitFor({timeout: 4000}).catch(() => {});
      seen[g] = await textOf(slip).catch(() => '');
      await slip.getByRole('button', {name: 'Цааш'}).click().catch(() => {});
      await p.getByRole('button', {name: 'Дуусгах'}).click();
      await sleep(1000);
      await p.locator('[data-again]').click();
      seen[`${g}2`] = await textOf(p.locator('[data-practice]'));
    }
    check(
      'flow: play: practice in every game: a slip says the right answer (24: a way), and comes again after',
      ['graph', 'ees', 'angle', 'tf'].every((g) => /Чиний хариу: .*Зөв нь: .*Цааш/.test(seen[g]) && /^1 \/ 1/.test(seen[`${g}2`])) && /Арга нь: .*24.*Цааш/.test(seen.g24) && /^1 \/ 1/.test(seen.g242) && /Эхлээд тоогоо сонго/.test(seen.first),
      JSON.stringify(seen).slice(0, 900),
    );
    check('flow: play: practice in every game: nothing written', !writes().length, JSON.stringify(writes()));

    // A game against the clock (4 seconds of it here): the place in the class, and no other game begun by a late tap.
    await p.route('**/src/lib/games.ts*', async (r) => {
      const res = await r.fetch();
      await r.fulfill({response: res, body: (await res.text()).replace(/seconds: 60,/, 'seconds: 4,')});
    });
    await p.goto(`${B}/games/sprint`);
    const go = p.locator('main button', {hasText: /^\s*Эхлэх$/});
    await go.click();
    await p.locator('[data-sum]').waitFor({timeout: 8000});
    await type(answer(await sum()));
    const done = p.getByRole('button', {name: 'Дахин тоглох'});
    await done.waitFor({timeout: 9000});
    await done.click();
    await sleep(600);
    const stays = (await done.count()) === 1 && !(await p.locator('[data-countdown]').count());
    const stood = await until(() => textOf(p.locator('[data-standing]')).catch(() => ''), (v) => !!v, 5000);
    const line = await textOf(p.locator('[data-tally]'));
    const kept = await owner('GET', `stats/${A}/games/sprint`);
    check('flow: play: a game over: how many right, the place in the class; a tap right as it ends starts no other', stays && /^Ангидаа 2-р байр\. Өмнөх нь Дорж, 410 оноо\.$/.test(stood) && /^\d+ зөв/.test(line) && kept?.best >= 1, JSON.stringify({stays, stood, line, kept}));
    await done.click();
    check('flow: play: and one a second later does', await p.locator('[data-countdown]').waitFor({timeout: 3000}).then(() => true, () => false));

    // «Өнцөг ол»: every picture is what it says: its angles measured, four answers, one right, and the rule ends in it.
    const wrong = await p.evaluate(async () => {
      const {KINDS, puzzleOf} = await import('/src/games/angles.ts');
      const {seeded, seedOf} = await import('/src/lib/rand.ts');
      const bad = [];
      KINDS.forEach((kinds, l) =>
        kinds.forEach((kind) => {
          for (let i = 0; i < 300; i++) {
            const q = puzzleOf(l + 1, kind, seeded(seedOf('check', kind, i, Date.now())));
            const at = q.fig.pts;
            for (const m of q.fig.marks) {
              const [u, w] = [m.a, m.b].map((n) => [at[n][0] - at[m.v][0], at[n][1] - at[m.v][1]]);
              const is = (Math.acos((u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w)) * 180) / Math.PI;
              const says = m.x ? q.answer : m.right ? 90 : m.deg;
              if (says !== undefined && Math.abs(is - says) > 0.01) bad.push(`${kind}: ${is} for ${says}`);
            }
            const ends = Number(/(\d+)$/.exec(q.why)?.[1]);
            if (new Set(q.choices).size !== 4 || q.choices.filter((c) => c === q.answer).length !== 1 || q.choices.some((c) => !Number.isInteger(c) || c < 5 || c >= 180) || ends !== q.answer) bad.push(`${kind}: ${q.choices} / ${q.answer} / ${q.why}`);
          }
        }),
      );
      return bad;
    });
    check('flow: play: «Өнцөг ол»: 5700 pictures measured: every angle is what is written, one of four answers right', !wrong.length, `${wrong.length}: ${wrong.slice(0, 4).join(' ## ')}`);
    check('flow: play: no page errors', !p.errs.length, p.errs.join(' | '));
    await sweep(p, '/games/angle', 'student dark /games/angle', {text200: true, taps: true});
    const boss = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
    pages.push(boss);
    await boss.goto(`${B}/games`);
    const lead = await until(() => textOf(boss.locator('[data-game-tile=sprint]')), (v) => /520/.test(v), 6000);
    check('flow: play: the teacher sees who leads', /Тэргүүлэгч: Болд \(520\)/.test(lead), lead);
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    await clearGames(o, was);
    await (stats === null ? owner('DELETE', `stats/${A}/games`) : owner('PUT', `stats/${A}/games`, stats));
  }
}

// What «Профайл» (/profile) shows for a student who has done a lot, made up: 4 tests tried (one perfect), a streak of 30, 12
// problems learned, 6 weeks of history, a finished topic answered right, a question asked, 7 weeks' test medals and 2 games'
// (11 of the 18 badges, 9 medals), a frame and a banner, and their name in the class list. seedProfile puts it in and gives back
// what was there (with the medals' keys, for what the phone has already seen celebrated); clearProfile puts that back.
async function seedProfile(o) {
  const [A, now] = [o.A.localId, Date.now()];
  const week = now - ((now - 144_000_000) % (7 * DAY));
  const last = Number(gameRound()) - 14 * DAY;
  const was = {};
  for (const x of [`stats/${A}`, `history/${A}`, `medals/${A}`, `gameMedals/${A}`, `topicProgress/${A}/CHK`, `users/${A}`, `people/${A}`, `pub/${A}`, `results/${A}`, 'classRoster/CA', ...Object.keys(RESULT_KEYS).map((t) => `keys/${t}`)])
    was[x] = await owner('GET', x);
  await seedResults(o);
  const medals = {};
  const history = {};
  [1, 2, 3, 1, 2, 3, 1].forEach((place, i) => {
    const w = week - (i + 1) * 7 * DAY;
    const round = Math.floor((w - 1_793_376_000_000) / (7 * DAY)) + 1;
    medals[`${w}_1A`] = {place, test: '1A', score: 30 - 2 * place, total: 30, ...(round > 0 ? {round} : {})};
    if (i < 6) history[w] = {'1A': {score: 14 + 2 * (5 - i), total: 30, n: 1}};
  });
  const games = {[`${last}_sprint`]: {game: 'sprint', place: 1, score: 410}, [`${last - 14 * DAY}_g24`]: {game: 'g24', place: 2, score: 120}};
  await owner('PATCH', `stats/${A}`, {best: 30, learned: 12, streak: 3});
  await owner('PUT', `history/${A}`, history);
  await owner('PUT', `medals/${A}`, medals);
  await owner('PUT', `gameMedals/${A}`, games);
  await owner('PUT', `topicProgress/${A}/CHK`, {c1: {a: 'B', at: now - 3 * DAY}, c2: {a: '25', at: now - 3 * DAY}, c3: {a: 'A', at: now - 3 * DAY}});
  await owner('PATCH', `users/${A}`, {frame: 'sky', banner: 'sea'});
  await owner('PATCH', 'classRoster/CA', {[A]: 'Нэг Сурагч'});
  return {was, seen: [...Object.keys(medals), ...Object.keys(games)]};
}
async function clearProfile(o, was) {
  for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
}

// «Миний дүн» (/results) with those 7 attempts, on a phone: short, the list first (the page's main action: a row opens
// that attempt), six rows and «Бүгдийг харах (7)», the per-test numbers and the topics in closed folds, no tap under 44px, the
// headings in order, nothing shown from keys not yet read (a pulse, never «—» or «…», and no «Юуг давтах вэ» from some of the
// keys), no sideways scroll, in both looks; and no heavy part (a problem's text, the PDF reader, the English page, the
// buddy numbers) loaded for it.
async function resultsFlow(b, o) {
  const A = o.A.localId;
  const phone = devices['Pixel 7'];
  const mainOf = (pg) => textOf(pg.locator('main'));
  const rowsOf = (pg) => pg.locator('main a[href^="/review/"]');
  const height = (pg) => pg.evaluate(() => document.documentElement.scrollHeight);
  const heads = (pg) => pg.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')].map((h) => ({level: +h.tagName[1], text: h.innerText.replace(/\s+/g, ' ').trim()})));
  const open = async (pg) => {
    await pg.goto(`${B}/results`);
    await rowsOf(pg).first().waitFor({timeout: 15000});
    await sleep(2500);
  };
  // The page's folds, by their summary's words.
  const fold = (pg, name) => pg.locator('main details', {has: pg.locator('summary', {hasText: name})});
  const axeBad = async (pg) => {
    await pg.addScriptTag({content: AXE}).catch(() => {});
    const ax = await pg.evaluate(async () => {
      const r = await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']});
      return r.violations.map((v) => ({id: v.id, impact: v.impact, where: v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}));
    });
    return ax.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}(${v.impact}) ${v.where}`);
  };
  // The page wider than the screen (0: fits), at 320px and at 390px with 200% text; the size is put back.
  const sideways = async (pg) => {
    const vp = pg.viewportSize();
    const wide = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(400);
    const w320 = await wide();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(500);
    const w200 = await wide();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  await clearResults(o);
  let dark;
  let light;
  let late;
  let one;
  try {
    // No attempt yet: it says so, and «Тест өгөх» is a 44px button to the home page.
    dark = await login(b, 'chk1', phone, 'dark');
    await dark.goto(`${B}/results`);
    const start = dark.locator('main a[href="/"]', {hasText: 'Тест өгөх'});
    await start.waitFor({timeout: 10000}).catch(() => {});
    const startBox = await start.boundingBox({timeout: 3000}).catch(() => null);
    const none = await mainOf(dark);
    note(`results: no attempt: page ${await height(dark)}px`);
    check('flow: results: with no attempt the page says so, and «Тест өгөх» is a 44px button to the home page', !!startBox && startBox.height >= 44 && /Энэ долоо хоногт тест өгөөгүй байна\./.test(none), `${JSON.stringify(startBox)} ${none.slice(0, 200)}`);
    // No attempt this week, but weeks before: how they went is there to show at home (none before: nothing of it).
    const pastBefore = await owner('GET', `history/${o.A.localId}`);
    const thisWeek = Date.now() - ((Date.now() - 144_000_000) % (7 * DAY));
    await owner('PUT', `history/${o.A.localId}`, null);
    await dark.reload();
    await start.waitFor({timeout: 10000}).catch(() => {});
    await sleep(1200);
    const noPast = await dark.locator('[data-past-weeks]').count();
    await owner('PUT', `history/${o.A.localId}`, {[thisWeek - 7 * DAY]: {'1A': {score: 24, total: 30, n: 1}}, [thisWeek - 14 * DAY]: {'1A': {score: 15, total: 30, n: 1}}});
    const past = await until(() => mainOf(dark), (v) => /Ахиц/.test(v), 8000);
    const pastSide = await sideways(dark);
    const pastSmall = await smallTaps(dark, 'main');
    await owner('PUT', `history/${o.A.localId}`, pastBefore);
    check('flow: results: no attempt this week: the weeks before are shown, and nothing when there are none', !noPast && /80%/.test(past) && /▲ 30%/.test(past) && pastSide.w320 < 1 && pastSide.w200 < 1 && !pastSmall.length, JSON.stringify({noPast, past: past.slice(0, 300), pastSide, pastSmall}));
    await seedResults(o);
    // What the page asks for (requests on a load), for the guard below.
    const asked = [];
    dark.on('request', (r) => asked.push(r.url()));
    await open(dark);
    note(`results: 7 attempts, 412px dark: page ${await height(dark)}px, main ${await dark.locator('main').evaluate((e) => Math.round(e.getBoundingClientRect().height))}px`);
    // Short: the page's height is bounded.
    const page = await height(dark);
    check('flow: results: the page is 1400px or less at 412px (7 attempts, dark)', page <= 1400, `${page}px`);
    // The list first: the first attempt is near the top (the header and the heading above it only).
    const top = await rowsOf(dark).first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
    check('flow: results: the first attempt is within 400px of the top of the page (412px)', top <= 400, `${top}px`);
    // Six rows, «Бүгдийг харах (7)», one tap and all seven.
    const six = await rowsOf(dark).count();
    const more = dark.locator('[data-results-more]');
    const moreBox = await more.boundingBox({timeout: 3000}).catch(() => null);
    const moreText = await textOf(more);
    check('flow: results: six attempts show first, then «Бүгдийг харах (7)», a 44px button', six === 6 && /^Бүгдийг харах \(7\)$/.test(moreText) && !!moreBox && moreBox.height >= 44, JSON.stringify({six, moreText, moreBox}));
    const hadMore = (await more.count()) === 1;
    await more.click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const seven = await rowsOf(dark).count();
    check('flow: results: one tap on «Бүгдийг харах (7)» shows all seven, and the button goes', hadMore && seven === 7 && (await more.count()) === 0, `${hadMore}; ${seven} rows, ${await more.count()} buttons`);
    // The button went: keyboard focus is on the first row it added (the 7th), not lost.
    const focusAt = await dark.evaluate(() => [...document.querySelectorAll('main a[href^="/review/"]')].indexOf(document.activeElement));
    check('flow: results: after «Бүгдийг харах (7)» keyboard focus is on the 7th row', hadMore && focusAt === 6, `focus on row ${focusAt} (6 is the 7th; -1: none)`);
    await dark.reload();
    await rowsOf(dark).first().waitFor({timeout: 15000});
    await sleep(2000);
    // The folds: shut, each with a chevron; the first holds the tests with their best and the times taken, the second the topics.
    const info = (name) => fold(dark, name).evaluateAll((els) => els.map((d) => ({open: d.open, chevron: !!d.querySelector('summary svg'), summary: d.querySelector('summary').getBoundingClientRect().height})));
    const f1 = await info('Тест тус бүрээр');
    const f2 = await info('Сэдвээр');
    check('flow: results: «Тест тус бүрээр» and «Сэдвээр» are shut at first, each with a chevron and a 44px summary', f1.length === 1 && f2.length === 1 && [...f1, ...f2].every((x) => !x.open && x.chevron && x.summary >= 43.5), JSON.stringify({f1, f2}));
    await fold(dark, 'Тест тус бүрээр').locator('summary').click({timeout: 3000}).catch(() => {});
    await sleep(200);
    const tests = await textOf(fold(dark, 'Тест тус бүрээр'));
    await fold(dark, 'Сэдвээр').locator('summary').click({timeout: 3000}).catch(() => {});
    await sleep(200);
    const topics = await textOf(fold(dark, 'Сэдвээр'));
    check('flow: results: «Тест тус бүрээр» opened shows «Тест 1.А», its best (100%, «шилдэг») and «3 удаа»; «Сэдвээр» opened shows the topics and «зөв»', /Тест 1\.А/.test(tests) && /100%/.test(tests) && /шилдэг/.test(tests) && /3 удаа/.test(tests) && /2 удаа/.test(tests) && /Тоо, илэрхийлэл/.test(topics) && /\d+\/\d+ зөв/.test(topics), `${tests.slice(0, 200)} ## ${topics.slice(0, 200)}`);
    // No tap under 44px in the page's own part, the folds shut and then open (all seven rows, too).
    await dark.reload();
    await rowsOf(dark).first().waitFor({timeout: 15000});
    await sleep(2000);
    const shut = await smallTaps(dark, 'main');
    check('flow: results: no tap under 44px in the page (the folds shut)', !shut.length, shut.slice(0, 8).join(', '));
    await dark.locator('[data-results-more]').click({timeout: 3000}).catch(() => {});
    for (const name of ['Тест тус бүрээр', 'Сэдвээр']) await fold(dark, name).locator('summary').click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const opened = await smallTaps(dark, 'main');
    check('flow: results: no tap under 44px in the page (the folds open, all seven rows)', !opened.length, opened.slice(0, 8).join(', '));
    // A tablet (768px) too: the notebook link there is one line, not two.
    const wideView = dark.viewportSize();
    await dark.setViewportSize({width: 768, height: 1024});
    await sleep(400);
    const tablet = await smallTaps(dark, 'main');
    await dark.setViewportSize(wideView);
    await sleep(300);
    check('flow: results: no tap under 44px at 768px either (the folds open, all seven rows)', !tablet.length, tablet.slice(0, 8).join(', '));
    const darkSide = await sideways(dark);
    check('flow: results: everything open doesn\'t scroll sideways at 320px or at 200% text (dark)', darkSide.w320 <= 1 && darkSide.w200 <= 1, JSON.stringify(darkSide));
    // The headings: one h1, h2s under it, in the order of the page, none skipped.
    await open(dark);
    const hs = await heads(dark);
    const seen = hs.map((h) => `h${h.level} ${h.text}`).join(' | ');
    check('flow: results: one h1 «Миний дүн», then h2 «Оролдлогууд» and «Юуг давтах вэ», no heading level skipped', seen === 'h1 Миний дүн | h2 Оролдлогууд | h2 Юуг давтах вэ', seen);
    // The guard (passes before the change too): the page loads nothing heavy.
    check('flow: results: the page loads no problem text, PDF reader, English page or buddy numbers', !asked.some((u) => /MathText|pdf|English|buddyStats/.test(u)), asked.filter((u) => /MathText|pdf|English|buddyStats/.test(u)).join(' '));
    check('flow: results: no page errors (dark)', !dark.errs.length, dark.errs.join(' | '));
    await sweep(dark, '/results', 'student dark /results (7 attempts)', {text200: true});
    await dark.context().close();
    dark = null;
    // The keys 6s late (the results come at once): the rows show with a pulse for each score, never «—» or «…», and no
    // verdict yet; then the scores and the card. A card from some of the keys would give a false verdict.
    late = await login(b, 'chk1', phone, 'dark');
    const held = await holdBack(late, 'keys');
    const t0 = Date.now();
    await late.goto(`${B}/results`);
    const early = await rowsOf(late)
      .first()
      .waitFor({timeout: 4000})
      .then(() => Date.now() - t0, () => null);
    const pulses = early === null ? [] : await rowsOf(late).evaluateAll((els) => els.map((e) => e.querySelectorAll('.animate-pulse').length));
    const soon = early === null ? '' : await mainOf(late);
    const ahead = early !== null && held.size > 0 && pulses.length > 0 && pulses.every((n) => n === 1) && !/[—…]/.test(soon) && !/Юуг давтах вэ/.test(soon);
    const full = await until(() => mainOf(late), (v) => /Юуг давтах вэ/.test(v), 12000);
    const scored = await rowsOf(late).evaluateAll((els) => els.map((e) => ({pulse: e.querySelectorAll('.animate-pulse').length, score: /\d+\/30/.test(e.innerText)})));
    check('flow: results: keys late: the rows come first with a pulse for each score (no «—», no «…», no «Юуг давтах вэ»), then the scores and the card', ahead && /Юуг давтах вэ/.test(full) && scored.length > 0 && scored.every((x) => !x.pulse && x.score) && !/[—…]/.test(full), `${early}ms; asked ${held.size}; pulses ${JSON.stringify(pulses)}; before: ${soon.slice(0, 300)}; after: ${JSON.stringify(scored)} ${full.slice(0, 300)}`);
    check('flow: results: keys late: no page errors', !late.errs.length, late.errs.join(' | '));
    await late.context().close();
    late = null;
    // One key late (3A's, behind the 4th row), the other three there at once: the other rows show their scores, 3A's row a pulse,
    // and no «Юуг давтах вэ» (a verdict from three of the four keys would be a false one) until the last key comes.
    one = await login(b, 'chk1', phone, 'dark');
    const heldOne = await holdBack(one, 'keys/3A');
    const t1 = Date.now();
    await one.goto(`${B}/results`);
    const rowState = () => rowsOf(one).evaluateAll((els) => els.map((e) => ({title: e.innerText.split('\n')[0].trim(), pulse: e.querySelectorAll('.animate-pulse').length, score: /\d+\/30/.test(e.innerText)})));
    const settled = (v) => v.length === 6 && v.every((x) => (x.title.startsWith('Тест 3.А') ? x.pulse === 1 && !x.score : !x.pulse && x.score));
    const some = await until(rowState, settled, 4000);
    await sleep(800);
    const wait = await mainOf(one);
    const stillSome = await rowState();
    const stillHeld = Date.now() - t1 < 5500;
    const rest = await until(() => mainOf(one), (v) => /Юуг давтах вэ/.test(v), 12000);
    const all3 = await rowState();
    check(
      'flow: results: one key late: the other rows show scores, the late one a pulse, no «Юуг давтах вэ» until it comes, then the card',
      heldOne.size > 0 && stillHeld && settled(some) && settled(stillSome) && !/Юуг давтах вэ/.test(wait) && !/[—…]/.test(wait) && /Юуг давтах вэ/.test(rest) && all3.length === 6 && all3.every((x) => !x.pulse && x.score),
      `asked ${heldOne.size}; held ${stillHeld}; rows ${JSON.stringify(some)}; then ${JSON.stringify(stillSome)}; text ${wait.slice(0, 300)}; after ${JSON.stringify(all3)} ${rest.slice(0, 120)}`,
    );
    check('flow: results: one key late: no page errors', !one.errs.length, one.errs.join(' | '));
    await one.context().close();
    one = null;
    // The light look: the folds open and readable, no tap under 44px, no sideways scroll, axe.
    light = await login(b, 'chk1', phone, 'light');
    await open(light);
    await light.locator('[data-results-more]').click({timeout: 3000}).catch(() => {});
    for (const name of ['Тест тус бүрээр', 'Сэдвээр']) await fold(light, name).locator('summary').click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const lightText = await mainOf(light);
    const lightSmall = await smallTaps(light, 'main');
    const lightAxe = await axeBad(light);
    const lightSide = await sideways(light);
    check('flow: results: the light look: seven rows and both folds open, no tap under 44px, no axe problem, no sideways scroll at 320px or at 200% text', (lightText.match(/\d+\/30/g) ?? []).length >= 7 && /100%/.test(lightText) && /\d+\/\d+ зөв/.test(lightText) && !lightSmall.length && !lightAxe.length && lightSide.w320 <= 1 && lightSide.w200 <= 1, JSON.stringify({rows: (lightText.match(/\d+\/30/g) ?? []).length, lightSmall, lightAxe, lightSide}));
    await sweep(light, '/results', 'student light /results (7 attempts)', {text200: true});
    check('flow: results: no page errors (light)', !light.errs.length, light.errs.join(' | '));
  } finally {
    for (const pg of [dark, late, one, light]) await pg?.context().close();
    await clearResults(o);
  }
}

// What the page asks and writes on a load, for the guards: every request, and what goes up the database's websocket (a
// listen is `q`, a write `p`, `m` or `o`). The page opens with it from the saved session, so nothing before it is missed.
async function watchSocket(page, sent) {
  await page.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((msg) => {
      try {
        const j = JSON.parse(msg);
        if (['q', 'p', 'm', 'o'].includes(j.d?.a)) sent.push({a: j.d.a, p: String(j.d.b?.p), ...(j.d.b?.q ? {some: j.d.b.q} : {}), keys: Object.keys(j.d.b?.d ?? {}).join(',')});
      } catch {
        // not JSON: passed on as it is
      }
      server.send(msg);
    });
    server.onMessage((msg) => ws.send(msg));
  });
  await page.addInitScript(() => localStorage.removeItem('firebase:previous_websocket_failure'));
}

// «Тоглоом» (/games) with that data, on a phone: short (the height at 412px, the daily card first, the first game not far down),
// the headings in order, the right numbers and names, no tap under 44px (the page, the fold of last results open, a tablet, the
// invite sheet), no sideways scroll (320px, 200% text; the sheet too), a long classmate name wrapping and never cut with «…»,
// both looks; nothing wrong shown while the boards, the class list or the settings are on the way (a pulse, and the heading from
// the saved session, even with the database 5s late), no games flashed at a student when they are off; and no heavy part loaded
// and nothing written by opening it.
async function gamesFlow(b, o) {
  const phone = devices['Pixel 7'];
  const day = gameDay();
  const todayTitle = {sprint: 'Хурдан тооцоо', g24: '24 тоглоом', graph: 'График таах', tf: 'Зөв үү, буруу юу?', ees: 'ЭЕШ сорил', angle: 'Өнцөг ол'}[dayGame(day)];
  const mainOf = (pg) => textOf(pg.locator('main'));
  const height = (pg) => pg.evaluate(() => document.documentElement.scrollHeight);
  const topOf = (pg, sel) => pg.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)).catch(() => -1);
  const heads = (pg) => pg.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')].map((h) => ({level: +h.tagName[1], text: h.innerText.replace(/\s+/g, ' ').trim()})));
  // Everything that has come once the boards, the duels and the class list are all in.
  const arrived = (v) => /Миний оноо: 420/.test(v) && /2 ялалт/.test(v) && /Ангидаа 2-р байр/.test(v) && /Дорж урилаа/.test(v) && /Сарнай/.test(v);
  const open = async (pg) => {
    await pg.goto(`${B}/games`);
    await until(() => mainOf(pg), arrived, 15000);
    await sleep(1200);
  };
  // What sticks out of the page or is cut short, in the page's own part and in the sheet when it is open: the page wider than the
  // screen, a box that scrolls sideways, a line cut with «…».
  const fits = (pg) =>
    pg.evaluate(() => {
      const roots = [document.querySelector('main'), document.querySelector('[role=dialog]')].filter(Boolean);
      const cut = [];
      const wide = [];
      for (const root of roots)
        for (const e of root.querySelectorAll('*')) {
          if (getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) cut.push((e.innerText || '').slice(0, 30));
          // (A `hit` button's reach, drawn past a small button, makes its row look wider: not counted. Nor a picture cut by its frame.)
          if (e.clientWidth > 2 && e.scrollWidth > e.clientWidth + 1 && !(e instanceof SVGElement) && !e.closest('[aria-hidden=true]') && !e.matches('.hit') && ![...e.children].some((c) => c.matches('.hit'))) wide.push(`${e.tagName.toLowerCase()} «${(e.innerText || '').slice(0, 20)}»`);
        }
      return {page: document.documentElement.scrollWidth - document.documentElement.clientWidth, cut, wide: wide.slice(0, 4)};
    });
  // `fits` at 320px and at 390px with 200% text; the size is put back.
  const sideways = async (pg) => {
    const vp = pg.viewportSize();
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const w320 = await fits(pg);
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const w200 = await fits(pg);
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  const loose = (x) => x.page > 1 || x.cut.length > 0 || x.wide.length > 0;
  const axeBad = async (pg) => {
    await pg.addScriptTag({content: AXE}).catch(() => {});
    const ax = await pg.evaluate(async () => {
      const r = await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']});
      return r.violations.map((v) => ({id: v.id, impact: v.impact, where: v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}));
    });
    return ax.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}(${v.impact}) ${v.where}`);
  };
  // The invite sheet's «Invite» button: how it looks and what it says about itself.
  const sendState = (pg) =>
    pg.locator('[data-duel-send]').evaluate((e) => {
      const c = getComputedStyle(e);
      return {disabled: e.hasAttribute('disabled'), aria: e.getAttribute('aria-disabled'), opacity: c.opacity, bg: c.backgroundColor, filled: e.classList.contains('btn-main'), height: e.getBoundingClientRect().height};
    });
  // An element's text colour against what is behind it (its own tint over the panel under it), as a WCAG ratio. axe leaves a
  // button with aria-disabled out of its contrast rule, so the quiet button is measured here.
  const contrastOf = async (pg, sel) => {
    if (!(await pg.locator(sel).count())) return 0;
    return pg.locator(sel).first().evaluate((el) => {
      const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
      const px = () => [...cv.getImageData(0, 0, 1, 1).data];
      const paint = (c) => {
        cv.fillStyle = c;
        cv.fillRect(0, 0, 1, 1);
      };
      paint('#fff');
      const chain = [];
      for (let e = el; e; e = e.parentElement) chain.unshift(getComputedStyle(e).backgroundColor);
      chain.forEach(paint);
      const bg = px();
      paint(getComputedStyle(el).color);
      const fg = px();
      const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    });
  };
  const was = await seedGames(o);
  const pages = [];
  const login2 = async (look) => {
    // (With «Чарга» out: it is since «Winter Pass» began.)
    const pg = await login(b, 'chk1', phone, look, {'batnab.ayan.from': new Date(Date.now() + 8 * 3600e3 - DAY).toISOString().slice(0, 10)});
    pages.push(pg);
    return pg;
  };
  try {
    const dark = await login2('dark');
    const asked = [];
    const sent = [];
    dark.on('request', (r) => asked.push(r.url()));
    await watchSocket(dark, sent);
    await open(dark);
    // Short: the page's height at 412px is bounded, the daily card comes first, then the duels, and the first game is near the top.
    const page = await height(dark);
    const [dailyTop, duelsTop, tileTop] = [await topOf(dark, '[data-daily-card]'), await topOf(dark, '[data-duels]'), await topOf(dark, '[data-sled-card]')];
    note(`games: 412px dark, 1 invitation, 2 going, 5 over, 3 games played: page ${page}px; daily card at ${dailyTop}px, duels at ${duelsTop}px, first game at ${tileTop}px`);
    check('flow: games: the page is 1540px or less at 412px (the made-up duels and boards, dark)', page <= 1540, `${page}px`);
    check('flow: games: the daily card comes first (within 160px of the top), then the duels, and the first game («Чарга») is within 650px (412px)', dailyTop > 0 && dailyTop <= 160 && dailyTop < duelsTop && duelsTop < tileTop && tileTop <= 650, `daily ${dailyTop}, duels ${duelsTop}, first game ${tileTop}`);
    // The numbers and names that came: the daily try and its place, the streak, the tally, the invitation, each game's best, its
    // leader in the class and the class that leads; the games nobody played; the medals line with the time left.
    const card = await textOf(dark.locator('[data-daily-card]'));
    const streak = await textOf(dark.locator('[data-streak]'));
    const tallyText = await textOf(dark.locator('[data-duel-tally]'));
    const g = {};
    for (const id of GAME_IDS) g[id] = await textOf(dark.locator(`[data-game-tile=${id}]`));
    const medals = await textOf(dark.locator('[data-medal-info]'));
    check(
      'flow: games: the daily card says today\'s game, «Миний оноо: 420», 2nd place, 6 days in a row; the tally is 2 wins, 1 loss, 1 draw; an invitation from Дорж',
      card.includes(todayTitle) && /Миний оноо: 420 · 2-р байр/.test(card) && /^6\b/.test(streak) && /2 ялалт · 1 ялагдал · 1 тэнцээ/.test(tallyText) && /Дорж урилаа/.test(await textOf(dark.locator('[data-duel-invite=chkd1]'))),
      `${card} ## ${streak} ## ${tallyText}`,
    );
    check(
      'flow: games: each game shows the student\'s best, their place in the class and who leads it (nothing when no one played)',
      /Миний оноо: 340 · Ангидаа 2-р байр · Тэргүүлэгч: Дорж \(410\)/.test(g.sprint) &&
        /Миний оноо: 90 · Ангидаа 2-р байр · Тэргүүлэгч: Дорж \(120\)/.test(g.g24) &&
        /Тэргүүлэгч: Сарнай \(60\)/.test(g.graph) && !/Миний оноо|Энэ 14 хоногт:/.test(g.graph) &&
        !!g.tf && !!g.ees && !/алга|Тэргүүлэгч|Миний оноо|байр/.test(g.tf + g.ees) && /үлдлээ/.test(medals) && /\d/.test(medals),
      JSON.stringify({...g, medals}),
    );
    // The duels: the two going (one with the long name) show, the last results are in a shut fold with a chevron.
    const goingRows = await dark.locator('[data-duels] [data-duel-row]:visible').count();
    const fold = dark.locator('[data-duel-last]');
    const foldInfo = await fold.evaluate((d) => ({open: d.open, chevron: !!d.querySelector('summary svg'), summary: d.querySelector('summary').getBoundingClientRect().height, text: d.querySelector('summary').innerText.trim()})).catch(() => null);
    check('flow: games: two duels under way show, the last results are in a shut fold «Сүүлийн дүн (5)» with a chevron and a 44px summary', goingRows === 2 && !!foldInfo && !foldInfo.open && foldInfo.chevron && foldInfo.summary >= 43.5 && foldInfo.text === 'Сүүлийн дүн (5)', JSON.stringify({goingRows, foldInfo}));
    // The headings: one h1, h2s under it, none skipped.
    const hs = await heads(dark);
    const seen = hs.map((h) => `h${h.level} ${h.text}`).join(' | ');
    check('flow: games: one h1 «Тоглоом», then h2 «Duel» and «Тоглоомууд», no heading level skipped', seen === 'h1 Тоглоом | h2 Duel | h2 Тоглоомууд', seen);
    // No tap under 44px in the page's own part: the fold shut, then open (all five results), and at 768px.
    const shut = await smallTaps(dark, 'main');
    check('flow: games: no tap under 44px in the page (the fold shut)', !shut.length, shut.slice(0, 8).join(', '));
    await fold.locator('summary').click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const lastRows = await fold.locator('[data-duel-row]').count();
    const opened = await smallTaps(dark, 'main');
    check('flow: games: no tap under 44px in the page (the fold open, five results)', lastRows === 5 && !opened.length, `${lastRows} rows; ${opened.slice(0, 8).join(', ')}`);
    const view = dark.viewportSize();
    await dark.setViewportSize({width: 768, height: 1024});
    await sleep(400);
    const tablet = await smallTaps(dark, 'main');
    await dark.setViewportSize(view);
    await sleep(300);
    check('flow: games: no tap under 44px at 768px either', !tablet.length, tablet.slice(0, 8).join(', '));
    // No sideways scroll and nothing cut with «…» at 412px, 320px and 200% text (the fold open, the long name in a row).
    const here = await fits(dark);
    const side = await sideways(dark);
    check('flow: games: the long classmate name wraps: nothing is cut with «…» and nothing sticks out at 412px, 320px or 200% text', !loose(here) && !loose(side.w320) && !loose(side.w200), JSON.stringify({here, side}));
    // The invite sheet: 44px choices, the search field and the classmates' rows (the long name wraps there too), no sideways scroll.
    await dark.locator('[data-duel-new]').click();
    await dark.locator('[role=dialog]').waitFor({timeout: 5000});
    await sleep(800);
    const sheetSmall = await smallTaps(dark, '[role=dialog]');
    const search = await dark.locator('[role=dialog] input[aria-label="Нэрээр хайх"]').boundingBox({timeout: 3000}).catch(() => null);
    const whoText = await textOf(dark.locator('[data-duel-who=chkg5]'));
    check('flow: games: no tap under 44px in the invite sheet (the games, the search field, the classmates)', !sheetSmall.length && !!search && search.height >= 43.5 && whoText.includes(LONG_NAME), `${sheetSmall.slice(0, 8).join(', ')}; search ${JSON.stringify(search)}; ${whoText}`);
    const sheetSide = await sideways(dark);
    check('flow: games: the invite sheet doesn\'t scroll sideways or cut a name with «…» at 320px or 200% text', !loose(sheetSide.w320) && !loose(sheetSide.w200), JSON.stringify(sheetSide));
    // «Invite» with nobody chosen: quiet but not greyed out (no `disabled`, full opacity, 44px high, text 4.5:1 or more).
    const A = o.A.localId;
    const quiet = await sendState(dark);
    const quietInk = await contrastOf(dark, '[data-duel-send]');
    check('flow: games: invite sheet: with nobody chosen «Invite» isn\'t disabled (aria-disabled instead), isn\'t faded, is 44px high and reads at 4.5:1 (dark)', !quiet.disabled && quiet.aria === 'true' && quiet.opacity === '1' && quiet.height >= 43.5 && quietInk >= 4.5, JSON.stringify({quiet, quietInk}));
    // Pressed: the sheet stays, one line says what is missing, and nothing is written.
    const dbNow = async () => JSON.stringify([await owner('GET', 'duels'), await owner('GET', `duelsOf/${A}`), await owner('GET', `duelLast/${A}`)]);
    const dbBefore = await dbNow();
    await dark.locator('[data-duel-send]').click({force: true});
    const said = await until(() => textOf(dark.locator('[role=dialog] [role=status]')), (v) => v !== '', 4000);
    await sleep(800);
    const saidInk = await contrastOf(dark, '[role=dialog] [role=status]');
    check('flow: games: invite sheet: pressing «Invite» with nobody chosen keeps the sheet, says «Хэнийг урихаа сонгоорой.» (4.5:1) and writes no duel', (await dark.locator('[role=dialog]').count()) === 1 && said === 'Хэнийг урихаа сонгоорой.' && saidInk >= 4.5 && (await dbNow()) === dbBefore, `${said}; ${saidInk}; ${(await dbNow()) === dbBefore ? 'db same' : 'db changed'}`);
    const lineSide = await sideways(dark);
    const sheetAxe = await axeBad(dark);
    check('flow: games: invite sheet: with the line shown nothing scrolls sideways or is cut with «…» at 320px or 200% text, and axe finds no serious problem (dark)', !loose(lineSide.w320) && !loose(lineSide.w200) && !sheetAxe.length, JSON.stringify({lineSide, sheetAxe}));
    // The class list empty (only the student is in it): the line says there is no one to invite; then the class is back.
    const roster = await owner('GET', 'classRoster/CA');
    await owner('PUT', 'classRoster/CA', {[A]: 'Нэг Сурагч'});
    await dark.locator('[data-duel-who]').first().waitFor({state: 'detached', timeout: 5000}).catch(() => {});
    await dark.locator('[data-duel-send]').click({force: true});
    const none = await until(() => textOf(dark.locator('[role=dialog] [role=status]')), (v) => v === 'Урих хүн алга.', 4000);
    await owner('PUT', 'classRoster/CA', roster);
    await dark.locator('[data-duel-who=chkg1]').waitFor({timeout: 5000}).catch(() => {});
    check('flow: games: invite sheet: with no one else in the class the line says «Урих хүн алга.»', none === 'Урих хүн алга.', none);
    // Someone chosen: the line is gone, aria-disabled is gone, and the quiet button becomes the filled one (btn-main).
    await dark.locator('[data-duel-who=chkg1]').click();
    await sleep(300);
    const solid = await sendState(dark);
    const lines = await dark.locator('[role=dialog] [role=status]').count();
    check('flow: games: invite sheet: choosing a classmate takes the line and aria-disabled away and makes «Invite» filled', lines === 0 && solid.aria === null && !solid.disabled && solid.filled && !quiet.filled && solid.bg !== quiet.bg, JSON.stringify({lines, solid, quietBg: quiet.bg}));
    await dark.keyboard.press('Escape');
    await dark.locator('[role=dialog]').waitFor({state: 'detached', timeout: 5000}).catch(() => {});
    // The guards (they pass before the change too): nothing heavy is loaded for the page, and opening it writes nothing of its own.
    const heavy = asked.filter((u) => /MathText|pdf|English|buddyStats/.test(u));
    check('flow: games: the page loads no problem text, PDF reader, English page or buddy numbers', !heavy.length, heavy.join(' '));
    // (The season's points are counted and kept from any page.)
    const writes = sent.filter((x) => x.a !== 'q' && !/^\/?(usage\/|stats\/[^/]+\/ayan\/)/.test(x.p) && /game|duel|stats\//i.test(`${x.p} ${x.keys}`));
    check('flow: games: opening the page only reads: no write to the games, duels or stats', sent.some((x) => x.a === 'q' && /gameScores/.test(x.p)) && !writes.length, JSON.stringify(writes));
    check('flow: games: no page errors (dark)', !dark.errs.length, dark.errs.join(' | '));
    await sweep(dark, '/games', 'student dark /games (duels, boards)', {text200: true, taps: true});
    // The light look: the same numbers, no tap under 44px, no axe problem, nothing sideways or cut.
    const light = await login2('light');
    await open(light);
    await light.locator('[data-duel-last] summary').click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const lightSmall = await smallTaps(light, 'main');
    const lightSide = await sideways(light);
    const lightAxe = await axeBad(light);
    check('flow: games: the light look: the numbers, no tap under 44px, no axe problem, nothing sideways or cut at 320px or 200% text', arrived(await mainOf(light)) && !lightSmall.length && !lightAxe.length && !loose(lightSide.w320) && !loose(lightSide.w200), JSON.stringify({lightSmall, lightAxe, lightSide}));
    await sweep(light, '/games', 'student light /games (duels, boards)', {text200: true});
    // The invite sheet in the light look: the quiet «Invite» and the line it says when pressed read at 4.5:1 and have no axe problem.
    await light.locator('[data-duel-new]').click({timeout: 5000});
    await light.locator('[role=dialog]').waitFor({timeout: 5000});
    await sleep(800);
    const lightQuiet = await contrastOf(light, '[data-duel-send]');
    const lightQuietAxe = await axeBad(light);
    await light.locator('[data-duel-send]').click({force: true});
    await light.locator('[role=dialog] [role=status]').waitFor({timeout: 4000}).catch(() => {});
    const lightLine = await contrastOf(light, '[role=dialog] [role=status]').catch(() => 0);
    const lightLineAxe = await axeBad(light);
    note(`games: invite sheet, nobody chosen: «Invite» text contrast ${quietInk}:1 dark, ${lightQuiet}:1 light; its line ${saidInk}:1 dark, ${lightLine}:1 light`);
    check('flow: games: the light look: the invite sheet\'s quiet «Invite» and its line read at 4.5:1 and have no axe problem', lightQuiet >= 4.5 && lightLine >= 4.5 && !lightQuietAxe.length && !lightLineAxe.length, JSON.stringify({lightQuiet, lightLine, lightQuietAxe, lightLineAxe}));
    await light.keyboard.press('Escape');
    check('flow: games: no page errors (light)', !light.errs.length, light.errs.join(' | '));

    // The boards, the day's try, the streak, the duels and the class list 6s late (the settings come at once): the heading and the
    // frame show, every game and the daily card with a pulse in the place of what is not known, and never a sentence that would
    // be wrong («тоглосон хүн алга», «Бүх хүнд ижил бодлого», the tally's invitation, a stand-in name) or «…»; then the right text.
    const wrong = /тоглосон хүн алга|Бүх хүнд ижил бодлого|Өнөөдөр тоглосон|Ангийнхантайгаа ижил бодлогоор|Ангийн сурагч/;
    const late = await login2('dark');
    const held = await holdBack(late, /gameScores|gameDaily|gameTries|stats\/|classes|duelsOf|classRoster/);
    await late.addInitScript((src) => {
      new MutationObserver(() => {
        const t = document.querySelector('main')?.textContent ?? '';
        // Only while the answers are held (the hold is 6s from the request): the games nobody played say so once they come.
        if (performance.now() < 5000 && new RegExp(src).test(t)) window.__wrong = (window.__wrong ?? '') + (t.match(new RegExp(src))?.[0] ?? '') + ' | ';
      }).observe(document, {childList: true, subtree: true, characterData: true});
    }, wrong.source);
    const t0 = Date.now();
    await late.goto(`${B}/games`);
    const frame = await late.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t0, () => null);
    await sleep(1500);
    const early = frame === null ? '' : await mainOf(late);
    const pulses = frame === null ? 0 : await late.locator('main .animate-pulse').count();
    const tilesEarly = await late.locator('[data-game-tile]').count();
    check('flow: games: boards late: the heading shows at once, the games and the daily card with pulses, and no wrong sentence or «…» is ever shown', frame !== null && held.size > 0 && tilesEarly === 6 && pulses >= 6 && !wrong.test(early) && !/…/.test(early) && !(await late.evaluate(() => window.__wrong)), `${frame}ms; asked ${held.size}; ${tilesEarly} games; ${pulses} pulses; wrong: ${await late.evaluate(() => window.__wrong)}; ${early.slice(0, 300)}`);
    const there = await until(() => mainOf(late), arrived, 20000);
    await sleep(500);
    check('flow: games: boards late: then the right text comes (best, leader, class, place, streak, tally), and nothing wrong was shown on the way', arrived(there) && /340/.test(await textOf(late.locator('[data-game-tile=sprint]'))) && !(await late.evaluate(() => window.__wrong)), `${there.slice(0, 300)}; wrong: ${await late.evaluate(() => window.__wrong)}`);
    check('flow: games: boards late: no page errors', !late.errs.length, late.errs.join(' | '));
    // Only the class list late: the duels' rows are there with a pulse for each name, never «Ангийн сурагч» in its place.
    const names = await login2('dark');
    await holdBack(names, 'classRoster');
    await names.addInitScript(() => {
      new MutationObserver(() => {
        if (/Ангийн сурагч/.test(document.querySelector('main')?.textContent ?? '')) window.__stand = true;
      }).observe(document, {childList: true, subtree: true, characterData: true});
    });
    await names.goto(`${B}/games`);
    const invite = names.locator('[data-duel-invite=chkd1]');
    const shown = await invite.waitFor({timeout: 5000}).then(() => true, () => false);
    const inviteEarly = shown ? await textOf(invite) : '';
    const namePulses = shown ? await invite.locator('.animate-pulse').count() : 0;
    const standIn = await names.evaluate(() => window.__stand === true);
    // «Invite» pressed while the class list is still on its way: the line says so (and sends nothing).
    await names.locator('[data-duel-new]').click({timeout: 3000}).catch(() => {});
    await sleep(800);
    await names.locator('[data-duel-send]').click({force: true, timeout: 3000}).catch(() => {});
    const loading = await until(() => textOf(names.locator('[role=dialog] [role=status]')), (v) => v !== '', 3000);
    await names.keyboard.press('Escape');
    const named = await until(() => textOf(names.locator('[data-duel-invite=chkd1]')), (v) => /Дорж урилаа/.test(v), 15000);
    check('flow: games: class list late: «Invite» pressed with nobody chosen says «Ангийн жагсаалт ачаалж байна.»', loading === 'Ангийн жагсаалт ачаалж байна.', loading);
    check('flow: games: class list late: an invitation shows with a pulse for the name and one for the picture, never «Ангийн сурагч», then «Дорж урилаа»', shown && namePulses === 2 && !standIn && !/Ангийн сурагч|Дорж/.test(inviteEarly) && /Дорж урилаа/.test(named), `${shown}; pulses ${namePulses}; stand-in ${standIn}; ${inviteEarly} → ${named}`);

    // The database 5s late: the heading and the games show at once from what this device kept (they were open the last time).
    const slow = await login2('dark');
    await slow.routeWebSocket(/127\.0\.0\.1:9000/, async (ws) => {
      await sleep(5000);
      ws.connectToServer();
    });
    await slow.addInitScript(() => localStorage.removeItem('firebase:previous_websocket_failure'));
    const t1 = Date.now();
    await slow.goto(`${B}/games`);
    const slowFrame = await slow.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t1, () => null);
    const slowTiles = slowFrame === null ? -1 : await slow.locator('[data-game-tile]:visible').count();
    check('flow: games: a student opening /games again sees the heading and the games before the database answers', slowFrame !== null && slowTiles > 0, `${slowFrame}ms; ${slowTiles} games on screen`);

    // The games switched off: a student never sees the games and then the closed note (the settings come last, 3s late).
    await owner('PUT', 'settings/games', false);
    const off = await login2('dark');
    await holdBack(off, 'settings', 3000);
    await off.addInitScript(() => {
      new MutationObserver(() => {
        const t = document.querySelector('[data-game-tile]');
        if (t && t.getClientRects().length) window.__flash = true;
      }).observe(document, {childList: true, subtree: true, attributes: true});
    });
    await off.goto(`${B}/games`);
    const closed = await off.getByText('Тоглоом түр хаалттай').first().waitFor({timeout: 12000}).then(() => true, () => false);
    check('flow: games: with the games off a student never sees a game on the way to «Тоглоом түр хаалттай»', closed && !(await off.evaluate(() => window.__flash)) && (await off.locator('[data-game-tile]').count()) === 0, `closed ${closed}; flash ${await off.evaluate(() => window.__flash)}`);
    // Switched off since this device last saw them open: closed as soon as the database says so.
    await off.evaluate(() => localStorage.setItem('batnab.settings', JSON.stringify({games: true})));
    await off.goto(`${B}/games`);
    const before = await off.locator('[data-game-tile]:visible').first().waitFor({timeout: 2500}).then(() => true, () => false);
    const after = await off.getByText('Тоглоом түр хаалттай').first().waitFor({timeout: 12000}).then(() => true, () => false);
    check('flow: games: switched off since they were last seen here, they close as soon as the database says so', before && after && (await off.locator('[data-game-tile]').count()) === 0, `${before}; ${after}`);
  } finally {
    await owner('PUT', 'settings/games', true);
    for (const pg of pages) await pg.context().close().catch(() => {});
    await clearGames(o, was);
  }
}

// «Профайл» (/profile: the student's own profile as others see it) with that data and with none, on a phone: short (the height at
// 412px), drawn at once from the saved session (the heading, with the name that never changes after, and a pulse for the class
// chip and the achievements while they come: never a sentence about having none before they have, even with the database 5s late),
// «Showcase»'s 4 (none picked: gold first, the newest first), each opening its card, then «Бүх медаль, амжилт (N)» folded to one
// line (44px, a chevron) opening to every badge and the medals (the first 3 and then all); nothing earned: one line to the student,
// nothing to others; the table fold with its chevron, no tap under 44px (shut and open), the headings in order, no sideways scroll
// (320px, 200% text), both looks (the fold reads on every profile colour, in both), what others see of the same student; picked 4
// in their order, a key written by hand shows nothing, «Зорилго» and «Дуртай сэдэв» on both pages; and no heavy part loaded.
async function profileFlow(b, o) {
  const A = o.A.localId;
  const phone = devices['Pixel 7'];
  const mainOf = (pg) => textOf(pg.locator('main'));
  const height = (pg) => pg.evaluate(() => document.documentElement.scrollHeight);
  const heads = (pg) => pg.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')].map((h) => ({level: +h.tagName[1], text: h.innerText.replace(/\s+/g, ' ').trim()})));
  // Everything that has come once the badges, the medals and the page's lower part are in.
  const arrived = (v) => /Бүх медаль, амжилт \(20\)/.test(v) && /Бүх амжилт/.test(v) && /Ахиц/.test(v);
  const EMPTY = /Анхны тестээ өгвөл эхний амжилт нээгдэнэ/;
  const pinsOn = (pg) => pg.locator('[data-pin]').evaluateAll((els) => els.map((e) => e.dataset.pin));
  const open = async (pg, url = '/profile', pred = arrived) => {
    await pg.goto(`${B}${url}`);
    await until(() => mainOf(pg), pred, 20000);
    await sleep(1200);
  };
  // The card's «Бүх медаль, амжилт (N)»; the badges and medals under it.
  const toggleOf = (pg) => pg.locator('[data-all-medals]');
  const listed = (pg) => pg.locator('[data-badge-list] li').count();
  const medalsShown = (pg) => pg.locator('[data-medals] li[data-medal]').count();
  const expanded = (loc) => loc.getAttribute('aria-expanded', {timeout: 3000}).catch(() => null);
  const axeBad = async (pg) => {
    await pg.addScriptTag({content: AXE}).catch(() => {});
    const ax = await pg.evaluate(async () => {
      const r = await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']});
      return r.violations.map((v) => ({id: v.id, impact: v.impact, where: v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}));
    });
    return ax.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}(${v.impact}) ${v.where}`);
  };
  // The page wider than the screen (0: fits), at 320px and at 390px with 200% text; the size is put back.
  const sideways = async (pg) => {
    const vp = pg.viewportSize();
    const wide = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const w320 = await wide();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const w200 = await wide();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  // The 4 picked against the card's edge, at 320px and at 390px with 200% text (how far the furthest sticks out past the card's
  // right edge: 0 or less is inside); the size is put back.
  const pinsOut = async (pg) => {
    const vp = pg.viewportSize();
    const out = () =>
      pg.evaluate(() => {
        const pins = [...document.querySelectorAll('main [data-pin]')];
        const card = pins[0]?.closest('[data-profile-theme]');
        return card ? Math.round(Math.max(...pins.map((p) => p.getBoundingClientRect().right)) - card.getBoundingClientRect().right) : 999;
      });
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const at320 = await out();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const at200 = await out();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {at320, at200};
  };
  // The lowest contrast of an element's colour (the chevron is drawn in it too) against the card behind it. The card is a gradient
  // of the profile's colours (its first layer; the second is the edge): each is painted, then the tints between the card and the
  // element over it.
  const inkOn = (loc) =>
    loc.first().evaluate((el) => {
      const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
      const paint = (c) => {
        cv.fillStyle = c;
        cv.fillRect(0, 0, 1, 1);
      };
      const px = () => [...cv.getImageData(0, 0, 1, 1).data];
      const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const card = el.closest('[data-profile-theme]');
      const style = getComputedStyle(card);
      const stops = (style.backgroundImage.split('linear-gradient')[1] ?? '').match(/rgba?\([^)]*\)/g) ?? [style.backgroundColor];
      const chain = [];
      for (let e = el; e && e !== card; e = e.parentElement) chain.unshift(getComputedStyle(e).backgroundColor);
      const ratios = stops.map((s) => {
        paint('#fff');
        paint(s);
        chain.forEach(paint);
        const bg = px();
        paint(getComputedStyle(el).color);
        const [hi, lo] = [lum(px()), lum(bg)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
      });
      return {stops: stops.length, ratio: Math.round(Math.min(...ratios) * 100) / 100};
    }, undefined, {timeout: 3000});

  const pages = [];
  const login2 = async (look, local, user = 'chk1') => {
    const pg = await login(b, user, phone, look, local);
    pages.push(pg);
    return pg;
  };
  let kept = null;
  try {
    // The page with nothing made up on top of the basics: how tall it is.
    const plain = await login2('dark');
    await open(plain, '/profile', (v) => /Бүх амжилт/.test(v) && /Ахиц/.test(v));
    const plainHeight = await height(plain);
    // A student with nothing at all: one line to them, nothing to open; to others nothing at all.
    const none = await login2('dark', {}, 'chk2');
    await open(none, '/profile', (v) => /Бүх амжилт/.test(v) && EMPTY.test(v));
    const noneText = await mainOf(none);
    check('flow: profile: a student with nothing earned gets one line «Тест өгч…», no places, nothing to open', EMPTY.test(noneText) && (await pinsOn(none)).length === 0 && (await toggleOf(none).count()) === 0 && (await medalsShown(none)) === 0, noneText.slice(0, 300));
    const peek = await login2('dark');
    await peek.goto(`${B}/u/${o.C.localId}`);
    await peek.locator('main h1').waitFor();
    await sleep(2500);
    const peekText = await mainOf(peek);
    check('flow: profile: others see no achievements part at all for that student', /@chk2/.test(peekText) && !/Тест өгч|Бүх медаль|Амжилт|Медал/.test(peekText) && (await pinsOn(peek)).length === 0, peekText.slice(0, 300));

    // A student who has done a lot.
    const rich = await seedProfile(o);
    kept = rich.was;
    const seen = {'batnab.medalsSeen': JSON.stringify({[A]: rich.seen})};
    const dark = await login2('dark', seen);
    const asked = [];
    dark.on('request', (r) => asked.push(r.url()));
    await open(dark);
    const page = await height(dark);
    note(`profile: 412px dark, plain: page ${plainHeight}px; 9 medals, 11 of ${BEGUN ? 18 : 17} badges: page ${page}px`);
    check('flow: profile: the page is 1950px or less at 412px with 9 medals and 11 badges (dark)', page <= 1950, `${page}px`);
    check('flow: profile: the page with no badges or medals yet is no taller than 1900px at 412px (dark)', plainHeight <= 1900, `${plainHeight}px`);
    // The card: the 4 (none picked: the golds, the newest first), then one folded line; nothing listed until it is opened.
    const [golds, endOf] = await (async () => {
      const [medals, games] = await Promise.all([owner('GET', `medals/${A}`), owner('GET', `gameMedals/${A}`)]);
      const ends = new Map([
        ...Object.entries(medals).map(([k, m]) => [`m:${k}`, {place: m.place, end: Number(k.split('_')[0]) + 7 * DAY}]),
        ...Object.entries(games).map(([k, m]) => [`m:${k}`, {place: m.place, end: Number(k.split('_')[0]) + 14 * DAY}]),
      ]);
      return [[...ends].filter(([, m]) => m.place === 1).map(([k]) => k), (k) => ends.get(k)?.end];
    })();
    const auto = await pinsOn(dark);
    check(
      'flow: profile: none picked: «Showcase» is the 4 gold medals, the newest first',
      auto.length === 4 && [...auto].sort().join() === [...golds].sort().join() && auto.every((k, i) => i === 0 || endOf(auto[i - 1]) >= endOf(k)),
      `${auto.join()}; golds ${golds.join()}`,
    );
    await dark.locator('[data-pin] button').first().click();
    await sleep(500);
    const card1 = await textOf(dark.locator('[role=dialog] [data-medal-card]'));
    check('flow: profile: a tap on one of the 4 opens its card (the place and what it was for)', /1-р байр/.test(card1), card1);
    await dark.keyboard.press('Escape');
    await dark.locator('[role=dialog]').waitFor({state: 'detached', timeout: 4000}).catch(() => {});
    const toggle = toggleOf(dark);
    const foldBox = await toggle.boundingBox({timeout: 3000}).catch(() => null);
    const label = await textOf(toggle);
    check(
      'flow: profile: «Бүх медаль, амжилт (20)» is one line: a 44px button with a chevron, aria-expanded false, nothing listed under it',
      label === 'Бүх медаль, амжилт (20)' && (await expanded(toggle)) === 'false' && !!foldBox && foldBox.height >= 43.5 && (await toggle.locator('svg').count()) >= 2 && (await listed(dark)) === 0 && (await medalsShown(dark)) === 0,
      `${label}; ${await expanded(toggle)}; ${JSON.stringify(foldBox)}; ${await listed(dark)} listed`,
    );
    const shut = await smallTaps(dark, 'main');
    check('flow: profile: no tap under 44px in the page (all folded)', !shut.length, shut.slice(0, 8).join(', '));
    // Opened: the 11 badges and the first 3 medals, then all 9; the table fold with its chevron and 44px.
    await toggle.click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const opened = (await expanded(toggle)) === 'true' && (await listed(dark)) === 11;
    const more = dark.locator('[data-medal-more]');
    const first3 = await medalsShown(dark);
    const moreText = await textOf(more);
    check('flow: profile: opened, the first 3 of 9 medals show, then «Бүгдийг харах (9)»', first3 === 3 && moreText === 'Бүгдийг харах (9)' && (await expanded(more)) === 'false', `${first3} shown; ${moreText}`);
    // The headings: one h1, h2s and h3s under it, none skipped.
    const hs = await heads(dark);
    const levels = hs.map((h) => h.level);
    const seenHeads = hs.map((h) => `h${h.level} ${h.text}`).join(' | ');
    check(
      'flow: profile: one h1 (the name), then «Бүх медаль, амжилт», «Амжилтууд 11/18» (17 before «Чарга» is out), «Медалиуд 9», «Ахиц», «Бүх амжилт», no heading level skipped',
      levels[0] === 1 && levels.filter((l) => l === 1).length === 1 && levels.every((l, i) => i === 0 || l - levels[i - 1] <= 1) && hs[0].text === 'Нэг Сурагч' && ['h2 Бүх медаль, амжилт (20)', `h3 Амжилтууд 11/${BEGUN ? 18 : 17}`, 'h3 Медалиуд 9', 'h2 Ахиц', `h2 Бүх амжилт 11/${BEGUN ? 18 : 17}`].every((x) => seenHeads.includes(x)),
      seenHeads,
    );
    await more.click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const all9 = (await medalsShown(dark)) === 9 && (await textOf(more)) === 'Хураах' && (await expanded(more)) === 'true';
    const kinds = await dark.locator('[data-medal-kind]').count();
    const summary = dark.locator('main details > summary', {hasText: 'Хүснэгтээр харах'});
    const sumInfo = await summary.evaluate((s) => ({height: s.getBoundingClientRect().height, chevron: !!s.querySelector('svg'), marker: getComputedStyle(s).listStyleType})).catch(() => null);
    await summary.click({timeout: 3000}).catch(() => {});
    await sleep(300);
    check('flow: profile: «Бүх медаль, амжилт» opens to the 11 badges and «Бүгдийг харах» to all 9 medals (3 kinds)', opened && all9 && kinds === 3, `${opened}; ${all9}; ${kinds} kinds`);
    check('flow: profile: «Хүснэгтээр харах» is 44px with a chevron and no marker', !!sumInfo && sumInfo.height >= 43.5 && sumInfo.chevron && sumInfo.marker === 'none', JSON.stringify(sumInfo));
    const openTaps = await smallTaps(dark, 'main');
    check('flow: profile: no tap under 44px in the page (badges, all medals and the table open)', !openTaps.length, openTaps.slice(0, 8).join(', '));
    const side = await sideways(dark);
    check('flow: profile: no sideways scroll at 320px or 200% text (everything open, dark)', side.w320 <= 1 && side.w200 <= 1, JSON.stringify(side));
    const strip = await pinsOut(dark);
    check('flow: profile: the 4 picked stay inside the card at 320px and at 200% text', strip.at320 <= 0 && strip.at200 <= 0, JSON.stringify(strip));
    const darkAxe = await axeBad(dark);
    check('flow: profile: axe finds no serious problem (dark, everything open)', !darkAxe.length, darkAxe.join(' ## '));
    // The guards: nothing heavy is loaded for the page, and no page error. (Writes are not counted: the shell writes on any page, the
    // directory entry with the badges, the picture, the page count.)
    const heavy = asked.filter((u) => /MathText|pdf|English|buddyStats/.test(u));
    check('flow: profile: the page loads no problem text, PDF reader, English page or buddy numbers', !heavy.length, heavy.join(' '));
    check('flow: profile: no page errors (dark)', !dark.errs.length, dark.errs.join(' | '));

    // The profile's colours: the count and the chevron read on every one, in both looks (the page follows the profile live).
    const light = await login2('light', seen);
    await open(light);
    const lightHeight = await height(light);
    const lightFolded = (await expanded(toggleOf(light))) === 'false' && (await pinsOn(light)).length === 4;
    const lightShut = await smallTaps(light, 'main');
    const THEMES = ['night', 'ocean', 'forest', 'sunset', 'fire', 'candy', 'mint', 'galaxy', 'berry', 'mono', 'gold'];
    const poor = [];
    for (const [look, pg] of [['dark', dark], ['light', light]]) {
      if (look === 'dark') await toggleOf(pg).click({timeout: 3000}).catch(() => {}); // shut again
      for (const t of (await toggleOf(pg).count()) ? THEMES : []) {
        await owner('PUT', `users/${A}/theme`, t);
        await pg.locator(`[data-profile-theme=${t}]`).waitFor({timeout: 8000}).catch(() => {});
        const tick = await inkOn(toggleOf(pg).locator('svg').last()).catch(() => ({ratio: 0, stops: 0}));
        const title = await inkOn(toggleOf(pg).getByText(/^Бүх медаль, амжилт/)).catch(() => ({ratio: 0, stops: 0}));
        const name = await inkOn(pg.locator('[data-pin] button > span:last-child')).catch(() => ({ratio: 0, stops: 0}));
        if (tick.ratio < 3 || title.ratio < 4.5 || name.ratio < 4.5 || tick.stops < 2) poor.push(`${look} ${t}: chevron ${tick.ratio} title ${title.ratio} pin name ${name.ratio} (${tick.stops} colours)`);
      }
      await owner('DELETE', `users/${A}/theme`);
    }
    note(`profile: 412px light: page ${lightHeight}px`);
    check('flow: profile: the light look: the 4 and the folded line, no tap under 44px', lightFolded && !lightShut.length, `${lightFolded}; ${lightShut.slice(0, 8).join(', ')}`);
    if (!(await toggleOf(light).count())) poor.push('no fold button');
    check('flow: profile: «Бүх медаль, амжилт», its chevron and the 4\'s names read (4.5:1, chevron 3:1) on every profile colour, dark and light', !poor.length, poor.slice(0, 4).join(' ## '));
    await toggleOf(light).click({timeout: 3000}).catch(() => {});
    await sleep(300);
    await light.locator('[data-medal-more]').click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const lightOpenTaps = await smallTaps(light, 'main');
    const lightSide = await sideways(light);
    const lightAxe = await axeBad(light);
    check('flow: profile: the light look, everything open: no tap under 44px, no sideways scroll at 320px or 200% text, no axe problem', !lightOpenTaps.length && lightSide.w320 <= 1 && lightSide.w200 <= 1 && !lightAxe.length, JSON.stringify({lightOpenTaps, lightSide, lightAxe}));
    check('flow: profile: no page errors (light)', !light.errs.length, light.errs.join(' | '));

    // What others see of the same student: the same 4, the same line, then every badge and 6 medals first.
    await until(() => owner('GET', `people/${A}/badges`), (v) => typeof v === 'string' && v.split(',').length === 11, 15000);
    const other = await login2('dark', {}, 'chk2');
    await open(other, `/u/${A}`, (v) => /Бүх медаль, амжилт \(20\)/.test(v));
    const [otherName] = (await heads(other)).map((h) => h.text);
    const otherPins = await pinsOn(other);
    await toggleOf(other).click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const [otherListed, otherMedals] = [await listed(other), await medalsShown(other)];
    check(
      'flow: profile: another student sees the name, the same 4, and under «Бүх медаль, амжилт (20)» all 11 badges, 6 of 9 medals and «Бүгдийг харах (9)»',
      otherName === 'Нэгээ' && otherPins.join() === auto.join() && otherListed === 11 && otherMedals === 6 && (await textOf(other.locator('[data-medal-more]'))) === 'Бүгдийг харах (9)',
      `${otherName}; ${otherPins.join()}; ${otherListed} badges; ${otherMedals} medals`,
    );
    note(`profile: /u/<student> as a classmate sees it, all open: page ${await height(other)}px`);
    const otherStrip = await pinsOut(other);
    check('flow: profile: the 4 on what a classmate sees stay inside the card at 320px and at 200% text', otherStrip.at320 <= 0 && otherStrip.at200 <= 0, JSON.stringify(otherStrip));

    // Picked in the edit page: «Showcase» (a fifth is refused with a word, one moved left), «Зорилго», «Дуртай сэдэв».
    const edit = await login2('dark', seen);
    const sheet = () => edit.locator('[role=dialog]');
    const openEdit = async (sel) => {
      await edit.locator(sel).click();
      await sheet().waitFor();
      await sleep(600);
    };
    const save = async () => {
      await sheet().getByRole('button', {name: 'Хадгалах'}).click();
      await sheet().waitFor({state: 'detached', timeout: 8000}).catch(() => {});
      await sleep(500);
    };
    await edit.goto(`${B}/profile?edit=1`);
    await edit.locator('main h1').waitFor();
    await sleep(1500);
    const silver = (await owner('GET', `medals/${A}`)) ?? {};
    const second = `m:${Object.keys(silver).find((k) => silver[k].place === 2)}`;
    const picks = ['b:perfect', golds[0], 'b:streak30', second];
    await openEdit('[data-tile="Showcase"]');
    for (const k of picks) await sheet().locator(`[data-pick="${k}"]`).click();
    await sheet().locator('[data-pick="b:first"]').click();
    await sleep(300);
    const fifth = await textOf(sheet());
    const places = () => sheet().locator('[data-pin-slots] [data-place]').evaluateAll((els) => els.map((e) => e.dataset.place));
    check('flow: profile: «Showcase»: a fifth says «4 болсон. Эхлээд нэгийг нь ав.» and changes nothing', /4 болсон\. Эхлээд нэгийг нь ав\./.test(fifth) && (await places()).join() === picks.join(), `${(await places()).join()}`);
    // The third to the first place: two taps on «Зүүн».
    await sheet().locator(`[data-place="b:streak30"]`).click();
    await sheet().getByRole('button', {name: 'Зүүн'}).click();
    await sheet().getByRole('button', {name: 'Зүүн'}).click();
    const order = ['b:streak30', 'b:perfect', golds[0], second];
    check('flow: profile: «Showcase»: a place picked moves with «Зүүн»', (await places()).join() === order.join(), (await places()).join());
    await save();
    check('flow: profile: «Showcase» saved in that order, the focus back on its tile', (await owner('GET', `users/${A}/pins`)) === order.join() && (await edit.evaluate(() => document.activeElement?.dataset.tile)) === 'Showcase', await owner('GET', `users/${A}/pins`));
    await openEdit('[data-row="Зорилго"]');
    await sheet().getByRole('button', {name: '700+', exact: true}).click();
    await save();
    await openEdit('[data-row="Дуртай сэдэв"]');
    await sheet().getByRole('button', {name: 'Хавтгайн геометр', exact: true}).click();
    await save();
    const tags = await textOf(edit.locator('[data-profile-tags]'));
    check('flow: profile: «Зорилго 700+» and «Дуртай сэдэв» are saved and on the edit page\'s card and rows', /Зорилго 700\+/.test(tags) && /Хавтгайн геометр/.test(tags) && /700\+/.test(await textOf(edit.locator('[data-row="Зорилго"]'))) && /Хавтгайн геометр/.test(await textOf(edit.locator('[data-row="Дуртай сэдэв"]'))), tags);
    // As opened afresh (no «Буцаах» line), with a picture too.
    await owner('PUT', `users/${A}/photo`, 'letter:teal');
    await edit.reload();
    await edit.locator('main h1').waitFor();
    await sleep(1800);
    const tall = await height(edit);
    check('flow: profile: the edit page with everything chosen is 1270px or less at 412px', tall <= 1270, `${tall}px`);
    await until(() => owner('GET', `people/${A}`), (v) => v?.pins === order.join() && v.goal === '700' && v.fav === 'geo', 8000);
    await open(other, `/u/${A}`, (v) => /Зорилго 700\+/.test(v));
    check('flow: profile: a classmate sees the picked 4 in that order, «Зорилго 700+» and the topic', (await pinsOn(other)).join() === order.join() && /Зорилго 700\+/.test(await mainOf(other)) && /Хавтгайн геометр/.test(await mainOf(other)), `${(await pinsOn(other)).join()}`);
    await open(dark, '/profile', (v) => /Зорилго 700\+/.test(v));
    check('flow: profile: their own page shows the same 4, «Зорилго 700+» and the topic', (await pinsOn(dark)).join() === order.join() && /Хавтгайн геометр/.test(await mainOf(dark)), (await pinsOn(dark)).join());
    // Keys written by hand (a medal and a badge they don't have) show nothing.
    for (const p of ['users', 'people']) await owner('PUT', `${p}/${A}/pins`, 'm:999_1A,b:words1000,b:perfect');
    await until(() => pinsOn(other), (v) => v.join() === 'b:perfect', 8000);
    check('flow: profile: a key written by hand shows nothing: only the badge they have', (await pinsOn(other)).join() === 'b:perfect', (await pinsOn(other)).join());
    check('flow: profile: no page errors (picking, and as a classmate)', !edit.errs.length && !other.errs.length, [...edit.errs, ...other.errs].join(' | '));
    await edit.context().close();

    // The database 5s late: the card shows at once from the saved session (the name, the picture, «Миний тухай»), with a pulse
    // for the class chip, the badges and the medals, and never a sentence that would be wrong; the name never changes after.
    const wrong = /Одоогоор амжилт алга|Анхны тестээ өгвөл/;
    const late = await login2('dark', seen);
    const held = await holdBack(late, /./, 5000);
    await late.addInitScript((src) => {
      window.__names = [];
      window.__wrong = '';
      new MutationObserver(() => {
        const h = document.querySelector('main h1')?.textContent?.trim();
        if (h && !window.__names.includes(h)) window.__names.push(h);
        const m = (document.querySelector('main')?.textContent ?? '').match(new RegExp(src));
        if (m && !window.__wrong.includes(m[0])) window.__wrong += `${m[0]} | `;
      }).observe(document, {childList: true, subtree: true, characterData: true});
    }, wrong.source);
    const t0 = Date.now();
    await late.goto(`${B}/profile`);
    const frame = await late.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t0, () => null);
    await sleep(1500);
    const early = frame === null ? '' : await mainOf(late);
    const pulses = frame === null ? 0 : await late.locator('main .animate-pulse').count();
    check(
      'flow: profile: database 5s late: the card shows within 2s, its name «Нэг Сурагч», pulses for the class and the achievements, and no wrong sentence is shown',
      frame !== null && frame < 2000 && /Нэг Сурагч/.test(early) && /Шалгах бичвэр/.test(early) && !/11_1/.test(early) && pulses >= 2 && !wrong.test(early) && !(await late.evaluate(() => window.__wrong)),
      `${frame}ms; ${pulses} pulses; wrong: ${await late.evaluate(() => window.__wrong)}; ${early.slice(0, 300)}`,
    );
    const there = await until(() => mainOf(late), arrived, 25000);
    await sleep(500);
    const names = await late.evaluate(() => window.__names);
    check(
      'flow: profile: database 5s late: then the achievements and «11_1 анги» come, the name never changed, and nothing wrong was shown on the way',
      held.size > 0 && arrived(there) && /11_1 анги/.test(there) && names.length === 1 && names[0] === 'Нэг Сурагч' && !(await late.evaluate(() => window.__wrong)),
      `${there.slice(0, 300)}; names: ${names.join(' → ')}; wrong: ${await late.evaluate(() => window.__wrong)}`,
    );
    check('flow: profile: database 5s late: no page errors', !late.errs.length, late.errs.join(' | '));

    // A student who hid their profile (no `people` entry) but is on this week's leaderboard: a classmate gets the medals and
    // nothing about achievements (there is nothing to read them from).
    for (const pg of pages) await pg.context().close().catch(() => {});
    const week = Date.now() - ((Date.now() - 144_000_000) % (7 * DAY));
    const onBoard = `leaderboard/${week}/1A/${A}`;
    const boardWas = await owner('GET', onBoard);
    await owner('PUT', onBoard, {name: 'Нэгээ', score: 20, total: 30, seconds: 600, at: Date.now()});
    await owner('DELETE', `people/${A}`);
    const hid = await login2('dark', {}, 'chk2');
    await open(hid, `/u/${A}`, (v) => /Бүх медаль, амжилт \(\d+\)/.test(v));
    await toggleOf(hid).click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const hidText = await mainOf(hid);
    check(
      'flow: profile: a hidden profile on the leaderboard: a classmate sees the medals and no «Амжилтууд» block',
      (await medalsShown(hid)) > 0 && (await listed(hid)) === 0 && !/Амжилтууд|Одоогоор амжилт алга/.test(hidText),
      hidText.slice(0, 300),
    );
    await (boardWas === null ? owner('DELETE', onBoard) : owner('PUT', onBoard, boardWas));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    if (kept) await clearProfile(o, kept);
  }
}

// «Профайл засах» (/profile?edit=1) and its sheets (nickname, frame, banner, name colour, profile colour and effect, «Миний тухай»,
// password, picture, «Showcase», «Зорилго», «Дуртай сэдэв»), on a phone: short (the height at 412px, a row 62px or less, «Миний тухай» shows what is written), the four
// tiles (empty: dashed and «Нэмэх»), the meter one line with a number line and gone at 5/5, a pick shows on the card and the tile
// with the focus back on the tile, «Болсон» the one filled button; every tap in the page and in each sheet 44px, nothing cut with «…», no sideways scroll
// (320px, 200% text; the sheets too), both looks; «Хадгалах» (and «Арилгах») write nothing before the database has answered
// (session.live), keep the sheet and what was typed, say so in one line, and write once it has; nothing locked, open or titled
// while what the student has earned is still on its way (a tap says it is being looked up; a pulse for the titles), and right
// when it has come; «Хадгалах» of the picture and «Солих» of the password not greyed out (aria-disabled, quiet, pressed they
// say why); and the page drawn at once with the database 5s late.
async function profileEditFlow(b, o) {
  const A = o.A.localId;
  const phone = devices['Pixel 7'];
  const WAIT = /Холбогдож байна\. Хэдэн секундын дараа дахин дараарай\./;
  const CHECKING = /Нээсэн зүйлээ шалгаж байна…/;
  const mainOf = (pg) => textOf(pg.locator('main'));
  const height = (pg) => pg.evaluate(() => document.documentElement.scrollHeight);
  const dialog = (pg) => pg.locator('[role=dialog]').last();
  // A tile (how the profile looks) or a row (the rest), by its name: what opens a sheet.
  const row = (pg, label) => pg.locator(`main [data-tile="${label}"], main [data-row="${label}"]`);
  const openRow = async (pg, label) => {
    await row(pg, label).click();
    await dialog(pg).waitFor();
    await sleep(450); // (it slides up)
  };
  const closeSheet = async (pg) => {
    await pg.keyboard.press('Escape');
    await pg.locator('[role=dialog]').waitFor({state: 'detached', timeout: 4000}).catch(() => {});
  };
  // «Хадгалах» as it looks and is: marked aria-disabled, not `disabled`, not faded.
  const quietOf = (btn) => btn.evaluate((e) => ({aria: e.getAttribute('aria-disabled'), disabled: e.disabled, opacity: getComputedStyle(e).opacity}), undefined, {timeout: 3000}).catch(() => null);
  const isQuiet = (q) => !!q && q.aria === 'true' && !q.disabled && q.opacity === '1';
  // What cuts text with «…» (text-overflow: ellipsis) inside `scope`.
  const ellipsis = (pg, scope) =>
    pg.evaluate((scope) => [...document.querySelector(scope).querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).textOverflow === 'ellipsis').map((e) => `${e.tagName.toLowerCase()} «${(e.innerText || '').slice(0, 20)}»`).slice(0, 4), scope);
  // The page and the open sheet's panel wider than the screen (0: fits), at 320px and at 390px with 200% text; put back after.
  const sideways = async (pg) => {
    const vp = pg.viewportSize();
    const wide = () =>
      pg.evaluate(() => {
        const d = document.documentElement;
        const panel = document.querySelector('[role=dialog] .sheet-in');
        return Math.max(d.scrollWidth - d.clientWidth, panel ? panel.scrollWidth - panel.clientWidth : 0);
      });
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const w320 = await wide();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const w200 = await wide();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  const pages = [];
  const login2 = async (look, local = {}) => {
    const pg = await login(b, 'chk1', phone, look, local);
    pages.push(pg);
    return pg;
  };
  let kept = null;
  try {
    // The page as seeded (nickname and «Миний тухай» there, no picture, frame or banner): how tall it is.
    const plain = await login2('dark');
    await plain.goto(`${B}/profile?edit=1`);
    await plain.locator('main h1').waitFor();
    await sleep(1500);
    const plainHeight = await height(plain);
    const rows = await plain.locator('main .rows > button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    const aboutRow = await textOf(row(plain, 'Миний тухай'));
    const tiles = await plain.locator('main [data-tile]').evaluateAll((els) => els.map((e) => ({tile: e.dataset.tile, says: e.getAttribute('aria-label'), text: e.innerText.replace(/\s+/g, ' '), dashed: !!e.querySelector('.border-dashed')})));
    const showAt = plain.locator('main [data-tile="Showcase"]');
    const slots = await showAt.locator('[data-slot]').count();
    const meterAt = plain.locator('[data-profile-meter]');
    const meter = {text: await textOf(meterAt), track: await meterAt.locator('.track').count(), buttons: await meterAt.locator('button').count()};
    note(`profile edit: 412px dark: page ${plainHeight}px, rows ${rows.join('/')}px`);
    check('flow: profile edit: the page is 1270px or less at 412px (dark)', plainHeight <= 1270, `${plainHeight}px`);
    check('flow: profile edit: five rows, each 44 to 62px tall', rows.length === 5 && rows.every((h) => h >= 43.5 && h <= 62), rows.join(', '));
    check('flow: profile edit: the «Миний тухай» row says what is written there', /Шалгах бичвэр\./.test(aboutRow), aboutRow);
    check(
      'flow: profile edit: the tiles «Бэлэн загвар», «Өөрийн өнгө», «Frame», «Banner», «Нэрийн өнгө», «Картын өнгө», each empty one a dashed space and «Нэмэх», read as «…: Нэмэх»',
      tiles.map((t) => t.tile).join() === 'Бэлэн загвар,Өөрийн өнгө,Frame,Banner,Нэрийн өнгө,Картын өнгө,Showcase' && tiles.slice(2, 6).every((t) => t.dashed && t.text === `${t.tile} Нэмэх` && t.says === `${t.tile}: Нэмэх`),
      JSON.stringify(tiles),
    );
    check('flow: profile edit: «Showcase» has four places', slots === 4, `${slots}`);
    // A student with nothing at all: every place dashed, «Нэмэх» everywhere, «Профайл 0/5»; the sheet says how to get one.
    const bare = await login(b, 'chk2', phone, 'dark');
    pages.push(bare);
    await bare.goto(`${B}/profile?edit=1`);
    await bare.locator('main h1').waitFor();
    await sleep(2500);
    const bareShow = bare.locator('main [data-tile="Showcase"]');
    const bareRows = await textOf(bare.locator('main .rows'));
    const bareSlots = await bareShow.locator('[data-slot=""]').count();
    const bareSays = [await textOf(bareShow), await textOf(bare.locator('[data-profile-meter]'))];
    await bareShow.click();
    await bare.locator('[role=dialog]').waitFor();
    await sleep(600);
    const bareSheet = await textOf(bare.locator('[role=dialog]'));
    check(
      'flow: profile edit: a student with nothing: four dashed places and «Нэмэх», «Нэмэх» in the empty rows, «Профайл 0/5», and the sheet says how to get one',
      bareSlots === 4 && bareSays[0] === 'Showcase Нэмэх' && bareSays[1] === 'Профайл 0/5' && ['Nickname', 'Миний тухай', 'Зорилго', 'Дуртай сэдэв'].every((x) => bareRows.includes(`${x} Нэмэх`)) && /Анхны тестээ өгвөл эхний амжилт нээгдэнэ/.test(bareSheet),
      `${bareSlots}; ${bareSays.join(' | ')}; ${bareRows}; ${bareSheet.slice(0, 200)}`,
    );
    await bare.context().close();
    check('flow: profile edit: the meter is one line «Профайл 2/5» with a number line, no «Дутуу» buttons', meter.text === 'Профайл 2/5' && meter.track === 1 && meter.buttons === 0, JSON.stringify(meter));
    const filled = await plain.locator('main button.btn-main').evaluateAll((els) => els.map((e) => e.innerText.trim()));
    check('flow: profile edit: «Болсон» is the one filled button', filled.join() === 'Болсон', filled.join());
    const plainTaps = await smallTaps(plain, 'main');
    const plainCut = await ellipsis(plain, 'main');
    check('flow: profile edit: no tap under 44px and nothing cut with «…» in the page (dark)', !plainTaps.length && !plainCut.length, `${plainTaps.slice(0, 6).join(', ')} ${plainCut.join(', ')}`);
    const plainSide = await sideways(plain);
    check('flow: profile edit: no sideways scroll at 320px or 200% text (dark)', plainSide.w320 <= 1 && plainSide.w200 <= 1, JSON.stringify(plainSide));

    // A student who has done a lot: the sheets, in both looks (their taps, «…», sideways scroll).
    const rich = await seedProfile(o);
    kept = rich.was;
    const seen = {'batnab.medalsSeen': JSON.stringify({[A]: rich.seen})};
    const SHEETS = [
      ['Nickname', 'Nickname'],
      ['Өөрийн өнгө', 'Өөрийн өнгө'],
      ['Frame', 'Frame'],
      ['Banner', 'Banner'],
      ['Нэрийн өнгө', 'Нэрийн өнгө, тэмдэг, цол'],
      ['Картын өнгө', 'Картын өнгө, effect'],
      ['Миний тухай', 'Миний тухай'],
      ['Нууц үг', 'Нууц үг солих'],
      ['Showcase', 'Showcase'],
      ['Зорилго', 'Зорилго'],
      ['Дуртай сэдэв', 'Дуртай сэдэв'],
    ];
    const photoPng = async (pg) => Buffer.from((await pg.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 240;
      c.height = 180;
      const x = c.getContext('2d');
      x.fillStyle = '#3399cc';
      x.fillRect(0, 0, 240, 180);
      return c.toDataURL('image/png');
    })).split(',')[1], 'base64');
    for (const look of ['dark', 'light']) {
      const pg = await login2(look, seen);
      await pg.goto(`${B}/profile?edit=1`);
      await pg.locator('main h1').waitFor();
      await sleep(1500);
      const pageTaps = await smallTaps(pg, 'main');
      const pageCut = await ellipsis(pg, 'main');
      const pageSide = look === 'dark' ? plainSide : await sideways(pg);
      check(`flow: profile edit (${look}): the page: no tap under 44px, nothing cut with «…», no sideways scroll at 320px or 200% text`, !pageTaps.length && !pageCut.length && pageSide.w320 <= 1 && pageSide.w200 <= 1, `${pageTaps.slice(0, 6).join(', ')} ${pageCut.join(', ')} ${JSON.stringify(pageSide)}`);
      // Each sheet: every tap in it 44px, no «…», fits at 320px and at 200% text. The frame and banner sheets on both tabs with a
      // locked one's hint showing, the colour sheet with a locked tile's.
      const measure = async (pg2, what) => {
        const taps = await smallTaps(pg2, '[role=dialog]');
        const cut = await ellipsis(pg2, '[role=dialog]');
        const side = await sideways(pg2);
        return {what, taps: taps.slice(0, 5), cut, side};
      };
      for (const [label, title] of SHEETS) {
        await openRow(pg, label);
        await sleep(1200);
        const seenNow = [await measure(pg, 'first view')];
        if (/Frame|Banner/.test(label)) {
          await dialog(pg).getByRole('tab', {name: 'Тусгай'}).click();
          await dialog(pg).locator('button[aria-pressed]', {has: pg.locator('svg.lucide-lock')}).first().click().catch(() => {});
          await sleep(300);
          seenNow.push(await measure(pg, 'special tab'));
        } else if (label === 'Showcase') {
          // Four picked, one of them picked again to move, a fifth refused.
          for (const n of [0, 1, 2, 3, 4]) await dialog(pg).locator('[data-pick]').nth(n).click();
          await dialog(pg).locator('[data-pin-slots] button').nth(1).click();
          await sleep(300);
          seenNow.push(await measure(pg, 'four picked'));
        } else if (label === 'Картын өнгө') {
          await dialog(pg).locator('button[aria-pressed]', {has: pg.locator('svg.lucide-lock')}).first().click().catch(() => {});
          await sleep(300);
          seenNow.push(await measure(pg, 'a locked tile'));
        }
        const bad = seenNow.filter((m) => m.taps.length || m.cut.length || m.side.w320 > 1 || m.side.w200 > 1);
        check(`flow: profile edit (${look}): «${title}»: no tap under 44px, nothing cut with «…», no sideways scroll at 320px or 200% text`, !bad.length, JSON.stringify(bad));
        await closeSheet(pg);
      }
      // The picture: its four buttons and the rest, then the crop view.
      await pg.locator('main button').filter({hasText: 'Зураг солих'}).click();
      await dialog(pg).waitFor();
      await sleep(600);
      const first = await measure(pg, 'picture');
      await dialog(pg).locator('input[type=file]').first().setInputFiles({name: 'a.png', mimeType: 'image/png', buffer: await photoPng(pg)});
      await dialog(pg).getByText('Зургаа тааруулах').waitFor({timeout: 5000}).catch(() => {});
      await sleep(600);
      const crop = await measure(pg, 'crop');
      const badPhoto = [first, crop].filter((m) => m.taps.length || m.cut.length || m.side.w320 > 1 || m.side.w200 > 1);
      check(`flow: profile edit (${look}): «Зураг солих» and the crop view: no tap under 44px, nothing cut with «…», no sideways scroll at 320px or 200% text`, !badPhoto.length, JSON.stringify(badPhoto));
      check(`flow: profile edit (${look}): no page errors`, !pg.errs.length, pg.errs.join(' | '));
      await pg.context().close();
    }

    // What the student has earned 6s late: nothing locked, open or titled in the meantime (a tap on a special one says it is being
    // looked up, the titles are a pulse), and, once it has come, the right ones.
    const pend = await login2('dark', seen);
    const holdMedals = await holdBack(pend, 'medals/', 6000);
    await pend.goto(`${B}/profile?edit=1`);
    await pend.locator('main h1').waitFor();
    const lockedIn = (pg) => dialog(pg).locator('svg.lucide-lock').count();
    const sayings = (pg) => dialog(pg).locator('[aria-label*="түгжээтэй"]').count();
    const pre = {};
    await openRow(pend, 'Нэрийн өнгө');
    await sleep(300);
    const looksText = await textOf(dialog(pend));
    pre.looks = {
      sentence: /цол нээнэ|цол нээгдэнэ/.test(looksText),
      pulses: await dialog(pend).locator('.animate-pulse').count(),
      titles: await dialog(pend).locator('[role=group][aria-label="Цол"] button').count(),
    };
    await closeSheet(pend);
    await openRow(pend, 'Картын өнгө');
    await sleep(200);
    await dialog(pend).getByRole('button', {name: 'Gold Dust', exact: true}).click();
    await sleep(200);
    const styleText = await textOf(dialog(pend));
    pre.style = {locks: await lockedIn(pend), saying: await sayings(pend), hint: /нээгдэх нь/.test(styleText), checking: CHECKING.test(styleText)};
    await closeSheet(pend);
    await openRow(pend, 'Banner');
    await dialog(pend).getByRole('tab', {name: 'Тусгай'}).click();
    await dialog(pend).locator('button[aria-pressed]').nth(1).click();
    await sleep(200);
    const bannerText = await textOf(dialog(pend));
    pre.banner = {locks: await lockedIn(pend), saying: await sayings(pend), hint: /нээгдэх нь/.test(bannerText), checking: CHECKING.test(bannerText)};
    await closeSheet(pend);
    await openRow(pend, 'Frame');
    await dialog(pend).getByRole('tab', {name: 'Тусгай'}).click();
    await dialog(pend).getByRole('button', {name: 'Flame', exact: true}).click();
    await sleep(200);
    const frameText = await textOf(dialog(pend));
    pre.frame = {locks: await lockedIn(pend), saying: await sayings(pend), hint: /нээгдэх нь/.test(frameText), checking: CHECKING.test(frameText)};
    const quiet0 = (x) => !x.locks && !x.saying && !x.hint && x.checking;
    check('flow: profile edit: earned 6s late: «Нэрийн өнгө, тэмдэг, цол» shows a pulse for the titles and neither «Амжилт бүр нэг цол нээнэ» nor «Эхний тестээ өгвөл … цол нээгдэнэ»', holdMedals.size > 0 && !pre.looks.sentence && pre.looks.pulses >= 2 && pre.looks.titles === 1, JSON.stringify(pre.looks));
    check('flow: profile edit: earned 6s late: the colour and effect sheet has no lock or «түгжээтэй» and a tap on a special one says it is being looked up', quiet0(pre.style), JSON.stringify(pre.style));
    check('flow: profile edit: earned 6s late: the banner sheet has no lock or «түгжээтэй» and a tap on a special one says it is being looked up', quiet0(pre.banner), JSON.stringify(pre.banner));
    check('flow: profile edit: earned 6s late: the frame sheet has no lock or «түгжээтэй» and a tap on a special one says it is being looked up', quiet0(pre.frame), JSON.stringify(pre.frame));
    // It comes while the frame sheet is open: the locks appear on the ones not earned, «Алтан» (a medal) is open.
    const locks = await until(() => lockedIn(pend), (n) => n > 0, 14000);
    await sleep(300);
    const gold = dialog(pend).getByRole('button', {name: 'Gold', exact: true});
    await gold.click({timeout: 3000}).catch(() => {});
    const goldOn = await gold.getAttribute('aria-pressed', {timeout: 3000}).catch(() => null);
    const rainbow = dialog(pend).getByRole('button', {name: 'Rainbow (түгжээтэй)', exact: true});
    await rainbow.click({timeout: 3000}).catch(() => {});
    const after = await textOf(dialog(pend));
    check(
      'flow: profile edit: earned 6s late: once it has come the frame sheet locks «Rainbow», says how to earn it, and «Gold» (a medal) is open and picked by a tap',
      locks > 0 && goldOn === 'true' && /«Rainbow» frame нээгдэх нь/.test(after) && !CHECKING.test(after),
      `${locks} locks; gold ${goldOn}; ${after.slice(0, 200)}`,
    );
    await closeSheet(pend);
    await openRow(pend, 'Нэрийн өнгө');
    await sleep(300);
    const titledText = await textOf(dialog(pend));
    const titled = {
      sentence: /Амжилт бүр нэг цол нээнэ\./.test(titledText),
      pulses: await dialog(pend).locator('.animate-pulse').count(),
      titles: await dialog(pend).locator('[role=group][aria-label="Цол"] button').count(),
    };
    check('flow: profile edit: earned 6s late: once it has come the titles are chips (no pulse) with «Амжилт бүр нэг цол нээнэ.»', titled.sentence && !titled.pulses && titled.titles > 1, JSON.stringify(titled));
    check('flow: profile edit: earned 6s late: no page errors', !pend.errs.length, pend.errs.join(' | '));
    await pend.context().close();

    // The picture's «Хадгалах» and the password's «Солих» are quiet, not greyed out: aria-disabled, not `disabled`, not faded; pressed,
    // each says why in one line. (The password is never sent.)
    const quietPg = await login2('dark', seen);
    await quietPg.goto(`${B}/profile?edit=1`);
    await quietPg.locator('main h1').waitFor();
    await sleep(1200);
    await quietPg.locator('main button').filter({hasText: 'Зураг солих'}).click();
    await dialog(quietPg).waitFor();
    const photoSave = dialog(quietPg).getByRole('button', {name: 'Хадгалах'});
    await sleep(500);
    const photoQuiet = await quietOf(photoSave);
    await photoSave.click({force: true});
    await sleep(300);
    const photoSaid = /Зураг солиогүй байна\./.test(await textOf(dialog(quietPg)));
    await dialog(quietPg).locator('button[aria-pressed=false]').first().click();
    const photoReady = await quietOf(photoSave);
    check(
      'flow: profile edit: the picture\'s «Хадгалах» with nothing changed is quiet (aria-disabled, not disabled, not faded), pressed it says «Зураг солиогүй байна», and once a picture is picked it is the blue button',
      isQuiet(photoQuiet) && photoSaid && !!photoReady && photoReady.aria === null && !photoReady.disabled,
      `${JSON.stringify(photoQuiet)}; said ${photoSaid}; ${JSON.stringify(photoReady)}`,
    );
    await closeSheet(quietPg);
    await openRow(quietPg, 'Нууц үг');
    const change = dialog(quietPg).getByRole('button', {name: 'Солих', exact: true});
    const secret = (n) => dialog(quietPg).locator('input').nth(n);
    await sleep(500);
    const say = async () => {
      await change.click({force: true});
      await sleep(200);
      return textOf(dialog(quietPg).locator('p[role=status]'));
    };
    const pwQuiet = await quietOf(change);
    const said1 = await say();
    await secret(0).fill('x1');
    const said2 = await say();
    await secret(1).fill('abcdef');
    const said3 = await say();
    await secret(2).fill('abcdef');
    const pwReady = await quietOf(change);
    // (With everything there «Солих» would send it, so it is not pressed: «Одоогийнхоосоо өөр» is the last thing to press.)
    await secret(0).fill('abcdef');
    const said5 = await say();
    check(
      'flow: profile edit: the password\'s «Солих» with something missing is quiet (aria-disabled, not disabled, not faded) and pressed says the first thing missing; with all there it is the blue button',
      isQuiet(pwQuiet) && /Одоогийн нууц үгээ бичээрэй/.test(said1) && /6 тэмдэгтээс багагүй/.test(said2) && /Хоёр шинэ нууц үг өөр байна/.test(said3) && /одоогийнхоосоо өөр/.test(said5) && !!pwReady && pwReady.aria === null && !pwReady.disabled,
      `${JSON.stringify(pwQuiet)}; ${[said1, said2, said3, said5].join(' | ')}; ${JSON.stringify(pwReady)}`,
    );
    check('flow: profile edit: no page errors (picture, password)', !quietPg.errs.length, quietPg.errs.join(' | '));
    await quietPg.context().close();

    // The database 14s late: the page is there at once from the saved session, and nothing is written until it has answered.
    const sent = [];
    const late = await login2('dark', seen);
    const held = await holdBack(late, /./, 14000, sent);
    const t0 = Date.now();
    await late.goto(`${B}/profile?edit=1`);
    const frame = await late.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t0, () => null);
    const drawn = frame === null ? '' : await mainOf(late);
    check('flow: profile edit: database 14s late: the page shows within 2s with its tiles, rows and «Профайл засах»', frame !== null && frame < 2000 && /Профайл засах/.test(drawn) && /Frame/.test(drawn) && /Nickname/.test(drawn) && /Нууц үг/.test(drawn), `${frame}ms; ${drawn.slice(0, 200)}`);
    const wrote = (from) => sent.slice(from).filter((m) => (m.a === 'p' || m.a === 'm') && new RegExp(`users/${A}|people/${A}|pub/${A}`).test(`${m.p},${m.keys}`));
    // Presses a sheet's button before the database has answered: nothing written, the sentence, the sheet open.
    const refuses = async (name, pg, press) => {
      const from = sent.length;
      const result = await press();
      await sleep(400);
      const w = wrote(from);
      const said = WAIT.test(await textOf(dialog(pg)));
      const open = (await pg.locator('[role=dialog]').count()) === 1;
      check(`flow: profile edit: database 14s late: ${name}: nothing is written, «Холбогдож байна…» is said, the sheet stays open${result.extra ? ' and ' + result.extra.label : ''}`, w.length === 0 && said && open && (!result.extra || result.extra.ok), `${JSON.stringify(w)}; said ${said}; open ${open}; ${JSON.stringify(result.extra ?? {})}`);
    };
    const saveBtn = () => dialog(late).getByRole('button', {name: 'Хадгалах'});
    // (A quiet «Хадгалах» is aria-disabled, which a plain click waits on for good: it is pressed by force.)
    const press = (btn) => btn.click({force: true});
    await openRow(late, 'Nickname');
    const nick = dialog(late).getByLabel('Nickname');
    await nick.fill('Шинэ нэр');
    const quietNick = await quietOf(saveBtn());
    await refuses('«Nickname» «Хадгалах»', late, async () => {
      await press(saveBtn());
      return {extra: {label: 'what was typed stays, the button is quiet (aria-disabled, not disabled, not faded)', ok: (await nick.inputValue()) === 'Шинэ нэр' && isQuiet(quietNick), got: quietNick}};
    });
    await refuses('«Nickname» Enter', late, async () => {
      await nick.press('Enter');
      return {extra: {label: 'what was typed stays', ok: (await nick.inputValue()) === 'Шинэ нэр'}};
    });
    await refuses('«Nickname» «Арилгах»', late, async () => {
      await dialog(late).getByRole('button', {name: 'Арилгах'}).click();
      return {};
    });
    await closeSheet(late);
    await openRow(late, 'Миний тухай');
    await refuses('«Миний тухай» «Арилгах»', late, async () => {
      await dialog(late).getByRole('button', {name: 'Арилгах'}).click();
      return {};
    });
    await dialog(late).getByLabel('Миний тухай').fill('Өөр бичвэр.');
    await refuses('«Миний тухай» «Хадгалах»', late, async () => {
      await press(saveBtn());
      return {extra: {label: 'what was typed stays', ok: (await dialog(late).getByLabel('Миний тухай').inputValue()) === 'Өөр бичвэр.'}};
    });
    await closeSheet(late);
    for (const [label, name] of [['Frame', 'frame'], ['Banner', 'banner'], ['Нэрийн өнгө', 'name colour'], ['Картын өнгө', 'colour and effect']]) {
      await openRow(late, label);
      await dialog(late).locator('button[aria-pressed=false]').first().click();
      const picked = await dialog(late).locator('button[aria-pressed=true]').count();
      await refuses(`the ${name} sheet «Хадгалах»`, late, async () => {
        await press(saveBtn());
        return {extra: {label: 'the pick stays', ok: (await dialog(late).locator('button[aria-pressed=true]').count()) === picked}};
      });
      if (label !== 'Картын өнгө') await closeSheet(late);
    }
    // The picture too (the colour and effect sheet is closed first).
    await closeSheet(late);
    await late.locator('main button').filter({hasText: 'Зураг солих'}).click();
    await dialog(late).waitFor();
    await dialog(late).locator('button[aria-pressed=false]').first().click();
    const quietPhoto = await quietOf(saveBtn());
    await refuses('the picture «Хадгалах»', late, async () => {
      await press(saveBtn());
      return {extra: {label: 'it is quiet (aria-disabled, not disabled, not faded)', ok: isQuiet(quietPhoto), got: quietPhoto}};
    });
    const preLive = Date.now() - t0;
    note(`profile edit: the presses above took ${preLive}ms of the 14000ms the database was held`);
    check('flow: profile edit: database 14s late: the presses above were all made before it answered', preLive < 13000, `${preLive}ms`);
    await closeSheet(late);
    // Once it has answered the same press writes (the colour and effect sheet again, with a pick). Its replies come 14s late too, so
    // what is written is read from the database, and the rest (the notice, «Арилгах», Enter, «Буцаах») is tried on a page of its own.
    await openRow(late, 'Картын өнгө');
    await dialog(late).locator('button[aria-pressed=false]').first().click();
    const live = await until(() => quietOf(saveBtn()), (q) => !!q && q.aria === null, 20000);
    check('flow: profile edit: once the database has answered «Хадгалах» is the blue button again and the sentence is gone', !!live && live.aria === null && !WAIT.test(await textOf(dialog(late))), JSON.stringify(live));
    const styleFrom = sent.length;
    await saveBtn().click();
    await sleep(1500);
    const styled = await owner('GET', `users/${A}`);
    check('flow: profile edit: then «Хадгалах» writes (the colour and effect)', held.size > 0 && wrote(styleFrom).length > 0 && (!!styled.theme || !!styled.effect), `${JSON.stringify(wrote(styleFrom))}; ${styled.theme}/${styled.effect}`);
    check('flow: profile edit: no page errors (database late)', !late.errs.length, late.errs.join(' | '));
    await late.context().close();

    // The new ready lists too, on a page of their own.
    const picks = await login2('dark', seen);
    await holdBack(picks, /./, 8000, sent);
    await picks.goto(`${B}/profile?edit=1`);
    await picks.locator('main h1').waitFor();
    for (const [label, name] of [['Зорилго', 'goal'], ['Дуртай сэдэв', 'topic']]) {
      await openRow(picks, label);
      await dialog(picks).locator('button[aria-pressed=false]').first().click();
      await refuses(`the ${name} sheet «Хадгалах» (another page, 8s late)`, picks, async () => {
        await dialog(picks).getByRole('button', {name: 'Хадгалах'}).click({force: true});
        return {};
      });
      await closeSheet(picks);
    }
    await picks.context().close();

    const next = await login2('dark', seen);
    await next.goto(`${B}/profile?edit=1`);
    await next.locator('main h1').waitFor();
    await sleep(1200);
    await openRow(next, 'Миний тухай');
    await dialog(next).getByRole('button', {name: 'Арилгах'}).click();
    await next.locator('[data-profile-undo]').filter({hasText: 'арилгалаа'}).waitFor({timeout: 8000}).catch(() => {});
    await sleep(300);
    check('flow: profile edit: «Арилгах» takes «Миний тухай» off and shows «Буцаах»', (await owner('GET', `users/${A}/about`)) === null && (await next.locator('[data-profile-undo]').count()) === 1, JSON.stringify(await owner('GET', `users/${A}/about`)));
    await openRow(next, 'Nickname');
    await dialog(next).getByLabel('Nickname').fill('Шинэ нэр');
    await dialog(next).getByLabel('Nickname').press('Enter');
    await next.locator('[data-profile-undo]').filter({hasText: 'Шинэ нэр'}).waitFor({timeout: 8000}).catch(() => {});
    await sleep(300);
    check('flow: profile edit: Enter in «Nickname» saves it', (await owner('GET', `users/${A}/nickname`)) === 'Шинэ нэр', JSON.stringify(await owner('GET', `users/${A}/nickname`)));
    await next.locator('[data-profile-undo]').getByRole('button', {name: /Буцаах/}).click();
    await until(() => owner('GET', `users/${A}/nickname`), (v) => v === 'Нэгээ', 6000);
    check('flow: profile edit: «Буцаах» puts the nickname back', (await owner('GET', `users/${A}/nickname`)) === 'Нэгээ', JSON.stringify(await owner('GET', `users/${A}/nickname`)));

    // A tile's pick: the card and the tile follow at once, and the focus goes back to the tile that opened the sheet.
    const focused = () => next.evaluate(() => document.activeElement?.dataset.tile || document.activeElement?.dataset.row || document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
    const meterText = () => textOf(next.locator('[data-profile-meter]'));
    await openRow(next, 'Frame');
    await dialog(next).getByRole('tab', {name: 'Энгийн'}).click();
    await dialog(next).getByRole('button', {name: 'Ногоон', exact: true}).click();
    await dialog(next).getByRole('button', {name: 'Хадгалах'}).click();
    await next.locator('[role=dialog]').waitFor({state: 'detached', timeout: 8000}).catch(() => {});
    await sleep(400);
    const picked = await next.evaluate(() => ({
      says: document.querySelector('[data-tile="Frame"]')?.getAttribute('aria-label'),
      card: document.querySelector('main button[aria-label="Зураг солих"] [data-frame]')?.dataset.frame,
      tile: document.querySelector('[data-tile="Frame"] [data-frame]')?.dataset.frame,
    }));
    const focus = await focused();
    check('flow: profile edit: a frame picked from its tile: the card and the tile show it, and the focus is on the tile again', picked.says === 'Frame: Ногоон, солих' && picked.card === 'mint' && picked.tile === 'mint' && focus === 'Frame', `${JSON.stringify(picked)}; focus ${focus}`);
    const back = [];
    for (const label of ['Нууц үг', 'Banner']) {
      await openRow(next, label);
      await closeSheet(next);
      await sleep(200);
      back.push(await focused());
    }
    await next.locator('main button[aria-label="Зураг солих"]').click();
    await dialog(next).waitFor();
    await sleep(400);
    await closeSheet(next);
    await sleep(200);
    back.push(await focused());
    check('flow: profile edit: a sheet closed with Escape gives the focus back to its row, tile or picture', back.join() === 'Нууц үг,Banner,Зураг солих', back.join());
    const three = await meterText();
    await owner('PUT', `users/${A}/photo`, 'letter:teal');
    await owner('PUT', `users/${A}/about`, 'Шалгах бичвэр.');
    await until(() => next.locator('[data-profile-meter]').count(), (n) => n === 0, 8000);
    check('flow: profile edit: «Профайл 3/5» with a nickname, frame and banner; gone once all five are there', three === 'Профайл 3/5' && (await next.locator('[data-profile-meter]').count()) === 0, `${three}; ${await meterText()}`);
    check('flow: profile edit: no page errors (after the change)', !next.errs.length, next.errs.join(' | '));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    if (kept) await clearProfile(o, kept);
  }
}

// What the profile has besides the card and its sheets: «Идэвх» (the streak, its record, the days in all, a square a day), the
// badge to go for next, the streak among the card's tags, «Duel» on a classmate's profile, and «Бэлэн загвар» (a whole look put
// on at once, and taken back).
async function profileMoreFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const phone = devices['Pixel 7'];
  const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const PATHS = [`stats/${A}`, `stats/${C}`, `users/${A}`, `users/${C}`, `people/${A}`, `people/${C}`, `pub/${A}`, `pub/${C}`, 'classRoster/CA', 'settings/games', 'duels', `duelsOf/${A}`, `duelsOf/${C}`, `duelLast/${C}`, `topicProgress/${A}/CHK`];
  const was = {};
  for (const x of PATHS) was[x] = await owner('GET', x);
  // (Every medal there is has been seen: no window about them.)
  const medals = [`medals/${A}`, `gameMedals/${A}`, `englishMedals/${A}`].map((x) => owner('GET', x));
  const seen = {'batnab.medalsSeen': JSON.stringify({[A]: (await Promise.all(medals)).flatMap((x) => Object.keys(x ?? {}))})};
  const pages = [];
  const open = async (user, look, url) => {
    const pg = await login(b, user, phone, look, seen);
    pages.push(pg);
    if (url) await go(pg, url);
    return pg;
  };
  const go = async (pg, url) => {
    await pg.goto(`${B}${url}`);
    await pg.locator('main h1').waitFor({timeout: 15000});
    await sleep(1500);
  };
  const wide = async (pg) => {
    const vp = pg.viewportSize();
    const over = () =>
      pg.evaluate(() => {
        const d = document.documentElement;
        const panel = document.querySelector('[role=dialog] .sheet-in');
        return Math.max(d.scrollWidth - d.clientWidth, panel ? panel.scrollWidth - panel.clientWidth : 0);
      });
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(400);
    const w320 = await over();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(500);
    const w200 = await over();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  const axeBad = async (pg) => {
    await pg.addScriptTag({content: AXE}).catch(() => {});
    const bad = await pg.evaluate(async () => (await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']})).violations.filter((v) => /serious|critical/.test(v.impact)).map((v) => `${v.id} ${v.nodes[0].target.join(' ')}`));
    return bad;
  };
  try {
    // Practised on 1, 2, 3, 5 and 9 of the last days, a topic's problem on the 9th too and one alone on the 12th: six days.
    const at = (n) => Date.parse(`${day(n)}T12:00:00+08:00`);
    await owner('PUT', `stats/${A}`, {streak: 5, best: 6, last: day(-1), learned: 8, days: Object.fromEntries([[-1, 5], [-2, 10], [-3, 25], [-5, 5], [-9, 4]].map(([n, c]) => [day(n), c]))});
    await owner('PUT', `topicProgress/${A}/CHK`, {c1: {a: 'B', at: at(-9)}, c3: {a: 'A', at: at(-12)}});
    await owner('PATCH', `users/${C}`, {class: 'CA'});
    await owner('PATCH', `people/${C}`, {name: '@chk2', cls: 'CA'});
    await owner('PATCH', `people/${A}`, {cls: 'CA'});
    await owner('PATCH', 'classRoster/CA', {[A]: 'Нэг Сурагч', [C]: 'Хоёр Сурагч'});
    await owner('PUT', 'settings/games', true);
    for (const x of ['duels', `duelsOf/${A}`, `duelsOf/${C}`, `duelLast/${C}`]) await owner('DELETE', x);

    const own = await open('chk1', 'dark', '/profile');
    const card = own.locator('[data-activity]');
    const text = await until(() => textOf(card), (v) => /Нийт өдөр/.test(v), 10000);
    const squares = () => card.locator('[role=img]').evaluate((el) => {
      const [box, boxes] = [el.getBoundingClientRect(), [...el.querySelectorAll('span[title]')].map((e) => ({title: e.title, r: e.getBoundingClientRect(), bg: getComputedStyle(e).backgroundColor}))];
      const seen = boxes.filter(({r}) => r.top >= box.top && r.bottom <= box.bottom + 1);
      return {says: el.getAttribute('aria-label'), n: seen.length, cut: seen.filter(({r}) => r.left < box.left - 0.5 || r.right > box.right + 0.5).length, days: Object.fromEntries(seen.map((x) => [x.title, x.bg])), last: seen.map((x) => x.title).sort().at(-1)};
    });
    const map = await squares();
    const title = (n, c) => `${day(n).slice(5).replace('-', '.')}: ${c} бодлого`;
    check('flow: activity: the streak, its record and the days in all (the practice and the topics together)', /Streak ?5 Рекорд ?6 Нийт өдөр ?6/.test(text) && (await card.getAttribute('data-activity')) === '6' && map.says === 'Бодлого бодсон өдрүүд, нийт 6', `${text}; ${map.says}`);
    const tones = [title(0, 0), title(-9, 5), title(-1, 5), title(-2, 10), title(-3, 25)].map((t) => map.days[t]);
    check('flow: activity: a square for every day, darker by how much was solved, none cut off, today the last', map.n >= 70 && !map.cut && tones.every(Boolean) && tones[1] === tones[2] && new Set(tones).size === 4 && !!map.days[title(-12, 1)], JSON.stringify({n: map.n, cut: map.cut, tones, last: map.last}));
    check('flow: activity: today not done: «Дасгал хийх» goes to the practice', (await card.getByRole('link', {name: 'Дасгал хийх'}).getAttribute('href')) === '/daily');
    // The badge to go for: eight of ten slips learned is nearer than the streak's five of seven.
    const next = own.locator('[data-next-badge]');
    const nextText = await textOf(next);
    check('flow: next badge: the nearest one begun, how far it is, a tap away', (await next.getAttribute('data-next-badge')) === 'fixer' && /Fixer 8\/10/.test(nextText) && (await next.getAttribute('href')) === '/mistakes', nextText);
    await owner('PATCH', `stats/${A}`, {streak: 6, last: day(0), [`days/${day(0)}`]: 5});
    const done = await until(() => textOf(card), (v) => /Өнөөдөр хийсэн/.test(v), 8000);
    await until(() => next.getAttribute('data-next-badge'), (v) => v === 'streak7', 8000);
    const streakText = await textOf(next);
    check('flow: activity: practised today: it says so, no button; the badge to go for is the streak\'s, with what it opens', /Өнөөдөр хийсэн/.test(done) && (await card.getByRole('link').count()) === 0 && /On Fire 6\/7/.test(streakText) && /Нээгдэх нь: .*Flame/.test(streakText), `${done}; ${streakText}`);
    const ownTaps = await smallTaps(own, 'main');
    const ownWide = await wide(own);
    check('flow: activity: no tap under 44px, no sideways scroll at 320px or 200% text (dark)', !ownTaps.length && ownWide.w320 <= 1 && ownWide.w200 <= 1, `${ownTaps.slice(0, 5).join(', ')} ${JSON.stringify(ownWide)}`);
    check('flow: activity: no serious axe problem (dark)', !(await axeBad(own)).length, (await axeBad(own)).join(' | '));

    // A classmate: the streak among the tags (one under two days isn't told), «Duel» straight to a game.
    const mate = await open('chk2', 'light', `/u/${A}`);
    const tag = mate.locator('[data-streak-tag]');
    await tag.waitFor({timeout: 8000}).catch(() => {});
    check('flow: profile: a classmate sees the streak on the card, not «Идэвх» or the badge to go for', (await textOf(tag)) === '6-Day Streak' && (await mate.locator('[data-activity], [data-next-badge]').count()) === 0, await textOf(tag));
    const duel = mate.locator('[data-profile-duel]');
    const duelTap = await duel.boundingBox({timeout: 3000}).catch(() => null);
    await duel.click({timeout: 3000}).catch(() => {});
    const sheet = mate.locator('[role=dialog]');
    await sheet.waitFor({timeout: 4000}).catch(() => {});
    await sleep(500);
    const asked = await textOf(sheet);
    const [sheetTaps, sheetWide] = [await smallTaps(mate, '[role=dialog]'), await wide(mate)];
    check('flow: profile: «Duel» on a classmate\'s profile: 44px, the sheet is about them: only a game to pick', !!duelTap && duelTap.height >= 43.5 && /Duel: Нэг Сурагч/.test(asked) && (await sheet.locator('[data-duel-who]').count()) === 0 && !/Хэнийг/.test(asked) && !sheetTaps.length && sheetWide.w320 <= 1 && sheetWide.w200 <= 1, `${asked.slice(0, 200)}; ${sheetTaps.join(', ')}; ${JSON.stringify(sheetWide)}`);
    check('flow: profile: no serious axe problem with the sheet open (light)', !(await axeBad(mate)).length, (await axeBad(mate)).join(' | '));
    await sheet.locator('[data-duel-send]').click({timeout: 3000}).catch(() => {});
    const sent = Object.keys((await until(() => owner('GET', `duelsOf/${A}`), (v) => !!v, 8000)) ?? {});
    await mate.waitForURL(/\/games\/duel\//, {timeout: 6000}).catch(() => {});
    check('flow: profile: «Invite» there invites them and opens the duel', sent.length === 1 && mate.url().includes(sent[0]), `${sent.join()}; ${mate.url()}`);
    check('flow: profile: no page errors (a classmate)', !mate.errs.length, mate.errs.join(' | '));
    // No «Duel»: the games closed, another class, one's own profile; no streak: one day only, or a profile hidden.
    await owner('PUT', 'settings/games', false);
    await go(mate, `/u/${A}`);
    const shut = await duel.count();
    await owner('PUT', 'settings/games', true);
    await duel.waitFor({timeout: 8000}).catch(() => {});
    const again = await duel.count();
    await owner('PATCH', `users/${C}`, {class: 'CB'});
    await until(() => duel.count(), (n) => n === 0, 8000);
    const far = await duel.count();
    check('flow: profile: no «Duel» while the games are closed, for another class or on one\'s own page', shut === 0 && again === 1 && far === 0 && (await own.locator('[data-profile-duel]').count()) === 0, `${shut}; ${again}; ${far}`);
    await owner('PATCH', `stats/${A}`, {streak: 1});
    await until(() => tag.count(), (n) => n === 0, 8000);
    check('flow: profile: one day is no streak to show', (await tag.count()) === 0);
    // Nothing solved yet: one line on what will be here, and the first badge to go for.
    await owner('DELETE', `stats/${C}`);
    const fresh = await open('chk2', 'dark', '/profile');
    const freshText = await until(() => textOf(fresh.locator('[data-activity]')), (v) => /өнгөтэй болно/.test(v), 8000);
    check('flow: activity: nothing solved yet: one line and «Дасгал хийх», no zeros; the first badge to go for', /Дасгал хийсэн өдрүүд чинь энд өнгөтэй болно\./.test(freshText) && !/Рекорд/.test(freshText) && (await fresh.locator('[data-next-badge]').getAttribute('data-next-badge')) === 'first', freshText);

    // «Бэлэн загвар»: the card in the sheet follows the pick; saved, the five are on at once, on the card and for others; «Буцаах»
    // puts back what was there; the parts' own sheets offer it too.
    const before = {frame: 'mint', banner: 'dusk', accent: 'violet'};
    await owner('PATCH', `users/${A}`, {...before, theme: null, effect: null});
    const edit = await open('chk1', 'dark', '/profile?edit=1');
    const tile = edit.locator('[data-tile="Бэлэн загвар"]');
    const dialog = edit.locator('[role=dialog]');
    await tile.click();
    await dialog.waitFor();
    await sleep(600);
    const save = dialog.getByRole('button', {name: 'Хадгалах'});
    const quiet = await save.getAttribute('aria-disabled');
    const count = await dialog.locator('[data-set]').count();
    await dialog.locator('[data-set="ocean"]').click();
    const look = () => edit.evaluate(() => {
      const on = document.querySelector('[role=dialog] [data-set-preview]');
      return {set: on.dataset.setPreview, frame: on.querySelector('[data-frame]')?.dataset.frame, theme: on.closest('[data-profile-theme]')?.dataset.profileTheme, pressed: [...document.querySelectorAll('[role=dialog] [data-set][aria-pressed=true]')].map((e) => e.dataset.set).join()};
    });
    const shown = await look();
    check('flow: ready looks: eight; the card on top wears the one picked; «Хадгалах» quiet until one is', count === 8 && quiet === 'true' && shown.set === 'ocean' && shown.frame === 'aqua' && shown.theme === 'ocean' && shown.pressed === 'ocean', JSON.stringify({count, quiet, shown}));
    const [setTaps, setWide, setAxe] = [await smallTaps(edit, '[role=dialog]'), await wide(edit), await axeBad(edit)];
    check('flow: ready looks: no tap under 44px, no sideways scroll at 320px or 200% text, no serious axe problem (dark)', !setTaps.length && setWide.w320 <= 1 && setWide.w200 <= 1 && !setAxe.length, `${setTaps.join(', ')} ${JSON.stringify(setWide)} ${setAxe.join(' | ')}`);
    await save.click();
    await dialog.waitFor({state: 'detached', timeout: 8000}).catch(() => {});
    const five = async (at) => ['frame', 'banner', 'theme', 'effect', 'accent'].map((k) => at?.[k] ?? '-').join();
    const mine = await five(await owner('GET', `users/${A}`));
    const theirs = await five(await until(() => owner('GET', `people/${A}`), (v) => v?.theme === 'ocean', 8000));
    const undo = edit.locator('[data-profile-undo]');
    check('flow: ready looks: saved: all five at once, for others too, with «Буцаах»', mine === 'aqua,sea,ocean,bubbles,sky' && theirs === mine && /Загвар: Ocean\./.test(await textOf(undo)) && (await edit.evaluate(() => document.activeElement?.dataset.tile)) === 'Бэлэн загвар', `${mine}; ${theirs}; ${await textOf(undo)}`);
    await undo.getByRole('button', {name: /Буцаах/}).click();
    const back = await five(await until(() => owner('GET', `users/${A}`), (v) => v?.frame === 'mint', 8000));
    const backSeen = await five(await until(() => owner('GET', `people/${A}`), (v) => v?.frame === 'mint', 8000));
    check('flow: ready looks: «Буцаах» puts all five back', back === 'mint,dusk,-,-,violet' && backSeen === back, `${back}; ${backSeen}`);
    check('flow: profile: no page errors (their own pages)', !own.errs.length && !edit.errs.length && !fresh.errs.length, [...own.errs, ...edit.errs, ...fresh.errs].join(' | '));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// «Өөрийн өнгө» (components/ColorMaker): two colours of one's own over the whole profile. A pair to start from, the ready
// pairs, the sliders by hand and by keyboard, the code, one colour alone, the dice, the parts it goes on, the banner's
// patterns and the rings; saved, seen by a classmate, taken back; the «Өөрийн» side of the other sheets; the colours of the
// student's own picture; an earned frame kept; every tap 44px, no sideways scroll, no axe problem, both looks. And, over
// hundreds of pairs, every text on such a card and every such name read (lib/own).
async function ownColorsFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const phone = devices['Pixel 7'];
  const PATHS = [`users/${A}`, `people/${A}`, `pub/${A}`, `medals/${A}`];
  const was = {};
  for (const x of PATHS) was[x] = await owner('GET', x);
  const pages = [];
  const open = async (user, look, url, local = {}) => {
    const pg = await login(b, user, phone, look, local);
    pages.push(pg);
    await pg.goto(`${B}${url}`);
    await pg.locator('main h1').waitFor({timeout: 15000});
    await sleep(1500);
    return pg;
  };
  const LOOKS = ['theme', 'banner', 'frame', 'accent'];
  const four = (v) => LOOKS.map((k) => v?.[k] ?? '-').join(' ');
  try {
    await owner('PATCH', `users/${A}`, {theme: null, banner: null, frame: null, accent: null, effect: null, photo: null});
    const pg = await open('chk1', 'dark', '/profile?edit=1');
    const d = pg.locator('[role=dialog]');
    const save = d.getByRole('button', {name: 'Хадгалах'});
    const sheet = async (tile) => {
      await pg.locator(`[data-tile="${tile}"]`).click();
      await d.waitFor();
      await sleep(500);
    };
    // What the profile on top of the sheet wears now.
    const worn = () =>
      pg.evaluate(() => {
        const top = document.querySelector('[role=dialog] [data-color-preview]');
        return {theme: top.querySelector('[data-profile-theme]').dataset.profileTheme, banner: top.querySelector('[data-banner]')?.dataset.banner, frame: top.querySelector('[data-frame]')?.dataset.frame ?? '', name: !!top.querySelector('.accent-two, .accent-name')};
      });
    const wells = () => d.locator('[data-well]').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor).join(' '));
    await sheet('Өөрийн өнгө');
    const first = await worn();
    const on = await d.locator('[data-pair][aria-pressed=true]').count();
    check('flow: own colours: opens with a pair on, on the card, the banner, the frame and the name at once, ready to save', /^c[0-9a-f]{6}-[0-9a-f]{6}$/.test(first.theme) && first.banner === `${first.theme}-glow` && first.frame === `${first.theme}-flow` && first.name && on === 1 && (await save.getAttribute('aria-disabled')) === null, `${JSON.stringify(first)}; ${on} on`);
    await d.locator('[data-pair="34d399-0ea5e9"]').click();
    const picked = await worn();
    check('flow: own colours: a ready pair: all four follow at once', picked.theme === 'c34d399-0ea5e9' && picked.banner === 'c34d399-0ea5e9-glow' && picked.frame === 'c34d399-0ea5e9-flow', JSON.stringify(picked));
    // The sliders by keyboard: each says what it is on; the second well is another colour.
    const hue = d.getByRole('slider', {name: 'Өнгө'});
    await hue.focus();
    const said = await hue.getAttribute('aria-valuetext');
    for (let i = 0; i < 3; i++) await pg.keyboard.press('ArrowRight');
    await pg.keyboard.press('PageUp');
    const [moved, saidNow] = [await worn(), await hue.getAttribute('aria-valuetext')];
    await d.getByRole('slider', {name: 'Цайвар'}).focus();
    await pg.keyboard.press('PageDown');
    const darker = await worn();
    check('flow: own colours: the sliders move the first colour by keyboard and say its name, the second stays', moved.theme !== picked.theme && moved.theme.endsWith('-0ea5e9') && !!said && !!saidNow && darker.theme !== moved.theme && darker.theme.endsWith('-0ea5e9'), `${said} → ${saidNow}; ${moved.theme}; ${darker.theme}`);
    // The code: a wrong one says so and changes nothing, a short one goes in with Enter.
    const code = d.locator('[data-code]');
    await code.fill('#zz');
    const wrong = await textOf(d.locator('[data-color-panel]'));
    const kept = (await worn()).theme;
    await code.fill('#f0a');
    await code.press('Enter');
    const short = (await worn()).theme;
    await d.locator('[data-well="2"]').click();
    await code.fill('#facc15');
    const long = (await worn()).theme;
    check('flow: own colours: the code: a wrong one says how it is written and changes nothing; «#f0a» with Enter, six digits at once, on the colour picked', /6 орон: 0–9, a–f/.test(wrong) && kept === darker.theme && short === 'cff00aa-0ea5e9' && long === 'cff00aa-facc15', `${kept}; ${short}; ${long}`);
    // One colour alone, and a second again; the dice.
    await d.locator('[data-one-color]').click();
    const one = await worn();
    const oneWell = await wells();
    await d.locator('[data-add-color]').click();
    const two = await worn();
    await d.locator('[data-dice]').click();
    const chance = await worn();
    check('flow: own colours: one colour alone, then two again; the dice gives another pair', one.theme === 'cff00aa-ff00aa' && oneWell === 'rgb(255, 0, 170)' && two.theme.startsWith('cff00aa-') && two.theme !== one.theme && chance.theme !== two.theme, `${one.theme}; ${two.theme}; ${chance.theme}`);
    // The parts, a pattern and a ring.
    await d.locator('[data-pair="38bdf8-6366f1"]').click();
    await d.locator('[data-part=accent]').click();
    await d.locator('[data-patterns] [data-style=steppe]').click();
    await d.locator('[data-rings] [data-style=double]').click();
    const made = await worn();
    const [patterns, rings] = [await d.locator('[data-patterns] button').count(), await d.locator('[data-rings] button').count()];
    check('flow: own colours: «Нэр» switched off leaves the name as it was; 16 patterns, 6 rings, the picked ones on', made.banner === 'c38bdf8-6366f1-steppe' && made.frame === 'c38bdf8-6366f1-double' && !made.name && patterns === 16 && rings === 6, `${JSON.stringify(made)}; ${patterns}; ${rings}`);
    // Nothing switched on: it says what to do and stays.
    for (const k of ['theme', 'banner', 'frame']) await d.locator(`[data-part=${k}]`).click();
    await save.click();
    const nothing = await textOf(d.getByRole('alert'));
    for (const k of ['theme', 'banner', 'frame']) await d.locator(`[data-part=${k}]`).click();
    check('flow: own colours: no part switched on: «Хадгалах» says what to pick and stays', /Юунд тавихаа сонго/.test(nothing) && (await d.count()) === 1, nothing);
    const taps = await smallTaps(pg, '[role=dialog]');
    const side = await sidewaysOf(pg);
    const axe = await axeOf(pg);
    check('flow: own colours: no tap under 44px, no sideways scroll at 320px or 200% text, no serious axe problem (dark)', !taps.length && side.w320 <= 1 && side.w200 <= 1 && !axe.length, `${taps.slice(0, 6).join(', ')} ${JSON.stringify(side)} ${axe.join(' | ')}`);
    // At 200% text what is on top goes by with the rest (it would cover the sheet); at the usual size it stays in sight.
    const stays = () =>
      pg.evaluate(async () => {
        const panel = document.querySelector('[role=dialog] .sheet-in');
        const [a, z] = [document.querySelector('.sheet-top'), document.querySelector('.sheet-foot')];
        panel.scrollTo(0, 300);
        await new Promise((r) => setTimeout(r, 200));
        const [p, x, y] = [panel, a, z].map((e) => e.getBoundingClientRect());
        panel.scrollTo(0, 0);
        return {top: Math.round(x.top - p.top), foot: Math.round(p.bottom - y.bottom)};
      });
    const usual = await stays();
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(400);
    const large = await stays();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await sleep(300);
    check('flow: own colours: the profile stays on top and «Хадгалах» at the bottom while the rest scrolls; not at 200% text', usual.top === 0 && Math.abs(usual.foot) <= 1 && large.top < 0, JSON.stringify({usual, large}));
    await save.click();
    await d.waitFor({state: 'detached', timeout: 8000}).catch(() => {});
    const want = 'c38bdf8-6366f1 c38bdf8-6366f1-steppe c38bdf8-6366f1-double -';
    const mine = four(await until(() => owner('GET', `users/${A}`), (v) => !!v?.theme, 8000));
    const theirs = four(await until(() => owner('GET', `people/${A}`), (v) => !!v?.theme, 8000));
    const undo = pg.locator('[data-profile-undo]');
    check('flow: own colours: saved for the profile and the directory, with «Буцаах», the focus back on the tile', mine === want && theirs === want && /Өөрийн өнгө хадгаллаа\./.test(await textOf(undo)) && (await pg.evaluate(() => document.activeElement?.dataset.tile)) === 'Өөрийн өнгө', `${mine}; ${theirs}; ${await textOf(undo)}`);
    // A classmate sees it: the card's edge and colours, the banner, the ring.
    const mate = await open('chk2', 'light', `/u/${A}`);
    const seen = await mate.evaluate(() => {
      const card = document.querySelector('main [data-profile-theme]');
      const s = getComputedStyle(card);
      return {theme: card.dataset.profileTheme, layers: s.backgroundImage.split('linear-gradient').length - 1, edge: s.borderTopWidth, banner: card.querySelector('[data-banner]')?.dataset.banner, frame: card.querySelector('[data-frame]')?.dataset.frame};
    });
    const mateAxe = await axeOf(mate);
    check('flow: own colours: a classmate sees them on the profile (light), no serious axe problem', seen.theme === 'c38bdf8-6366f1' && seen.layers === 2 && seen.edge === '2px' && seen.banner === 'c38bdf8-6366f1-steppe' && seen.frame === 'c38bdf8-6366f1-double' && !mateAxe.length, `${JSON.stringify(seen)} ${mateAxe.join(' | ')}`);
    await undo.getByRole('button', {name: /Буцаах/}).click();
    const back = four(await until(() => owner('GET', `users/${A}`), (v) => !v?.theme, 8000));
    check('flow: own colours: «Буцаах» takes all of it off', back === '- - - -', back);
    // Opened again: the last pair is offered; with a picture of their own, its colours too.
    const png = await pg.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = '#1d4ed8';
      x.fillRect(0, 0, 64, 40);
      x.fillStyle = '#f97316';
      x.fillRect(0, 40, 64, 24);
      return c.toDataURL('image/png');
    });
    await owner('PUT', `users/${A}/photo`, png);
    await sleep(600);
    await sheet('Өөрийн өнгө');
    const recent = await d.locator('[data-recent] [data-pair]').evaluateAll((els) => els.map((e) => e.dataset.pair));
    const from = await until(() => d.locator('[data-from-photo] [data-pair]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))), (v) => v.length > 0, 5000);
    check("flow: own colours: opened again, the last pair and the picture's own colours are offered", recent[0] === '38bdf8-6366f1' && from?.length === 1 && /Хөх|Цэнхэр/.test(from[0]) && /Улбар шар/.test(from[0]), `${recent.join()}; ${JSON.stringify(from)}`);
    await pg.keyboard.press('Escape');
    await d.waitFor({state: 'detached', timeout: 4000}).catch(() => {});

    // The other sheets' «Өөрийн» side: by the arrow keys, and back to what was picked before.
    await sheet('Frame');
    await d.getByRole('tab', {name: 'Энгийн'}).focus();
    await pg.keyboard.press('ArrowLeft');
    const tab = await pg.evaluate(() => ({on: document.querySelector('[role=dialog] [role=tab][aria-selected=true]')?.innerText, focus: document.activeElement?.innerText, frame: document.querySelector('[role=dialog] .sheet-top [data-frame]')?.dataset.frame, rings: document.querySelectorAll('[role=dialog] [data-rings] button').length}));
    await d.locator('[data-pair="facc15-f97316"]').click();
    await d.locator('[data-rings] [data-style=neon]').click();
    await save.click();
    await d.waitFor({state: 'detached', timeout: 8000}).catch(() => {});
    const frame = await until(() => owner('GET', `pub/${A}/frame`), (v) => !!v, 8000);
    check('flow: own colours: «Өөрийн» of the frames, by the arrow keys; saved, on the board too', tab.on === 'Өөрийн' && tab.focus === 'Өөрийн' && /^c[0-9a-f]{6}-[0-9a-f]{6}-flow$/.test(tab.frame) && tab.rings === 6 && frame === 'cfacc15-f97316-neon', `${JSON.stringify(tab)}; ${frame}`);
    await sheet('Картын өнгө');
    const themeNow = () => pg.evaluate(() => document.querySelector('[role=dialog] [data-style-preview] [data-profile-theme]').dataset.profileTheme);
    await d.getByRole('button', {name: 'Ocean', exact: true}).click();
    await d.getByRole('tab', {name: 'Өөрийн'}).click();
    const ownCard = await themeNow();
    await d.getByRole('tab', {name: 'Бэлэн'}).click();
    const ready = await themeNow();
    await d.getByRole('tab', {name: 'Өөрийн'}).click();
    const again = await themeNow();
    check("flow: own colours: the card's «Өөрийн» starts from the colours worn, «Бэлэн» gives back the one picked before", ownCard === 'cfacc15-f97316' && ready === 'ocean' && again === ownCard, `${ownCard}; ${ready}; ${again}`);
    await pg.keyboard.press('Escape');
    await d.waitFor({state: 'detached', timeout: 4000}).catch(() => {});
    await sheet('Нэрийн өнгө');
    await d.getByRole('tab', {name: 'Өөрийн'}).click();
    const nameTaps = await smallTaps(pg, '[role=dialog]');
    await save.click();
    await d.waitFor({state: 'detached', timeout: 8000}).catch(() => {});
    const accent = await until(() => owner('GET', `people/${A}/accent`), (v) => !!v, 8000);
    // In the class's list the letters are painted in the two colours.
    await mate.goto(`${B}/people`);
    await mate.getByText(/^Бүгд \(/).first().click();
    const painted = await until(() => mate.locator('.accent-two').first().evaluate((e) => getComputedStyle(e).backgroundClip, undefined, {timeout: 1500}).catch(() => ''), (v) => v === 'text', 8000);
    check("flow: own colours: the name's own colours: saved, painted in the students' list", accent === 'cfacc15-f97316' && painted === 'text' && !nameTaps.length, `${accent}; ${painted}; ${nameTaps.join(', ')}`);

    // An earned frame stays on until «Frame» is switched on.
    await owner('PUT', `medals/${A}/1700000000000_1A`, {test: '1A', place: 1});
    await owner('PATCH', `users/${A}`, {frame: 'gold', theme: null, banner: null, accent: null});
    const lit = await open('chk1', 'light', '/profile?edit=1', {'batnab.medalsSeen': JSON.stringify({[A]: ['1700000000000_1A']})});
    const ld = lit.locator('[role=dialog]');
    await lit.locator('[data-tile="Өөрийн өнгө"]').click();
    await ld.waitFor();
    await sleep(600);
    const parts = await ld.locator('[data-part]').evaluateAll((els) => els.map((e) => `${e.dataset.part}:${e.getAttribute('aria-pressed')}`).join());
    const goldOn = await ld.locator('[data-color-preview] [data-frame]').getAttribute('data-frame');
    const [litTaps, litAxe] = [await smallTaps(lit, '[role=dialog]'), await axeOf(lit)];
    check('flow: own colours: an earned frame stays on until «Frame» is switched on; the light look: no tap under 44px, no serious axe problem', parts === 'theme:true,banner:true,accent:true,frame:false' && goldOn === 'gold' && !litTaps.length && !litAxe.length, `${parts}; ${goldOn}; ${litTaps.join(', ')} ${litAxe.join(' | ')}`);

    // Every text on such a card, and such a name on it and in a list, over hundreds of pairs, the sharpest among them.
    const worst = await pg.evaluate(ownColorContrast, 240);
    const poor = Object.entries(worst.min).filter(([k, [v]]) => v < (/name on its card/.test(k) ? 4 : 4.5));
    check(`flow: own colours: over ${worst.pairs} pairs every text on the card reads (4.5:1; the big name 4:1), the name in a list too (4.5:1), both looks`, worst.pairs > 400 && !poor.length, poor.map(([k, v]) => `${k} ${v.join(' ')}`).join('; '));
    check('flow: own colours: no page errors', ![pg, mate, lit].some((x) => x.errs.length), [pg, mate, lit].flatMap((x) => x.errs).join(' | '));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}
// The page and an open sheet wider than the screen (0: fits), at 320px and at 390px with 200% text; put back after.
async function sidewaysOf(pg) {
  const vp = pg.viewportSize();
  const over = () =>
    pg.evaluate(() => {
      const d = document.documentElement;
      const panel = document.querySelector('[role=dialog] .sheet-in');
      return Math.max(d.scrollWidth - d.clientWidth, panel ? panel.scrollWidth - panel.clientWidth : 0);
    });
  await pg.setViewportSize({width: 320, height: 640});
  await sleep(400);
  const w320 = await over();
  await pg.setViewportSize({width: 390, height: 664});
  await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await sleep(500);
  const w200 = await over();
  await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
  await pg.setViewportSize(vp);
  await sleep(300);
  return {w320, w200};
}
async function axeOf(pg) {
  await pg.addScriptTag({content: AXE}).catch(() => {});
  return pg.evaluate(async () => (await window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, resultTypes: ['violations']})).violations.filter((v) => /serious|critical/.test(v.impact)).map((v) => `${v.id} ${v.nodes[0].target.join(' ')}`));
}
/** In the page: the least contrast of each kind of text on a card in own colours (and of the name), over many pairs. */
async function ownColorContrast(n) {
  const own = await import('/src/lib/own.ts');
  const {PAIRS, randomPair} = await import('/src/lib/ownPairs.ts');
  const {themeVars} = await import('/src/components/ProfileCard.tsx');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d', {willReadFrequently: true});
  const rgb = (color, under) => {
    g.clearRect(0, 0, 1, 1);
    for (const c of under ? [`rgb(${under.map(Math.round).join(',')})`, color] : [color]) {
      g.fillStyle = c;
      g.fillRect(0, 0, 1, 1);
    }
    return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const lum = (x) => {
    const [r, gr, bl] = x.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * gr + 0.0722 * bl;
  };
  const ratio = (x, y) => {
    const [a, d] = [lum(x), lum(y)].sort((q, w) => w - q);
    return (a + 0.05) / (d + 0.05);
  };
  let seed = 7;
  const hex = () => Math.floor(((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 16777216).toString(16).padStart(6, '0');
  const sharp = ['000000', 'ffffff', 'ff0000', '00ff00', '0000ff', 'ffff00', 'ff00ff', '00ffff', '808080', '7f7f00', '3f0000', 'ffff80', '000080'];
  const pairs = [...PAIRS, ...sharp.flatMap((x) => sharp.map((y) => [x, y])), ...Array.from({length: n}, () => [hex(), hex()]), ...Array.from({length: 40}, () => randomPair())];
  const min = {};
  const note = (k, v, pair) => {
    if (!min[k] || v < min[k][0]) min[k] = [+v.toFixed(2), pair.join('-')];
  };
  const host = document.body.appendChild(document.createElement('div'));
  const lookWas = document.documentElement.dataset.theme;
  const TEXTS = ['neutral-50', 'neutral-200', 'neutral-300', 'neutral-400', 'neutral-500', 'blue-300', 'blue-400', 'amber-300', 'orange-400', 'green-400'];
  for (const look of ['dark', 'light']) {
    if (look === 'light') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    const page = look === 'dark' ? [23, 23, 23] : [255, 255, 255];
    for (const pair of pairs) {
      const id = own.ownId(...pair);
      const el = host.appendChild(document.createElement('div'));
      el.className = 'profile-theme';
      for (const [k, x] of Object.entries(themeVars(id))) el.style.setProperty(k, x);
      el.innerHTML = `<i class="on-card"></i>${TEXTS.map((t) => `<i style="color:var(--color-${t})"></i>`).join('')}`;
      const s = getComputedStyle(el);
      const [a, m, z] = ['--card-1', '--card-2', '--card-3'].map((k) => rgb(s.getPropertyValue(k)));
      const mix = (x, y) => x.map((v, i) => (v + y[i]) / 2);
      const grounds = [a, mix(a, m), m, mix(m, z), z];
      const panel = getComputedStyle(el.children[0]).backgroundColor;
      const least = (color, list) => Math.min(...list.map((q) => ratio(rgb(color), q)));
      TEXTS.forEach((t, i) => {
        const color = getComputedStyle(el.children[i + 1]).color;
        note(`${look} ${t}`, least(color, grounds), pair);
        note(`${look} ${t} on a panel`, least(color, grounds.map((q) => rgb(panel, q))), pair);
      });
      const accent = own.pairAccent(id);
      for (const color of look === 'dark' ? (accent.stops ?? [accent.color]) : (accent.lightStops ?? [accent.light])) {
        note(`${look} name on its card`, least(color, grounds), pair);
        note(`${look} name in a list`, ratio(rgb(color), page), pair);
      }
      el.remove();
    }
  }
  host.remove();
  if (lookWas) document.documentElement.dataset.theme = lookWas;
  else delete document.documentElement.dataset.theme;
  return {pairs: pairs.length, min};
}

// ---- the problem bank (made up): «Алгебр» with 25 problems and «Тэгшитгэл» inside it, «ЭЕШ 2025» with two variants in it (the table).
// `chk1` has answered 12 (three today, four yesterday, two the day before, three three days ago), `chk2` none.
const BANKS = {all: 'chkbA', sub: 'chkbS', year: 'chkbY', ya: 'chkbYA', yb: 'chkbYB'};
const BANK_PATHS = ['bankFolders', 'bankProblems', 'bankKeys', 'bankStats', 'classDays', 'stats', 'bankAnswers'];
async function seedBank(o) {
  const [A, C, now] = [o.A.localId, o.C.localId, Date.now()];
  const was = {};
  for (const x of BANK_PATHS) was[x] = await owner('GET', x);
  const pid = (fid, i) => `${fid}-${String(i).padStart(2, '0')}`;
  const folders = {
    [BANKS.all]: {name: 'Алгебр', parent: '', at: now, published: true},
    [BANKS.sub]: {name: 'Тэгшитгэл', parent: BANKS.all, at: now + 1, published: true},
    [BANKS.year]: {name: 'ЭЕШ 2025', parent: '', at: now + 2, published: true},
    [BANKS.ya]: {name: 'A хувилбар', parent: BANKS.year, at: now + 3, published: true},
    [BANKS.yb]: {name: 'Б хувилбар', parent: BANKS.year, at: now + 4, published: true},
  };
  const problems = {};
  const keys = {};
  // `n` problems: every 5th a written answer, every 8th (from the 3rd) a part-2 problem, the rest a choice.
  const make = (fid, n, word) => {
    problems[fid] = {};
    keys[fid] = {};
    for (let i = 1; i <= n; i++) {
      const kind = i % 5 === 0 ? 'answer' : i % 8 === 3 ? 'boxes' : 'choice';
      problems[fid][pid(fid, i)] = {
        text: `${word} ${i}: $x+${i}=${i + 2}$ бол $x$ хэд вэ?`,
        kind,
        at: now + i,
        ...(kind === 'choice' ? {choices: {A: '1', B: '2', C: '3', D: '4'}} : {}),
        ...(kind === 'boxes' ? {boxes: 'a bc'} : {}),
      };
      keys[fid][pid(fid, i)] = kind === 'answer' ? '25' : kind === 'boxes' ? '2 31' : 'B';
    }
  };
  make(BANKS.all, 25, 'Алгебр');
  make(BANKS.sub, 4, 'Тэгшитгэл');
  make(BANKS.ya, 5, 'Хувилбар А');
  make(BANKS.yb, 5, 'Хувилбар Б');
  const mine = {};
  const said = (fid, i, ago) => {
    const kind = problems[fid][pid(fid, i)].kind;
    mine[pid(fid, i)] = {a: kind === 'answer' ? (i % 2 ? '25' : '24') : kind === 'boxes' ? '2 31' : i % 2 ? 'B' : 'C', at: now - ago * DAY, fid};
  };
  [1, 2, 4].forEach((i) => said(BANKS.all, i, 0));
  [6, 7, 9, 10].forEach((i) => said(BANKS.all, i, 1));
  [11, 12].forEach((i) => said(BANKS.all, i, 2));
  [1, 2, 3].forEach((i) => said(BANKS.sub, i, 3));
  await owner('PUT', 'bankFolders', folders);
  await owner('PUT', 'bankProblems', problems);
  await owner('PUT', 'bankKeys', keys);
  for (const x of ['bankStats', 'bankAnswers', `stats/${A}`, `stats/${C}`]) await owner('DELETE', x);
  await owner('PUT', `bankAnswers/${A}`, mine);
  return {was, answered: Object.keys(mine).length};
}
async function clearBank(o, was) {
  for (const x of BANK_PATHS) await (was[x] === null ? owner('DELETE', x) : owner('PUT', x, was[x]));
}

// «Бодлогын сан» (/bank) with that data, on a phone: short (the height of the page's own box at 412px, the first problem and the
// daily card near the top, the heading one line), «Миний ахиц» one folded line (44px, chevron) opening to the same numbers, every
// tap 44px (the page, the progress open, a folder, today's ten, the table), the headings in order, no name cut with «…», no sideways
// scroll (320px, 200% text), nothing wrong shown and the heading at once while the database is 5s late (a pulse, never «…»), the
// ЭЕШ table opens a folder, the teacher's preview, no heavy part loaded; and nothing written before the session is live (an
// answer, the streak) and then once.
async function bankFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const phone = devices['Pixel 7'];
  const mainOf = (pg) => textOf(pg.locator('main'));
  const heads = (pg) => pg.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')].map((h) => ({level: +h.tagName[1], text: h.innerText.replace(/\s+/g, ' ').trim() || h.textContent.trim()})));
  const boxOf = (pg) => pg.locator('[data-student-bank]').evaluate((e) => Math.round(e.getBoundingClientRect().height), undefined, {timeout: 3000}).catch(() => -1);
  const topOf = (pg, sel) => pg.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY), undefined, {timeout: 3000}).catch(() => -1);
  const heightOf = (pg, sel) => pg.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().height), undefined, {timeout: 3000}).catch(() => -1);
  const LOADED = (v) => /\d\/10/.test(v) && /Нийт 1[23]/.test(v) && /ЭЕШ|Он/.test(v);
  const open = async (pg, url, pred, ms = 15000) => {
    await pg.goto(`${B}${url}`);
    await until(() => mainOf(pg), pred, ms);
    await sleep(1000);
  };
  // The page wider than the screen (0: fits), at 320px and at 390px with 200% text; the size is put back.
  const sideways = async (pg) => {
    const vp = pg.viewportSize();
    const wide = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await pg.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const w320 = await wide();
    await pg.setViewportSize({width: 390, height: 664});
    await pg.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const w200 = await wide();
    await pg.evaluate(() => (document.documentElement.style.fontSize = ''));
    await pg.setViewportSize(vp);
    await sleep(300);
    return {w320, w200};
  };
  const ellipsed = (pg) => pg.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth).map((e) => (e.innerText || '').slice(0, 20)));
  const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const pages = [];
  const login2 = async (user, look = 'dark', local = {}, device = phone) => {
    const pg = await login(b, user, device, look, local);
    pages.push(pg);
    return pg;
  };
  let kept = null;
  try {
    const bank = await seedBank(o);
    kept = bank.was;
    // A student who has answered nothing (the second case): the card and the folders, no progress.
    const none = await login2('chk2');
    await open(none, '/bank', (v) => /0\/10/.test(v) && /Алгебр/.test(v));
    const noneBox = await boxOf(none);
    note(`bank: 412px dark, no answers: page box ${noneBox}px`);
    check('flow: bank: with no answers the page is 335px or less at 412px (card, table and folder), and has no «Миний ахиц»', noneBox > 0 && noneBox <= 335 && (await none.locator('[data-bank-progress-card]').count()) === 0, `${noneBox}px`);
    const noneCard = await textOf(none.locator('[data-daily-card]'));
    check('flow: bank: the daily card says «Өнөөдрийн 10 бодлого» and 0/10, and no more than that: no «…», no emoji', /^Өнөөдрийн 10 бодлого 0\/10/.test(noneCard) && !/…|\p{Extended_Pictographic}/u.test(noneCard) && noneCard.length < 60, noneCard);
    const noneTaps = await smallTaps(none, 'main');
    check('flow: bank: no tap under 44px at the top of the page (no answers)', !noneTaps.length, noneTaps.slice(0, 8).join(', '));
    await open(none, '/bank?folder=chkbA', (v) => /25 бодлого · 0 бодсон/.test(v));
    const noneFirst = await topOf(none, '[data-bank-card]');
    check('flow: bank: the first problem of a folder is within 325px of the top of the page at 412px (no answers)', noneFirst > 0 && noneFirst <= 325, `${noneFirst}px`);
    await none.context().close();

    // A student who has answered 12.
    const asked = [];
    // Today's ten kept on this phone: two of the three answered today and eight not yet answered (the pick is by the student's
    // random id otherwise, so how many answered ones land in the ten would change from run to run).
    const tenA = [1, 2, 13, 14, 16, 17, 18, 21, 22, 23].map((i) => `${BANKS.all}-${String(i).padStart(2, '0')}`);
    const dark = await login2('chk1', 'dark', {'batnab.bankDaily': JSON.stringify({uid: A, day, ids: tenA})});
    dark.on('request', (r) => asked.push(r.url()));
    await open(dark, '/bank', LOADED);
    const box = await boxOf(dark);
    const headBox = await heightOf(dark, '[data-bank-head]');
    const cardTop = await topOf(dark, '[data-daily-card]');
    const cardBox = await heightOf(dark, '[data-daily-card]');
    note(`bank: 412px dark, 12 answers: page box ${box}px, heading ${headBox}px, daily card at ${cardTop}px (${cardBox}px tall)`);
    check('flow: bank: the page is 400px or less at 412px with 12 answers (card, folded progress, table, folder)', box > 0 && box <= 400, `${box}px`);
    check('flow: bank: the heading is one line (44px or less, no sentence under it for a student)', headBox > 0 && headBox <= 44, `${headBox}px`);
    check('flow: bank: today\'s ten are one short line (70px or less) and near the top (within 190px)', cardBox > 0 && cardBox <= 70 && cardTop > 0 && cardTop <= 190, `${cardBox}px tall at ${cardTop}px`);
    const card = await textOf(dark.locator('[data-daily-card]'));
    check('flow: bank: the card reads «Өнөөдрийн 10 бодлого 2/10» and a way in, with no «…» and no emoji', /^Өнөөдрийн 10 бодлого 2\/10 Үргэлжлүүлэх$/.test(card) && !/…|\p{Extended_Pictographic}/u.test(card), card);
    // «Миний ахиц»: one folded line, 44px, a chevron; the numbers inside are the line's.
    const prog = dark.locator('[data-bank-progress-card] details');
    const sum = prog.locator('summary');
    const info = await sum.evaluate((s) => ({height: Math.round(s.getBoundingClientRect().height), svgs: s.querySelectorAll('svg').length, marker: getComputedStyle(s).listStyleType, text: s.innerText.replace(/\s+/g, ' ').trim(), open: s.parentElement.open}), undefined, {timeout: 3000}).catch(() => null);
    const week = Number(await textOf(prog.locator('[data-week]')));
    const total = Number(await textOf(prog.locator('[data-total]')));
    check('flow: bank: «Миний ахиц» is one folded line: «Энэ долоо хоногт N бодлого · Нийт 12», 44px, a chevron, no marker, closed', !!info && /^Энэ долоо хоногт \d+ бодлого · Нийт 12/.test(info.text) && total === 12 && info.height >= 43.5 && info.height <= 60 && info.svgs >= 2 && info.marker === 'none' && !info.open, JSON.stringify(info));
    check('flow: bank: the days and the recent folders are not shown while it is closed', (await dark.locator('[data-day]:visible').count()) === 0 && (await dark.locator('[data-recent]:visible').count()) === 0);
    const closedTaps = await smallTaps(dark, 'main');
    check('flow: bank: no tap under 44px in the page (progress closed)', !closedTaps.length, closedTaps.slice(0, 8).join(', '));
    await sum.click({timeout: 3000}).catch(() => {});
    await sleep(300);
    const days = await dark.locator('[data-day]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-n'))));
    const recent = await dark.locator('[data-recent]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-recent')} ${e.innerText.replace(/\s+/g, ' ').trim()}`));
    check(
      'flow: bank: opened it shows the 7 days (adding up to the week\'s number) and the two folders worked in last with 9/25 and 3/4',
      (await prog.evaluate((d) => d.open, undefined, {timeout: 3000}).catch(() => false)) && days.length === 7 && days.reduce((a, n) => a + n, 0) === week && week >= 3 && recent.length === 2 && /9\/25/.test(recent.join('|')) && /3\/4/.test(recent.join('|')),
      `${week}; ${days}; ${recent.join(' | ')}`,
    );
    const openTaps = await smallTaps(dark, 'main');
    check('flow: bank: no tap under 44px in the page (progress open)', !openTaps.length, openTaps.slice(0, 8).join(', '));
    const hs = await heads(dark);
    const seenHeads = hs.map((h) => `h${h.level} ${h.text}`).join(' | ');
    check('flow: bank: one h1 «Бодлогын сан», then h2 «Миний ахиц», h3 «Сүүлд бодсон», no level skipped', hs[0]?.level === 1 && hs.filter((h) => h.level === 1).length === 1 && hs.every((h, i) => i === 0 || h.level - hs[i - 1].level <= 1) && /h2 Миний ахиц/.test(seenHeads) && /h3 Сүүлд бодсон/.test(seenHeads), seenHeads);
    const side = await sideways(dark);
    check('flow: bank: no sideways scroll at 320px or 200% text (progress open)', side.w320 <= 1 && side.w200 <= 1, JSON.stringify(side));
    // The table: a cell opens its folder, the year opens the year's folder.
    await prog.evaluate((d) => (d.open = false), undefined, {timeout: 3000}).catch(() => {});
    const year = dark.locator('[data-exam-table] tbody th button');
    const yearBox = await year.boundingBox({timeout: 3000}).catch(() => null);
    const cellA = dark.locator('[data-variant="2025A"]');
    check('flow: bank: the table shows 2025 with A and B, counts 0/5, the year a 44px button', (await dark.locator('[data-variant]').count()) === 2 && /0\/5/.test(await textOf(cellA)) && !!yearBox && yearBox.height >= 43.5 && yearBox.width >= 43.5, `${await textOf(cellA)}; ${JSON.stringify(yearBox)}`);
    await cellA.click({timeout: 3000}).catch(() => {});
    await until(() => mainOf(dark), (v) => /5 бодлого · 0 бодсон/.test(v));
    check('flow: bank: a table cell opens that variant\'s folder with its 5 problems', /folder=chkbYA/.test(dark.url()) && (await dark.locator('[data-bank-card]').count()) === 5, dark.url());
    await dark.goBack();
    await until(() => mainOf(dark), LOADED);
    await year.click({timeout: 3000}).catch(() => {});
    await until(() => dark.locator('[data-folder]').count(), (n) => n === 2 && /folder=chkbY$/.test(dark.url()));
    check('flow: bank: the year opens the year\'s folder: its two variants as folders', /folder=chkbY$/.test(dark.url()) && (await dark.locator('[data-folder]').count()) === 2, dark.url());
    // A folder: the first problem near the top, the headings, the taps (a choice, a written answer, a part-2 problem), no heavy part.
    await open(dark, '/bank?folder=chkbA', (v) => /25 бодлого · 9 бодсон/.test(v));
    const first = await topOf(dark, '[data-bank-card]');
    const folderBox = await boxOf(dark);
    note(`bank: folder of 25 problems: first problem at ${first}px, page box ${folderBox}px`);
    check('flow: bank: in a folder the first problem is within 325px of the top of the page at 412px', first > 0 && first <= 325, `${first}px`);
    const fh = (await heads(dark)).map((h) => `h${h.level} ${h.text}`).join(' | ');
    check('flow: bank: a folder\'s headings: h1, then its name as h2, no level skipped', /^h1 Бодлогын сан \| h2 Алгебр/.test(fh), fh);
    const folderTaps = await smallTaps(dark, 'main');
    check('flow: bank: no tap under 44px in a folder (20 problems: choices, a written answer, part-2 cells and keys, «Шалгах»)', !folderTaps.length, folderTaps.slice(0, 8).join(', '));
    const folderSide = await sideways(dark);
    check('flow: bank: no sideways scroll in a folder at 320px or 200% text', folderSide.w320 <= 1 && folderSide.w200 <= 1, JSON.stringify(folderSide));
    await open(dark, '/bank?daily=1', (v) => /\d+\/10 бодсон/.test(v));
    const dailyHeads = (await heads(dark)).map((h) => `h${h.level} ${h.text}`).join(' | ');
    check('flow: bank: today\'s ten: h1, then h2 «Өнөөдрийн 10 бодлого», no level skipped', /^h1 Бодлогын сан \| h2 Өнөөдрийн 10 бодлого/.test(dailyHeads), dailyHeads);
    const dailyTaps = await smallTaps(dark, 'main');
    check('flow: bank: no tap under 44px in today\'s ten (the way back, the problems)', !dailyTaps.length, dailyTaps.slice(0, 8).join(', '));
    const dailySide = await sideways(dark);
    check('flow: bank: no sideways scroll in today\'s ten at 320px or 200% text', dailySide.w320 <= 1 && dailySide.w200 <= 1, JSON.stringify(dailySide));
    const heavy = asked.filter((u) => /pdf|ocr|English|buddyStats/.test(u));
    check('flow: bank: the page loads no PDF reader, text reader, English page or buddy numbers', !heavy.length, heavy.join(' '));
    // Nothing cut with «…»: a folder with a long name, in the list, the path and the recent folders, at 320px.
    const longName = 'Тэгшитгэл ба тэнцэтгэл биш: маш урт нэртэй хавтас, багтахгүй бол мөр шилжинэ';
    await owner('PUT', `bankFolders/${BANKS.sub}/name`, longName);
    await open(dark, '/bank?folder=chkbA', (v) => /маш урт нэртэй/.test(v));
    await dark.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const cutList = await ellipsed(dark);
    const nameShown = await dark.locator(`[data-folder=${BANKS.sub}]`).evaluate((e) => e.innerText.includes('шилжинэ'), undefined, {timeout: 3000}).catch(() => false);
    await open(dark, '/bank', (v) => /2\/10/.test(v));
    await dark.locator('[data-bank-progress-card] summary').click({timeout: 3000}).catch(() => {});
    await sleep(400);
    const cutRoot = await ellipsed(dark);
    const recentShown = await dark.locator(`[data-recent=${BANKS.sub}]`).evaluate((e) => e.innerText.includes('шилжинэ'), undefined, {timeout: 3000}).catch(() => false);
    const longSide = await dark.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await dark.setViewportSize({width: 412, height: 839});
    await owner('PUT', `bankFolders/${BANKS.sub}/name`, 'Тэгшитгэл');
    check('flow: bank: a long folder name wraps whole in the list, the path and the recent folders: nothing cut with «…», no sideways scroll at 320px', !cutList.length && !cutRoot.length && nameShown && recentShown && longSide <= 1, `${cutList}; ${cutRoot}; ${nameShown}; ${recentShown}; ${longSide}`);

    // Answering: a choice saves, says right or wrong, and the progress counts it.
    await open(dark, '/bank?folder=chkbYA', (v) => /5 бодлого · 0 бодсон/.test(v));
    const cardOf = dark.locator('[data-bank-card]').first();
    await cardOf.getByRole('button', {name: /^Б/}).click({timeout: 3000}).catch(() => {});
    await cardOf.getByRole('button', {name: 'Шалгах'}).click({timeout: 3000}).catch(() => {});
    const saved = await until(() => owner('GET', `bankAnswers/${A}/${BANKS.ya}-01`), (v) => !!v, 8000);
    await until(() => mainOf(dark), (v) => /Зөв!/.test(v), 6000);
    check('flow: bank: answering a problem saves it (once, as picked) and says «Зөв!», and the folder counts it', saved?.a === 'B' && saved?.fid === BANKS.ya && /5 бодлого · 1 бодсон/.test(await mainOf(dark)) && /Зөв!/.test(await mainOf(dark)), JSON.stringify(saved));
    check('flow: bank: no page errors (dark)', !dark.errs.length, dark.errs.join(' | '));

    // The teacher's preview: the heading and its one note, the folders, no card; «?daily=1» says it is each student's own.
    const teach = await login2('chkt', 'light', {}, {viewport: {width: 1280, height: 900}});
    await open(teach, '/bank', (v) => /Алгебр/.test(v) && /Он/.test(v));
    const note1 = await textOf(teach.locator('[data-bank-head]'));
    check('flow: bank: the teacher\'s preview: the heading with one short note, the table and the folder, no daily card or progress', /^Бодлогын сан Сурагчид нийтэлсэн хавтсыг л харна\./.test(note1) && note1.length < 130 && (await teach.locator('[data-daily-card], [data-bank-progress-card]').count()) === 0 && (await teach.locator('[data-variant]').count()) === 2 && /0\/5|5/.test(await textOf(teach.locator('[data-variant="2025A"]'))), note1);
    await open(teach, '/bank?daily=1', (v) => /сурагч бүрд өөр/.test(v));
    check('flow: bank: the teacher\'s «?daily=1» says the ten are each student\'s own', /Өнөөдрийн 10 бодлого сурагч бүрд өөр гарна\./.test(await mainOf(teach)));
    await open(teach, '/bank?folder=chkbA', (v) => /25 бодлого/.test(v));
    check('flow: bank: the teacher sees the problems without a count of answers or a way to answer', (await teach.locator('[data-bank-card]').count()) === 20 && !/бодсон/.test(await mainOf(teach)) && (await teach.getByRole('button', {name: 'Шалгах'}).count()) === 0, await textOf(teach.locator('[data-bank-progress]')));
    check('flow: bank: no page errors (teacher)', !teach.errs.length, teach.errs.join(' | '));
    await teach.context().close();

    // The database 5s late: the heading is there at once from the saved session; pulses stand in; nothing wrong is said on the way
    // (no «nothing published», «all done», «0 done», «folder not found»), and no «…» is shown.
    const wrong = /Бүгдийг нь бодсон|Энэ хавтас олдсонгүй|Энэ хавтсанд бодлого алга|[^1-9]0 бодсон|Одоогоор бодлого алга|…/;
    const watch = (pg) =>
      pg.addInitScript((src) => {
        window.__wrong = '';
        new MutationObserver(() => {
          // (Before the saved session is read, the whole page says «Ачаалж байна…»: every page does, and has no heading yet.)
          if (!document.querySelector('main h1')) return;
          const m = (document.querySelector('main')?.textContent ?? '').match(new RegExp(src));
          if (m && !window.__wrong.includes(m[0])) window.__wrong += `${m[0]} | `;
        }).observe(document, {childList: true, subtree: true, characterData: true});
      }, wrong.source);
    for (const [url, arrived, what] of [
      ['/bank', LOADED, 'the page'],
      ['/bank?folder=chkbA', (v) => /25 бодлого · 9 бодсон/.test(v), 'a folder'],
      ['/bank?daily=1', (v) => /\d+\/10 бодсон/.test(v), 'today\'s ten'],
    ]) {
      const late = await login2('chk1');
      const held = await holdBack(late, /./, 5000);
      await watch(late);
      const t0 = Date.now();
      await late.goto(`${B}${url}`);
      const frame = await late.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t0, () => null);
      await sleep(1200);
      const early = frame === null ? '' : await mainOf(late);
      const pulses = frame === null ? 0 : await late.locator('main .animate-pulse, main [data-waiting]').count();
      check(
        `flow: bank: database 5s late, ${what}: the heading shows within 2s, a pulse stands in, no wrong sentence and no «…» (also on the way)`,
        frame !== null && frame < 2000 && /Бодлогын сан/.test(early) && pulses >= 1 && !wrong.test(early) && !(await late.evaluate(() => window.__wrong)),
        `${frame}ms; ${pulses} pulses; wrong: ${await late.evaluate(() => window.__wrong)}; ${early.slice(0, 200)}`,
      );
      const there = await until(() => mainOf(late), arrived, 20000);
      await sleep(500);
      check(`flow: bank: database 5s late, ${what}: then it comes, nothing wrong was shown on the way, no page errors`, held.size > 0 && arrived(there) && !(await late.evaluate(() => window.__wrong)) && !late.errs.length, `${there.slice(0, 200)}; wrong: ${await late.evaluate(() => window.__wrong)}; ${late.errs.join(' | ')}`);
      await late.context().close();
    }

    // Nothing is written before the session is live: its replies (the profile) held 6s, the rest comes at once.
    // An answer: «Шалгах» pressed at once says it is connecting, writes nothing and keeps the pick; later it writes, once.
    const sent = [];
    const gate = await login2('chk1');
    const heldGate = await holdBack(gate, /users\/|admins\//, 7000, sent);
    await gate.goto(`${B}/bank?folder=chkbYB`);
    const gateCard = gate.locator('[data-bank-card]').first();
    await gateCard.waitFor({timeout: 6000}).catch(() => {});
    await gateCard.getByRole('button', {name: /^Б/}).click({timeout: 3000}).catch(() => {});
    await gateCard.getByRole('button', {name: 'Шалгах'}).click({timeout: 3000}).catch(() => {});
    await sleep(800);
    const wrote = () => sent.filter((m) => m.a !== 'q' && new RegExp(`bankAnswers/${A}`).test(`${m.p},${m.keys}`));
    const early2 = await textOf(gateCard);
    check(
      'flow: bank: an answer pressed before the session is live writes nothing, says «Холбогдож байна», and keeps the pick',
      heldGate.size > 0 && wrote().length === 0 && /Холбогдож байна/.test(early2) && (await gateCard.getByRole('button', {name: /^Б/}).getAttribute('aria-pressed')) === 'true' && (await owner('GET', `bankAnswers/${A}/${BANKS.yb}-01`)) === null,
      `${wrote().length} writes; ${early2.slice(0, 200)}`,
    );
    await sleep(7500);
    await gateCard.getByRole('button', {name: 'Шалгах'}).click({timeout: 3000}).catch(() => {});
    const gated = await until(() => owner('GET', `bankAnswers/${A}/${BANKS.yb}-01`), (v) => !!v, 8000);
    check('flow: bank: once the session is live the same «Шалгах» saves the answer, once', gated?.a === 'B' && wrote().length === 1, `${JSON.stringify(gated)}; ${wrote().length} writes`);
    await gate.context().close();

    // The streak: all of today's ten done (kept as today's ten on the phone), the day counted once the session is live, and once.
    const ids = Array.from({length: 10}, (_, i) => `${BANKS.all}-${String(i + 11).padStart(2, '0')}`);
    const yesterday = new Date(Date.now() + 8 * 3600e3 - DAY).toISOString().slice(0, 10);
    await owner('PUT', `bankAnswers/${C}`, Object.fromEntries(ids.map((id) => [id, {a: 'B', at: Date.now(), fid: BANKS.all}])));
    await owner('PUT', `stats/${C}`, {streak: 2, best: 2, last: yesterday, learned: 0, days: {}});
    const sent2 = [];
    const streak = await login2('chk2', 'dark', {'batnab.bankDaily': JSON.stringify({uid: C, day, ids})});
    const held2 = await holdBack(streak, /users\/|admins\//, 7000, sent2);
    await streak.goto(`${B}/bank`);
    await until(() => streak.locator('[data-daily-card]').getAttribute('data-daily-card', {timeout: 1000}).catch(() => ''), (v) => v === '10/10', 6000);
    await sleep(3000);
    // (The season's points, while there is one, are a write of their own: lib/ayan keepPoints.)
    const statsWrites = () => sent2.filter((m) => m.a !== 'q' && !/\/ayan\//.test(m.p) && new RegExp(`stats/${C}`).test(`${m.p},${m.keys}`));
    const before = statsWrites().length;
    const countedEarly = await owner('GET', `stats/${C}/last`);
    check('flow: bank: all ten done: the day is not counted for the streak before the session is live', held2.size > 0 && before === 0 && countedEarly === yesterday, `${before} writes; last ${countedEarly}`);
    const counted = await until(() => owner('GET', `stats/${C}`), (v) => v?.last === day, 15000);
    await sleep(2000);
    check('flow: bank: once the session is live the day is counted once: streak 3, one write', counted?.last === day && counted?.streak === 3 && statsWrites().length === 1, `${JSON.stringify(counted)}; ${statsWrites().length} writes`);
    check('flow: bank: no page errors (streak)', !streak.errs.length, streak.errs.join(' | '));
    await streak.context().close();
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    if (kept) await clearBank(o, kept);
  }
}

// The narrowest phone with large text (320px, 200%), with a student's data in: no student page is wider than the screen, not
// by a pixel (the header's and the bottom bar's buttons included: they stay 44px or more).
async function narrowFlow(b, o) {
  // (The notebook takes in the made-up attempts' mistakes when its pages open: put back after, the later flows count it.)
  const notebook = `mistakes/${o.A.localId}`;
  const noted = await owner('GET', notebook);
  const games = await seedGames(o);
  const {was, seen} = await seedProfile(o);
  const p = await login(b, 'chk1', devices['Pixel 7'], 'dark', {'batnab.medalsSeen': JSON.stringify({[o.A.localId]: seen})});
  try {
    await p.setViewportSize({width: 320, height: 640});
    const wide = {};
    const small = [];
    const thin = [];
    for (const u of ['/', '/daily', '/mistakes', '/topics', '/games', '/profile', '/settings', '/bank']) {
      await p.goto(B + u);
      await p.locator('main').waitFor();
      await sleep(2200);
      await p.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      await sleep(600);
      wide[u] = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      small.push(...(await smallTaps(p, 'header')), ...(await smallTaps(p, '[data-bottom-bar]')));
      thin.push(...(await squeezed(p)).map((x) => `${u}: ${x}`));
      await p.evaluate(() => (document.documentElement.style.fontSize = ''));
    }
    check('flow: narrow: at 320px with 200% text, home, /daily, /mistakes, /topics, /games, /profile, /settings and /bank don\'t scroll sideways at all', Object.values(wide).every((w) => w === 0), JSON.stringify(wide));
    check('flow: narrow: no text squeezed into a narrow column there', !thin.length, thin.slice(0, 8).join('; '));
    check('flow: narrow: the header\'s and the bottom bar\'s buttons are 44px or more there', !small.length, [...new Set(small)].join(', '));
    check('flow: narrow: no page errors', !p.errs.length, p.errs.join(' | '));
  } finally {
    await p.context().close();
    await clearProfile(o, was);
    await clearGames(o, games);
    await (noted === null ? owner('DELETE', notebook) : owner('PUT', notebook, noted));
  }
}

// The class leader's page (/lead): what waits comes first; a classmate's question is explained, a note put up and taken
// down, one classmate reminded and a mistake reported, a press or two each; a button pressed with something missing says
// what; nothing wider than the smallest phone with twice the text; anyone else is told whose page it is.
async function leadFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const now = Date.now();
  const paths = [`users/${A}`, `users/${C}`, `questions/${C}`, `reports/${A}`, 'classRoster/CA', 'classWork/CA', 'classNotes/CA', 'classNudges/CA', 'classReminders/CA', 'helpQueue/CA'];
  const was = await Promise.all(paths.map((x) => owner('GET', x)));
  const pages = [];
  try {
    await owner('PATCH', `users/${A}`, {lead: true});
    await owner('PATCH', `users/${C}`, {class: 'CA'});
    for (const x of paths.slice(3)) await owner('DELETE', x);
    await owner('PUT', 'classRoster/CA', {[A]: 'Нэг Сурагч', [C]: 'Хоёр Сурагч'});
    const asked = {text: 'Яагаад 25 гэж?', at: now - 3600e3, ctx: {s: 'p', t: 'CHK', q: 'c2'}};
    const label = 'Шалгах сэдэв · 2-р бодлого';
    await owner('PUT', `questions/${C}/chkL`, {...asked, ctx: {...asked.ctx, label}, help: 'CA'});
    await owner('PUT', 'helpQueue/CA/chkL', {...asked, uid: C, name: 'Хоёр Сурагч', label});
    const p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    pages.push(p);
    const press = (name) => p.getByRole('button', {name}).first().dispatchEvent('click');
    const said = (re) => until(() => textOf(p.locator('main')), (v) => re.test(v), 5000);

    await p.goto(`${B}/lead`);
    const parts = p.locator('[data-lead-parts] li');
    const first = await until(() => textOf(parts.first()), (v) => /1 асуулт/.test(v), 15000);
    check('flow: lead: the overview: the part with a question waiting comes first, all four there', /^Ангидаа туслах 1 асуулт тайлбар хүлээж байна/.test(first) && (await parts.count()) === 4, `${first}; ${await parts.count()}`);

    await parts.first().getByRole('link').click();
    await p.getByRole('textbox', {name: 'Тайлбар'}).waitFor({timeout: 15000});
    await press('Тайлбар илгээх');
    const empty = await said(/Эхлээд тайлбараа бичээрэй/);
    await p.getByRole('textbox', {name: 'Тайлбар'}).fill('Тавыг таваар үржүүлнэ.');
    await press('Тайлбар илгээх');
    const told = await until(() => owner('GET', `questions/${C}/chkL/peer/text`), (v) => !!v, 8000);
    const none = await said(/Ангийнхны чинь асуулт энд гарна/);
    check('flow: lead: a question: nothing written: it says so; written: it goes to the one who asked, and off the waiting ones', /Эхлээд тайлбараа/.test(empty) && told === 'Тавыг таваар үржүүлнэ.' && /энд гарна/.test(none), `${told}; ${none.slice(0, 160)}`);

    await p.goto(`${B}/lead?tab=notes`);
    await p.getByRole('textbox', {name: 'Зарлал'}).waitFor({timeout: 15000});
    await press('Зарлал тавих');
    const blank = await said(/Эхлээд зарлалаа бичээрэй/);
    await p.getByRole('textbox', {name: 'Зарлал'}).fill('Маргааш 2-р цагт тесттэй');
    await press('Зарлал тавих');
    const up = await until(() => owner('GET', `classNotes/CA/${A}1/text`), (v) => !!v, 8000);
    await p.getByRole('button', {name: 'Зарлалаа устгах'}).click({timeout: 8000}).catch(() => {});
    const down = await until(() => owner('GET', 'classNotes/CA'), (v) => v === null, 8000);
    check('flow: lead: a note: nothing written: it says so; written: up for the class; taken down', /Эхлээд зарлалаа/.test(blank) && up === 'Маргааш 2-р цагт тесттэй' && down === null, `${up}; ${JSON.stringify(down)}`);

    await p.goto(`${B}/lead?tab=tasks`);
    await p.getByRole('button', {name: 'Сануулах: Хоёр Сурагч'}).first().click({timeout: 15000}).catch(() => {});
    const nudged = await until(() => owner('GET', `classNudges/CA/${C}/chkA/by`), (v) => !!v, 8000);
    const after = await said(/-д сануулсан/);
    check('flow: lead: one classmate reminded of an assignment, not again at once', nudged === A && /-д сануулсан/.test(after) && !(await p.getByRole('button', {name: 'Сануулах: Хоёр Сурагч'}).count()), `${nudged}; ${after.slice(0, 200)}`);

    await p.goto(`${B}/lead?tab=reports`);
    await p.getByRole('combobox', {name: 'Аль тест, сэдэв'}).waitFor({timeout: 15000});
    await press('Багшид илгээх');
    const which = await said(/Эхлээд тест, сэдвээ сонгоорой/);
    await p.getByRole('combobox', {name: 'Аль тест, сэдэв'}).selectOption('topic:CHK');
    await p.getByRole('group', {name: 'Бодлогын дугаар'}).getByRole('button', {name: '2', exact: true}).click();
    await press('Багшид илгээх');
    const what = await said(/Юу нь буруу байгааг сонгоорой/);
    await p.getByRole('button', {name: 'Зөв хариулт нь буруу'}).click();
    await press('Багшид илгээх');
    const sent = Object.values((await until(() => owner('GET', `reports/${A}`), (v) => !!v, 8000)) ?? {});
    check('flow: lead: a mistake reported: it asks for what is missing, then goes to the teacher', /сонгоорой/.test(which) && /сонгоорой/.test(what) && sent.length === 1 && sent[0].ref === 'CHK' && sent[0].q === 'c2' && sent[0].text === 'Зөв хариулт нь буруу', JSON.stringify(sent));

    await p.setViewportSize({width: 320, height: 640});
    const wide = {};
    const thin = [];
    for (const t of ['', '?tab=tasks', '?tab=notes', '?tab=help', '?tab=reports']) {
      await p.goto(`${B}/lead${t}`);
      await p.locator('main h1').waitFor({timeout: 15000});
      await sleep(1500);
      await p.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      await sleep(400);
      wide[t] = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      thin.push(...(await squeezed(p)).map((x) => `${t}: ${x}`));
    }
    check('flow: lead: 320px with 200% text: no tab wider than the screen, no text squeezed', Object.values(wide).every((w) => w <= 0) && !thin.length, `${JSON.stringify(wide)} ${thin.slice(0, 6).join('; ')}`);

    const c = await login(b, 'chk2', devices['Pixel 7'], 'light');
    pages.push(c);
    await c.goto(`${B}/lead`);
    const whose = await until(() => textOf(c.locator('main')), (v) => /Ангийн даргын хэсэг/.test(v), 15000);
    check('flow: lead: not a leader: told whose page it is, with a way home', /Ангийн даргын хэсэг/.test(whose) && (await c.locator('main a[href="/"]').count()) === 1, whose.slice(0, 160));
    check('flow: lead: no page errors', !p.errs.length && !c.errs.length, [...p.errs, ...c.errs].join(' | '));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    for (const [i, x] of paths.entries()) await (was[i] === null ? owner('DELETE', x) : owner('PUT', x, was[i]));
  }
}

// «Ном» (/books) with a term's worth of books (80): the list comes without covers (bytes counted, against the whole of
// `books`), a cover only for a card near the screen and never twice, 24 cards at a time, the search (ө typed as о), one
// opened and read past its end; no sideways scroll (320px, 200% text), taps 44px; before the index is there the page lists
// `books`; the teacher's add, change and delete keep `books` and `bookIndex` the same, and the job puts right what isn't.
// «Миний уншсан» (?tab=mine): the time read is counted on the phone and stored without adding twice, a finished book is
// finished on every device, and nobody but the reader can see it.
async function booksFlow(b, o) {
  const a = o.A.idToken;
  const N = 80;
  const pages = [];
  const names = ['books', 'bookIndex', 'bookParts', 'bookStars', 'bookReads', 'reading'];
  const clear = () => Promise.all(names.map((n) => owner('DELETE', n)));
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  const {initializeApp, getApps} = require('firebase-admin/app');
  const {getDatabase} = require('firebase-admin/database');
  const db = getDatabase(getApps().find((x) => x.name === 'check') ?? initializeApp({projectId: 'rgtbn-bb94f', databaseURL: `${DB}?${NS}`}, 'check'));
  const {putRight} = await import('../scripts/books.mjs');
  /** Whether the two lists say the same: every book in both, the index without its cover. */
  const agree = async () => {
    const [full, light] = [(await owner('GET', 'books')) ?? {}, (await owner('GET', 'bookIndex')) ?? {}];
    const bare = Object.fromEntries(Object.entries(full).map(([id, {cover, ...x}]) => [id, {...x, ...(cover ? {pic: true} : {})}]));
    const flat = (v) => JSON.stringify(Object.entries(v).sort().map(([k, x]) => [k, Object.entries(x).sort()]));
    return flat(bare) === flat(light);
  };
  /** A phone's page, with the bytes and the covers asked for since `net` was last cleared. */
  const phone = async (user, ...x) => {
    const p = await login(b, user, ...x);
    pages.push(p);
    p.net = {bytes: 0, covers: []};
    await p.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => {
        for (const [, id] of String(m).matchAll(/books\/([\w-]+)\/cover/g)) p.net.covers.push(id);
        server.send(m);
      });
      server.onMessage((m) => {
        p.net.bytes += m.length;
        ws.send(m);
      });
    });
    return p;
  };
  try {
    await clear();
    const p = await phone('chk1', devices['Pixel 7'], 'dark');
    const cover = await p.evaluate(() => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [160, 213];
      const x = c.getContext('2d');
      const d = x.createImageData(160, 213);
      for (let i = 0; i < d.data.length; i += 4) [d.data[i], d.data[i + 1], d.data[i + 2], d.data[i + 3]] = [60 + (i % 90), 90 + ((i * 7) % 70), 120 + ((i * 13) % 60), 255];
      x.putImageData(d, 0, 0);
      return c.toDataURL('image/jpeg', 0.8);
    });
    const file = Buffer.from(`<?xml version="1.0" encoding="utf-8"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><book-title>Шалгах ном</book-title><lang>mn</lang></title-info></description><body><section><title><p>Нэг</p></title><p>Эхний бүлгийн үг.</p></section><section><title><p>Хоёр</p></title><p>Сүүлийн бүлгийн үг.</p></section></body></FictionBook>`);
    const about = 'Энд ном юуны тухай болохыг хоёр өгүүлбэрээр хэлнэ. Богино, нэг суухад уншина.';
    const at = Date.now() - 1e7;
    const books = Object.fromEntries(Array.from({length: N}, (_, i) => [`bk${i}`, {title: i === 70 ? 'Өвгөн ба далай' : `Шалгах ном дугаар ${i} нь`, author: i === 70 ? 'Эрнест Х.' : 'Зохиолч', about, genre: i % 2 ? 'lit' : 'eng', format: 'fb2', size: file.length, parts: 1, at: at - i * 1000, cover}]));
    // (A tale, in both languages.)
    for (const [id, title] of [['red-cap', 'Little Red-Cap'], ['mn-red-cap', 'Улаан малгайт']]) books[id] = {...books.bk1, title, genre: 'tale', at: at + 1000};
    // (Longer than a screen, and at its end a word on the translation, as those made for the site have.)
    const long = Buffer.from(file.toString().replace('<title><p>Нэг</p></title><p>Эхний бүлгийн үг.</p>', `<title><p>Улаан малгайт</p></title>${Array.from({length: 60}, (_, i) => `<p>Өгүүлбэр ${i + 1}: охин ойн замаар эмээ рүүгээ цааш явлаа.</p>`).join('')}`).replace('<p>Хоёр</p>', '<p>Орчуулгын тухай</p>'));
    books['mn-red-cap'].size = long.length;
    // (Horror, too; one in English under its Mongolian name.)
    for (const [id, title] of [['monkeys-paw', 'The Monkey’s Paw'], ['mn-monkeys-paw', 'Сармагчны сарвуу'], ['dracula', 'Дракула']]) books[id] = {...books.bk1, title, genre: 'horror', at: at + 500};
    await owner('PUT', 'bookParts', Object.fromEntries(Object.keys(books).map((id) => [id, [(id === 'mn-red-cap' ? long : file).toString('base64')]])));
    await owner('PUT', 'books', books);
    const cards = p.locator('[data-book-list] > li');

    // Before the job has made the index: the whole of `books`, as it was.
    await p.goto(`${B}/books`);
    await cards.first().waitFor();
    check('flow: books: without an index the page lists the books all the same', (await cards.count()) >= 24, String(await cards.count()));
    const heavy = p.net.bytes;

    await putRight(db, await owner('GET', 'books'));
    check('flow: books: the job makes the index: the same books without their covers', await agree());
    const q = await phone('chk2', devices['Pixel 7'], 'dark');
    const list = q.locator('[data-book-list] > li');
    q.net.bytes = 0;
    await q.goto(`${B}/books`);
    await list.first().waitFor();
    await q.waitForFunction(() => document.querySelectorAll('[data-book-list] img').length >= 2, null, {timeout: 10000}).catch(() => {});
    await sleep(1500);
    const first = [...q.net.covers];
    note(`books: ${N} books: ${Math.round(heavy / 1024)} KB with every cover, ${Math.round(q.net.bytes / 1024)} KB now (${first.length} covers)`);
    check('flow: books: opening it downloads the list and the covers near the screen only', first.length >= 2 && first.length <= 12 && q.net.bytes < heavy / 4, JSON.stringify({heavy, now: q.net.bytes, covers: first.length}));
    check('flow: books: 24 cards at first', (await list.count()) === 24, String(await list.count()));
    await q.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await q.waitForFunction(() => document.querySelectorAll('[data-book-list] > li').length > 24, null, {timeout: 5000}).catch(() => {});
    check('flow: books: more as the end comes near', (await list.count()) >= 48, String(await list.count()));
    const small = await smallTaps(q, 'main');
    check('flow: books: taps are 44px or more', !small.length, small.join(', '));

    await q.locator('[data-books-find]').fill('овгон далай');
    await sleep(300);
    check('flow: books: the search finds «Өвгөн ба далай» typed «овгон далай»', (await list.count()) === 1 && /Өвгөн/.test(await list.first().innerText()) && (await q.locator('[data-books-found]').innerText()) === '1 ном');
    await q.locator('[data-books-find]').fill('ийм ном байхгүй');
    await sleep(300);
    check('flow: books: nothing found says so, one tap shows them all', (await list.count()) === 0 && /олдсонгүй/.test(await q.locator('[data-books-found]').innerText()));
    await q.locator('[data-books-find-clear]').click();
    check('flow: books: all are back', (await list.count()) === 24);

    const titles = () => list.evaluateAll((ls) => ls.map((l) => l.dataset.book).sort().join());
    const card = (id) => q.locator(`[data-book="${id}"] [data-book-genre]`).innerText();
    const order = await list.evaluateAll((ls) => ls.map((l) => l.dataset.book));
    await q.locator('[data-books-genre="tale"]').click();
    const tale = {first: await titles(), mn: await card('mn-red-cap')};
    await q.locator('[data-books-tongue="en"]').click();
    tale.en = await titles();
    tale.card = await card('red-cap');
    const to = await q.locator('[data-book="red-cap"] [data-book-other]').evaluate((x) => `${x.textContent.trim()} ${x.getAttribute('href')}`);
    await q.locator('[data-books-tongue="mn"]').click();
    tale.back = await titles();
    await q.locator('[data-books-find]').fill('little red');
    await sleep(300);
    tale.find = await titles();
    await q.locator('[data-books-find]').fill('');
    await q.locator('[data-books-genre="all"]').click();
    check('flow: books: tales: the Mongolian ones at once, the English a tap away, each with a way to the other', tale.first === 'mn-red-cap' && tale.en === 'red-cap' && tale.back === 'mn-red-cap' && to === 'Монголоор унших /books?read=mn-red-cap' && !(await q.locator('[data-books-tongues]').count()), JSON.stringify({...tale, to}));
    check('flow: books: a tale says its own language, a search looks through both, among all the pair is together, Mongolian first', tale.mn === 'Үлгэр · Монголоор' && tale.card === 'Үлгэр · Англиар' && tale.find === 'red-cap' && order.indexOf('red-cap') === order.indexOf('mn-red-cap') + 1 && order.indexOf('monkeys-paw') === order.indexOf('mn-monkeys-paw') + 1, JSON.stringify({...tale, order: order.slice(0, 6)}));
    await q.locator('[data-books-genre="horror"]').click();
    const dark = {first: await titles(), chip: await q.locator('[data-books-genre="horror"]').innerText()};
    await q.locator('[data-books-tongue="en"]').click();
    dark.en = await titles();
    dark.card = await card('dracula');
    dark.other = await q.locator('[data-book="dracula"] [data-book-other]').count();
    await q.locator('[data-books-tongue="mn"]').click();
    dark.mn = await titles();
    await q.locator('[data-books-genre="all"]').click();
    check('flow: books: horror: a kind of its own, by language, «Дракула» among the English ones and saying so', dark.first === 'mn-monkeys-paw' && dark.en === 'dracula,monkeys-paw' && dark.mn === 'mn-monkeys-paw' && !dark.other && /^Аймшгийн\s*3$/.test(dark.chip) && dark.card === 'Аймшгийн · Англиар', JSON.stringify(dark));

    q.net.covers.length = 0;
    await q.goto(`${B}/books`);
    await list.first().waitFor();
    await q.waitForFunction(() => document.querySelectorAll('[data-book-list] img').length >= 2, null, {timeout: 10000}).catch(() => {});
    await sleep(800);
    check('flow: books: a cover downloaded once comes from the phone', !q.net.covers.some((id) => first.includes(id)) && (await q.locator('[data-book-list] img').count()) >= 2, q.net.covers.join());
    const wide = {};
    await q.setViewportSize({width: 320, height: 640});
    for (const size of ['100%', '200%']) {
      await q.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      await sleep(400);
      wide[size] = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    }
    check('flow: books: no sideways scroll at 320px, with 200% text too', Object.values(wide).every((w) => w === 0), JSON.stringify(wide));
    await q.setViewportSize(devices['Pixel 7'].viewport);

    await q.goto(`${B}/books?read=bk70`);
    await q.locator('[data-reader]').waitFor({timeout: 20000});
    await sleep(1500);
    const text = async () => (await Promise.all(q.frames().map((f) => f.evaluate(() => document.body?.innerText ?? '').catch(() => '')))).join(' ');
    const opened = /Эхний бүлгийн/.test(await text());
    for (let i = 0; i < 6; i++) await q.locator('[data-reader-next]').click().then(() => sleep(250));
    const ended = /Сүүлийн бүлгийн/.test(await text());
    for (let i = 0; i < 6; i++) await q.keyboard.press('ArrowLeft').then(() => sleep(250));
    // (The screen changing size as chapters load, too.)
    for (let i = 0; i < 8; i++) await q.locator('[data-reader-next]').click({noWaitAfter: true}).then(() => q.setViewportSize({width: 412, height: 700 + 20 * (i % 3)})).then(() => sleep(40));
    for (let i = 0; i < 6; i++) await q.keyboard.press('ArrowLeft').then(() => sleep(250));
    check('flow: books: a book opens, and past its end the pages still turn back', opened && ended && /Эхний бүлгийн/.test(await text()), JSON.stringify({opened, ended}));
    // Its end: said so, and what to read next: a star, the same story in the other language, those not opened yet.
    const offer = async (bid, flow) => {
      await q.evaluate((flow) => localStorage.setItem('batnab.books.look', JSON.stringify({flow})), flow);
      await q.goto(`${B}/books?read=${bid}`);
      await q.locator('[data-reader]').waitFor({timeout: 20000});
      await sleep(1000);
      let turns = 0;
      for (; turns < 30 && !(await q.locator('[data-reader-end]').count()); turns++) await q.locator('[data-reader-next]').click().then(() => sleep(400));
      const last = (await text()).trim().slice(-60);
      await q.locator('[data-reader-end]').click({timeout: 5000}).catch(() => {});
      const sheet = q.locator('[data-reader-next-books]');
      await sheet.locator('[data-next-book]').first().waitFor({timeout: 8000}).catch(() => {});
      await sleep(400);
      const open = await sheet.count();
      return {turns, last, books: (await sheet.locator('[data-next-book]').evaluateAll((all) => all.map((x) => x.dataset.nextBook))).join(), text: open ? await textOf(sheet) : '', small: open ? await smallTaps(q, '[role=dialog]') : ['not opened']};
    };
    const tale1 = await offer('mn-red-cap', 'scrolled');
    await q.locator('[data-reader-next-books] [data-book-star]').click({timeout: 5000}).catch(() => {});
    const starred = await until(() => owner('GET', `bookStars/${o.C.localId}/mn-red-cap`), (v) => typeof v === 'number', 6000);
    check('flow: books: a tale scrolled to its end, not to the word on its translation: a star, the same in English, then others in Mongolian', tale1.turns > 2 && /Өгүүлбэр 60/.test(tale1.last) && tale1.books === 'red-cap,mn-monkeys-paw' && /Англиар унших/.test(tale1.text) && typeof starred === 'number' && !tale1.small.length, JSON.stringify({...tale1, starred}));
    const paged = await offer('mn-red-cap', 'paginated');
    const read1 = await until(() => owner('GET', `bookReads/${o.C.localId}/mn-red-cap`), (v) => v?.p === 100, 6000);
    check('flow: books: read by pages it ends there too, and counts as read', /Өгүүлбэр 60/.test(paged.last) && read1?.p === 100, JSON.stringify({...paged, read1}));
    // Turned back in it: it stays read, for the student and for the teacher.
    await q.goto(`${B}/books?read=mn-red-cap`);
    await q.locator('[data-reader-end]').waitFor({timeout: 20000});
    for (let i = 0; i < 4; i++) await q.locator('[data-reader-prev]').click().then(() => sleep(350));
    const back1 = await textOf(q.locator('[data-reader-where]'));
    await sleep(1200);
    const read2 = await owner('GET', `bookReads/${o.C.localId}/mn-red-cap`);
    check('flow: books: turned back in a finished one: where it is open is said, and it stays read', /^\d\d% ·/.test(back1) && read2?.p === 100, `${back1} ${JSON.stringify(read2)}`);
    const plain1 = await offer('bk1', 'paginated');
    check('flow: books: another book, by pages: its last page, then three more of its kind, none opened before', plain1.turns === 1 && plain1.books === 'bk3,bk5,bk7', JSON.stringify(plain1));
    await q.evaluate(() => localStorage.removeItem('batnab.books.look'));

    // «Миний уншсан»: finished, and the time of it, counted on this phone; sent again it stays as it was.
    const C = o.C.localId;
    const day = new Date(Date.now() + 288e5).toISOString().slice(0, 10);
    const book = (bid) => owner('GET', `reading/${C}/${bid}`);
    // (Every day of it: midnight may come in between.)
    const secs = (r) => Object.values(r?.t ?? {}).flatMap((x) => Object.values(x)).reduce((n, x) => n + x, 0);
    const kept = (bid) => q.evaluate(([u, bid]) => Object.values(JSON.parse(localStorage.getItem(`batnab.reading.${u}`))?.t[bid] ?? {}).reduce((n, x) => n + Math.floor(x / 1000), 0), [C, bid]);
    await q.goto(`${B}/books`);
    await list.first().waitFor();
    const took1 = await until(() => book('mn-red-cap'), (v) => v?.done && secs(v) > 3, 8000);
    const [had, held1] = [secs(took1), await kept('mn-red-cap')];
    await q.evaluate((u) => {
      const k = `batnab.reading.${u}`;
      localStorage.setItem(k, JSON.stringify({...JSON.parse(localStorage.getItem(k)), sent: {}}));
    }, C);
    await q.reload();
    await list.first().waitFor();
    const again1 = await until(() => q.evaluate((u) => Object.values(JSON.parse(localStorage.getItem(`batnab.reading.${u}`)).sent['mn-red-cap'] ?? {}).reduce((n, x) => n + x, 0), C), (v) => v > 0, 8000);
    check('flow: books: mine: a book read to its end is kept as finished, with the time of it; sent again, the time isn\'t added', typeof took1?.done === 'number' && had > 3 && had < 300 && had === held1 && again1 === had && secs(await book('mn-red-cap')) === had, JSON.stringify({took1, held1, again1}));
    // Out of view nothing is counted; a page looked at for long counts three minutes of it, and goes to the database while they read on.
    await q.goto(`${B}/books?read=bk9`);
    await q.locator('[data-reader]').waitFor({timeout: 20000});
    await sleep(1300);
    const touch = () => q.evaluate(() => void dispatchEvent(new PointerEvent('pointerdown')));
    const look = (v) => q.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', {value: v, configurable: true});
      document.dispatchEvent(new Event('visibilitychange'));
    }, v);
    await look('hidden');
    const out0 = await kept('bk9');
    await sleep(2500);
    await touch();
    const out1 = await kept('bk9');
    await look('visible');
    await q.evaluate(() => {
      const now = performance.now.bind(performance);
      performance.now = () => now() + 600000;
    });
    await touch();
    const long1 = await until(() => kept('bk9'), (v) => v > out1 + 100, 3000);
    const there = await until(() => book('bk9'), (v) => secs(v) >= 180, 6000);
    check('flow: books: mine: out of view nothing is counted, a page left open counts three minutes, stored while still reading', out0 === out1 && long1 - out1 >= 180 && long1 - out1 <= 184 && secs(there) >= 180 && !there.done, JSON.stringify({out0, out1, long1, there}));
    // The page of it: what was finished and how long it took, this month apart, on another phone too; what is being read.
    const month = day.slice(0, 7);
    const old = new Date(Date.parse(`${month}-01T00:00:00+08:00`) - 5 * 864e5);
    const oldDay = new Date(+old + 288e5).toISOString().slice(0, 10);
    await owner('PUT', `reading/${C}/bk5`, {done: +old, t: {[oldDay]: {zzzzz1: 3600, zzzzz2: 1200}}});
    await owner('PUT', `reading/${C}/bk7`, {done: Date.now() - 1000});
    await owner('PUT', `reading/${C}/mn-red-cap/t/${day}/zzzzz3`, 7200);
    await q.goto(`${B}/books`);
    const row1 = await until(() => textOf(q.locator('[data-books-mine]')), (v) => /5 ном/.test(v), 8000);
    const small1 = (await q.locator('[data-books-mine]').boundingBox())?.height ?? 0;
    await q.locator('[data-books-mine]').click();
    await q.locator('[data-reading-done-book]').first().waitFor({timeout: 8000});
    await q.waitForFunction(() => document.querySelectorAll('[data-reading-done-book]').length === 5, null, {timeout: 5000}).catch(() => {});
    const [sum1, now1, done1] = [await textOf(q.locator('[data-reading-sum]')), await textOf(q.locator('[data-reading-now]')), await q.locator('[data-reading-done-book]').evaluateAll((all) => all.map((x) => x.dataset.readingDoneBook).join())];
    const title1 = await q.locator('h1').allInnerTexts();
    check('flow: books: mine: books finished, time read, this month apart, the last first; from another phone too', /^Миний уншсан 5 ном · 3 цаг 2\d мин$/.test(row1.trim()) && /ном дуусгасан 5/.test(sum1) && /3 цаг 2\d мин/.test(sum1) && /Энэ сард 4 ном, 2 цаг \d мин\./.test(sum1) && done1 === 'bk7,bk1,mn-red-cap,bk70,bk5' && /3 мин уншсан/.test(now1) && title1.join() === 'Миний уншсан', JSON.stringify({row1, sum1, now1, done1, title1}));
    const taps1 = await smallTaps(q, 'main');
    const wide1 = {};
    await q.setViewportSize({width: 320, height: 640});
    for (const size of ['100%', '200%']) {
      await q.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      await sleep(300);
      wide1[size] = await q.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, [...document.querySelectorAll('[data-my-reading] *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').length].join());
    }
    await q.setViewportSize(devices['Pixel 7'].viewport);
    check('flow: books: mine: no sideways scroll at 320px, with 200% text too; taps 44px; its row on the shelf a small one', Object.values(wide1).every((w) => w === '0,0') && !taps1.length && small1 >= 44 && small1 < 80, JSON.stringify({wide1, taps1, small1}));
    // Finished on another phone: so it says in the list, and the teacher isn't told a lower per cent when it is opened here.
    await q.goto(`${B}/books?q=${encodeURIComponent('дугаар 5 нь')}`);
    const card5 = await until(() => textOf(q.locator('[data-book="bk5"]')), (v) => /Дууссан/.test(v), 8000);
    await q.goto(`${B}/books?read=bk5`);
    await q.locator('[data-reader]').waitFor({timeout: 20000});
    const read5 = await until(() => owner('GET', `bookReads/${C}/bk5`), (v) => v?.p === 100, 6000);
    check('flow: books: mine: finished on another phone it is finished here', /Дууссан/.test(card5) && read5?.p === 100, JSON.stringify({card5, read5}));
    // Nothing read yet: a line, and the way to the books; no row on the shelf.
    await p.goto(`${B}/books`);
    await cards.first().waitFor();
    await sleep(600);
    const none = await p.locator('[data-books-mine]').count();
    await p.goto(`${B}/books?tab=mine`);
    const empty = await until(() => textOf(p.locator('[data-my-reading]')), (v) => /цугларна/.test(v), 8000);
    await p.locator('[data-reading-choose]').click();
    const chose = await p.waitForURL((x) => x.search === '?tab=pick', {timeout: 5000}).then(() => true, () => false);
    check('flow: books: mine: nothing read yet: one line and a button to choose a book', none === 0 && empty === 'Ном Миний уншсан Зөвхөн чамд харагдана. Дуусгасан Дуусгасан ном чинь энд цугларна. Ном сонгох' && chose, JSON.stringify({none, empty, chose}));

    // «Ном сонгох»: what it is about, then one book at a time with its first lines (src/data/picks.json, made of books/list.json).
    const picks = require('../src/data/picks.json');
    const page0 = fs.readFileSync(path.join(ROOT, 'src/components/PickBook.tsx'), 'utf8');
    const off = require('../books/list.json').books.filter(({id, topics}) => !topics?.length || topics.some((t) => !page0.includes(`\n  ${t}: {label: '`)) || picks[id]?.t.join() !== topics.join() || !(picks[id].m >= 1) || picks[id].f.join(' ').length < 150).map((x) => x.id);
    check('books: every book in the list has its topics and first lines (node scripts/book-lines.mjs)', !off.length, off.join());
    for (const [id, title] of [['mn-boys', 'Хөвгүүд'], ['mn-happy-prince', 'Аз жаргалтай ханхүү'], ['alice', 'Алисын гайхамшигт явдал']]) {
      await owner('PUT', `bookParts/${id}`, [file.toString('base64')]);
      await owner('PUT', `books/${id}`, {...books.bk1, title});
    }
    await putRight(db, await owner('GET', 'books'));
    const shelf = Object.keys((await owner('GET', 'bookIndex')) ?? {}).filter((id) => picks[id]);
    const of = (tongue, t) => shelf.filter((id) => id.startsWith('mn-') === (tongue === 'mn') && (t === 'all' || picks[id].t.includes(t)));
    const counts = () => p.locator('[data-pick-topic]').evaluateAll((all) => all.map((x) => `${x.dataset.pickTopic} ${x.textContent.match(/\d+$/)?.[0]}`).sort().join());
    const right = (tongue) => ['all', ...new Set(of(tongue, 'all').flatMap((id) => picks[id].t))].map((t) => `${t} ${of(tongue, t).length}`).sort().join();
    await p.goto(`${B}/books`);
    await p.locator('[data-books-pick]').click();
    await p.locator('[data-pick-topic]').first().waitFor({timeout: 10000});
    const pick1 = {mn: await counts(), small: await smallTaps(p, 'main')};
    await p.locator('[data-pick-tongue="en"]').click();
    pick1.en = await counts();
    await p.locator('[data-pick-tongue="mn"]').click();
    check('flow: books: pick: what the books are about, Mongolian ones first, and how many of each', pick1.mn === right('mn') && pick1.en === right('en') && !pick1.small.length, JSON.stringify({...pick1, want: [right('mn'), right('en')]}));
    await p.locator('[data-pick-topic="magic"]').click();
    const shown = p.locator('[data-pick-book]');
    await shown.waitFor({timeout: 8000});
    const tour = [];
    for (let i = 0; i < 4; i++) {
      const id = await shown.getAttribute('data-pick-book');
      tour.push({id, at: await textOf(p.locator('[data-pick-place]')), lines: (await textOf(p.locator('[data-pick-lines]'))) === picks[id].f.join(' ')});
      await p.locator('[data-pick-next]').click();
      await sleep(100);
      tour.at(-1).kept = await p.evaluate(() => document.activeElement?.hasAttribute('data-pick-next'));
    }
    const seen = await shown.getAttribute('data-pick-book');
    const small2 = await smallTaps(p, 'main');
    await p.locator('[data-pick-read]').click();
    await p.locator('[data-reader]').waitFor({timeout: 20000});
    const opened2 = new URL(p.url()).searchParams.get('read');
    await p.locator('[data-reader-back]').click();
    await shown.waitFor({timeout: 8000});
    const back2 = await shown.getAttribute('data-pick-book');
    check('flow: books: pick: one at a time with its own first lines, round and round; read, and back to the same one', new Set(tour.slice(0, 3).map((x) => x.id)).size === 3 && tour[3].id === tour[0].id && tour.map((x) => x.at).join() === '1 / 3,2 / 3,3 / 3,1 / 3' && tour.every((x) => x.lines && x.kept && of('mn', 'magic').includes(x.id)) && opened2 === seen && back2 === seen && !small2.length, JSON.stringify({tour, seen, opened2, back2, small2}));
    const wide2 = {};
    await p.setViewportSize({width: 320, height: 640});
    for (const at of ['', '&topic=magic'])
      for (const size of ['100%', '200%']) {
        await p.goto(`${B}/books?tab=pick${at}`);
        await p.locator(at ? '[data-pick-book]' : '[data-pick-topic]').first().waitFor({timeout: 10000});
        await p.evaluate((s) => (document.documentElement.style.fontSize = s), size);
        await sleep(250);
        wide2[size + at] = await p.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, [...document.querySelectorAll('[data-pick] *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && !/inline/.test(getComputedStyle(x).display) && !x.matches('.sr-only')).map((x) => x.className).join('|')].join());
      }
    await p.setViewportSize(devices['Pixel 7'].viewport);
    // (Of the one who has read «Улаан малгайт» to its end.)
    await q.goto(`${B}/books?tab=pick&topic=animals`);
    const read3 = await until(() => textOf(q.locator('[data-pick]')), (v) => /уншиж эхэлсэн/.test(v), 8000);
    check('flow: books: pick: no sideways scroll at 320px, with 200% text too; a book read already isn\'t offered', Object.values(wide2).every((w) => w === '0,') && of('mn', 'animals').join() === 'mn-red-cap' && /уншиж эхэлсэн байна\. Өөр сэдэв$/.test(read3), JSON.stringify({wide2, read3}));

    // A book of pictures (made by scripts/books.mjs): a shelf of its own, by language; shown from edge to edge, its words with
    // margins, scrolled and by pages; at its end the next volume.
    const {pack, WHOLE} = await import('../scripts/books.mjs');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-'));
    const one = path.join(tmp, 'p0.webp');
    const drawn = await p.evaluate(() => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [900, 1240];
      c.getContext('2d').fillRect(0, 0, 900, 1240);
      return c.toDataURL('image/webp', 0.5).split(',')[1];
    });
    fs.writeFileSync(one, Buffer.from(drawn, 'base64'));
    const src = pack({id: 'mn-comic-1', title: 'Комик 1', author: 'Зураач'}, [{title: 'Нэгдүгээр анги', body: `<p>Зургийн дээрх үг.</p>${'<img src="p0.webp" alt="Хуудас"/>'.repeat(3)}`}, {title: 'Орчуулгын тухай', body: '<p>Хэний зураг болох.</p>'}], tmp, 'mn', {css: WHOLE, pictures: [one]});
    execSync('zip -q -X0 ../comic.epub mimetype && zip -q -rX9 ../comic.epub . -x mimetype', {cwd: src});
    const comic = fs.readFileSync(path.join(tmp, 'comic.epub'));
    fs.rmSync(tmp, {recursive: true, force: true});
    for (const [id, title] of [['mn-comic-1', 'Комик 1'], ['mn-comic-2', 'Комик 2'], ['comic-1', 'Comic 1']]) {
      await owner('PUT', `bookParts/${id}`, [comic.toString('base64')]);
      await owner('PUT', `books/${id}`, {...books.bk1, title, genre: 'comic', format: 'epub', size: comic.length});
    }
    await putRight(db, await owner('GET', 'books'));
    await q.goto(`${B}/books`);
    await list.first().waitFor();
    await q.locator('[data-books-genre="comic"]').click();
    const comics = {mn: await titles(), chip: await textOf(q.locator('[data-books-genre="comic"]')), card: await card('mn-comic-1')};
    await q.locator('[data-books-tongue="en"]').click();
    comics.en = await titles();
    await q.locator('[data-books-tongue="mn"]').click();
    check('flow: books: pictures: a shelf of their own, by language', comics.mn === 'mn-comic-1,mn-comic-2' && comics.en === 'comic-1' && comics.chip === 'Зурагт ном 3' && comics.card === 'Зурагт ном · Монголоор', JSON.stringify(comics));
    /** Where a page's first picture and words are on the screen, sideways. */
    const placed = async () => {
      for (const f of q.frames().slice(1)) {
        const at = await f.evaluate(() => {
          const [i, t] = [document.querySelector('img[alt="Хуудас"]'), document.querySelector('p')];
          if (!i?.complete || !i.naturalWidth) return null;
          const r = document.createRange();
          r.selectNodeContents(t);
          const [a, b] = [i.getBoundingClientRect(), r.getBoundingClientRect()];
          return {left: a.left, wide: a.width, tall: a.height, words: b.left};
        }).catch(() => null);
        if (at) return at;
      }
      return null;
    };
    const whole = {};
    for (const flow of ['scrolled', 'paginated']) {
      await q.evaluate((flow) => localStorage.setItem('batnab.books.look', JSON.stringify({flow})), flow);
      await q.goto(`${B}/books?read=mn-comic-1`);
      await q.locator('[data-reader-where]').waitFor({timeout: 20000});
      whole[flow] = await until(placed, Boolean, 8000);
    }
    // (By pages it is no taller than the screen.)
    const edge = ({left, wide, tall, words} = {}) => wide > 400 && wide <= 412 && left % 412 < 1 && tall / wide > 1.2 && tall / wide < 1.4 && words % 412 > 16;
    const next1 = await offer('mn-comic-1', 'scrolled');
    await q.evaluate(() => localStorage.removeItem('batnab.books.look'));
    check('flow: books: pictures: from edge to edge, the words with margins, scrolled and by pages; then the next volume', edge(whole.scrolled) && edge(whole.paginated) && /^(mn-comic-2|comic-1,mn-comic-2)/.test(next1.books), JSON.stringify({...whole, next1}));

    // An English book: a tap on a word tells what it means, and its whole sentence; the word goes into one's English notes.
    const A = o.A.localId;
    const story = Buffer.from(file.toString().replace('<p>Эхний бүлгийн үг.</p>', '<p>Mr. White was old. “Dreary nights, J. B.,” he said, “are long.” Nobody came.</p>').replace('Сүүлийн бүлгийн үг.', 'The end.').replace(/<p>(Нэг|Хоёр)<\/p>/g, '<p>Part one</p>'));
    await owner('PUT', 'bookParts/monkeys-paw', [story.toString('base64')]);
    for (const x of ['books', 'bookIndex']) await owner('PUT', `${x}/monkeys-paw/size`, story.length);
    const asked = [];
    let net = true;
    await p.route('https://translate.googleapis.com/**', (r) => {
      const x = new URL(r.request().url()).searchParams.get('q');
      asked.push(x);
      return net ? r.fulfill({json: [[[x.includes(' ') ? 'Өгүүлбэр нь.' : 'уйтгартай', x, null, null, 1]], x.includes(' ') ? null : [['adjective', ['гунигтай', 'бүрхэг'], []]]], headers: {'access-control-allow-origin': '*'}}) : r.abort();
    });
    /** A finger on a word of the page (or, without a word, under its last line). */
    const tapOn = async (word) => {
      for (const f of p.frames().slice(1)) {
        const at = await f.evaluate((word) => {
          const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = all.nextNode(); n; n = all.nextNode()) {
            const i = n.data.indexOf(word ?? 'Nobody came.');
            if (i < 0) continue;
            const r = document.createRange();
            r.setStart(n, i);
            r.setEnd(n, i + (word ?? 'Nobody came.').length);
            const b = [...r.getClientRects()].at(-1);
            return word ? [b.left + b.width / 2, b.top + b.height / 2] : [b.left + 20, b.bottom + 70];
          }
          return null;
        }, word).catch(() => null);
        if (!at) continue;
        const box = await (await f.frameElement()).boundingBox();
        await p.touchscreen.tap(box.x + at[0], box.y + at[1]);
        return;
      }
    };
    const bar = p.locator('[data-word-bar]');
    await p.goto(`${B}/books?read=mn-monkeys-paw`);
    await p.locator('[data-reader-where]').waitFor({timeout: 20000});
    await sleep(900);
    const tips = [await p.locator('[data-word-tip]').count()];
    await p.goto(`${B}/books?read=monkeys-paw`);
    await p.locator('[data-word-tip]').waitFor({timeout: 20000}).catch(() => {});
    tips.push(await p.locator('[data-word-tip]').count());
    await sleep(400);
    await tapOn('Dreary');
    const told1 = await until(() => textOf(bar), (v) => /уйтгартай/.test(v), 6000);
    tips.push(await p.locator('[data-word-tip]').count());
    const small3 = await smallTaps(p, '[data-word-bar]');
    await p.locator('[data-word-all]').click({timeout: 5000}).catch(() => {});
    const told2 = await until(() => textOf(bar), (v) => /Өгүүлбэр нь\./.test(v), 6000);
    check('flow: books: word: a tap on an English word tells its meaning and others, then its whole sentence', /^dreary уйтгартай гунигтай, бүрхэг /.test(told1) && /Өгүүлбэр нь\./.test(told2) && asked.join('|') === 'dreary|“Dreary nights, J. B.,” he said, “are long.”' && !small3.length, JSON.stringify({told1, told2, asked, small3}));
    await p.locator('[data-word-keep]').click({timeout: 5000}).catch(() => {});
    const mine2 = await until(() => owner('GET', `englishMine/${A}`), (v) => Object.values(v ?? {}).some((x) => x.title === 'Номоос'), 6000);
    const sid = Object.keys(mine2 ?? {}).find((k) => mine2[k].title === 'Номоос');
    const kept2 = Object.values((await until(() => owner('GET', `englishWords/${A}/${sid}`), (v) => !!v, 5000)) ?? {});
    const told3 = await until(() => textOf(bar), (v) => /орлоо/.test(v), 5000);
    await tapOn(null);
    const shut = await until(() => bar.count(), (n) => n === 0, 3000);
    net = false;
    await tapOn('Nobody');
    const lost = await until(() => textOf(bar), (v) => /чадсангүй/.test(v), 6000);
    await p.locator('[data-word-close]').click({timeout: 5000}).catch(() => {});
    if (sid) await Promise.all([owner('DELETE', `englishMine/${A}/${sid}`), owner('DELETE', `englishWords/${A}/${sid}`)]);
    await p.goto(`${B}/books?read=monkeys-paw`);
    await p.locator('[data-reader-where]').waitFor({timeout: 20000});
    await sleep(900);
    tips.push(await p.locator('[data-word-tip]').count());
    check('flow: books: word: into the English notes with its sentence, once; a tap beside the words closes it; without the internet it says so; that a word can be tapped is said in an English book until it has been', kept2.length === 1 && kept2[0].en === 'dreary' && kept2[0].mn === 'уйтгартай' && /^“Dreary nights/.test(kept2[0].ex ?? '') && /«Номоос» тэмдэглэлд орлоо/.test(told3) && !(await p.locator('[data-word-keep]').count()) && shut === 0 && /^nobody Орчуулж чадсангүй/i.test(lost) && tips.join() === '0,1,0,0', JSON.stringify({kept2, told3, shut, lost, tips}));

    await q.goto(`${B}/books?q=${encodeURIComponent('Улаан малгайт')}`);
    const card1 = await until(() => textOf(q.locator('[data-book-list] > li').first()), (v) => /Дууссан/.test(v), 8000);
    check('flow: books: the one read says «Дууссан» in the list', /Улаан малгайт/.test(card1) && /Дууссан/.test(card1), card1);
    await q.goto(`${B}/books?read=bk1`);
    await q.locator('[data-reader-end]').click({timeout: 20000}).catch(() => {});
    await q.locator('[data-next-book="bk3"]').click({timeout: 5000}).catch(() => {});
    const went = await q.waitForURL((x) => x.search === '?read=bk3', {timeout: 5000}).then(() => q.locator('[data-reader]').waitFor({timeout: 15000}), () => null).then((v) => v !== null, () => false);
    const ends = await q.evaluate(async () => {
      const {shareOut} = await import('/src/lib/books.ts');
      const f = (last, ...xs) => shareOut({sections: xs.map(([id, size, linear]) => ({id: `epub/text/${id}.xhtml`, size, linear})), toc: [{label: 'Нэг', href: 'epub/text/1.xhtml'}, {label: last, href: 'epub/text/2.xhtml#a'}]}).end;
      return [f('', ['titlepage', 10], ['chapter-1', 60], ['chapter-2', 20], ['endnotes', 5], ['colophon', 3], ['uncopyright', 2]), f('Хоёр', ['1', 40], ['2', 60]), f('Орчуулгын тухай', ['1', 90], ['2', 10]), f('About this book', ['1', 80], ['2', 20]), f('', ['cover', 5, 'no'], ['1', 100], ['extra', 50, 'no']), f('Төгсгөлийн тайлбар', ['1', 95], ['2', 5])].map((x) => x.toFixed(2)).join();
    });
    check('flow: books: the next one opens; a story ends before the notes, the licence, the words on its ending and on the translation', went && ends === '0.90,1.00,0.90,0.80,1.00,0.95', `${went} ${ends}`);
    // Its text corrected since (another size): the phone that has it downloads it again by itself, the place read stays.
    const fixed = Buffer.from(file.toString().replace('Эхний бүлгийн үг.', 'Эхний бүлгийн зассан үг.'));
    await owner('PUT', 'bookParts/bk70', [fixed.toString('base64')]);
    for (const x of ['books', 'bookIndex']) await owner('PUT', `${x}/bk70/size`, fixed.length);
    await q.goto(`${B}/books`);
    await list.first().waitFor();
    const held = () => q.evaluate(() => new Promise((ok) => {
      const r = indexedDB.open('batnab-books');
      r.onsuccess = () => {
        const t = r.result.transaction(['files', 'books']);
        const [f, m] = [t.objectStore('files').get('s:bk70'), t.objectStore('books').getAll()];
        t.oncomplete = () => (r.result.close(), ok({size: f.result?.size, loc: m.result.find((x) => x.bid === 'bk70')?.loc}));
      };
    }));
    let now = await held();
    for (let i = 0; i < 30 && now.size !== fixed.length; i++) now = await sleep(200).then(held);
    await q.goto(`${B}/books?read=bk70`);
    await q.locator('[data-reader]').waitFor({timeout: 20000});
    await sleep(1500);
    for (let i = 0; i < 6; i++) await q.keyboard.press('ArrowLeft').then(() => sleep(250));
    check('flow: books: a corrected book comes to a phone that had it, the place read kept', now.size === fixed.length && !!now.loc && /зассан үг/.test(await text()), JSON.stringify({now, size: fixed.length}));
    check('flow: books: no page errors', !p.errs.length && !q.errs.length, [...p.errs, ...q.errs].join(' | '));

    // The teacher: a book added, renamed, deleted; both lists say the same each time.
    const t = await phone('chkt', {viewport: {width: 1280, height: 900}}, 'light');
    await t.goto(`${B}/books`);
    await t.locator('[data-book-list] > li').first().waitFor();
    await t.locator('[data-book-file]').setInputFiles({name: 'shine.fb2', mimeType: 'application/x-fictionbook+xml', buffer: file});
    const mine = t.locator('[data-book-list] > li').filter({has: t.locator('text="Шалгах ном"')});
    await mine.waitFor({timeout: 15000});
    const id = await mine.getAttribute('data-book');
    const added = await agree();
    await mine.locator('[data-book-manage]').click();
    await t.locator('[data-book-title-input]').fill('Шинэ нэр');
    await t.locator('[data-book-about-input]').fill('Баасан гараг гэхэд.');
    await t.locator('[data-book-about-save]').click();
    await sleep(700);
    const renamed = (await agree()) && (await owner('GET', `bookIndex/${id}/title`)) === 'Шинэ нэр' && (await owner('GET', `bookIndex/${id}/about`)) === 'Баасан гараг гэхэд.';
    await t.locator('[data-book-delete]').click();
    await sleep(900);
    const gone = (await agree()) && (await owner('GET', `books/${id}`)) === null && (await owner('GET', `bookParts/${id}`)) === null;
    check('flow: books: the teacher\'s add, change and delete go to both lists', added && renamed && gone && !t.errs.length, JSON.stringify({added, renamed, gone, errs: t.errs}));

    // One missing from the index, one wrong, one that isn't there any more: put right, the books themselves as they were.
    const was = JSON.stringify(await owner('GET', 'books'));
    await owner('DELETE', 'bookIndex/bk1');
    await owner('PUT', 'bookIndex/bk2/title', 'Буруу');
    await owner('PUT', 'bookIndex/zzz', {title: 'x', format: 'epub', size: 1, parts: 1, at: 1});
    await putRight(db, await owner('GET', 'books'));
    check('flow: books: the job puts the index right and leaves the books alone', (await agree()) && was === JSON.stringify(await owner('GET', 'books')));

    const row = {title: 'x', format: 'fb2', size: 1, parts: 1, at: 1};
    const T = o.T.idToken;
    const said = [await as(a, 'GET', 'bookIndex'), await as(null, 'GET', 'bookIndex'), await as(a, 'PUT', 'bookIndex/bk1/title', 'x'), await as(T, 'PUT', 'bookIndex/bk1', {...row, pic: true}), await as(T, 'PUT', 'bookIndex/nobook', row), await as(T, 'PUT', 'bookIndex/bk1', {...row, cover}), await as(T, 'PUT', 'bookIndex/bk1', {...row, pic: 'x'})];
    check('rules: books: the index: students read, the teacher writes, only of books there are and without covers', said.join() === '200,401,401,200,401,401,401', said.join());
    // What one has read: one's own alone.
    const at1 = `reading/${o.C.localId}`;
    const [c1, now2] = [o.C.idToken, Date.now()];
    const seen1 = [await as(c1, 'GET', at1), await as(a, 'GET', at1), await as(T, 'GET', at1), await as(null, 'GET', at1), await as(T, 'GET', 'reading'), await as(c1, 'GET', 'reading')];
    check('rules: books: mine: nobody but the reader reads it, the teacher neither', seen1.join() === '200,401,401,401,401,401', seen1.join());
    const ends1 = [await as(c1, 'PUT', `${at1}/bk11/done`, now2 + 36e5), await as(c1, 'PUT', `${at1}/bk11/done`, now2 + 0.5), await as(c1, 'PUT', `${at1}/bk11/done`, 5), await as(c1, 'PUT', `${at1}/nobook/done`, now2), await as(a, 'PUT', `${at1}/bk11/done`, now2), await as(T, 'PUT', `${at1}/bk11/done`, now2), await as(c1, 'PUT', `${at1}/bk11/done`, now2), await as(c1, 'PUT', `${at1}/bk11/done`, now2), await as(c1, 'DELETE', `${at1}/bk11/done`)];
    check('rules: books: mine: finished once, now or before, only a book there is', ends1.join() === '401,401,401,401,401,401,200,401,401', ends1.join());
    const at2 = `${at1}/bk11/t/${day}/abc123`;
    const times1 = [await as(c1, 'PUT', at2, 60), await as(c1, 'PUT', at2, 60), await as(c1, 'PUT', at2, 90), await as(c1, 'PUT', at2, 89), await as(c1, 'PUT', at2, 90.5), await as(c1, 'PUT', at2, '95'), await as(c1, 'PUT', at2, 86401), await as(c1, 'DELETE', at2), await as(a, 'PUT', at2, 95), await as(c1, 'PUT', `${at1}/bk11/t/${day}/ABC123`, 5), await as(c1, 'PUT', `${at1}/bk11/t/${day}/abc1234`, 5), await as(c1, 'PUT', `${at1}/bk11/t/2026-13-99x/abc123`, 5), await as(c1, 'PUT', `${at1}/nobook/t/${day}/abc123`, 5), await as(c1, 'PUT', `${at1}/bk11/note`, 'x'), await as(c1, 'PUT', `${at1}/bk11`, {done: now2})];
    check('rules: books: mine: a day\'s time only grows, at most a day of it, in its own place', times1.join() === `200,200,200,${Array(12).fill(401).join()}`, times1.join());
    const ends2 = [await as(c1, 'DELETE', at1), await as(T, 'PUT', at1, {bk1: {done: now2}}), await as(T, 'DELETE', at1)];
    check('rules: books: mine: gone with the account, which the teacher deletes', ends2.join() === '401,401,200' && (await owner('GET', at1)) === null, ends2.join());
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    await clear();
  }
}

// The topics kept on the student's device (lib/keptLive): the teacher's page writes their signatures; a student's first
// visit downloads the topics, the next one none of them; one changed by the teacher comes alone and shows without a
// reload, one deleted goes; without signatures the whole is read. And the teacher's pages: every student's picture is read
// only when one should have changed.
async function keptFlow(b, o) {
  const pages = [];
  const long = 'Тэгш өнцөгт гурвалжны катетууд нь 6 ба 8 бол гипотенузыг ол. '.repeat(4);
  const ids = Array.from({length: 10}, (_, i) => `KP${i}`);
  const page = async (user, device) => {
    const p = await login(b, user, device, 'dark');
    pages.push(p);
    p.got = {topics: 0, pub: 0, bytes: 0};
    await p.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => {
        for (const [, at] of String(m).matchAll(/"p":"\/?((?:topics|pub)(?:\/[\w-]+)?)"/g)) p.got[at.split('/')[0]]++;
        server.send(m);
      });
      server.onMessage((m) => {
        p.got.bytes += m.length;
        ws.send(m);
      });
    });
    return p;
  };
  const open = async (p, url) => {
    Object.assign(p.got, {topics: 0, pub: 0, bytes: 0});
    await p.goto(B + url);
    await p.locator('main').waitFor();
    await sleep(2000);
    return {...p.got};
  };
  const until = async (f, ms = 6000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(150)) if (await f()) return true;
    return false;
  };
  try {
    for (const [i, id] of ids.entries())
      await owner('PUT', `topics/${id}`, {title: `Хадгалах сэдэв ${i}`, published: true, order: i, createdAt: 1, problems: Array.from({length: 20}, (_, q) => ({id: `q${q}`, kind: 'choice', k: true, text: long, choices: {A: '1', B: '2'}}))});
    const s = await page('chk1', devices['Pixel 7']);
    const bare = await open(s, '/topics');
    check('flow: kept: without signatures the topics come whole', bare.topics === 1 && /Хадгалах сэдэв 9/.test(await s.locator('main').innerText()), JSON.stringify(bare));

    const t = await page('chkt', {viewport: {width: 1280, height: 900}});
    const first = await open(t, '/admin?tab=students');
    const all = await until(async () => Object.keys((await owner('GET', 'topicSigs')) ?? {}).length === Object.keys(await owner('GET', 'topics')).length);
    check('flow: kept: the teacher\'s page writes every topic\'s signature', all);
    const again = await open(t, '/admin?tab=students');
    check('flow: kept: the students\' pictures are read once, not on every visit', first.pub === 1 && again.pub === 0, JSON.stringify({first, again}));

    const one = await open(s, '/topics');
    const two = await open(s, '/topics');
    check('flow: kept: the topics are downloaded once', one.topics > 10 && two.topics === 0 && two.bytes < one.bytes / 5 && /Хадгалах сэдэв 9/.test(await s.locator('main').innerText()), JSON.stringify({one, two}));
    note(`kept: a student's page: ${Math.round(bare.bytes / 1024)} KB before, ${Math.round(two.bytes / 1024)} KB now`);

    // (The pages where topics are edited read them whole and keep the signatures right; the others don't.)
    await open(t, '/admin?tab=topics');
    check('flow: kept: the teacher\'s other pages read no topics again', again.topics === 0 && t.got.topics >= 1, JSON.stringify({again, now: t.got}));
    s.got.topics = 0;
    await fetch(`${DB}/topics/KP3/title.json?${NS}&auth=${o.T.idToken}`, {method: 'PUT', body: JSON.stringify('Өөрчилсөн сэдэв')});
    const came = await until(async () => /Өөрчилсөн сэдэв/.test(await s.locator('main').innerText()));
    check('flow: kept: a topic the teacher changes shows at once, and comes alone', came && s.got.topics === 1, JSON.stringify({came, ...s.got}));
    await fetch(`${DB}/topics/KP4.json?${NS}&auth=${o.T.idToken}`, {method: 'DELETE'});
    check('flow: kept: a deleted one goes', await until(async () => !/Хадгалах сэдэв 4/.test(await s.locator('main').innerText())));
    // With the signatures held back, what is kept on the device shows at once (Home and /topics); the answer then replaces it.
    const shows = async (re) => re.test(await textOf(s.locator('main')));
    await holdBack(s, 'topicSigs', 8000);
    for (const [url, name] of [['/topics', '/topics'], ['/', 'Home']]) {
      // (Home shows three topics: the newest first.)
      await s.goto(B + url);
      const t0 = Date.now();
      const early = await until(() => shows(/Хадгалах сэдэв 9/), 5000);
      check(`flow: kept: ${name} shows the kept topics before the database answers`, early, await textOf(s.locator('main')));
      note(`kept: ${name}: list after ${Date.now() - t0} ms, the signatures held back 8 s`);
    }
    // The one under way stands first from the first moment, before the answers have come, and nothing moves when they do.
    const mine = `topicProgress/${o.A.localId}/KP2`;
    await owner('PUT', mine, {q0: {a: 'A', at: Date.now()}, q1: {a: 'B', at: Date.now()}});
    await s.goto(B + '/');
    await until(() => shows(/2\/20/), 12000);
    await holdBack(s, 'topicProgress', 5000);
    await s.goto(B + '/');
    const orders = [];
    let begins = '';
    for (const t0 = Date.now(); Date.now() - t0 < 8000; await sleep(120)) {
      const now = await s.locator('[data-home-topics] .row').allInnerTexts();
      const text = now.map((x) => x.replace(/\s+/g, ' ').trim()).join(' | ');
      const rows = text.replace(/ \d+\/\d+/g, '');
      if (text && !orders.length) begins = text;
      if (text && orders[orders.length - 1] !== rows) orders.push(rows);
    }
    check('flow: kept: Home\'s topics stand in their order before the answers come, and don\'t move after', orders.length === 1 && /Хадгалах сэдэв 2 2\/20 \|.*Хадгалах сэдэв 9(?! 0)/.test(begins), JSON.stringify({begins, orders}));
    // «Сэдвүүд» the same: the one under way first, then the ones not begun, the newest first.
    await s.goto(B + '/topics');
    let tops = [];
    await until(async () => {
      tops = (await s.locator('[data-topics-list] li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
      return /Хадгалах сэдэв 2 2\/20/.test(tops.join()) && /Шинэ/.test(tops.join());
    }, 12000);
    const at = (x) => tops.findIndex((t) => t.startsWith(x));
    check('flow: kept: /topics: the one under way stands before those not begun, and those newest first', at('Хадгалах сэдэв 2') >= 0 && at('Хадгалах сэдэв 2') < at('Хадгалах сэдэв 9') && at('Хадгалах сэдэв 9') < at('Хадгалах сэдэв 8') && at('Хадгалах сэдэв 8') < at('Хадгалах сэдэв 1'), tops.join(' | '));
    await owner('DELETE', mine);
    // Nothing answered yet: from the second time on, the list doesn't wait for the answers either.
    const answers = `topicProgress/${o.A.localId}`;
    const had = await owner('GET', answers);
    await owner('DELETE', answers);
    await s.goto(B + '/topics');
    await until(() => shows(/Шинэ/), 12000);
    await s.goto(B + '/topics');
    const soon = await until(() => shows(/Хадгалах сэдэв 9/), 4000);
    check('flow: kept: /topics: with nothing answered yet, the list is there before the answers too', soon && !(await shows(/Шинэ/)), await textOf(s.locator('main')));
    if (had) await owner('PUT', answers, had);
    await s.goto(B + '/topics');
    await until(() => shows(/Хадгалах сэдэв 9/), 5000);
    await owner('PUT', 'topics/KP9new', {title: 'Шинээр нэмсэн сэдэв', published: true, order: 20, createdAt: 2, problems: []});
    await owner('DELETE', 'topics/KP8');
    // (Written from outside the teacher's page: owner() took the signatures away, the teacher's open page writes them again.)
    const fresh = await until(async () => (await shows(/Шинээр нэмсэн сэдэв/)) && !(await shows(/Хадгалах сэдэв 8/)), 20000);
    check('flow: kept: the fresh list replaces the kept one', fresh, await textOf(s.locator('main')));
    await s.goto(B + '/');
    await s.locator('header button[aria-label="Миний бүртгэл"]').click();
    await s.locator('button', {hasText: 'Гарах'}).click();
    await sleep(1500);
    await s.goto(B + '/topics');
    await s.locator('main').waitFor();
    await sleep(2000);
    const seen = await textOf(s.locator('main'));
    check('flow: kept: a signed-out visitor sees none of the kept topics', /нэвтрээрэй/.test(seen) && !/Хадгалах сэдэв|Шинээр нэмсэн/.test(seen), seen);
    await s.goto(B + '/');
    await s.locator('main').waitFor();
    await sleep(2000);
    check('flow: kept: nor on Home', !(await shows(/Хадгалах сэдэв|Шинээр нэмсэн/)));
    const [a, T] = [o.A.idToken, o.T.idToken];
    const said = [await as(a, 'GET', 'topicSigs'), await as(null, 'GET', 'topicSigs'), await as(a, 'PUT', 'topicSigs/KP1', 'abc'), await as(T, 'PUT', 'topicSigs/KP1', 'x y'), await as(T, 'PUT', 'topicSigs/none', 'abc')];
    check('rules: topics\' signatures: students read, the teacher writes, only of topics there are', said.join() === '200,401,401,401,401', said.join());
    check('flow: kept: no page errors', !s.errs.length && !t.errs.length, [...s.errs, ...t.errs].join(' | '));
    // The database keeps silent: the games come up all the same, as they were last known here. Without internet a page not
    // seen here says so, and comes by itself once it is back.
    {
      const w = await login(b, 'chk1', devices['Pixel 7'], 'dark');
      pages.push(w);
      let quiet = false;
      await w.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
        const server = ws.connectToServer();
        ws.onMessage((m) => server.send(m));
        server.onMessage((m) => void (quiet || ws.send(m)));
      });
      await w.goto(`${B}/games`);
      await w.locator('[data-games]').waitFor();
      quiet = true;
      await w.goto(`${B}/games`);
      const up = await until(() => w.locator('[data-games]').isVisible(), 5000);
      await w.goto(`${B}/games/sprint`);
      const one = await until(() => w.getByRole('heading', {name: 'Хурдан тооцоо'}).first().isVisible(), 5000);
      check('flow: kept: the database silent, the games and a game still come up', up && one, `${up}; ${one}`);
      quiet = false;
      // (Its code neither kept from an earlier look: what goes through a route isn't.)
      await w.route(/\/src\/pages\/Books/, (r) => r.continue());
      await w.goto(`${B}/settings`);
      await w.locator('main h1').first().waitFor();
      await w.context().setOffline(true);
      await w.evaluate(() => (history.pushState(null, '', '/books'), dispatchEvent(new PopStateEvent('popstate'))));
      const gone = await until(async () => /Интернэт алга Холбогдоход хуудас өөрөө гарч ирнэ/.test(await textOf(w.locator('main'))), 8000);
      await w.context().setOffline(false);
      const back = await until(async () => (await textOf(w.locator('main h1').first())) === 'Ном', 15000);
      check('flow: kept: without internet a page not seen here says so, and comes by itself once it is back', gone && back, `${gone}; ${back}; ${await textOf(w.locator('main'))}`.slice(0, 200));
      // The small parts (the bell, a count, a new medal) not to be had: the page stands without them, and they come by themselves.
      let cut = true;
      await w.route(/\/src\/components\/(Bell|TaskCount|NewMedal|WorkSync)\.tsx/, (r) => (cut ? r.abort() : r.continue()));
      await w.goto(`${B}/topics`);
      const stands = await until(async () => (await textOf(w.locator('main h1').first())) === 'Сэдвүүд', 15000);
      await sleep(1000);
      const bell = w.locator('header button[aria-label^="Мэдэгдэл"]');
      const without = (await textOf(w.locator('main h1').first())) === 'Сэдвүүд' && !(await bell.count());
      cut = false;
      const came = await until(async () => (await bell.count()) > 0, 15000);
      check('flow: kept: the bell or a count not to be had: the page stands without it, and it comes by itself', stands && without && came, `${stands}; ${without}; ${came}`);
    }
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    for (const id of [...ids, 'KP9new']) await owner('DELETE', `topics/${id}`);
  }
}

// «Live тэмцээн» from its opening to its end: the teacher opens it, two join (their pictures in their frames on the teacher's
// screen), both answer two problems (one too few points for a tie), the podium with the first ones in their frames on both
// sides; the pictures of those in it are read once.
async function liveFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const pages = [];
  const [picA, picC, frameA, frameC, photoA] = await Promise.all([`pub/${A}`, `pub/${C}`, `users/${A}/frame`, `users/${C}/frame`, `users/${A}/photo`].map((x) => owner('GET', x)));
  const frames = (p) => p.locator('main [data-frame]').evaluateAll((l) => l.map((x) => x.dataset.frame).join());
  try {
    await owner('PATCH', '', {[`users/${A}/photo`]: 'avatar:fox', [`users/${A}/frame`]: 'snow', [`pub/${A}`]: {photo: 'avatar:fox', frame: 'snow'}, [`users/${C}/frame`]: 'mint', [`pub/${C}`]: {frame: 'mint'}});
    const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'dark');
    pages.push(t);
    const sent = [];
    await watchSocket(t, sent);
    await t.goto(`${B}/live?topic=CHK`);
    // (Its third problem off: two are enough.)
    await t.getByRole('button', {name: '3', exact: true}).click();
    await t.getByRole('button', {name: 'Тэмцээн нээх'}).click();
    const begin = t.getByRole('button', {name: 'Эхлэх'});
    await begin.waitFor();
    const s = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    pages.push(s);
    const r = await login(b, 'chk2', devices['Pixel 7'], 'light');
    pages.push(r);
    for (const p of [s, r]) {
      await p.goto(`${B}/live`);
      await p.getByRole('button', {name: 'Нэгдэх'}).click();
      await p.getByText('Нэгдлээ!').waitFor({timeout: 10000});
    }
    const lobby = await until(() => frames(t), (v) => v === 'snow,mint', 8000);
    const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check("flow: live: those who joined are on the teacher's screen with their picture in their frame", lobby === 'snow,mint' && wide <= 0, `${lobby}; ${wide}`);
    await begin.click();
    await s.getByRole('button', {name: /^Б: 4/}).click({timeout: 10000});
    await r.getByRole('button', {name: /^В: 5/}).click({timeout: 10000});
    // Everyone has answered: the answer comes by itself.
    const right = await until(() => textOf(s.locator('main')), (v) => /Зөв! \+\d+ Чи одоо 1-р байранд/.test(v), 10000);
    const wrong = await until(() => textOf(r.locator('main')), (v) => /Буруу Зөв хариулт: Б/.test(v), 10000);
    check('flow: live: both answered: each sees at once how it went', /Зөв! \+\d+/.test(right) && /Буруу/.test(wrong), `${right.slice(-90)} | ${wrong.slice(-90)}`);
    await t.getByRole('button', {name: 'Дараагийн бодлого'}).click();
    for (const p of [s, r]) {
      await p.getByLabel('Хариулт').fill('25');
      await p.getByRole('button', {name: 'Илгээх'}).click();
    }
    await t.getByRole('button', {name: 'Үр дүн'}).click({timeout: 12000});
    const end = await until(() => textOf(s.locator('main')), (v) => /Тэмцээн дууслаа/.test(v), 10000);
    const [board, phone] = [await until(() => frames(t), (v) => v === 'mint,snow', 8000), await until(() => frames(s), (v) => v === 'mint,snow', 8000)];
    const side = await Promise.all([s, r].map((p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)));
    check('flow: live: the end: one\'s place, and the podium with the first ones in their frames on both screens', /Чи 1-р байр, \d+ оноо/.test(end) && board === 'mint,snow' && phone === 'mint,snow' && side.every((x) => x <= 0), `${end.slice(-120)}; ${board}; ${phone}; ${side}`);
    const reads = sent.filter((x) => x.a === 'q' && /^\/?pub\//.test(x.p)).length;
    check("flow: live: each one's picture is read once on the teacher's device", reads === 2, String(reads));
    const small = (await smallTaps(s, 'main')).concat(await smallTaps(t, 'main'));
    check('flow: live: no tap under 44px, no page errors', !small.length && !pages.some((p) => p.errs.length), `${small.join(', ')} ${pages.flatMap((p) => p.errs).join(' | ')}`);
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    await owner('PATCH', '', {live: null, liveQ: null, livePlayers: null, liveAnswers: null, liveScores: null, [`pub/${A}`]: picA ?? null, [`pub/${C}`]: picC ?? null, [`users/${A}/frame`]: frameA ?? null, [`users/${C}/frame`]: frameC ?? null, [`users/${A}/photo`]: photoA ?? null});
  }
}

// The students' records and answers kept on the teacher's device (lib/students): everyone's is read once, the next visit reads
// none of it; an answer, a new nickname and a new name show without a reload and after one, that student's alone read; what is
// kept goes at sign-out. And the marks' rules.
async function studentsFlow(b, o) {
  const [A, C] = [o.A.localId, o.C.localId];
  const pages = [];
  const was = await owner('GET', `users/${A}`);
  const page = async (user, device) => {
    const p = await login(b, user, device, 'dark');
    pages.push(p);
    p.asked = [];
    await p.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => {
        const of = /"a":"[qg]","b":\{"p":"\/?((?:users|topicProgress|topics|fresh)(?:\/[\w-]+)?)"/.exec(String(m));
        if (of) p.asked.push(of[1]);
        server.send(m);
      });
      server.onMessage((m) => ws.send(m));
    });
    return p;
  };
  const open = async (p, url) => {
    p.asked = [];
    await p.goto(B + url);
    await p.locator('main h1').first().waitFor();
    await sleep(2500);
    return p.asked.filter((x) => x !== `users/${o.T.localId}` && x !== 'fresh');
  };
  const shows = async (p, re, ms = 8000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(150)) if (re.test(await textOf(p.locator('main')))) return true;
    return false;
  };
  const keptHere = (p) =>
    p.evaluate(async () => {
      const count = (name) =>
        new Promise((done) => {
          const r = indexedDB.open(name);
          r.onerror = () => done(-1);
          r.onsuccess = () => {
            const db = r.result;
            const st = [...db.objectStoreNames][0];
            if (!st) return done(0);
            const c = db.transaction(st).objectStore(st).count();
            c.onsuccess = () => (db.close(), done(c.result));
          };
        });
      return {students: await count('batnab-students'), answers: await count('batnab-answers'), flag: localStorage.getItem('batnab.students')};
    });
  try {
    await owner('PUT', 'topics/CHKS', {title: 'Хадгалсан хариулт', published: true, order: 5, createdAt: 1, problems: [{id: 's1', kind: 'choice', k: true, text: 'Нэгдүгээр: $2+2=?$', choices: {A: '3', B: '4'}}]});
    await owner('PUT', 'topicKeys/CHKS', {s1: 'B'});
    const t = await page('chkt', {viewport: {width: 1280, height: 900}});
    const one = await open(t, '/admin?tab=students');
    const two = await open(t, '/admin?tab=students');
    check('flow: students kept: everyone is read once, not on every visit', one.includes('users') && one.includes('topicProgress') && !two.some((x) => /^(users|topicProgress|topics)/.test(x)) && /Хоёр Сурагч/.test(await textOf(t.locator('main'))), JSON.stringify({one, two}));

    // An answer given on the student's page.
    const s = await page('chk1', devices['Pixel 7']);
    await open(t, '/admin/topic/CHKS?tab=results');
    t.asked = [];
    await open(s, '/topics/CHKS');
    await s.locator('main button[aria-pressed]').nth(1).click();
    await s.locator('main form button', {hasText: 'Шалгах'}).first().click();
    const mark = await (async () => {
      for (let i = 0; i < 40; i++, await sleep(150)) {
        const m = (await owner('GET', `fresh/${A}`))?.p;
        if (m && !m.startsWith('x') && (await owner('GET', `topicProgress/${A}/CHKS/s1/a`)) === 'B') return m;
      }
    })();
    await sleep(1500);
    check('flow: students kept: an answer is marked, and read alone', !!mark && t.asked.filter((x) => x.startsWith('topicProgress')).join() === `topicProgress/${A}`, JSON.stringify({mark, asked: t.asked}));
    const three = await open(t, '/admin?tab=topics');
    check('flow: students kept: the next visit has the answer without reading it again', !three.some((x) => x === 'users' || x.startsWith('topicProgress')) && (await shows(t, /Хадгалсан хариулт[^]*?1\/\d+ бодсон/)), JSON.stringify({three, A, C}));

    // The student's own change, written by their page's signature; the teacher's, marked with it.
    await open(t, '/admin?tab=students');
    await fetch(`${DB}/users/${A}/nickname.json?${NS}&auth=${o.A.idToken}`, {method: 'PUT', body: JSON.stringify('Шинэ хоч')});
    const nick = await shows(t, /Шинэ хоч/);
    check('flow: students kept: a new nickname shows at once, that student alone read', nick && t.asked.filter((x) => x.startsWith('users/') && !x.includes(o.T.localId)).join() === `users/${A}`, JSON.stringify({nick, asked: t.asked}));
    const u = await page('chkt', {viewport: {width: 1280, height: 900}});
    await open(u, `/admin/student/${C}`);
    await open(t, '/admin?tab=students');
    await u.locator('button[aria-label="Нэр засах"]').click();
    await u.locator('main form input').first().fill('Өөр Нэр');
    await u.locator('main form button[aria-label="Хадгалах"]').first().click();
    const name = await shows(t, /Өөр Нэр/);
    await sleep(1500);
    const four = await open(t, '/admin?tab=students');
    check('flow: students kept: a new name shows on the other device, and stays', name && /Өөр Нэр/.test(await textOf(t.locator('main'))) && !four.some((x) => /^(users|topicProgress)/.test(x)), JSON.stringify({name, four}));

    // A student hides their profile (and leaves the leaderboard) and closes the app before their mark is written, while
    // the teacher's pages are away: what the teacher's device keeps of them is old, and nothing of it is published again.
    const week = String(Date.now() - ((Date.now() - 144_000_000) % (7 * DAY)));
    const onBoard = `leaderboard/${week}/1A/${A}`;
    const keep = {};
    for (const x of ['keys/1A', `results/${A}/1A`, onBoard, `people/${A}`]) keep[x] = await owner('GET', x);
    const hide = async (p, set, gone) => {
      for (const x of pages) await x.goto(`${B}/manifest.webmanifest`);
      const was = (await owner('GET', `fresh/${A}`))?.u;
      const said = [];
      for (const k of set) said.push(await as(o.A.idToken, 'PUT', `users/${A}/prefs/${k}`, true));
      for (const x of gone) if ((await as(o.A.idToken, 'DELETE', x)) !== 200) await owner('DELETE', x);
      await open(p, '/admin?tab=students');
      await sleep(1500);
      const left = await Promise.all(gone.map((x) => owner('GET', x)));
      const now = (await owner('GET', `fresh/${A}`))?.u;
      return {said: said.join(), left, read: p.asked.includes(`users/${A}`), marked: !!now && now !== was};
    };
    await open(t, '/admin?tab=students');
    const open1 = await until(() => owner('GET', `people/${A}`), (v) => !!v);
    const h1 = await hide(t, ['profileHidden'], [`people/${A}`]);
    check('flow: students kept: a profile hidden while the teacher was away is not put back in the directory', !!open1 && h1.said === '200' && h1.left[0] === null && h1.marked, JSON.stringify({open1: !!open1, ...h1}));
    await owner('DELETE', `users/${A}/prefs/profileHidden`);
    await owner('PUT', 'keys/1A', 'ABCDE'.repeat(6));
    await owner('PUT', `results/${A}/1A/chkS`, {answers: 'ABCDE'.repeat(6), seconds: 600, at: Date.now()});
    // (Twice: the first visit reads the record changed just above, the second shows the page has it kept.)
    for (const x of pages) await x.goto(`${B}/manifest.webmanifest`);
    await open(t, '/admin?tab=students');
    await open(t, '/admin?tab=students');
    const board1 = await until(() => owner('GET', onBoard), (v) => !!v);
    const h2 = await hide(t, ['lbOff'], [onBoard]);
    check('flow: students kept: off the leaderboard while the teacher was away: not put back on it', !!board1 && h2.said === '200' && h2.left[0] === null && h2.marked, JSON.stringify({board1: !!board1, ...h2}));
    await owner('DELETE', `users/${A}/prefs/lbOff`);
    for (const [x, v] of Object.entries(keep)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
    await open(t, '/admin?tab=students');

    const before = await keptHere(t);
    await t.goto(`${B}/`);
    await sleep(1000);
    await t.locator('header button[aria-label="Миний бүртгэл"]').click();
    await t.locator('button', {hasText: 'Гарах'}).click();
    await sleep(2500);
    const after = await keptHere(t);
    check('flow: students kept: gone from the device at sign-out', before.students > 1 && before.answers >= 1 && !!before.flag && after.students === 0 && after.answers === 0 && !after.flag, JSON.stringify({before, after}));

    const [a, T] = [o.A.idToken, o.T.idToken];
    const said = [];
    for (const [who, method, at, body] of [
      [T, 'GET', 'fresh'],
      [a, 'GET', `fresh/${A}`],
      [a, 'PUT', `fresh/${A}/p`, 'abc1'],
      [T, 'PUT', `fresh/${C}/u`, 'abc1'],
      [a, 'GET', 'fresh'],
      [null, 'GET', 'fresh'],
      [a, 'PUT', `fresh/${C}/p`, 'abc1'],
      [null, 'PUT', `fresh/${A}/p`, 'abc1'],
      [a, 'PUT', `fresh/${A}/p`, 'A b'],
      [a, 'PUT', `fresh/${A}/z`, 'abc1'],
      [a, 'DELETE', `fresh/${A}/p`],
    ])
      said.push(await as(who, method, at, body));
    check('rules: the students\' marks: their own, and the teacher', said.join() === '200,200,200,200,401,401,401,401,401,401,401', said.join());
    const errs = pages.flatMap((p) => p.errs);
    check('flow: students kept: no page errors', !errs.length, errs.join(' | '));
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    await owner('PUT', `users/${A}`, was);
    await owner('PUT', `users/${C}/name`, 'Хоёр Сурагч');
    for (const x of ['topics/CHKS', 'topicKeys/CHKS', `topicProgress/${A}/CHKS`]) await owner('DELETE', x);
  }
}

// /eej, the introduction for parents: only by its address (the front page and the menus stay as they were, no link to it);
// the trial test's button works, both looks, 320px and 200% text; on a computer «Дэлгэцэд үзүүлэх» shows it a part at a time
// over the whole screen, each part fitting it, turned by the arrows and a clicker, closed by Esc with the text's size put back.
async function introFlow(b, o) {
  // A room of parents opens it at once: each lets go of the database once it has the settings, nothing says «no internet», and
  // the next page takes the connection again.
  {
    const c = await b.newContext(devices['Pixel 7']);
    const p = await c.newPage();
    const socks = [];
    p.on('websocket', (w) => /:9000/.test(w.url()) && socks.push(w));
    await p.goto(`${B}/eej`);
    await p.locator('[data-intro] h1').waitFor();
    const shut = await until(async () => socks.length > 0 && socks.every((w) => w.isClosed()), Boolean, 12000);
    await sleep(8000);
    const still = socks.every((w) => w.isClosed());
    const said = await textOf(p.locator('body'));
    await p.locator('main a[href^="/test/"]').first().click();
    await p.locator('main h1, main h2').first().waitFor({timeout: 15000});
    const again = await until(async () => socks.some((w) => !w.isClosed()), Boolean, 8000);
    check('flow: /eej: a visitor holds no database connection once the page is there, and the test takes one again', shut && still && again && !/интернэт|холболт/i.test(said), JSON.stringify({shut, still, again, n: socks.length, said: said.slice(0, 200)}));
    await c.close();
  }
  const errs = [];
  const linked = (p) => p.locator('a[href*="eej"], a[href="/about"], [data-intro]').count();
  for (const look of ['light', 'dark']) {
    const c = await b.newContext({...devices['Pixel 7'], colorScheme: look});
    const p = await c.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    await p.addInitScript((t) => (localStorage.setItem('batnab.theme', t), localStorage.setItem('batnab.guide.hidden.guest', '1')), look);
    for (const at of ['/', '/eej']) await sweep(p, at, `guest ${look} ${at}`, {text200: true, taps: look === 'dark'});
    await p.goto(`${B}/eej`);
    await p.locator('[data-intro] h1').waitFor();
    await sleep(2500);
    const heads = await p.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
    check(`flow: /eej ${look}: one h1, no level skipped, no guide over it`, heads.filter((h) => h === 1).length === 1 && heads.every((h, i) => !i || h - heads[i - 1] <= 1) && !(await p.locator('[role=dialog]').count()), heads.join());
    if (look === 'dark') {
      await p.locator('main a[href^="/test/"]').first().click();
      await p.waitForURL(/\/test\/1A/);
      const opened = await p.locator('body', {hasText: /1\.А/}).waitFor({timeout: 10000}).then(() => true, () => false);
      check('flow: /eej: the trial test opens without signing in', opened, (await textOf(p.locator('body'))).slice(0, 200));
      await p.goto(`${B}/`);
      await p.getByText('Нэвтэрч өгнө').first().waitFor();
      check('flow: /eej: a visitor\'s front page is the tests, with no way there', !(await linked(p)) && (await p.locator('main a[href="/login"]').count()) === 1);
    }
    errs.push(...p.errs);
    await c.close();
  }
  const t = await login(b, 'chkt', {viewport: {width: 1366, height: 768}}, 'light');
  await t.goto(`${B}/`);
  await t.locator('main h1').waitFor();
  await t.locator('header button[aria-label="Миний бүртгэл"]').click();
  check('flow: /eej: no way there from the home page or the menu', !(await linked(t)));
  await t.goto(`${B}/eej`);
  await t.locator('[data-intro] h1').waitFor();
  const was = await t.evaluate(() => document.documentElement.style.fontSize);
  const stage = t.locator('[data-stage]');
  for (const [w, h] of [[1366, 768], [1366, 640], [1920, 1080], [1024, 768]]) {
    await t.setViewportSize({width: w, height: h});
    await t.locator('main button', {hasText: 'Дэлгэцэд үзүүлэх'}).click();
    const over = [];
    const seen = [];
    for (let i = 0; i < 5; i++) {
      await sleep(250);
      const at = await stage.evaluate((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth, e.querySelector('h1, h2').innerText]);
      if (at[0] > 1 || at[1] > 1) over.push(`${i + 1}: ${at.slice(0, 2).join('/')}`);
      seen.push(at[2]);
      await t.keyboard.press(i % 2 ? 'ArrowRight' : 'PageDown');
    }
    await t.keyboard.press('PageUp');
    await sleep(200);
    const back = /4 \/ 5/.test(await textOf(stage));
    await t.keyboard.press('Escape');
    await sleep(200);
    check(`flow: /eej on a big screen ${w}×${h}: five parts, each fits, Esc closes it`, new Set(seen).size === 5 && !over.length && back && !(await stage.count()) && (await t.evaluate(() => document.documentElement.style.fontSize)) === was, JSON.stringify({seen, over, back}));
  }
  // The light background for a bright room: for the show only.
  const look = () => t.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('batnab.theme')].join());
  const before = await look();
  await t.locator('main button', {hasText: 'Дэлгэцэд үзүүлэх'}).click();
  await t.locator('[data-stage-look]').click();
  const during = await look();
  await t.keyboard.press('Escape');
  await sleep(200);
  check('flow: /eej on a big screen: the background turned light (or dark) for the show, as it was after', during.split(',')[0] !== before.split(',')[0] && (await look()) === before, `${before} ${during} ${await look()}`);
  errs.push(...t.errs);
  await t.context().close();
  check('flow: /eej: no page errors', !errs.length, errs.join(' | '));
}

// The assignments: one line on the home page (never the whole list), a number in the menu, «Даалгавар» (/tasks) with a line
// each and «Дэлгэрэнгүй» for more (kept). A test done before the weekly reset still counts as done, for the student and the
// teacher. C++ under «Бусад», on a phone and a computer. And a topic: straight to the problem to do, then on to the next.
// What «Winter Pass» keeps to itself until it opens, and its opening (components/Opening, src/opening). Before the day: only the
// time left and closed boxes, and nothing of it named anywhere a student comes; at that very moment the page opens by itself.
// The video: once for each student, on the home page or the season's own, to be passed over or run to its end, then its menu;
// the shorter film goes on in its place where the video doesn't come or stops; the last picture alone with less motion asked
// for, a plain menu where no picture can be drawn. While the season is on, a few levels' gifts are a surprise until opened, and
// the crown's treasures come out only after the last gift. The teacher can look at it beforehand.
// (`batnab.opening.try`: against the emulators it comes up by itself only with this, so the other flows are left alone.)
async function openingFlow(b, o) {
  const A = o.A.localId;
  const phone = devices['Pixel 7'];
  const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const from = (n, more) => ({'batnab.ayan.from': day(n), ...more});
  const opens = {'batnab.opening.try': '1'};
  const paths = [`stats/${A}`, `users/${A}`, `people/${A}`, 'ayanRoad', 'ayanPal', `usage/${day(0)}/opening`, `usage/${day(0)}/opening-skip`];
  const was = {};
  for (const x of paths) was[x] = await owner('GET', x);
  const pages = [];
  const enter = async (user, device, theme, local) => {
    const p = await login(b, user, device, theme, local);
    pages.push(p);
    return p;
  };
  const SECRETS = /Чарга|Найзтайгаа|хотхон|Тооны карт|Титэм|титмийн|Pine|Snow Hare|Frost|Reindeer|Snowflakes|Taiga|Crystal|Ice Crown|Leopard|Blizzard/;
  const film = /components\/Opening\.tsx|\/src\/opening\//;
  // (The files themselves: their addresses are modules of the dev server's.)
  const music = (r) => /\.mp3$/.test(r.url());
  const clip = /\/opening\.mp4(\?t=\d+)?$/;
  /** Where the video is, whether it is seen and heard, and the student's picture in its light. */
  const shown = (p) =>
    p.evaluate(() => {
      const [v, f] = [document.querySelector('.op-video'), document.querySelector('.op-face')];
      const r = f?.getBoundingClientRect();
      return {T: v ? v.currentTime : -1, up: !!document.querySelector('.op-show[data-up]'), heard: !!v && !v.muted && !v.paused, face: Number(f?.style.opacity), gift: Number(document.querySelector('.op-mine')?.style.opacity), x: r ? (r.left + r.right) / 2 / innerWidth : -1, y: r ? (r.top + r.bottom) / 2 / innerHeight : -1};
    });
  const move = async (p, T) => {
    await p.evaluate((x) => (document.querySelector('.op-video').currentTime = x), T);
    return until(() => shown(p), (v) => v.T > T + 0.1, 10000);
  };
  const plays = (p) => p.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') !== '');
  const stage = (p) => p.locator('[data-opening]').getAttribute('data-opening', {timeout: 1000}).catch(() => '-');
  const reach = (p, s, ms = 30000) => until(() => stage(p), (v) => v === s, ms);
  // (The film draws on the page's own thread here: presses go straight to the button.)
  const press = (l) => l.dispatchEvent('click');
  const button = (p, name) => p.locator('[data-opening]').getByRole('button', {name, exact: true});
  const items = (p, box) => p.locator(`${box} [data-event]`).evaluateAll((all) => all.map((x) => x.dataset.event).join());
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const used = async (x) => (await owner('GET', `usage/${day(0)}/${x}/n`)) ?? 0;
  const ALL = 'sled,pal,town,cards,crown';
  try {
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-1), days: {[day(-1)]: 5}});
    const counted = [await used('opening'), await used('opening-skip')];

    const before = async () => {
      const p = await enter('chk1', phone, 'dark', from(3, opens));
      const asked = [];
      p.on('request', (r) => film.test(r.url()) && asked.push(r.url()));
      await p.goto(`${B}/`);
      const strip = p.locator('[data-ayan="soon"]');
      const home = await until(() => textOf(strip), (v) => /эхэлнэ/.test(v), 15000);
      await strip.click();
      const clock = p.locator('[data-countdown]');
      await clock.waitFor({timeout: 15000});
      const left = await clock.getAttribute('aria-label');
      const main = async () => `${await textOf(p.locator('main'))} ${(await p.locator('main [aria-label]').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')))).join(' ')}`;
      const said = await main();
      const shut = await p.locator('[data-step]').evaluateAll((all) => all.filter((x) => x.dataset.state === 'shut').length);
      check('flow: opening: before it only the time left and 24 closed boxes, nothing of it named', /3 өдрийн дараа эхэлнэ/.test(home) && !SECRETS.test(home) && /^Нээгдэхэд 2 өдөр \d+ цаг \d+ минут$/.test(left) && shut === 24 && !SECRETS.test(said) && !(await p.locator('[data-quest], [data-numbers], [data-pal], [data-town]').count()), `${home}; ${left}; ${shut}; ${said.match(SECRETS)}`);
      await p.locator('[data-step="16"]').evaluate((e) => e.click());
      const box = await until(() => textOf(p.locator('main [aria-live]').first()), (v) => /Level 16/.test(v));
      await p.locator('[data-riddle]').nth(1).click();
      const riddle = await until(() => textOf(p.locator('main [aria-live]').last()), (v) => /^Таавар/.test(v));
      const taps = await smallTaps(p, 'main');
      check('flow: opening: before it: a box pressed says when it opens, a secret gives a riddle; no tap under 44px', /Level 16 болоход нээгдэнэ\. Энэ нь том бэлэг\./.test(box) && /^Таавар: /.test(riddle) && !SECRETS.test(box + riddle) && !taps.length && (await wide(p)) === 0, `${box}; ${riddle}; ${taps}`);
      // Where else a student could come on it: the games, the address itself, the bell, the profile's choices and achievements.
      await p.goto(`${B}/games`);
      await p.locator('[data-daily-card]').waitFor({timeout: 15000});
      const games = await main();
      await p.goto(`${B}/games/sled`);
      const sled = await until(main, (v) => /нээгдэнэ/.test(v), 15000);
      await p.getByRole('button', {name: /^Мэдэгдэл/}).click();
      const bell = await until(() => textOf(p.getByRole('dialog', {name: 'Мэдэгдэл'})), (v) => v.length > 10);
      await p.keyboard.press('Escape');
      await p.goto(`${B}/profile?edit=1`);
      const sheets = [];
      for (const what of ['Frame', 'Banner']) {
        await p.locator(`main [data-tile="${what}"]`).click();
        await p.getByRole('tab', {name: 'Тусгай'}).click();
        sheets.push(await until(() => textOf(p.locator('[role=dialog]')), (v) => /Flame|түгжээ|Тусгай/.test(v)));
        await p.locator('[role=dialog]').getByRole('button', {name: 'Болих'}).click();
        await p.locator('[role=dialog]').waitFor({state: 'detached', timeout: 5000});
      }
      await p.goto(`${B}/profile`);
      await p.getByText('Бүх амжилт').click();
      const badges = await until(main, (v) => /First Step/.test(v), 8000);
      const found = Object.entries({games, sled, bell, sheets: sheets.join(' '), badges: badges.replace(/Frost Bite/g, '')}).flatMap(([k, v]) => (SECRETS.test(v) || /Downhill/.test(v) ? [`${k}: ${v.match(SECRETS) ?? 'Downhill'}`] : []));
      check('flow: opening: before it nothing of it among the games, in the bell, or in the profile; «Чарга» says only the day', !found.length && new RegExp(`${day(3).slice(5).replace('-', '.')}-нд нээгдэнэ`).test(sled) && !(await p.locator('[data-scene]').count()), `${found.join('; ')}; ${sled.slice(0, 80)}`);
      check('flow: opening: before it the film and its music are not fetched, nor does it come up', !asked.length && (await stage(p)) === '-', asked.slice(0, 3).join());
      // One who has begun on «Чарга» already keeps it.
      await owner('PUT', `stats/${A}/sled`, '2');
      await p.goto(`${B}/games`);
      const card = await p.locator('[data-sled-card="1"]').waitFor({timeout: 15000}).then(() => true, () => false);
      await owner('DELETE', `stats/${A}/sled`);
      check('flow: opening: one who has begun on «Чарга» already still has it', card);
      check('flow: opening: before it: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // The page left open: at the moment itself the season is there, under its opening; passed over; a place of its menu.
    const moment = async () => {
      const p = await enter('chk1', phone, 'light', from(1, opens));
      await p.addInitScript(() => {
        const Real = Date;
        let later = 0;
        window.__later = (ms) => (later = ms);
        window.Date = class extends Real {
          constructor(...a) {
            super(...(a.length ? a : [Real.now() + later]));
          }
          static now() {
            return Real.now() + later;
          }
        };
      });
      await p.goto(`${B}/ayan`);
      const last = await until(() => p.locator('[data-countdown]').getAttribute('aria-label', {timeout: 2000}).catch(() => ''), (v) => /секунд/.test(v), 15000);
      // (The phone taken up again two seconds before midnight.)
      await p.evaluate((ms) => window.__later(ms), DAY - ((Date.now() + 8 * 3600e3) % DAY) - 2000);
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      const door = await reach(p, 'gate', 30000);
      const under = [await p.locator('[data-countdown]').count(), await p.locator('[data-road]').count()].join();
      check('flow: opening: a page left open turns to the season at that very moment, its opening over it', /^Нээгдэхэд \d+ цаг \d+ минут \d+ секунд$/.test(last) && door === 'gate' && under === '0,1', `${last}; ${door}; ${under}`);
      const named = [await p.locator('[data-opening]').getAttribute('aria-label'), await textOf(p.locator('[data-opening] h1')), await until(() => p.evaluate(() => document.activeElement?.textContent), (v) => v === 'Нээх', 5000)];
      await press(button(p, 'Алгасах'));
      const menu = [await reach(p, 'menu', 5000), await items(p, '[data-opening]')];
      check('flow: opening: a door to press, and «Алгасах» straight to the menu with its five places', named.join() === 'Winter Pass-ын нээлт,Winter Pass эхэллээ,Нээх' && menu.join() === `menu,${ALL}`, `${named}; ${menu}`);
      // (All the while its places come out, not only once they stand.)
      await p.evaluate(() => {
        const root = document.documentElement;
        window.__side = 0;
        setInterval(() => (window.__side = Math.max(window.__side, root.scrollWidth - root.clientWidth)), 40);
      });
      await press(p.locator('[data-opening] [data-event=cards]'));
      const gone = await reach(p, '-', 10000);
      const at = await until(() => p.locator('[data-numbers]').evaluate((e) => [location.pathname + location.hash, e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0].join()), (v) => v === '/ayan#cards,true', 12000);
      const row = await items(p, 'nav[aria-label="Winter Pass-ын цэс"]');
      check("flow: opening: a place of the menu leads to it on the season's page, where the same menu stays", gone === '-' && at === '/ayan#cards,true' && row === ALL, `${gone}; ${at}; ${row}`);
      await sleep(1500);
      const side = await p.evaluate(() => window.__side);
      check('flow: opening: the season’s page after it: nothing sideways, as its places come out either', side === 0, `${side}px`);
      await p.evaluate((d) => sessionStorage.setItem('check.from', d), day(0));
      await p.goto(`${B}/`);
      await p.locator('[data-ayan="on"]').waitFor({timeout: 15000});
      await sleep(1500);
      check('flow: opening: once for each student', (await stage(p)) === '-');
      // Again when asked for: Escape to the menu, and out of it.
      await p.goto(`${B}/ayan`);
      await p.locator('[data-again]').click({timeout: 15000});
      const again = [await reach(p, 'gate')];
      await p.keyboard.press('Escape');
      again.push(await reach(p, 'menu', 5000));
      await p.keyboard.press('Escape');
      again.push(await reach(p, '-', 5000), new URL(p.url()).pathname);
      check('flow: opening: «Нээлтийг дахин үзэх» shows it again; Escape goes to its menu, then out', again.join() === 'gate,menu,-,/ayan', again.join());
      check('flow: opening: passed over: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // The video itself, from the home page (not from another one): the student's own picture is the light in it, it runs to its
    // menu, and «Эхлэх» leads to the season's page. (Moved on, not sat through. A browser that can't play it: the film, whole.)
    const whole = async () => {
      const p = await enter('chk1', {...phone, viewport: {width: 320, height: 640}}, 'dark', from(0, opens));
      const song = [];
      p.on('request', (r) => music(r) && song.push(r.url()));
      // (What a browser far from the servers calls the fastest internet too: no reason to do without the video.)
      await p.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', {configurable: true, get: () => ({saveData: false, effectiveType: '3g', addEventListener() {}, removeEventListener() {}})}));
      await p.goto(`${B}/topics`);
      await p.locator('main h1').waitFor({timeout: 15000});
      await sleep(1200);
      const other = await stage(p);
      await p.locator('header a[href="/"]').first().click();
      const door = await reach(p, 'gate');
      const taps = await smallTaps(p, '[data-opening]');
      const can = await plays(p);
      const says = await textOf(p.locator('.op-gate p'));
      await press(button(p, 'Нээх'));
      const runs = await reach(p, 'film', 25000);
      const t0 = Date.now();
      let seen = [];
      if (can) {
        const first = await until(() => shown(p), (v) => v.up && v.T > 1.7, 15000);
        seen = [first.T < 6 && first.up && first.heard && first.face === 1 && Math.abs(first.x - 0.5) < 0.2 && Math.abs(first.y - 0.55) < 0.2];
        // (The gifts and games have no light; by the crown it is there again, and the student is in the last gift's frame too.)
        for (const [T, face] of [[12, 0], [32.4, 1], [36.5, 0]]) {
          const right = (v) => v.up && v.face === face && v.gift === face;
          await move(p, T);
          // (The picture follows on the next frame drawn, which may come a little after the video's time does.)
          seen.push(right(await until(() => shown(p), right, 1500)));
        }
      } else note('this browser can’t play the video: the film is looked at in its place');
      const end = await reach(p, 'menu', 90000);
      const took = Date.now() - t0;
      // (Its places have come out by then.)
      await sleep(2500);
      const after38 = await shown(p);
      taps.push(...(await smallTaps(p, '[data-opening]')));
      check('flow: opening: only on the home page and the season’s own; the video, the student’s picture in its light, runs by itself to the menu, with its music', other === '-' && door === 'gate' && runs === 'film' && end === 'menu' && !after38.up && song.length === 1 && !taps.length && (can ? says === '40 секунд, дуутай, 8 MB' && seen.join() === 'true,true,true,true' : says === '18 секунд, дуутай' && took > 15000), `${other}; ${door}; ${says}; ${runs}; ${seen}; ${end}; ${took}ms; ${song.length}; ${taps}`);
      const fits = await p.locator('[data-opening] [data-event], [data-opening] .op-begin').evaluateAll((all) => all.every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
      await press(p.locator('.op-begin'));
      const after = [await reach(p, '-', 10000), new URL(p.url()).pathname, await p.locator('[data-road]').count()].join();
      check('flow: opening: the menu fits the narrowest phone; «Эхлэх» leads to the season’s page', fits && after === '-,/ayan,1', `${fits}; ${after}`);
      check('flow: opening: the video: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // A video that doesn't come: in a while the film is offered in its place, and a little later begins by itself.
    const cut = async () => {
      const p = await enter('chk1', phone, 'dark', from(0, opens));
      await p.route(clip, () => {});
      await p.addInitScript(() => {
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (when, at = 0, ...a) {
          if (this.buffer?.duration > 10) window.__from ??= at;
          return start.call(this, when, at, ...a);
        };
      });
      await p.goto(`${B}/`);
      const door = await reach(p, 'gate');
      const can = await plays(p);
      await press(button(p, 'Нээх'));
      const waits = [];
      if (can) {
        waits.push(await until(() => textOf(p.locator('.op-gate .btn-main')), (v) => /%/.test(v), 3000));
        waits.push(await button(p, 'Богинохныг нь үзэх').waitFor({timeout: 8000}).then(() => 'offered', () => '-'));
      }
      const then = [await reach(p, 'film', 20000), await until(() => p.evaluate(() => window.__from), (v) => v !== undefined, 5000)];
      const end = await reach(p, 'menu', 60000);
      check('flow: opening: a video that doesn’t come: the film is offered, then begins by itself, with its music, to the menu', door === 'gate' && (!can || waits.join() === 'Ачаалж байна 0%,offered') && then[0] === 'film' && then[1] < 5 && end === 'menu', `${door}; ${waits}; ${then}; ${end}`);
      check('flow: opening: a video that doesn’t come: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // A phone that spares its internet: the film, and the video only where it is asked for (here one that doesn't play it out of
    // its memory: from its address then).
    const sparing = async () => {
      const p = await enter('chk1', phone, 'light', from(0, opens));
      if (!(await plays(p))) return;
      const came = [];
      p.on('request', (r) => clip.test(r.url()) && came.push(r.url()));
      await p.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'connection', {configurable: true, get: () => ({saveData: true, effectiveType: '4g', addEventListener() {}, removeEventListener() {}})});
        const real = URL.createObjectURL;
        URL.createObjectURL = (x) => (x.type === 'video/mp4' ? 'blob:none' : real.call(URL, x));
      });
      await p.goto(`${B}/`);
      const door = [await reach(p, 'gate'), await textOf(p.locator('.op-gate p')), came.length].join();
      const taps = await smallTaps(p, '[data-opening]');
      await press(button(p, 'Бүтнээр нь үзэх, 8 MB'));
      const on = await until(() => shown(p), (v) => v.up && v.heard && v.T > 0.5, 25000);
      check('flow: opening: a phone that spares its internet has the film, and the video where it asks for it', door === 'gate,18 секунд, дуутай,0' && !taps.length && on.up && on.T > 0.5 && came.length > 1, `${door}; ${taps}; ${JSON.stringify(on)}; ${came.length}`);
      check('flow: opening: a phone that spares its internet: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // No video to be had, and a phone far too slow for the film: its last picture and the menu, soon. «Чарга» from there: its
    // page is up when the menu goes.
    const snail = async () => {
      const p = await enter('chk1', phone, 'dark', from(0, opens));
      await p.route(clip, (r) => r.abort());
      await p.addInitScript(() => {
        window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 300);
        window.cancelAnimationFrame = (id) => clearTimeout(id);
      });
      await p.goto(`${B}/`);
      const door = await reach(p, 'gate');
      await press(button(p, 'Нээх'));
      const t0 = Date.now();
      const end = await reach(p, 'menu', 30000);
      const took = Date.now() - t0;
      const drawn = await p.locator('.op-canvas').count();
      await p.evaluate(() => {
        new MutationObserver(() => {
          const o = document.querySelector('[data-opening]');
          if (window.__under === undefined && (!o || 'gone' in o.dataset)) window.__under = !!document.querySelector('[data-scene]');
        }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-gone']});
      });
      await press(p.locator('[data-opening] [data-event=sled]'));
      const after = [await reach(p, '-', 10000), new URL(p.url()).pathname, await p.evaluate(() => window.__under)].join();
      check('flow: opening: a phone too slow for the film gets its last picture and the menu within seconds; «Чарга» is up when the menu goes', door === 'gate' && end === 'menu' && took < 10000 && drawn === 1 && after === '-,/games/sled,true', `${door}; ${end}; ${took}ms; ${drawn}; ${after}`);
      check('flow: opening: the slow phone: no page errors', !p.errs.length, p.errs.join(' | '));
    };

    // With less motion asked for: its last picture with the menu at once, no music. Where no picture can be drawn: a plain door,
    // the video, a plain menu.
    const still = async () => {
      const [calm, plain] = await Promise.all([
        enter('chk1', {...phone, reducedMotion: 'reduce'}, 'dark', from(0, opens)),
        enter('chk1', phone, 'light', from(0, opens)),
      ]);
      const song = [];
      calm.on('request', (r) => (music(r) || clip.test(r.url())) && song.push(r.url()));
      await plain.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
          return kind === 'webgl2' ? null : get.call(this, kind, ...a);
        };
      });
      const out = [];
      for (const p of [calm, plain]) {
        await p.goto(`${B}/`);
        if (p === plain && (await plays(p))) {
          await reach(p, 'gate');
          await press(button(p, 'Нээх'));
          await until(() => shown(p), (v) => v.up && v.T > 0.5, 15000);
          await move(p, 37);
        }
        out.push([await reach(p, 'menu'), await items(p, '[data-opening]'), await p.locator('.op-canvas').count(), await button(p, 'Дуу').count()].join());
        await press(p.locator('.op-begin'));
        out.push([await reach(p, '-', 10000), new URL(p.url()).pathname].join());
      }
      const quiet = song.length;
      // (Asked for by a press, it is there whole.)
      await press(calm.locator('[data-again]'));
      out.push(await reach(calm, 'gate'), await textOf(calm.locator('.op-gate p')));
      check('flow: opening: with less motion its last picture and the menu at once, without music or video (whole where a press asks for it); where no picture can be drawn, the video and a plain menu', out.join(' ') === `menu,${ALL},1,0 -,/ayan menu,${ALL},0,0 -,/ayan gate ${(await plays(calm)) ? '40 секунд, дуутай, 8 MB' : '18 секунд, дуутай'}` && !quiet, `${out.join(' ')}; ${quiet}`);
      check('flow: opening: still: no page errors', !calm.errs.length && !plain.errs.length, [...calm.errs, ...plain.errs].join(' | '));
    };
    await Promise.all([before().then(snail), moment().then(still), whole().then(cut), sparing()]);
    const now = [await used('opening'), await used('opening-skip')];
    check('flow: opening: how many saw it and how many passed it over is counted, nameless', now[0] >= counted[0] + 1 && now[1] >= counted[1] + 1, `${counted} → ${now}`);

    // On its way: the fifth level's gift is a surprise until it is opened; the crown's treasures until the last gift is.
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-6), days: {[day(-6)]: 5}, ayan: {w26: 50, w26g: 15}});
    const p = await enter('chk1', phone, 'dark', from(-7));
    await p.goto(`${B}/`);
    const strip = await until(() => textOf(p.locator('[data-ayan]')), (v) => /оноо/.test(v), 15000);
    await p.locator('[data-ayan]').click();
    const panel = p.locator('[data-stage]');
    await panel.waitFor({timeout: 15000});
    const next = await textOf(panel);
    const secret = await p.locator('[data-step]').evaluateAll((all) => all.filter((x) => x.querySelector('[data-secret]')).map((x) => x.dataset.step).join());
    const named = await p.locator('[data-step="13"]').getAttribute('aria-label');
    check('flow: opening: three levels’ gifts are a surprise, the next one too: said so, not named', /Level 4\. Гэнэтийн бэлэг хүртэл 8 оноо/.test(strip) && /^Гэнэтийн бэлэг Level 5 хүртэл 8 оноо/.test(next) && !/Snowflakes/.test(next) && secret === '5,13,21' && /гэнэтийн бэлэг/.test(named) && !/Fireworks/.test(named), `${strip}; ${next}; ${secret}; ${named}`);
    const offers = async (q) => {
      await q.goto(`${B}/profile?edit=1`);
      await q.locator('main [data-tile="Картын өнгө"]').click();
      const v = await until(() => textOf(q.locator('[role=dialog]')), (x) => /Hearts/.test(x));
      await q.locator('[role=dialog]').getByRole('button', {name: 'Болих'}).click();
      return /Snowflakes/.test(v);
    };
    const offered = [await offers(p)];
    await owner('PATCH', `stats/${A}/ayan`, {w26: 60});
    await p.goto(`${B}/ayan?gift=1`);
    await p.locator('[data-gift-open="5"][data-phase="done"]').waitFor({timeout: 15000});
    const inside = await textOf(p.locator('[data-gift-open="5"]'));
    await p.locator('[data-gift-open]').getByRole('button', {name: 'Болсон'}).click();
    await p.locator('[data-step="5"]').evaluate((e) => e.click());
    const known = await until(() => textOf(panel), (v) => /Snowflakes/.test(v), 6000);
    const fewer = await until(() => p.locator('[data-step]').evaluateAll((all) => all.filter((x) => x.querySelector('[data-secret]')).map((x) => x.dataset.step).join()), (v) => v === '13,21', 5000);
    offered.push(await offers(p));
    check('flow: opening: opened, a surprise is named everywhere and offered in the profile; not before', /«Snowflakes»/.test(inside) && /«Snowflakes»/.test(known) && fewer === '13,21' && offered.join() === 'false,true', `${inside.slice(0, 80)}; ${known.slice(0, 60)}; ${fewer}; ${offered}`);
    await owner('PUT', `stats/${A}/ayan`, {w26: 300, w26g: 2 ** 23 - 1});
    await p.goto(`${B}/ayan`);
    await p.locator('.ev-row [data-event=crown]').click({timeout: 15000});
    const crown = [await until(() => textOf(panel), (v) => /Ice Crown/.test(v), 6000), await p.locator('[data-part]').count()];
    await owner('PUT', `stats/${A}/ayan/w26g`, 2 ** 24 - 1);
    await sleep(500);
    await p.locator('.ev-row [data-event=crown]').click();
    const gems = await until(() => textOf(p.locator('[data-stage="crown"]')), (v) => /эрдэнэ/.test(v), 6000);
    check('flow: opening: «Титэм»: the last level’s gift, and its treasures only once that is opened', /Level 24/.test(crown[0]) && !/эрдэнэ/.test(crown[0]) && crown[1] === 3 && /5 эрдэнэ/.test(gems), `${crown.join('; ')}; ${gems}`);
    check('flow: opening: on its way: no page errors', !p.errs.length, p.errs.join(' | '));

    // The teacher's look at it, before the day: nothing noted or counted, whatever is pressed in the menu only closes it.
    const had = [await used('opening'), await used('opening-skip')].join();
    const t = await enter('chkt', {viewport: {width: 1280, height: 800}}, 'dark', from(3));
    await t.goto(`${B}/ayan`);
    const [parts, tells] = [await until(() => t.locator('[data-part]').count(), (n) => n === 4, 15000), await textOf(t.locator('main'))];
    await t.locator('[data-film]').click();
    const tried = [await reach(t, 'gate')];
    await press(button(t, 'Алгасах'));
    tried.push(await reach(t, 'menu', 5000), await items(t, '[data-opening]'));
    await press(t.locator('[data-opening] [data-event=sled]'));
    tried.push(await reach(t, '-', 5000), new URL(t.url()).pathname, await t.evaluate(() => Object.keys(localStorage).filter((k) => /opening\.w26/.test(k)).length));
    check('flow: opening: the teacher sees it all beforehand; nothing noted, nothing counted', parts === 4 && /Тэр хүртэл бэлэг, шинэ зүйлс сурагчдад харагдахгүй/.test(tells) && tried.join() === `gate,menu,${ALL},-,/ayan,0` && [await used('opening'), await used('opening-skip')].join() === had && !t.errs.length, `${parts}; ${tried}; ${t.errs}`);
  } finally {
    for (const x of pages) await x.context().close().catch(() => {});
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// «Өдрийн дасгал» (lib/daily, pages/Daily): the set picked for the day; one problem on the screen at a time, put off and
// come back to with the answer begun still there; one got wrong asks why in one tap; how many are left on the home page.
async function dailyFlow(b, o) {
  const A = o.A.localId;
  const was = {};
  for (const x of [`stats/${A}`, `topicProgress/${A}`, `mistakes/${A}`, 'topics/CHKD', 'topicKeys/CHKD']) was[x] = await owner('GET', x);
  const date = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const key = `batnab.daily.${A}.${date}`;
  try {
    const p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    const sets = await p.evaluate(async () => {
      const {pickDaily} = await import('/src/lib/daily.ts');
      const topics = ['T1', 'T2', 'T3'].map((id, order) => ({id, title: id, published: true, order, createdAt: 0, lesson: [], problems: Array.from({length: 10}, (_, i) => ({id: `p${i + 1}`, text: 'x', kind: 'choice', k: true}))}));
      const did = (...ns) => Object.fromEntries(ns.map((n, i) => [`T${i + 1}`, Object.fromEntries(Array.from({length: n}, (_, k) => [`p${k + 1}`, {a: 'A', at: 1}]))]));
      const due = (n) => Array.from({length: n}, (_, i) => ({id: `x${i}`, s: 'p', t: 'T1', q: `p${i + 1}`, box: 0, next: i, at: 0}));
      const pick = (n, ...ns) => pickDaily('u', 'CA', due(n), topics, did(...ns), '2026-12-29').join(' ');
      return {none: pick(0), two: pick(0, 9, 2), half: pick(4, 5), quarter: pick(3, 3), over: pick(6, 10, 10, 10).replace(/a:\S+/g, 'a')};
    });
    check('flow: daily: a new student gets the first topic from its start', sets.none === 'n:T1/p1 n:T1/p2 n:T1/p3 n:T1/p4 n:T1/p5', sets.none);
    check('flow: daily: the easy ones first, from the topics begun in turn, one hard one at most', sets.two === 'n:T2/p3 n:T2/p4 n:T2/p5 n:T2/p6 n:T1/p10', sets.two);
    check('flow: daily: a new one first, then three of the notebook\'s; the next topic joins when the one begun is half done', sets.half === 'n:T2/p1 m:x0 m:x1 m:x2 n:T1/p6' && sets.quarter === 'n:T1/p4 m:x0 m:x1 m:x2 n:T1/p5', `${sets.half}; ${sets.quarter}`);
    check('flow: daily: no new ones left: more of the notebook\'s', sets.over === 'm:x0 m:x1 m:x2 m:x3 m:x4', sets.over);

    await owner('PUT', 'topics/CHKD', {
      title: 'Өдрийн сэдэв', published: true, order: 1, createdAt: 1,
      problems: [
        {id: 'd1', kind: 'choice', k: true, text: 'Эхний: $3+4=?$', choices: {A: '6', B: '7'}, sol: 'Нэмнэ. Долоо гарна.'},
        {id: 'd2', kind: 'answer', k: true, text: 'Дунд: $3\\cdot 4=?$'},
        {id: 'd3', kind: 'choice', k: true, text: 'Сүүлийн: $9-4=?$', choices: {A: '5', B: '6'}},
      ],
    });
    await owner('PUT', 'topicKeys/CHKD', {d1: 'B', d2: '12', d3: 'A'});
    await owner('DELETE', `topicProgress/${A}/CHKD`);
    await owner('PUT', `mistakes/${A}`, null);
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: '2026-01-01', days: {}});
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify({items: ['n:CHKD/d1', 'n:CHKD/d2', 'n:CHKD/d3'], done: []})]);
    await p.goto(`${B}/`);
    const home = p.locator('[data-today]');
    await home.waitFor();
    const before = await textOf(home);
    await p.goto(`${B}/daily`);
    const steps = () => p.locator('[data-daily-steps] button').evaluateAll((all) => all.map((x) => (/хийсэн/.test(x.getAttribute('aria-label')) ? 'done' : 'todo') + (x.getAttribute('aria-current') ? '*' : '')).join());
    const on = p.locator('main ol > li').filter({visible: true});
    const press = (name) => p.getByRole('button', {name, exact: true}).filter({visible: true}).click({timeout: 8000});
    const seen = [await until(steps, (v) => v === 'todo*,todo,todo', 15000), await on.count(), await textOf(on)];
    check('flow: daily: one problem on the screen, its number lit', seen[0] === 'todo*,todo,todo' && seen[1] === 1 && /Эхний/.test(seen[2]), JSON.stringify(seen));
    check('flow: daily: no tap under 44px', !(await smallTaps(p, 'main')).length, (await smallTaps(p, 'main')).join(', '));
    // Put off; the second one's answer begun, left for the first, and still there.
    await press('Дараа бодох');
    const second = [await steps(), await textOf(on)];
    await on.getByRole('textbox', {name: 'Хариулт'}).fill('12');
    await p.locator('[data-daily-steps] button').first().click();
    await on.locator('form button', {hasText: '6'}).click();
    await press('Шалгах');
    const why = on.getByRole('group', {name: 'Яагаад алдсан бэ?'});
    await why.waitFor({timeout: 8000}).catch(() => {});
    const wrong = await textOf(on);
    await why.getByRole('button', {name: 'Тооцоонд алдсан'}).click({timeout: 5000}).catch(() => {});
    const noted = await until(() => owner('GET', `mistakes/${A}/${mid('p', 'CHKD', 'd1')}`), (m) => m?.why === 'calc', 8000);
    check('flow: daily: got wrong: the way to do it, then why it went wrong in one tap, kept in the notebook', /Буруу\. Зөв хариулт: Б/.test(wrong) && /Долоо гарна/.test(wrong) && noted?.why === 'calc' && /Алхам бүрээ бичээд/.test(await textOf(why)), `${wrong} ${JSON.stringify(noted)}`);
    await press('Дараагийн бодлого');
    const kept = [await steps(), await on.getByRole('textbox', {name: 'Хариулт'}).inputValue().catch(() => '')];
    check('flow: daily: put off and come back to: the answer begun is still there', second[0] === 'todo,todo*,todo' && /Дунд/.test(second[1]) && kept[0] === 'done,todo*,todo' && kept[1] === '12', JSON.stringify([second, kept]));
    await press('Шалгах');
    await on.getByText(/^Зөв!/).waitFor({timeout: 8000}).catch(() => {});
    const asks = await p.getByRole('group', {name: 'Яагаад алдсан бэ?'}).filter({visible: true}).count();
    await p.goto(`${B}/`);
    await home.waitFor();
    const during = [await textOf(home), await home.getByRole('link', {name: 'Үргэлжлүүлэх'}).getAttribute('href', {timeout: 5000}).catch(() => '')];
    check('flow: daily: the home page says how many there are, then how many are left, and goes on from there', /5 бодлого/.test(before) && /Эхлэх/.test(before) && /1 бодлого үлдсэн/.test(during[0]) && during[1] === '/daily' && asks === 0, `${before} | ${during} | ${asks}`);
    await home.getByRole('link', {name: 'Үргэлжлүүлэх'}).click();
    const last = await until(steps, (v) => v === 'done,done,todo*', 15000);
    await on.locator('form button', {hasText: '5'}).click();
    await press('Шалгах');
    const end = p.locator('[data-daily-end]');
    await end.waitFor({timeout: 15000}).catch(() => {});
    const over = await until(() => owner('GET', `stats/${A}`), (v) => v?.last === date, 8000);
    check('flow: daily: the last one done: the day is finished and counted, nothing more to press on to', last === 'done,done,todo*' && /дууслаа/.test(await textOf(end)) && over?.days?.[date] === 3 && (await p.locator('[data-next], [data-later]').count()) === 0, `${last} ${JSON.stringify(over)}`);
    check('flow: daily: no page errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  } finally {
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// «Winter Pass» (lib/ayan) on other days (`batnab.ayan.from`: against the emulators only): its points from the work done,
// kept; the home page's strip before, in and after it, nothing outside it; the gifts opened one after the other and noted,
// put on and taken off again; the road and its parts, the class on it; the number cards; the note after a practice; the profile's locks; the teacher's try-out
// (nothing written) and list. And the streak's one day off a week (lib/stats).
// Notifications (components/PushAsk): no question on the first visit, only the line; asked once a device, after the day's
// practice or a gift opened, whichever comes first; an iPhone's leads to how the site is added to the home screen.
async function pushFlow(b, o) {
  const A = o.A.localId;
  const was = {};
  for (const x of [`stats/${A}`, `topicProgress/${A}`, `users/${A}`, 'ayanRoad']) was[x] = await owner('GET', x);
  const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const key = `batnab.daily.${A}.${day(0)}`;
  const season = {'batnab.ayan.from': day(-1)};
  const done = {[key]: JSON.stringify({items: ['n:CHK/c2'], done: ['n:CHK/c2']})};
  const errs = [];
  const start = async (more = {}, device = devices['Pixel 7']) => login(b, 'chk1', device, 'dark', {'check.push': '1', ...season, ...more});
  const closed = async (p) => {
    errs.push(...p.errs);
    await p.context().close();
  };
  const ask = (p) => p.locator('[role=dialog]', {hasText: 'сануулах уу?'});
  const asked = (p) => p.evaluate(() => localStorage.getItem('batnab.push.asked'));
  const comes = (p) => ask(p).waitFor({timeout: 9000}).then(() => true, () => false);
  const none = async (p, ms = 3500) => (await sleep(ms), (await p.locator('[role=dialog]').count()) === 0);
  const focused = (p) => p.evaluate(() => `${!!document.activeElement.closest('[role=dialog]')}:${document.activeElement.innerText}`);
  const result = async (p) => {
    await p.locator('[data-daily-end]').waitFor({timeout: 15000});
    await p.locator('[data-daily-end]').evaluate((e) => e.scrollIntoView({block: 'start'}));
  };
  // A gift waiting: opened from the season's page, then put away.
  const gift = async (p) => {
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-1), days: {[day(-1)]: 5}, ayan: {w26: 12}});
    await p.goto(`${B}/ayan?gift=1`);
    const g = p.locator('[data-gift-open]');
    await g.waitFor({timeout: 15000});
    await sleep(2500);
    const over = await ask(p).count();
    await g.getByRole('button', {name: 'Хаах'}).click();
    await g.waitFor({state: 'detached', timeout: 5000});
    return over;
  };
  try {
    await owner('PUT', `stats/${A}`, {streak: 1, best: 1, last: day(-1), days: {[day(-1)]: 5}});
    await owner('DELETE', `topicProgress/${A}/CHK/c1`);
    // The first visit: the line, and nothing over the page.
    let p = await start();
    const line = p.getByText('Мэдэгдэл унтраатай.');
    await line.waitFor({timeout: 15000});
    check('flow: push: no question on the first visit, the line is there', (await none(p)) && (await asked(p)) === null && (await line.isVisible()));
    // The last problem of the day answered: asked once the result is in view.
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify({items: ['n:CHK/c1'], done: []})]);
    await p.goto(`${B}/daily`);
    const form = p.locator('main ol > li').first();
    await form.locator('form button', {hasText: '4'}).click({timeout: 15000});
    await form.getByRole('button', {name: 'Шалгах', exact: true}).click();
    await result(p);
    const early = await ask(p).count();
    const came = await comes(p);
    await sleep(500);
    const at = came ? [await textOf(ask(p)), await focused(p), await asked(p)].join(' | ') : '';
    check("flow: push: asked after the day's practice, a moment after its result, the keys on «Асаах»", !early && came && /Маргааш сануулах уу\?/.test(at) && /\| true:Асаах \| 1$/.test(at), `${early} ${came} ${at}`);
    check('flow: push: its buttons are 44px', came && !(await smallTaps(p, '[role=dialog]')).length, came && (await smallTaps(p, '[role=dialog]')).join());
    await ask(p).getByRole('button', {name: 'Үгүй'}).click();
    await p.reload();
    await result(p);
    const again = await none(p);
    await gift(p);
    check('flow: push: «Үгүй» is final: not after the next result, nor after a gift', again && (await none(p, 2500)), String(again));
    await closed(p);
    // Another device, a gift first: asked when it has been put away, never over it; then not after the practice.
    p = await start(done);
    const over = await gift(p);
    const after = await comes(p);
    const words = after ? await textOf(ask(p)) : '';
    check('flow: push: asked after a gift, once it is put away', !over && after && /Дараагийн бэлгийг сануулах уу\?/.test(words) && (await focused(p)) === 'true:Асаах', `${over} ${after} ${words}`);
    // Left without pressing: it was shown, so not asked again.
    await p.goto(`${B}/daily`);
    await result(p);
    check('flow: push: once a device, even when left unanswered', await none(p, 7500));
    await closed(p);
    // The line hidden on this device: nothing new.
    p = await start({...done, 'batnab.push.hide': '1'});
    await p.goto(`${B}/daily`);
    await result(p);
    check('flow: push: one who hid the line is not asked', (await none(p, 7500)) && (await asked(p)) === null);
    await closed(p);
    // An iPhone in the browser (no PushManager there): the same question, leading to how the site is added.
    p = await start(done, devices['iPhone 13']);
    await p.addInitScript(() => delete window.PushManager);
    await p.goto(`${B}/daily`);
    await result(p);
    const ios = await comes(p);
    const how = p.locator('[role=dialog] a[href="/?app"]');
    await sleep(500);
    const onIt = ios ? await focused(p) : '';
    if (ios) await how.click();
    const led = await p.waitForURL((x) => x.search === '?app', {timeout: 5000}).then(() => true, () => false);
    check('flow: push: an iPhone is asked the same and led to «Яаж нэмэх»', ios && onIt === 'true:Яаж нэмэх' && led, `${ios} ${onIt} ${p.url()}`);
    await closed(p);
    check('flow: push: no page errors', !errs.length, errs.join(' | '));
  } finally {
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

async function ayanFlow(b, o) {
  const A = o.A.localId;
  const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const nth = (n) => Math.floor((Date.now() + 8 * 3600e3) / DAY) + n;
  const from = (n) => ({'batnab.ayan.from': day(n)});
  // (One problem a day: what the practice counts for the topic quests has a part of its own below.)
  const days = (...ns) => Object.fromEntries(ns.map((n) => [day(n), 1]));
  const paths = [`stats/${A}`, `mistakes/${A}`, `users/${A}`, `people/${A}`, `pub/${A}`, `topicProgress/${A}`, `topicRounds/${A}`, `englishDays/${A}`, `gameTries/${A}`, 'classDays/CA', 'assignments', 'classRoster/CA', 'ayanRoad', 'ayanPal', 'pub/chkm1', 'people/chkm1', 'users/chkm1'];
  const was = {};
  for (const x of paths) was[x] = await owner('GET', x);
  const phone = devices['Pixel 7'];
  const errs = [];
  const closed = async (p) => {
    errs.push(...p.errs);
    await p.context().close();
  };
  const POINTS_STAR = 10;
  const place = (v) => until(() => owner('GET', `ayanRoad/w26/CA/${A}`), (x) => x === v, 12000);
  const kept = (n, of = 'w26') => until(() => owner('GET', `stats/${A}/ayan/${of}`), (v) => v === n, 12000);
  try {
    const now = Date.now();
    await owner('PUT', 'assignments', {chkA: {kind: 'topic', ref: 'CHK', due: now + DAY, createdAt: now - 3 * DAY, classes: {CA: true}}});
    await owner('PUT', `topicProgress/${A}/CHK`, {c1: {a: '4', at: now - DAY}});
    await owner('PUT', `mistakes/${A}`, {pchk1: {s: 'p', t: 'CHK', q: 'c1', box: 3, next: now, at: now - 5 * DAY, done: now - DAY}, pchk2: {s: 'p', t: 'CHK', q: 'c2', box: 3, next: now, at: now - 40 * DAY, done: now - 30 * DAY}});
    await owner('PUT', `englishDays/${A}`, {[nth(-30)]: {n: 90}, [nth(0)]: {n: 25}});
    await owner('PUT', `gameTries/${A}`, {[nth(-30)]: {s: 5}, [nth(-1)]: {s: 12}});
    await owner('PATCH', `users/${A}`, {frame: 'aqua'});
    // On the class's road: one on level 5 today, one not seen for eight days, one no longer in the class.
    // (Twenty in the class, so that the stars of its ice town don't come into the other sums.)
    const crew = ['chkm1', 'chkm2', ...Array.from({length: 17}, (_, i) => `chkt${i + 1}`)];
    await owner('PUT', 'classRoster/CA', {[A]: 'Нэг Сурагч', chkm1: 'Зам Найз', chkm2: 'Хол Найз', ...Object.fromEntries(crew.slice(2).map((u, i) => [u, `Хот ${i + 1}`]))});
    await owner('PUT', 'ayanRoad', {w26: {CA: {chkm1: 905, chkm2: 102, chkm3: 904}}});
    await owner('PUT', 'pub/chkm1', {photo: 'avatar:owl'});
    // Yesterday was missed, the week's day off: the streak stands, and goes on with today's practice.
    await owner('PUT', `stats/${A}`, {streak: 4, best: 9, last: day(-2), learned: 2, days: days(-30, -8, -7, -5, -4, -3, -2)});
    let p = await login(b, 'chk1', phone, 'dark', from(-9));
    await p.goto(`${B}/`);
    const card = p.locator('[data-ayan]');
    await card.waitFor({timeout: 15000});
    // Six days practised (two of them twice as many), today's English, yesterday's challenge, a star each for the days and a mistake learned.
    const shown = await until(() => card.getAttribute('data-points'), (v) => v === '110', 15000);
    const box = await card.boundingBox();
    check("flow: ayan: the home page counts the season's days, quests and stars, in one low strip with the gifts waiting", shown === '110' && box.height < 110 && /9 бэлэг нээгээгүй байна/.test(await textOf(card)) && (await card.getAttribute('href')) === '/ayan?gift=1', `${shown}; ${box.height}; ${await textOf(card)}`);
    const today = await textOf(p.locator('[data-today]'));
    check('flow: streak: a day missed in the week is a day off: it stands, and the card says so', /Streak 4/.test(today) && /Өчигдөр амарсан/.test(today), today);
    check('flow: ayan: the points are kept', (await kept(110)) === 110);
    // From the strip straight to opening them: the box, then what was in it, put on and taken off again.
    await card.click();
    const gift = p.locator('[data-gift-open]');
    await gift.waitFor({timeout: 15000});
    const [firstOf, boxed] = [await gift.getAttribute('data-gift-open'), await gift.getAttribute('data-phase')];
    await gift.click({position: {x: 20, y: 300}});
    const said = await until(() => textOf(gift), (v) => /«Pine» frame/.test(v));
    check('flow: ayan: a gift opens by itself, and at once with a tap', firstOf === '1' && boxed === 'box' && (await gift.getAttribute('data-phase')) === 'done' && /Level 1 /.test(`${said} `), `${firstOf}; ${boxed}; ${said}`);
    const hush = gift.getByRole('button', {name: 'Дуу, чичиргээ'});
    await hush.click();
    const quiet = [await hush.getAttribute('aria-pressed'), await p.evaluate(() => localStorage.getItem('batnab.game.sound'))];
    await hush.click();
    check("flow: ayan: a gift's sound goes off and on with the games' switch", quiet.join() === 'false,off' && (await hush.getAttribute('aria-pressed')) === 'true', quiet.join());
    await gift.getByRole('button', {name: 'Зүүх'}).click();
    const on = await until(() => owner('GET', `users/${A}/frame`), (v) => v === 'pine');
    await gift.getByRole('button', {name: 'Буцаах'}).click();
    const off = await until(() => owner('GET', `users/${A}/frame`), (v) => v === 'aqua');
    check('flow: ayan: what was in it is put on with one press, and what was there comes back with one more', on === 'pine' && off === 'aqua', `${on}; ${off}`);
    for (let i = 2; i <= 9; i++) {
      await gift.getByRole('button', {name: /Дараагийн бэлэг/}).click();
      await p.locator(`[data-gift-open="${i}"]`).waitFor({timeout: 5000});
      await p.keyboard.press('Shift+Tab');
      await gift.click({position: {x: 20, y: 300}});
      await p.locator(`[data-gift-open="${i}"][data-phase="done"]`).waitFor({timeout: 5000});
    }
    await gift.getByRole('button', {name: 'Болсон'}).click();
    await gift.waitFor({state: 'detached', timeout: 5000});
    const road = p.locator('[data-road]');
    const states = () => p.locator('[data-step]').evaluateAll((all) => all.map((x) => x.dataset.state[0]).join(''));
    const line = await until(states, (v) => v === `${'o'.repeat(9)}n${'l'.repeat(14)}`);
    check('flow: ayan: the gifts opened one after the other are noted; the road shows what is open, next and to come', (await kept(511, 'w26g')) === 511 && line === `${'o'.repeat(9)}n${'l'.repeat(14)}` && (await road.getAttribute('data-road')) === '9', `${line}; ${await road.getAttribute('data-road')}`);
    // The stage under it: the next one first; one opened can be worn, one to come says how far; a part, all of it at once.
    const stage = p.locator('[data-stage]');
    const next = [await stage.getAttribute('data-stage'), await textOf(stage)];
    await p.locator('[data-step="12"]').evaluate((e) => e.click());
    const far = [await until(() => textOf(stage), (v) => /Ice Horse/.test(v)), await stage.getByRole('button').count()];
    await p.locator('[data-part="0"]').click();
    const set = await until(() => textOf(stage), (v) => /бүтэн загвар/.test(v));
    await stage.getByRole('button', {name: 'Зүүх'}).click();
    const whole = await until(() => owner('GET', `users/${A}`), (v) => v?.photo === 'avatar:reindeer');
    await stage.getByRole('button', {name: 'Буцаах'}).click();
    const back = await until(() => owner('GET', `users/${A}`), (v) => v?.frame === 'aqua' && !v?.theme);
    check('flow: ayan: the next gift is shown first with how far it is; one to come has no button', next[0] === '10' && /«Crystal» frame Level 10 хүртэл 8 оноо/.test(next[1]) && /Level 12 хүртэл 32 оноо/.test(far[0]) && !far[1], `${next.join('; ')}; ${far.join('; ')}`);
    check('flow: ayan: a whole part is worn at once, and taken off at once', /8 бэлгийг нь бүгдийг нээсэн/.test(set) && ['frame', 'banner', 'theme', 'effect', 'accent', 'mood'].map((k) => whole?.[k]).join() === 'snow,taiga,ice,flakes,frost,snow' && back?.frame === 'aqua' && !back.banner && !back.photo && !back.mood, `${set}; ${JSON.stringify(whole)}; ${JSON.stringify(back)}`);
    // An uploaded picture: a whole part leaves it; a picture's gift alone puts it aside, and «Зураг солих» gives it back.
    {
      const own = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      const noted = () => stage.getByText('Одоогийн зураг чинь «Зураг солих» дотор үлдэнэ.').count();
      await owner('PUT', `users/${A}/photo`, own);
      await until(noted, (v) => v === 0);
      await stage.getByRole('button', {name: 'Зүүх'}).click();
      const kept1 = await until(() => owner('GET', `users/${A}`), (v) => v?.frame === 'snow');
      await stage.getByRole('button', {name: 'Буцаах'}).click();
      const back1 = await until(() => owner('GET', `users/${A}`), (v) => v?.frame === 'aqua' && !v?.theme);
      check('flow: ayan: a whole part keeps an uploaded picture and wears the rest', kept1?.photo === own && kept1.frame === 'snow' && kept1.banner === 'taiga' && back1?.photo === own, `${kept1?.photo?.slice(0, 20)}; ${kept1?.frame}; ${back1?.photo?.slice(0, 20)}`);
      await p.locator('[data-step="4"]').evaluate((e) => e.click());
      const says = await until(noted, (v) => v === 1);
      await stage.getByRole('button', {name: 'Зүүх'}).click();
      const deer = await until(() => owner('GET', `users/${A}/photo`), (v) => v === 'avatar:reindeer');
      const pq = await p.context().newPage();
      await pq.goto(`${B}/profile?edit=1`);
      await pq.getByRole('button', {name: 'Зураг солих'}).first().click();
      await pq.locator('[data-photo-aside]').click();
      await pq.getByRole('button', {name: 'Хадгалах', exact: true}).click();
      const again = await until(() => owner('GET', `users/${A}/photo`), (v) => v === own);
      check('flow: ayan: a picture\'s gift puts an uploaded one aside, says where, and «Зураг солих» gives it back', says === 1 && deer === 'avatar:reindeer' && again === own, `${says}; ${deer}; ${String(again).slice(0, 20)}`);
      await pq.close();
      await owner('DELETE', `users/${A}/photo`);
    }
    // (Where a level stands across the road's window: 0 its left edge, 1 its right.)
    const across = (n) => p.locator(`[data-step="${n}"]`).evaluate((e) => (e.getBoundingClientRect().left + e.offsetWidth / 2) / innerWidth);
    const before = await across(20);
    await p.locator('[data-part="2"]').click();
    const there = await until(() => across(20), (v) => v > 0 && v < 1, 4000);
    await p.locator('[data-step="24"]').focus();
    await p.keyboard.press('Home');
    const home = [await p.evaluate(() => document.activeElement?.dataset.step), await stage.getAttribute('data-stage')];
    check('flow: ayan: a part pressed takes the road there; the arrows and Home go along its levels', before > 1 && there > 0 && there < 1 && home.join() === '1,1', `${before} → ${there}; ${home}`);
    // The class on the road: only those on their way; the level says who is there. One's own place is kept for theirs.
    const faces = await until(() => p.locator('[data-step]').evaluateAll((all) => all.filter((x) => x.querySelector('.wr-mate')).map((x) => `${x.dataset.step}:${x.querySelectorAll('.wr-mate').length}`)), (v) => v.length > 0);
    await p.locator('[data-step="5"]').evaluate((e) => e.click());
    const here = p.locator('[data-here]');
    const met = [await until(() => textOf(here), (v) => /Найз/.test(v)), await here.getByRole('link').getAttribute('href')];
    check('flow: ayan: a classmate stands on their level, one long away does not; pressed, it says who is there', faces.join() === '5:1' && /^Энд яваа \S* ?Зам Найз$/.test(met[0]) && met[1] === '/u/chkm1', `${faces}; ${met.join('; ')}`);
    // Of a whole class only the pictures of the faces that show are read, those farther along when the road comes to them.
    {
      const far = Object.fromEntries([1, 2, 3, 4].map((i) => [`chkt${i}`, 922]));
      await owner('PATCH', 'ayanRoad/w26/CA', far);
      const q = await p.context().newPage();
      const asked = [];
      await watchSocket(q, asked);
      const read = () => [...new Set(asked.filter((x) => x.a === 'q').map((x) => /^\/?pub\/(chk[mt]\d+)$/.exec(x.p)?.[1]).filter(Boolean))].sort().join();
      await q.goto(`${B}/ayan`);
      await q.locator('[data-step="22"] .wr-more').waitFor({state: 'attached', timeout: 15000});
      // (It opens where the student stands, level 9.)
      await sleep(900);
      const at = [read()];
      for (const [part, n] of [[0, 1], [2, 3]]) {
        await q.locator(`[data-part="${part}"]`).click();
        await until(read, (v) => v.split(',').filter(Boolean).length >= n, 8000);
        await sleep(400);
        at.push(read());
      }
      check('flow: ayan: on the road only the pictures of the faces that show are read, as the road comes to them', !/chkt/.test(at[0]) && at[1] === 'chkm1' && at[2] === 'chkm1,chkt1,chkt2', at.join(' → '));
      await q.close();
      await owner('PATCH', 'ayanRoad/w26/CA', Object.fromEntries(Object.keys(far).map((u) => [u, null])));
    }
    const stood = await place(909);
    await owner('PUT', `users/${A}/prefs/profileHidden`, true);
    const off2 = await place(null);
    await owner('DELETE', `users/${A}/prefs/profileHidden`);
    check("flow: ayan: one's own place is kept for the class; hiding the profile takes it off, showing it puts it back", stood === 909 && off2 === null && (await place(909)) === 909, `${stood}; ${off2}`);
    // The number cards: one from the start, one for each of the six days, one more on the two that count twice.
    const cards = p.locator('[data-numbers]');
    const nine = await until(() => cards.getAttribute('data-numbers', {timeout: 2000}).catch(() => ''), (v) => v === '9');
    const fresh = await cards.getByRole('button', {name: /шинэ/}).count();
    await cards.getByRole('button', {name: /^Тооны карт 8/}).click();
    const eight = await until(() => textOf(p.locator('[role=dialog]')), (v) => /Фибоначчи/.test(v));
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    const ninth = await until(() => p.locator('[data-number-open]').getAttribute('data-number-open'), (v) => v === '9');
    const further = await p.getByRole('button', {name: 'Дараагийн карт'}).count();
    await p.keyboard.press('Escape');
    await p.locator('[data-number-open]').waitFor({state: 'detached', timeout: 5000});
    check('flow: ayan: a number card for each day practised: opened large, no further than those had, those looked at are no longer new', nine === '9' && fresh === 9 && /8\/21/.test(eight) && ninth === '9' && !further && (await cards.getByRole('button', {name: /шинэ/}).count()) === 7, `${nine}; ${fresh}; ${eight}; ${ninth}; ${further}`);
    // The road as a picture to keep: made on the phone, as large as it says.
    await p.getByRole('button', {name: 'Замаа зураг болгох'}).click();
    const shot = p.locator('[data-road-picture="made"] img');
    await shot.waitFor({timeout: 15000});
    const [size, alt, file] = [await shot.evaluate((e) => `${e.naturalWidth}×${e.naturalHeight}`), await shot.getAttribute('alt'), await p.getByRole('link', {name: 'Хадгалах'}).getAttribute('download')];
    check("flow: ayan: one's place on the road as a picture to keep, with what was done", size === '1080×1350' && /^Winter Pass, level 9, 6 өдөр, .*25 англи үг, 9 Тооны карт$/.test(alt) && file === 'winter-pass.jpg', `${size}; ${alt}; ${file}`);
    await p.keyboard.press('Escape');
    await shot.waitFor({state: 'detached', timeout: 5000});
    // The quests: today's, and those of the whole season with their stars.
    const quests = await p.locator('[data-quest]').evaluateAll((all) => all.map((x) => `${x.dataset.quest}${x.dataset.done ? '+' : ''} ${x.innerText.replace(/\s+/g, ' ')}`));
    check("flow: ayan: today's quests and the season's, how far each is", quests.length === 10 && /^either\+/.test(quests[2]) && /^task .*Шалгах сэдэв/.test(quests[3]) && /^sled .*0\/3 уул/.test(quests[4]) && /6\/10/.test(quests[5]) && /1\/3/.test(quests[7]) && /25\/100/.test(quests[8]), quests.join(' | '));
    // The homework done: its points; the next level's gift waits on the road.
    await owner('PUT', `topicProgress/${A}/CHK`, {c1: {a: '4', at: now - DAY}, c2: {a: 'A', at: now - 5000}, c3: {a: 'B', at: now - 4000}});
    const ten = await until(() => p.locator('[data-step="10"]').getAttribute('data-state'), (v) => v === 'gift', 15000);
    const wait = await until(() => p.locator('[data-open-gifts]').textContent({timeout: 1000}).catch(() => ''), (v) => /Бэлгээ нээх/.test(v));
    check('flow: ayan: homework done counts, and its gift waits to be opened', ten === 'gift' && /Бэлгээ нээх/.test(wait) && (await kept(125)) === 125, `${ten}; ${wait}`);
    // The profile: one waiting says to open it, one to come its level; the ones opened are there to wear.
    await p.goto(`${B}/profile?edit=1`);
    await p.locator('main [data-tile="Frame"]').click();
    const sheet = p.locator('[role=dialog]');
    await p.getByRole('tab', {name: 'Тусгай'}).click();
    await sheet.getByRole('button', {name: /^Crystal/}).click();
    const waits = await until(() => textOf(sheet.locator('[role=status]')), (v) => /Crystal/.test(v));
    await sheet.getByRole('button', {name: /^Ice Crown/}).click();
    const later = await until(() => textOf(sheet.locator('[role=status]')), (v) => /Ice Crown/.test(v));
    const names = await sheet.getByRole('button', {name: /^(Pine|Snow|Crystal|Ice Crown)/}).evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
    check("flow: ayan: the profile's sheet: how a season's frame is had, and which are theirs", /Winter Pass-ийн бэлгээ нээх/.test(waits) && /Winter Pass, level 24/.test(later) && names.join() === 'Pine,Snow,Crystal (түгжээтэй),Snow Leopard (түгжээтэй),Ice Crown (түгжээтэй)', `${waits}; ${later}; ${names}`);
    // The day's practice: the note under it, its gift opened right there; the streak goes on, the day off is written down.
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`batnab.daily.${A}.${day(0)}`, JSON.stringify({items: ['a:CHK/c1'], done: []})]);
    await p.goto(`${B}/daily`);
    const one = p.locator('main ol > li').first();
    await one.locator('form button', {hasText: '4'}).click();
    await one.getByRole('button', {name: 'Шалгах', exact: true}).click();
    const note = p.locator('[data-ayan-note]');
    const noted = [await until(() => note.getAttribute('data-ayan-note', {timeout: 2000}).catch(() => ''), (v) => v === '135', 15000), await textOf(note)];
    const stats = await until(() => owner('GET', `stats/${A}`), (v) => v?.last === day(0), 10000);
    check("flow: ayan: the day's practice says what it brought", noted[0] === '135' && /Winter Pass \+10 Level 11 боллоо\. Бэлгээ нээгээрэй\./.test(noted[1]), noted.join('; '));
    const tenth = await until(() => textOf(p.locator('[data-number-new]')), (v) => /гар барихад/.test(v));
    check("flow: ayan: the day's number card is there under it, with what the number is known for", /Тооны карт 10 5 хүн/.test(tenth), tenth);
    check('flow: streak: practised after the day off: one more, the day off written down', stats?.streak === 5 && stats?.rest === day(-1) && stats?.best === 9, JSON.stringify({...stats, days: undefined}));
    await note.getByRole('button').click();
    await p.locator('[data-gift-open="10"][data-phase="done"]').waitFor({timeout: 8000});
    await p.keyboard.press('Escape');
    const after1 = [await gift.count(), await kept(1023, 'w26g'), await textOf(note)];
    check('flow: ayan: its gift is opened right there; Escape leaves the next one waiting', after1[0] === 0 && after1[1] === 1023 && /1 бэлэг нээгээгүй|Бэлгээ нээгээрэй/.test(after1[2]), after1.join('; '));
    // Something taken down since doesn't take the points back.
    await kept(135);
    await owner('DELETE', 'assignments/chkA');
    await owner('DELETE', `mistakes/${A}`);
    await p.goto(`${B}/ayan`);
    await sleep(1500);
    const after = await until(() => road.getAttribute('data-points', {timeout: 2000}).catch(() => null), (v) => v === '135', 15000);
    check('flow: ayan: homework taken down later: the points stay', after === '135', String(after));
    await closed(p);
    // Left open on the evening before the season: it is on as soon as the page is looked at again (no wait for the minute's tick).
    {
      const q = await login(b, 'chk1', phone, 'dark', from(1));
      await q.addInitScript(() => {
        const Real = Date;
        let later = 0;
        window.__later = (ms) => (later = ms);
        window.Date = class extends Real {
          constructor(...a) {
            super(...(a.length ? a : [Real.now() + later]));
          }
          static now() {
            return Real.now() + later;
          }
        };
      });
      await q.goto(`${B}/`);
      const state = () => q.evaluate(() => `${document.querySelector('[data-ayan]')?.getAttribute('data-ayan')} ${document.documentElement.hasAttribute('data-winter')}`);
      const eve = await until(state, (v) => v === 'soon false', 15000);
      await q.evaluate((ms) => window.__later(ms), DAY - ((Date.now() + 8 * 3600e3) % DAY) + 8 * 3600e3);
      await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      const morning = await until(state, (v) => v === 'on true', 3000);
      check('flow: ayan: a page left open the evening before: the season is on as soon as it is looked at again', eve === 'soon false' && morning === 'on true', `${eve}; ${morning}`);
      await closed(q);
    }
    // What was just done is said at once, wherever on the site: a quest, then (kept back over a live quiz) a star that brings a level.
    {
      const kept1 = Object.fromEntries(await Promise.all([`stats/${A}`, `englishDays/${A}`, `topicProgress/${A}`, `gameTries/${A}`].map(async (x) => [x, await owner('GET', x)])));
      await owner('PATCH', '', {[`stats/${A}`]: {streak: 1, best: 9, last: day(-1), days: days(-1), ayan: {w26: 10, w26g: 1}}, [`englishDays/${A}`]: {[nth(0)]: {n: 5}}, [`topicProgress/${A}`]: null, [`gameTries/${A}`]: null});
      p = await login(b, 'chk1', phone, 'dark', from(-1));
      await p.goto(`${B}/topics`);
      await p.locator('[data-ayan-watch=on]').waitFor({state: 'attached', timeout: 20000});
      const words = (n) => owner('PUT', `englishDays/${A}/${nth(0)}`, {n});
      const go = (to) => p.evaluate((x) => (history.pushState(null, '', x), dispatchEvent(new PopStateEvent('popstate'))), to);
      const moment = p.locator('[data-ayan-moment]');
      await words(22);
      const quest = await until(() => textOf(moment), (v) => /\+5/.test(v), 8000);
      const [tall, over, snow] = [await moment.boundingBox(), await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), await p.locator('header .logo-snow').isVisible()];
      const left = await until(() => moment.count(), (n) => n === 0, 9000);
      check('flow: ayan: a quest done is said at once at the top of the page, and goes by itself', /^Өнөөдрийн сорил эсвэл англи 20 үг Winter Pass: Дараагийн бэлэг хүртэл 7 оноо\. \+5$/.test(quest) && tall?.height < 72 && over <= 0 && left === 0, `${quest}; ${JSON.stringify(tall)}; ${over}; ${left}`);
      check("flow: ayan: snow on the site's mark while the season is on", snow === true, String(snow));
      await go('/live');
      await p.waitForTimeout(800);
      await words(100);
      await p.waitForTimeout(2000);
      const inQuiz = await moment.count();
      await go('/topics');
      const star = await until(() => textOf(moment), (v) => /\+10/.test(v), 12000);
      const to = await moment.getAttribute('href').catch(() => null);
      await moment.click().catch(() => {});
      const box2 = p.locator('[data-gift-open]');
      const opened = await box2.getAttribute('data-gift-open', {timeout: 12000}).catch(() => null);
      check('flow: ayan: not during a live quiz: said after it; a level reached leads straight to its gift', inQuiz === 0 && /^Давтсан англи үг .*Level 2 боллоо\. Бэлгээ нээгээрэй\. \+10$/.test(star) && to === '/ayan?gift=1' && opened === '2', `${inQuiz}; ${star}; ${to}; ${opened}`);
      await words(260);
      await p.waitForTimeout(2500);
      check("flow: ayan: nothing of it on the season's own page", (await moment.count()) === 0);
      await closed(p);
      await owner('PATCH', '', kept1);
    }
    // The day's set for one with many mistakes: three from the notebook, two new. A notebook problem right for the second
    // time is written down. On the season's page the practice counts for the topic quest, and either the challenge or
    // English does for the third one.
    {
      const paths1 = [`stats/${A}`, `englishDays/${A}`, `topicProgress/${A}`, `gameTries/${A}`, `mistakes/${A}`];
      const kept1 = Object.fromEntries(await Promise.all(paths1.map(async (x) => [x, await owner('GET', x)])));
      const t0 = Date.now();
      const due = Object.fromEntries([0, 1, 2, 3].map((q) => [mid('t', '1A', String(q)), {s: 't', t: '1A', q: String(q), box: 0, next: t0 - 1000 + q, at: t0 - 5 * DAY}]));
      const c1 = mid('p', 'CHK', 'c1');
      await owner('PATCH', '', {[`stats/${A}`]: {streak: 1, best: 9, last: day(-1), days: {}}, [`englishDays/${A}`]: {[nth(0)]: {n: 8}}, [`topicProgress/${A}`]: {CHK: {c1: {a: '3', at: t0 - 5 * DAY}}}, [`gameTries/${A}`]: null, [`mistakes/${A}`]: {...due, [c1]: {s: 'p', t: 'CHK', q: 'c1', box: 1, next: t0 - 9000, at: t0 - 5 * DAY}}});
      p = await login(b, 'chk1', phone, 'dark', from(0));
      await p.goto(`${B}/daily`);
      const items = await until(() => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.items, `batnab.daily.${A}.${day(0)}`), (v) => v?.length === 5, 15000);
      check('flow: daily: five due in the notebook: a new problem to begin with, three of them, and another new one', (items ?? []).map((x) => x[0]).join('') === 'nmmmn' && items[1] === `m:${c1}`, String(items));
      await p.locator('[data-daily-steps] button').nth(1).click();
      const first = p.locator('main ol > li').filter({visible: true});
      await first.locator('form button', {hasText: '4'}).click();
      await first.getByRole('button', {name: 'Шалгах', exact: true}).click();
      const twice = await until(() => owner('GET', `mistakes/${A}/${c1}`), (v) => v?.box === 2, 10000);
      check('flow: mistakes: right for the second time: when is written down', twice?.box === 2 && Math.abs(twice.two - Date.now()) < 60000, JSON.stringify(twice));
      // Another missed since its second time; the day's practice done, all of it from the notebook.
      await owner('PATCH', '', {[`mistakes/${A}/${mid('t', '1A', '0')}/two`]: t0 - 1000, [`stats/${A}/days`]: {[day(0)]: 5}, [`topicProgress/${A}`]: {CHK: {c1: {a: '3', at: t0 - 5 * DAY}}}});
      await p.goto(`${B}/ayan`);
      const rows = () => p.locator('[data-quest]').evaluateAll((all) => Object.fromEntries(all.map((x) => [`${x.dataset.quest}${x.dataset.done ? '+' : ''}`, x.innerText.replace(/\s+/g, ' ')])));
      const q1 = await until(rows, (v) => v['topic+'] && /8\/20/.test(v.either ?? '') && /2\/3/.test(v.fixed ?? ''), 15000);
      const ways = await p.locator('[data-quest=either] a').evaluateAll((all) => all.map((x) => `${x.getAttribute('href')} ${x.getBoundingClientRect().height >= 44}`));
      check('flow: ayan: the practice counts for the topic quest, and two solved right twice for the notebook’s, the one missed since too', /Сэдвээс 5 бодлого/.test(q1['topic+'] ?? '') && /2 удаа зөв бодсон/.test(q1.fixed ?? '') && /2\/3/.test(q1.fixed ?? ''), JSON.stringify(q1));
      check('flow: ayan: the third quest is the challenge or English: a button for each', /8\/20/.test(q1.either ?? '') && ways.join() === '/games/daily true,/english true', `${q1.either}; ${ways}`);
      await owner('PUT', `gameTries/${A}/${nth(0)}`, {s: 5});
      const q2 = await until(rows, (v) => v['either+'], 10000);
      check('flow: ayan: the challenge alone does it', !!q2['either+'] && (await kept(30)) === 30, `${q2['either+']}; ${await owner('GET', `stats/${A}/ayan/w26`)}`);
      await closed(p);
      await owner('PATCH', '', kept1);
    }
    // Over New Year: the strip and the road say that today counts twice, under fireworks.
    const kept0 = await owner('GET', `stats/${A}`);
    await owner('PUT', `stats/${A}`, {streak: 3, best: 9, last: day(-1), days: days(-3, -2, -1), ayan: {w26: 40, w26g: 0xfff}});
    p = await login(b, 'chk1', phone, 'dark', from(-3));
    await p.goto(`${B}/`);
    const twice = await until(() => textOf(p.locator('[data-ayan]')), (v) => /дахин/.test(v), 15000);
    await p.locator('[data-ayan]').click();
    const party = p.locator('.wr-party [data-effect="fireworks"]');
    await party.waitFor({state: 'attached', timeout: 15000});
    const eve = [await textOf(p.locator('[data-ayan-left]')), await textOf(p.locator('[data-numbers]').locator('xpath=..'))];
    check('flow: ayan: over New Year the day counts twice, and it says so', /Өнөөдөр дасгалын оноо, карт хоёр дахин/.test(twice) && /Өнөөдөр дасгалын оноо, карт хоёр дахин/.test(eve[0]) && /Шинэ жилээр \(.+\) хоёр карт, дасгалын оноо хоёр дахин/.test(eve[1]), `${twice}; ${eve.join('; ')}`);
    // The ice feast (its second day): the strip, the road and the bell say so; its palace is being built the week before, and the sculptures stay after it.
    const goTo = async (n, path) => {
      await p.evaluate((v) => sessionStorage.setItem('check.from', v), day(n));
      await p.goto(`${B}${path}`);
    };
    await goTo(-13, '/');
    const icy = await until(() => textOf(p.locator('[data-ayan]')), (v) => /дахин/.test(v), 15000);
    await p.getByRole('button', {name: /^Мэдэгдэл/}).click();
    const iceTold = p.getByRole('dialog', {name: 'Мэдэгдэл'}).getByText('Мөсний баяр эхэллээ. Өнөөдөр, маргааш өдрийн дасгалын оноо, карт хоёр дахин.');
    await iceTold.waitFor({timeout: 10000}).catch(() => {});
    const bell = await iceTold.count();
    await p.keyboard.press('Escape');
    await p.goto(`${B}/ayan`);
    await p.locator('[data-ice="on"]').waitFor({state: 'attached', timeout: 15000});
    await p.locator('.wr-party[data-feast="ice"] .wr-beams').waitFor({state: 'attached', timeout: 15000});
    const icyPage = [await textOf(p.locator('[data-ayan-left]')), await textOf(p.locator('[data-numbers]').locator('xpath=..'))];
    check('flow: ayan: over the ice feast too, on the strip, the road and in the bell', /Мөсний баяр\. Өнөөдөр дасгалын оноо, карт хоёр дахин/.test(icy) && bell === 1 && /Мөсний баяр: дасгалын оноо, карт хоёр дахин/.test(icyPage[0]) && /Мөсний баяраар \(.+\) хоёр карт, дасгалын оноо хоёр дахин/.test(icyPage[1]), `${icy}; ${bell}; ${icyPage.join('; ')}`);
    const around = [];
    for (const [n, stage] of [[-8, 'soon'], [-16, 'after']]) {
      await goTo(n, '/ayan');
      await p.locator(`[data-ice="${stage}"]`).waitFor({state: 'attached', timeout: 15000}).catch(() => {});
      around.push(await p.locator(`[data-ice="${stage}"]`).count(), await p.locator('[data-feast]').count(), await textOf(p.locator('[data-numbers]').locator('xpath=..')));
    }
    check('flow: ayan: its palace is being built the week before, and its sculptures stay after it', around[0] === 1 && around[1] === 0 && /Мөсний баяраар \(/.test(around[2]) && around[3] === 1 && around[4] === 0 && !/хоёр карт/.test(around[5]), around.join('; '));
    await closed(p);
    await owner('PUT', `stats/${A}`, kept0);
    // A second day missed within the week: the streak is over.
    await owner('PATCH', `stats/${A}`, {streak: 5, last: day(-2), rest: day(-4)});
    await owner('PUT', `stats/${A}/ayan`, null);
    p = await login(b, 'chk1', phone, 'light', from(3));
    await p.goto(`${B}/`);
    await p.locator('[data-ayan="soon"]').waitFor({timeout: 15000});
    await sleep(800);
    const [soon, broken] = [await textOf(p.locator('[data-ayan]')), await textOf(p.locator('[data-today]'))];
    check('flow: streak: a second day missed within the week ends it', !/Streak|амарсан/.test(broken), broken);
    // (What else is there before it, and its opening: openingFlow.)
    check('flow: ayan: the week before it the home page says when it begins', /3 өдрийн дараа эхэлнэ/.test(soon) && (await owner('GET', `stats/${A}/ayan`)) === null, soon);
    await closed(p);
    // Its first day: the road shown once from its top back to the start; the first day's quests.
    p = await login(b, 'chk1', phone, 'light', from(0));
    await p.goto(`${B}/ayan`);
    const scroll = p.locator('[data-road-scroll]');
    await scroll.waitFor({timeout: 15000});
    const top = await scroll.evaluate((e) => e.scrollLeft);
    const start = await until(() => scroll.evaluate((e) => e.scrollLeft), (v) => v < 80, 9000);
    await p.locator('[data-step="16"]').evaluate((e) => e.click());
    const ahead = await until(() => textOf(p.locator('[data-stage]')), (v) => /Ice Breaker/.test(v));
    const plan = await p.locator('[data-quest="day"], [data-quest="either"], [data-quest="game"]').count();
    check('flow: ayan: its first day: the road seen once from its top, its gifts to look at, the first quests', top > 1500 && start < 80 && /Level 16 хүртэл \d+ оноо/.test(ahead) && plan === 3, `${top} → ${start}; ${ahead}; ${plan}`);
    await p.goto(`${B}/ayan`);
    await scroll.waitFor({timeout: 15000});
    await sleep(300);
    check('flow: ayan: the road is shown whole only the first time', (await scroll.evaluate((e) => e.scrollLeft)) < 80);
    await closed(p);
    // Just over: what was done in it, and the picture of it.
    await owner('PATCH', `stats/${A}`, {days: days(-20, -19, -15, -9), ayan: {w26: 120, w26g: 1023}});
    p = await login(b, 'chk1', phone, 'dark', from(-23));
    await p.goto(`${B}/ayan`);
    const recap = p.locator('[data-recap]');
    const said2 = await until(() => textOf(recap), (v) => /өдөр/.test(v), 15000);
    await recap.getByRole('button', {name: 'Зураг болгох'}).click();
    await p.locator('[data-road-picture="made"]').waitFor({timeout: 15000});
    check('flow: ayan: just over: what was done in it, only what there is of, and its picture', /^Энэ өвөл хийсэн нь 4 өдөр/.test(said2) && !/(^| )0 /.test(said2) && !(await p.locator('[data-quest]').count()), said2);
    await closed(p);
    // With a friend. On its first day: one who picked them is picked back with one press; the bell has said so.
    await owner('PATCH', '', {'users/chkm1': {username: 'chkm1', name: 'Зам Найз', class: 'CA'}, 'people/chkm1': {name: '@chkm1', cls: 'CA'}, [`users/${A}/prefs/notesCleared`]: null, [`stats/${A}`]: {streak: 1, best: 9, last: day(-1), days: days(-1)}, 'ayanPal/w26/CA': {chkm1: {to: A, at: Date.now() - 60000}}});
    p = await login(b, 'chk1', phone, 'dark', from(0));
    await p.goto(`${B}/`);
    await p.getByRole('button', {name: /^Мэдэгдэл/}).click();
    const told = p.getByRole('dialog', {name: 'Мэдэгдэл'}).getByText('Зам Найз чамайг Winter Pass-ийн найзаараа сонголоо.');
    await told.click({timeout: 15000});
    const card2 = p.locator('[data-pal]');
    const invited = await until(() => textOf(card2), (v) => /сонголоо/.test(v), 15000);
    const seenAt = await until(() => card2.evaluate((e) => (e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().bottom <= innerHeight ? 'in sight' : `${e.getBoundingClientRect().top}`)), (v) => v === 'in sight', 5000);
    await card2.getByRole('button', {name: 'Хамт явах'}).click();
    const back2 = await until(() => owner('GET', `ayanPal/w26/CA/${A}`), (v) => v?.to === 'chkm1');
    const both = await until(() => textOf(card2), (v) => /хоёулаа хийгээрэй/.test(v));
    check('flow: ayan: a classmate picked them: the bell says so and leads to it; picked back with one press', /^Найзтайгаа .*Зам Найз чамайг сонголоо/.test(invited) && seenAt === 'in sight' && back2?.to === 'chkm1' && /Зам Найз/.test(both), `${invited}; ${seenAt}; ${JSON.stringify(back2)}; ${both}`);
    // Another picked from the class: only those who can be seen; and the choice taken back.
    await card2.getByRole('button', {name: 'Найзаа солих'}).click();
    const who = p.locator('[data-pal-who]');
    await who.first().waitFor({timeout: 10000});
    const named = await who.allInnerTexts();
    await p.getByRole('button', {name: 'Сонголтоо арилгах'}).click();
    const none = await until(() => owner('GET', `ayanPal/w26/CA/${A}`), (v) => v === null);
    await card2.getByRole('button', {name: 'Хамт явах'}).waitFor({timeout: 5000});
    check('flow: ayan: only classmates with an open profile are there to pick; the choice can be taken back', named.length === 1 && /Зам Найз\s+Чамайг сонгосон$/.test(named[0]) && none === null && !(await p.locator('[role=dialog]').count()), `${JSON.stringify(named)}; ${JSON.stringify(none)}`);
    await closed(p);
    // On: the days both practised count; the friend has today, so the home page says so; done too, it is the third: a star.
    await owner('PATCH', '', {[`ayanPal/w26/CA/${A}`]: {to: 'chkm1', at: Date.now()}, [`stats/${A}`]: {streak: 3, best: 9, last: day(-1), days: days(-8, -7, -5, -1), ayan: {w26: 20, w26g: 2 ** 24 - 1}}, ...Object.fromEntries([-8, -7, -6, 0].map((n) => [`classDays/CA/${nth(n)}/chkm1`, 1])), [`classDays/CA/${nth(0)}/${A}`]: null, [`topicProgress/${A}`]: {CHK: {c1: {a: '4', at: Date.now() - 40 * DAY}}}, 'ayanRoad/w26/CA/chkm1': 905});
    p = await login(b, 'chk1', phone, 'dark', from(-9));
    await p.goto(`${B}/`);
    const waits2 = await until(() => textOf(p.locator('[data-ayan]')), (v) => /дасгалаа хийсэн/.test(v), 15000);
    const had = Number(await until(() => p.locator('[data-ayan]').getAttribute('data-points'), (v) => Number(v) >= 45, 15000));
    await p.locator('[data-ayan]').click();
    const card3 = p.locator('[data-pal]');
    const two = await until(() => card3.getAttribute('data-pal-days', {timeout: 2000}).catch(() => ''), (v) => v === '2', 15000);
    const turn = [await textOf(card3), await card3.locator('[data-lit]').count(), await card3.getByRole('link', {name: 'Дасгалаа хийх'}).getAttribute('href'), await p.locator('[data-step="5"] .wr-pal').count()];
    check("flow: ayan: with a friend: the days both practised light the lights; it is the student's turn today; the friend is told apart on the road", /Зам Найз өнөөдрийн дасгалаа хийсэн\./.test(waits2) && two === '2' && /Чи хийвэл 3 дахь гэрэл асна\./.test(turn[0]) && turn.slice(1).join() === '2,/daily,1', `${waits2}; ${two}; ${turn.join('; ')}`);
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`batnab.daily.${A}.${day(0)}`, JSON.stringify({items: ['a:CHK/c1'], done: []})]);
    await p.goto(`${B}/daily`);
    const mine2 = p.locator('main ol > li').first();
    await mine2.locator('form button', {hasText: '4'}).click();
    await mine2.getByRole('button', {name: 'Шалгах', exact: true}).click();
    const third = await until(() => textOf(p.locator('[data-pal-note]')), (v) => /бас хийсэн/.test(v), 15000);
    // (The day 10, five days practised and a third together a star each.)
    const more2 = await kept(had + 30);
    check('flow: ayan: done after the friend: the third day together, a star for it', /Зам Найз бас хийсэн\. Хамтын 3 дахь өдөр боллоо\./.test(third) && more2 === had + 30, `${third}; ${had} → ${more2}`);
    await closed(p);
    await owner('PUT', 'ayanPal', null);
    // The class's ice town: a piece for each day a classmate practised, building after building; its stars are for those with a piece in it.
    {
      const ice = (n, who) => Object.fromEntries(who.map((u, i) => [`classDays/CA/${nth(n)}/${u}`, Date.now() - i]));
      await owner('DELETE', 'classDays/CA');
      await owner('PATCH', '', {...ice(-2, crew), ...ice(-1, crew.slice(0, 1)), [`stats/${A}`]: {streak: 0, best: 9, last: day(-3), days: days(-3), ayan: {}}});
      p = await login(b, 'chk1', phone, 'dark', from(-9));
      await p.goto(`${B}/ayan`);
      const site = p.locator('[data-town]');
      const up = await until(() => site.getAttribute('data-town', {timeout: 2000}).catch(() => ''), (v) => v === '4', 15000);
      const plan = await textOf(site);
      await until(() => owner('GET', `stats/${A}/ayan/w26`), (v) => v >= 10, 12000);
      await sleep(900);
      const [base, none] = [await owner('GET', `stats/${A}/ayan/w26`), await owner('GET', `stats/${A}/ayan/w26c`)];
      check("flow: ayan: the class's ice town: twenty pieces from a class of twenty put up four buildings; none of its stars yet for one with no piece in it", up === '4' && (await site.getAttribute('data-town-ice')) === '20' && /Одоо гацуур хийж байна Дасгалаа хийвэл чи нэг мөс нэмнэ\. Дуустал 10 мөс дутуу\./.test(plan) && none === null, `${up}; ${plan}; ${none}`);
      await owner('PATCH', '', ice(0, [A]));
      const laid = await until(() => textOf(site), (v) => /мөсөө нэмсэн/.test(v), 12000);
      const [one, more1] = [await kept(1, 'w26c'), await kept(base + POINTS_STAR)];
      check('flow: ayan: the ice town: the practice adds a piece, who did today stand before it, and the first star is theirs', /Дуустал 9 мөс дутуу/.test(laid) && /Өнөөдөр мөс нэмсэн: Нэгээ/.test(laid) && one === 1 && more1 === base + POINTS_STAR, `${laid}; ${one}; ${base} → ${more1}`);
      await owner('PATCH', '', Object.assign({}, ...[-6, -5, -4].map((n) => ice(n, [A, ...crew]))));
      const whole = await until(() => textOf(site), (v) => /дууслаа/.test(v), 12000);
      const [three, more3] = [await kept(3, 'w26c'), await kept(base + 3 * POINTS_STAR)];
      check('flow: ayan: the ice town: all nine up, the other two stars', /Хотхон баригдаж дууслаа Анги нийт 81 мөс нэмсэн\./.test(whole) && (await site.getAttribute('data-town')) === '9' && three === 3 && more3 === base + 3 * POINTS_STAR, `${whole}; ${three}; ${base} → ${more3}`);
      await closed(p);
      await owner('DELETE', 'classDays/CA');
    }
    // At the top the points go into the crown: one treasure opened, the second waiting. The crown worn gets it at once.
    const every = 2 ** 24 - 1;
    await owner('PUT', `stats/${A}/ayan`, {w26: 420, w26g: every | (1 << 24)});
    await owner('PATCH', `users/${A}`, {frame: 'frost1'});
    p = await login(b, 'chk1', phone, 'dark', from(-9));
    await p.goto(`${B}/`);
    const ready = await until(() => textOf(p.locator('[data-ayan]')), (v) => /эрдэнэ/.test(v), 15000);
    await p.locator('[data-ayan]').click();
    const jewel = p.locator('[data-gift-open="26"]');
    await jewel.waitFor({timeout: 15000});
    await jewel.click({position: {x: 20, y: 300}});
    const coral = await until(() => textOf(jewel), (v) => /Титмийн шүр/.test(v));
    // (On its place in the crown already, the picture there being theirs.)
    const inIt = await jewel.locator('.go-crown [data-frame]').getAttribute('data-frame');
    const given = await until(() => owner('GET', `users/${A}/frame`), (v) => v === 'frost2');
    await jewel.getByRole('button', {name: 'Буцаах'}).click();
    const taken = await until(() => owner('GET', `users/${A}/frame`), (v) => v === 'frost1');
    await jewel.getByRole('button', {name: 'Болсон'}).click();
    await jewel.waitFor({state: 'detached', timeout: 5000});
    check('flow: ayan: after the last level a treasure for the crown, in the one worn at once, and taken back', /Титмийн эрдэнэ ирлээ/.test(ready) && /^Титэм 2\/5 (Н )?Титмийн шүр/.test(coral) && inIt === 'frost2' && given === 'frost2' && taken === 'frost1', `${ready}; ${coral}; ${inIt}; ${given}; ${taken}`);
    const gems = await until(() => p.locator('[data-stone]').evaluateAll((all) => all.map((x) => x.dataset.stone[0]).join('')), (v) => v === 'oolll');
    const crowned = [await textOf(p.locator('[data-stage="crown"]')), await textOf(p.locator('[data-ayan-left]')), await p.locator('[data-road]').getAttribute('data-road')];
    check("flow: ayan: the crown's treasures: which are had, how far the next is; the level stays the last", gems === 'oolll' && /Дараагийнх хүртэл 46 оноо/.test(crowned[0]) && /Дараагийн бэлэг хүртэл 46 оноо/.test(crowned[1]) && crowned[2] === '24' && (await kept(every | (3 << 24), 'w26g')) === (every | (3 << 24)), `${gems}; ${crowned.join('; ')}`);
    await p.goto(`${B}/profile?edit=1`);
    await p.locator('main [data-tile="Frame"]').click();
    const ice = p.locator('[role=dialog] button[aria-label="Ice Crown"] [data-frame]');
    const kinds = await until(() => ice.getAttribute('data-frame', {timeout: 2000}).catch(() => ''), (v) => v === 'frost2', 15000);
    check("flow: ayan: the profile's sheet has the crown with the treasures opened", kinds === 'frost2', String(kinds));
    await closed(p);
    await owner('PATCH', `users/${A}`, {frame: 'aqua'});
    // Long over: nothing on the home page; what was reached is theirs (opened or not), what wasn't is not offered.
    await owner('PUT', `stats/${A}/ayan`, {w26: 120, w26g: 3});
    p = await login(b, 'chk1', phone, 'dark', from(-60));
    await p.goto(`${B}/`);
    await p.locator('[data-home-tests]').waitFor({timeout: 15000});
    await sleep(800);
    const gone = await p.locator('[data-ayan]').count();
    await p.goto(`${B}/profile?edit=1`);
    await p.locator('main [data-tile="Frame"]').click();
    await p.getByRole('tab', {name: 'Тусгай'}).click();
    const frames = await until(() => textOf(p.locator('[role=dialog]')), (v) => /Flame/.test(v));
    check('flow: ayan: over: no strip; the frames reached are still theirs, those not reached are not offered', !gone && /Pine/.test(frames) && /Crystal/.test(frames) && !/Ice Crown|Leopard/.test(frames), `${gone}; ${frames.slice(0, 300)}`);
    await closed(p);
    // The teacher: a line on the dashboard, a try-out that writes nothing, and who is how far.
    await owner('PUT', `stats/${A}/ayan`, {w26: 135, w26g: 1023});
    const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light', from(-9));
    await t.goto(`${B}/admin`);
    await t.locator('[data-ayan-line="on"]').click();
    const list = await until(() => textOf(t.locator('main')), (v) => /135 оноо/.test(v), 15000);
    check('flow: ayan: the teacher sees who is how far', /Нэг Сурагч 11_1, \d+ өдөр, 135 оноо Level 11/.test(list) && /1 нь явж байна/.test(list), list.slice(0, 600));
    // (The road goes with it, back too: the teacher's own picture stays in sight.)
    const pinAt = () => t.locator('[data-road]').evaluate((e) => [e.dataset.road, Math.round(e.querySelector('[data-me]').getBoundingClientRect().left - e.getBoundingClientRect().left)].join(' '));
    const inSight = (n) => (v) => v.startsWith(`${n} `) && Number(v.split(' ')[1]) > 0 && Number(v.split(' ')[1]) < 1200;
    await t.locator('#ayan-try').fill('24');
    const atTop = await until(pinAt, inSight(24));
    await t.locator('#ayan-try').fill('2');
    const atFoot = await until(pinAt, inSight(2));
    check("flow: ayan: the road goes with the teacher's slider, up and back", inSight(24)(atTop) && inSight(2)(atFoot), `${atTop}; ${atFoot}`);
    await t.locator('#ayan-try').fill('8');
    const tried = await until(() => t.locator('[data-road]').getAttribute('data-road'), (v) => v === '8');
    await t.getByRole('button', {name: 'Бэлгийг нь нээж үзэх'}).click();
    await t.locator('[data-gift-open="8"][data-phase="done"]').waitFor({timeout: 8000});
    const demo = await t.locator('[data-gift-open]').getByRole('button', {name: 'Зүүх'}).count();
    await t.getByRole('button', {name: 'Болсон'}).click();
    await sleep(500);
    check("flow: ayan: the teacher tries any level and its gift; nothing is written", tried === '8' && !demo && (await owner('GET', `stats/${o.T.localId}/ayan`)) === null && (await owner('GET', `stats/${A}/ayan/w26g`)) === 1023, `${tried}; ${demo}`);
    await t.locator('#ayan-try').fill('27');
    const crownTry = await until(() => textOf(t.locator('[data-stage="crown"]')), (v) => /эрдэнэ/.test(v));
    check("flow: ayan: the teacher tries the crown's treasures too", /Дараагийнх хүртэл 60 оноо/.test(crownTry) && /Титэм 3\/5/.test(await textOf(t.locator('[data-try]'))), crownTry);
    const seenAs = async (name) => {
      await t.getByRole('button', {name, exact: true}).click();
      await sleep(900);
      return [await t.locator('.wr-party').getAttribute('data-feast', {timeout: 300}).catch(() => 'none'), await t.locator('[data-ice]').getAttribute('data-ice', {timeout: 300}).catch(() => 'none')].join();
    };
    const feasts = [await seenAs('Мөсний баяр'), await seenAs('Шинэ жил'), await seenAs('Энгийн өдөр')].join('; ');
    check('flow: ayan: the teacher sees the road as on the feasts\' days', feasts === 'ice,on; year,none; none,soon', feasts);
    // Every class's ice town, small; the one pressed, large.
    const towns = await t.locator('[data-class-town]').count();
    await t.locator('[data-class-town]').first().click();
    const single = await until(() => t.locator('[data-town]').count(), (v) => v === 1, 8000);
    check("flow: ayan: the teacher sees every class's ice town, and one of them large", towns === Object.keys(await owner('GET', 'classes')).length && single === 1 && !(await t.locator('[data-class-town]').count()), `${towns}; ${single}`);
    await closed(t);
    check('flow: ayan: no errors on the page', !errs.length, errs.join(' | '));
  } finally {
    for (const [x, v] of Object.entries(was)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

async function tasksFlow(b, o) {
  const now = Date.now();
  const WEEK = 7 * DAY;
  const week = now - ((now - 144_000_000) % WEEK);
  const uid = o.A.localId;
  const more = {
    chkB: {kind: 'test', ref: '1A', due: now + 2 * DAY, createdAt: week - 2 * DAY, classes: {CA: true}}, // done last week
    chkC: {kind: 'test', ref: '2A', due: now - DAY, createdAt: now - 3 * DAY, classes: {CA: true}}, // its time over
    chkD: {kind: 'test', ref: '3A', due: now - 10 * DAY, createdAt: now - 12 * DAY, classes: {CA: true}}, // long over
    chkE: {kind: 'test', ref: '4A', due: now + DAY, createdAt: now - DAY, classes: {CB: true}}, // another class's
  };
  const was = {history: await owner('GET', `history/${uid}`), progress: await owner('GET', `topicProgress/${uid}/CHK`), rounds: await owner('GET', `topicRounds/${uid}`), results: await owner('GET', `results/${uid}`)};
  await owner('DELETE', `results/${uid}`);
  await owner('DELETE', `topicRounds/${uid}`);
  await owner('PATCH', 'assignments', more);
  await owner('PUT', `history/${uid}`, {[week - WEEK]: {'1A': {score: 20, total: 30, n: 1}}});
  await owner('PUT', `topicProgress/${uid}/CHK`, {c3: {a: 'B', at: now - 5 * DAY}});
  const errs = [];
  try {
    const p = await login(b, 'chk1', devices['Pixel 7'], 'dark');
    await p.goto(`${B}/`);
    const line = p.locator('[data-home-tasks]');
    await line.waitFor({timeout: 15000});
    const box = await line.boundingBox();
    check('flow: tasks: the home page has them in one small line: the one due first, how many are over; straight to it', (await line.count()) === 1 && (await line.getAttribute('data-home-tasks')) === '2' && (await line.getAttribute('href')) === '/topics/CHK' && box.height < 100 && /Шалгах сэдэв\s*Даалгавар: \d+ цаг үлдсэн, 1 нь хэтэрсэн/.test(await textOf(line)), `${box.height}px ${await line.getAttribute('href')} ${await textOf(line)}`);
    await p.locator('[data-home-topics]').waitFor({timeout: 10000});
    const places = await p.evaluate(() => ['[data-home-topics]', '[data-home-tests]'].map((x) => Math.round(document.querySelector(x)?.getBoundingClientRect().top ?? -1)));
    check('flow: tasks: the home page has the topics above the tests', places[0] > 0 && places[0] < places[1], places.join());
    // Opened again: there before the database answers (as this device last saw them), so nothing moves down when it does.
    const again = await p.context().newPage();
    const held = await holdBack(again, 'assignments', 4000);
    await again.goto(`${B}/`);
    const kept1 = again.locator('[data-home-tasks="2"]');
    const soon = await kept1.waitFor({timeout: 3500}).then(() => true, () => false);
    await until(() => held.size, (n) => n > 0, 5000);
    const place = async () => JSON.stringify(await kept1.boundingBox({timeout: 1000}).catch(() => null));
    const placed = await place();
    await sleep(4500);
    check('flow: tasks: opened again, the line is there before the database answers, and stays where it is after', soon && held.size > 0 && placed !== 'null' && placed === (await place()), `${soon} ${held.size} ${placed} ${await place()}`);
    await again.close();
    const tabs = await p.locator('[data-bottom-bar] [data-tab]').evaluateAll((els) => els.map((e) => e.dataset.tab).join());
    const n = await p.locator('[data-tab=tasks] [data-task-count]').waitFor({timeout: 10000}).then(() => p.locator('[data-tab=tasks] [data-task-count]').getAttribute('data-task-count'), () => null);
    await p.locator('[data-tab=more]').click();
    const inMore = await p.locator('[data-bar-sheet] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')).join());
    await p.keyboard.press('Escape');
    check('flow: tasks: «Даалгавар» in the bottom bar with the number left, C++ under «Бусад»', tabs === 'home,math,english,tasks,more' && n === '2' && inMore.startsWith('/books,/code,/games'), `${tabs} ${n} ${inMore}`);
    await p.locator('[data-tab=tasks]').click();
    await p.waitForURL(/\/tasks$/);
    const page = p.locator('[data-tasks]');
    await page.locator('li').first().waitFor();
    const text = await textOf(page);
    check('flow: tasks: a line each: to do, over; not another class\'s; the done ones folded', /Шалгах сэдэв/.test(text) && /1\/3/.test(text) && /Тест 2\.А/.test(text) && /Тест 3\.А/.test(text) && !/Тест 4\.А|хүртэл/.test(text) && !(await page.getByText('Тест 1.А').isVisible()), text);
    await page.locator('[data-tasks-done] summary').click();
    check('flow: tasks: a test done before the weekly reset is still done', await page.locator('[data-tasks-done] li', {hasText: 'Тест 1.А'}).isVisible() && !/Хоцорч/.test(await textOf(page.locator('[data-tasks-done]'))));
    await page.getByRole('button', {name: 'Дэлгэрэнгүй'}).click();
    const full = await textOf(page);
    await p.reload();
    await page.locator('li').first().waitFor();
    check('flow: tasks: «Дэлгэрэнгүй» says the day and how far, and stays so', /хүртэл/.test(full) && /3 бодлогоос 1 бодсон/.test(full) && /хүртэл/.test(await textOf(page)), full);
    await page.getByRole('button', {name: 'Дэлгэрэнгүй'}).click();
    // A long name on a narrow phone: it has the row's width, and the arrow stays at the row's end beside it.
    await owner('PUT', 'topics/CHKL', {title: 'Үнэлгээний нэгж 3: Прогресс ба бином задаргаа, координатын арга', published: true, order: 91, createdAt: now, problems: [{id: 'l1', kind: 'answer', text: 'Шалгах $x$'}]});
    await owner('PUT', 'assignments/chkL', {kind: 'topic', ref: 'CHKL', due: now + 3 * DAY, createdAt: now - DAY, classes: {CA: true}});
    await p.setViewportSize({width: 320, height: 700});
    const long = page.locator('li', {hasText: 'бином задаргаа'});
    await long.waitFor({timeout: 20000}).catch(() => {});
    const parts = await long
      .evaluate((li) => {
        const box = (x) => x.getBoundingClientRect();
        const signs = [...li.querySelectorAll('svg')].map(box);
        const [icon, arrow, row] = [signs[0], signs[signs.length - 1], box(li)];
        return {off: Math.abs((icon.top + icon.bottom - arrow.top - arrow.bottom) / 2), end: row.right - arrow.right, name: box(li.querySelector('.font-semibold')).width / row.width};
      })
      .catch((e) => ({off: 99, why: e.message.slice(0, 100)}));
    check('flow: tasks: a long name on a narrow phone has the row\'s width, the arrow at the end beside it', parts.off < 2 && parts.end < 10 && parts.name > 0.6, JSON.stringify(parts));
    await owner('DELETE', 'assignments/chkL');
    await owner('DELETE', 'topics/CHKL');
    await p.setViewportSize(devices['Pixel 7'].viewport);
    // A topic under way opens at the problem to do: the answered one and the lesson are folded away, each a tap from open.
    await page.locator('a[href="/topics/CHK"]').click();
    const ones = p.locator('main ol > li');
    await ones.first().locator('form').waitFor({timeout: 15000});
    await sleep(600);
    const firstTop = (await ones.first().boundingBox()).y;
    const inSight = () => ones.evaluateAll((els) => els.map((e) => Number(!e.hidden)).join(''));
    const lesson = p.locator('[data-topic] h2').getByRole('button', {name: 'Хичээл'});
    const under = [await inSight(), await lesson.getAttribute('aria-expanded'), await p.locator('[data-to-problems]').count()];
    check('flow: tasks: a topic under way opens at the problem to do, the answered one and the lesson folded', under.join() === '110,false,0' && firstTop < p.viewportSize().height * 0.6, `${under.join()} ${firstTop}px`);
    const answeredBefore = p.locator('[data-answered]');
    await answeredBefore.click();
    const opened = [await inSight(), await answeredBefore.getAttribute('aria-expanded')].join();
    await answeredBefore.click();
    const shut = [await inSight(), await answeredBefore.getAttribute('aria-expanded')].join();
    await p.getByRole('button', {name: /^Бодлогууд/}).click();
    await p.locator('[role=list][aria-label=Бодлогууд] button').nth(2).click();
    await sleep(900);
    const third = await ones.nth(2).boundingBox();
    check('flow: tasks: «Бодсон 1 бодлого» opens and folds them; a number in the map opens that one and goes to it', opened === '111,true' && shut === '110,false' && (await inSight()) === '111' && !!third && third.y > 0 && third.y < p.viewportSize().height, `${opened} ${shut} ${await inSight()} ${JSON.stringify(third)}`);
    await lesson.click();
    const go = p.locator('[data-to-problems]', {hasText: 'Үргэлжлүүлэх: 1-р бодлого'});
    await go.waitFor({timeout: 15000});
    check('flow: tasks: the topic says when it is due', /Даалгавар: .*үлдсэн/.test(await textOf(p.locator('[data-topic] header'))));
    await go.click();
    const at = (i) => until(async () => Math.round((await p.locator('main ol > li').nth(i).boundingBox()).y), (y) => y > 40 && y < 140, 4000);
    const y1 = await at(0);
    const one = p.locator('main ol > li').first();
    await one.locator('form button', {hasText: '4'}).click();
    await one.getByRole('button', {name: 'Шалгах', exact: true}).click();
    await one.locator('[data-next]').click({timeout: 15000});
    await sleep(900);
    const two = await p.locator('main ol > li').nth(1).boundingBox();
    const view = p.viewportSize().height;
    check('flow: tasks: «Үргэлжлүүлэх» goes to the problem to do, «Дараагийн бодлого» to the next', y1 > 40 && y1 < 140 && two.y > 40 && two.y < view / 2, `${y1} ${two.y}`);
    await p.locator('main ol > li').nth(1).locator('input').fill('25');
    await p.locator('main ol > li').nth(1).getByRole('button', {name: 'Шалгах', exact: true}).click();
    await p.locator('main ol > li').nth(1).getByText('Зөв!').waitFor({timeout: 15000});
    // The last one: the score and the next homework stand right under the problems, a tap away.
    const score = p.locator('main ol > li').nth(1).locator('[data-next]', {hasText: 'Дүнгээ харах'});
    await score.click({timeout: 10000}).catch(() => {});
    const end = p.locator('[data-topic-end]');
    const endAt = await until(async () => (await end.boundingBox({timeout: 1000}).catch(() => null))?.y ?? 9999, (y) => y > 40 && y < view, 5000);
    const upNext = end.locator('[data-next-up]');
    check('flow: tasks: every problem answered: «Дүнгээ харах» goes to the score and the next homework', endAt < view && /3 бодлогоос \d зөв/.test(await textOf(end)) && (await upNext.getAttribute('href', {timeout: 5000}).catch(() => '')) === '/test/2A' && !(await p.locator('[data-next]', {hasText: 'Дараагийн бодлого'}).count()), `${endAt} ${await textOf(end).catch(() => '')}`);
    // «Сэдвүүд»: finished, it is folded away at the end, not among those to do.
    await p.goto(`${B}/topics`);
    const finished = p.locator('[data-topics-done]');
    await finished.waitFor({timeout: 15000}).catch(() => {});
    const wasShut = !(await finished.getByText('Шалгах сэдэв').isVisible().catch(() => true));
    await finished.locator('summary').click({timeout: 3000}).catch(() => {});
    check('flow: tasks: /topics: a finished topic is folded under «Хийсэн»', wasShut && (await finished.getByText('Шалгах сэдэв').isVisible().catch(() => false)) && !(await p.locator('[data-topics-list] li', {hasText: 'Шалгах сэдэв'}).count()), await textOf(p.locator('[data-topics]')));
    await p.goto(`${B}/`);
    const left = await until(() => line.getAttribute('data-home-tasks', {timeout: 1000}).catch(() => null), (v) => v === '1', 15000);
    check('flow: tasks: the topic done, one is left, and the line goes straight to it', left === '1' && (await line.getAttribute('href')) === '/test/2A', `${left} ${await line.getAttribute('href')}`);
    const kept = await until(() => owner('GET', `classWork/CA/chkB/${uid}`), (v) => v === 'done', 15000);
    check('flow: tasks: done before the reset stays done for the class leader', kept === 'done', String(kept));
    errs.push(...p.errs);
    await p.context().close();
    // On a computer: the same places in the top bar.
    const c = await login(b, 'chk1', {viewport: {width: 1024, height: 800}}, 'light');
    await c.goto(`${B}/tasks`);
    await c.locator('header nav a[href="/tasks"] [data-task-count]').waitFor({timeout: 15000}).catch(() => {});
    await c.locator('[data-nav-section="Бусад"]').click();
    const menu = await c.locator('header [role=menu] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')).join());
    const wide = await c.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check('flow: tasks: on a computer «Даалгавар» in the top bar, C++ under «Бусад», all fits', (await c.locator('header nav a[href="/tasks"][aria-current=page]').count()) === 1 && menu === '/books,/code,/games' && wide <= 0, `${menu} ${wide}`);
    errs.push(...c.errs);
    await c.context().close();
    const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'light');
    await t.goto(`${B}/admin?tab=tasks`);
    const row = t.locator('main li', {hasText: 'Тест 1.А'}).first();
    await row.waitFor({timeout: 20000});
    const seen = await until(() => textOf(row), (v) => /1\/\d+ хийсэн/.test(v), 10000);
    await sleep(1500);
    check('flow: tasks: the teacher sees a test done before the reset as done, and leaves it so', /1\/\d+ хийсэн/.test(seen) && (await owner('GET', `classWork/CA/chkB/${uid}`)) === 'done', seen);
    // The dashboard's first page: what waits for the teacher and the homework nearest its time, each a tap away; the tests
    // nobody took this week only by name; on a phone «Даалгавар» and «Асуулт» are among the tabs in sight.
    const asked = `questions/${uid}/chkW`;
    await owner('PUT', asked, {text: 'Яаж бодох вэ?', at: now, ctx: {s: 'p', t: 'CHK', q: 'c1', label: 'Шалгах сэдэв · 1-р бодлого'}});
    await t.setViewportSize({width: 412, height: 839});
    await t.goto(`${B}/admin`);
    const nowTasks = t.locator('[data-now-tasks]');
    await nowTasks.locator('li').first().waitFor({timeout: 20000}).catch(() => {});
    const asks = await until(() => textOf(t.locator('[data-asks]')).catch(() => ''), (v) => /асуулт хариулаагүй/.test(v), 8000);
    const three = await nowTasks.locator('li').allInnerTexts();
    const tabsAt = await t.locator('[data-teacher] nav a').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().right <= innerWidth).map((e) => new URL(e.href).searchParams.get('tab')).join());
    check('flow: tasks: the teacher\'s first page: the questions waiting, and the homework nearest its time with how many did it', /\d+ асуулт хариулаагүй байна/.test(asks) && (await t.locator('[data-asks] a[href="/admin?tab=questions"]').count()) === 1 && three.length > 0 && three.length <= 3 && three.some((x) => /Шалгах сэдэв[^]*сурагчаас \d+ хийсэн/.test(x)), `${asks} || ${three.join(' | ')}`);
    check('flow: tasks: the teacher\'s tabs on a phone: homework and questions are in sight', /^overview,tasks,questions/.test(tabsAt), tabsAt);
    const tests = t.locator('[data-tests-taken]');
    const [taken, tiles, named] = [Number(await tests.getAttribute('data-tests-taken')), await tests.locator('.grid a[href*="tab=overview&test="]').count(), await tests.locator('a[href*="tab=overview&test="]').count()];
    check('flow: tasks: the teacher\'s first page: a tile for each test taken this week, the rest by name', taken === tiles && named === 9, `${taken} ${tiles} ${named}`);
    // A mistake a class leader reported: a tap goes to where it is listed, even with that part folded away.
    const told = `reports/${uid}/chkR`;
    await t.evaluate(() => localStorage.setItem('batnab.folded', JSON.stringify(['admin.leads'])));
    await owner('PUT', told, {kind: 'topic', ref: 'CHK', q: 'c1', label: 'Шалгах сэдэв · 1-р бодлого', text: 'Хариулт нь буруу юм шиг байна.', at: now});
    await t.reload();
    await t.locator('[data-asks] a', {hasText: '1 алдаа мэдээлсэн'}).click({timeout: 15000}).catch(() => {});
    const listed = t.getByText('Хариулт нь буруу юм шиг байна.');
    const listedAt = await until(async () => (await listed.boundingBox({timeout: 1000}).catch(() => null))?.y ?? 9999, (y) => y > 56 && y < 839, 8000);
    check('flow: tasks: the teacher\'s first page: a reported mistake is a tap away, unfolded and in sight', listedAt < 839, `${listedAt} ${t.url()}`);
    await owner('DELETE', told);
    await t.goto(`${B}/admin`);
    await nowTasks.locator('li').first().waitFor({timeout: 20000}).catch(() => {});
    await nowTasks.locator('a', {hasText: 'Шалгах сэдэв'}).click();
    check('flow: tasks: a homework there opens who has done it', await t.waitForURL(/\/admin\/report\?task=chkA/, {timeout: 5000}).then(() => true, () => false), t.url());
    await owner('DELETE', asked);
    await t.setViewportSize({width: 1280, height: 900});
    await t.goto(`${B}/admin?tab=tasks`);
    // The report: who did which, all at once; one of them with the score, the day; the class's own number says the same.
    await t.locator('main a[href="/admin/report?view=tasks"]').click();
    const grid = t.locator('[data-task-report]');
    await grid.locator('tbody tr').first().waitFor({timeout: 20000});
    const name = await owner('GET', `users/${uid}/name`);
    const mine = grid.locator('tbody tr', {has: t.getByRole('rowheader', {name, exact: true})});
    const heads = await grid.locator('thead th').allInnerTexts();
    const col = async (title) => mine.locator('td').nth(heads.findIndex((h) => h.trim().startsWith(title)) - 1);
    const said = async (title) => (await (await col(title)).locator('[aria-label]').first().getAttribute('aria-label').catch(() => null)) ?? '';
    const marks = [await said('Тест 1.А'), await said('Тест 2.А'), await said('Тест 3.А'), await said('Шалгах сэдэв')];
    const total = (await mine.locator('td').first().innerText()).trim();
    check('flow: tasks: the report has everyone\'s: done before the reset, not done, a topic done', marks.join() === 'Хийсэн,Хийгээгүй,Хийгээгүй,Хийсэн' && total === '2/4', `${marks.join()} ${total} ${heads.join(' | ')}`);
    await grid.locator('thead a', {hasText: 'Тест 1.А'}).click();
    const one1 = t.locator('[data-one-task]');
    await one1.locator('tbody tr').first().waitFor({timeout: 15000});
    const testRow = await textOf(one1.locator('tbody tr', {hasText: name}).first());
    await t.goto(`${B}/admin/report?task=chkA`);
    await one1.locator('tbody tr').first().waitFor({timeout: 15000}).catch(() => {});
    const topicRow = await textOf(one1.locator('tbody tr', {hasText: name}).first());
    check('flow: tasks: one assignment\'s report: each student with the score and the day', /Хийсэн 67% \(20\/30\)/.test(testRow) && /Хийсэн, \d\d\.\d\d .*% \(\d\/3\)/.test(topicRow), `${testRow} || ${topicRow}`);
    await t.locator('main nav[aria-label="Тайлан"] a', {hasText: 'Ерөнхий'}).click();
    const whole = await textOf(t.locator('main table tbody tr', {hasText: name}).first());
    check('flow: tasks: the class report counts them the same', whole.includes(' 2/4 '), whole);
    errs.push(...t.errs);
    await t.context().close();
  } finally {
    for (const id of Object.keys(more)) await owner('DELETE', `assignments/${id}`);
    await owner('PUT', `history/${uid}`, was.history);
    await owner('PUT', `topicProgress/${uid}/CHK`, was.progress);
    await owner('PUT', `topicRounds/${uid}`, was.rounds);
    await owner('PUT', `results/${uid}`, was.results);
    for (const id of Object.keys(more)) await owner('DELETE', `classWork/CA/${id}`);
  }
  check('flow: tasks: no page errors', !errs.length, errs.join(' | '));
}

// The teacher's report at a parents' meeting: the homework (a day far off with its year, the ones due nearest first, one begun and
// not finished in time said to be so, the problems done counted) and «Эцэг эхэд»: one student on a sheet and nobody else's name
// or marks on it, the class's mean only when three or more took the week's tests, everyone's a page each on paper.
async function parentsFlow(b, o) {
  const [now, WEEK, uid] = [Date.now(), 7 * DAY, o.A.localId];
  const week = now - ((now - 144_000_000) % WEEK);
  const far = now + 200 * DAY;
  const more = {
    chkF: {kind: 'topic', ref: 'CHK', due: far, createdAt: now - DAY, classes: {CA: true}},
    chkG: {kind: 'topic', ref: 'CHK', due: now - 2 * DAY, createdAt: now - 9 * DAY, classes: {CA: true}},
  };
  const mates = {chkP1: 'Ариун Шалгах', chkP2: 'Билгүүн Шалгах', chkP3: 'Цэцэг Шалгах', chkP4: 'Дорж Шалгах'};
  const was = {history: await owner('GET', `history/${uid}`), progress: await owner('GET', `topicProgress/${uid}/CHK`), chkA: await owner('GET', 'assignments/chkA')};
  await owner('DELETE', 'assignments/chkA');
  await owner('PATCH', 'assignments', more);
  await owner('PUT', `history/${uid}`, {[week - WEEK]: {'1A': {score: 24, total: 30, n: 1}}, [week - 2 * WEEK]: {'1A': {score: 15, total: 30, n: 1}}});
  await owner('PUT', `topicProgress/${uid}/CHK`, {c3: {a: 'B', at: now - 5 * DAY}});
  for (const [id, name] of Object.entries(mates)) {
    await owner('PUT', `users/${id}`, {username: id.toLowerCase(), name, class: 'CA'});
    if (id !== 'chkP4') await owner('PUT', `history/${id}`, {[week - WEEK]: {'1A': {score: 12, total: 30, n: 1}}});
  }
  const pages = [];
  try {
    const name = await owner('GET', `users/${uid}/name`);
    const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, 'dark');
    pages.push(t);
    await t.goto(`${B}/admin/report?view=tasks`);
    const grid = t.locator('[data-task-report]');
    await until(() => textOf(grid), (v) => /Билгүүн Шалгах/.test(v), 20000);
    const heads = await grid.locator('thead th').allInnerTexts();
    const row = await grid.locator('tbody tr', {has: t.getByRole('rowheader', {name, exact: true})}).locator('td').allInnerTexts();
    const flat = row.map((x) => x.replace(/\s+/g, ' ').trim());
    const year = String(new Date(far).getFullYear());
    check(
      'flow: parents: homework: nearest day first, a far one with its year, begun but not finished in time says «дутуу», the problems counted',
      /дууссан/.test(heads[3]) && heads[4].includes(`${year}.`) && /хүртэл/.test(heads[4]) && !heads[3].includes(`${year}.`) && flat.join('|') === '0/2|2/6|1/3 дутуу|1/3' && /2 даалгавар \(хугацаа нь дууссан: 1\)/.test(await textOf(grid.locator('header'))),
      JSON.stringify({heads, flat}),
    );
    // «Нэр нуух»: before a room of parents. No name in any of the class's tables, after a reload either; the sheets keep theirs.
    const everyone = [name, ...Object.values(mates)];
    await t.locator('[data-nameless]').click();
    const bare = [await textOf(grid)];
    await t.reload();
    await until(() => textOf(grid), (v) => /Сурагч 01/.test(v), 20000);
    bare.push(await textOf(t.locator('main')));
    await t.locator('main nav[aria-label="Тайлан"] a', {hasText: 'Ерөнхий'}).click();
    bare.push(await until(() => textOf(t.locator('main')), (v) => /Ахиц/.test(v) && /Сурагч 01/.test(v), 15000));
    check('flow: parents: «Нэр нуух»: no name in the class\'s tables, after a reload either', bare.every((v) => /Сурагч 01/.test(v) && !everyone.some((n) => v.includes(n))), bare.map((v) => v.slice(0, 120)).join(' || '));
    await t.locator('main nav[aria-label="Тайлан"] a', {hasText: 'Эцэг эхэд'}).click();
    const pick = t.locator('[data-parent-sheets] select');
    await pick.waitFor({timeout: 15000});
    await pick.selectOption({label: name});
    const sheet = t.locator('[data-parent-sheet]');
    const text = await until(() => textOf(sheet), (v) => v.includes(name), 8000);
    const page = await textOf(t.locator('[data-parent-sheets] article'));
    const others = Object.values(mates).filter((n) => page.includes(n));
    check('flow: parents: a student\'s own sheet: one on the page, no one else on it', (await sheet.count()) === 1 && !others.length && t.url().endsWith(`&s=${uid}`), JSON.stringify({others, url: t.url()}));
    check(
      'flow: parents: the sheet: homework, the weeks of tests with the class\'s mean, the days',
      /Даалгавар 2 бодлого бодсон/.test(text) && /Дуусгаж амжаагүй ?, ?1\/3 бодсон/.test(text) && /Тестийн дүн нь 50%-иас 80% болсон\./.test(text) && !/ийгээгүй|утуу/.test(text) && /50%.*80%/.test(text) && /Сүүлийнх нь 80%, ангийнх 50%/.test(text) && /Сүүлд өгсөн тест: 1\.А 24\/30/.test(text) && /Бодлого бодсон өдөр [1-9] /.test(text),
      text,
    );
    // Kind to the ones behind: below the class's mean it isn't compared, and with nothing done one sentence says so, no row of noughts.
    const kind = {};
    for (const id of ['chkP1', 'chkP4']) {
      await t.goto(`${B}/admin/report?view=parents&s=${id}`);
      kind[id] = await until(() => textOf(sheet), (v) => v.includes(mates[id]), 15000);
    }
    await t.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await until(() => textOf(sheet), (v) => v.includes(name), 15000);
    check(
      'flow: parents: kind to the ones behind: no class mean above a low one, «орж амжаагүй» once for one with nothing yet',
      /40%/.test(kind.chkP1) && !/ангийнх/.test(kind.chkP1) && (kind.chkP4.match(/амжаагүй/g) ?? []).length === 1 && !/%|0\/|Тест/.test(kind.chkP4.replace(/^.*?байгаа\./, '')) && /Даалгавар/.test(kind.chkP4) && !Object.values(kind).some((v) => /ийгээгүй|утуу/.test(v)),
      JSON.stringify(kind),
    );
    const titled = await t.title();
    await t.locator('[data-parent-sheets] a[aria-label^="Дараах"]').click();
    const next = await until(() => sheet.first().getAttribute('data-parent-sheet'), (v) => v !== uid, 4000);
    const lone = await textOf(sheet);
    await t.goBack();
    const back = await until(() => sheet.first().getAttribute('data-parent-sheet').catch(() => ''), (v) => v === uid, 6000);
    check('flow: parents: on to the next student and back; the student\'s name for the saved PDF', next !== uid && back === uid && titled === `${name} 11_1`, JSON.stringify({next, back, titled, lone: lone.slice(0, 80)}));
    // The sheet as a message: on a computer the text is copied, on a phone its own share sheet opens with it.
    await t.context().grantPermissions(['clipboard-read', 'clipboard-write'], {origin: B});
    await t.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await t.locator('[data-send]').click({timeout: 15000});
    await t.getByText('Хуулсан. Мессеждээ буулга.').waitFor({timeout: 5000}).catch(() => {});
    const sent = await t.evaluate(() => navigator.clipboard.readText());
    const ph = await login(b, 'chkt', devices['Pixel 7'], 'dark');
    await ph.addInitScript(() => {
      navigator.share = (d) => ((window.__shared = d.text), Promise.resolve());
    });
    await ph.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await ph.locator('[data-send]').click({timeout: 15000});
    const wide = (await ph.getByLabel('Сурагч', {exact: true}).boundingBox()).width;
    const shared = await until(() => ph.evaluate(() => window.__shared ?? ''), Boolean, 5000);
    check(
      'flow: parents: the sheet as a message: copied on a computer, shared from a phone, no one else in it',
      sent.startsWith(name) && /Даалгавар: 2 бодлого бодсон/.test(sent) && /дуусгаж амжаагүй, 1\/3 бодсон/.test(sent) && /50%-иас 80% болсон/.test(sent) && /Тестийн дундаж: 80%/.test(sent) && /1\.А 24\/30/.test(sent) && !/undefined|NaN|false/.test(sent) && !Object.values(mates).some((m) => sent.includes(m)) && shared === sent && wide > 200 && !ph.errs.length,
      JSON.stringify({sent, same: shared === sent, wide, errs: ph.errs}),
    );
    // Six weeks of tests side by side on the narrowest phone.
    const two = await owner('GET', `history/${uid}`);
    await owner('PUT', `history/${uid}`, Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [week - n * WEEK, {'1A': {score: 12 + n, total: 30, n: 1}}])));
    await ph.setViewportSize({width: 320, height: 740});
    await ph.reload();
    const bars = await until(() => ph.locator('ul[aria-label="Долоо хоног бүрийн тестийн дундаж"] li').count(), (v) => v === 6, 15000);
    const over = await ph.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('flow: parents: six weeks of tests fit the narrowest phone, nothing sideways', bars === 6 && over === 0, `${bars}; ${over}px`);
    await owner('PUT', `history/${uid}`, two);
    await ph.context().close();
    // On paper no column of the homework table is cut at the edge: few assignments upright, many on the side and smaller.
    const lots = Object.fromEntries(Array.from({length: 12}, (_, i) => [`chkL${i}`, {kind: 'topic', ref: 'CHK', due: now + (i + 1) * DAY, createdAt: now - DAY, classes: {CA: true}}]));
    const cut = {};
    for (const [k, w] of [['few', 688], ['many', 1032]]) {
      if (k === 'many') await owner('PATCH', 'assignments', lots);
      await t.setViewportSize({width: w, height: 900});
      await t.goto(`${B}/admin/report?view=tasks`);
      await until(() => t.locator('main thead th').count(), (n) => (k === 'many' ? n > 12 : n > 2), 15000);
      await t.emulateMedia({media: 'print'});
      cut[k] = await t.evaluate(() => ({over: Math.round(document.querySelector('main table').getBoundingClientRect().right - innerWidth), side: [...document.querySelectorAll('main style')].some((e) => /landscape/.test(e.textContent)), cols: document.querySelectorAll('main thead th').length}));
      await t.emulateMedia({media: 'screen'});
    }
    for (const id of Object.keys(lots)) await owner('DELETE', `assignments/${id}`);
    await t.setViewportSize({width: 1280, height: 900});
    check('flow: parents: the homework table on paper: every column on it, upright with few, on its side with many', cut.few.over <= 0 && !cut.few.side && cut.many.over <= 0 && cut.many.side, JSON.stringify(cut));
    // «Том дэлгэцэд»: the class as a whole, nobody's name on it; its show a part at a time, each within the screen; one page of paper.
    await t.goto(`${B}/admin/report?view=screen`);
    const whole = t.locator('[data-class-screen]');
    await whole.waitFor({timeout: 15000});
    const wholeText = await textOf(whole);
    const show = {};
    for (const [w, h] of [[1366, 768], [1366, 640], [1920, 1080], [1024, 768]]) {
      await t.setViewportSize({width: w, height: h});
      await t.locator('[data-show]').click();
      const stage = t.locator('[data-stage]');
      await stage.waitFor({timeout: 5000});
      const seen = [];
      for (let i = 0; i < 4; i++) {
        await sleep(450);
        seen.push(await stage.evaluate((e) => `${e.querySelector('h2').textContent}${e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 ? ' over' : ''}`));
        await t.keyboard.press('PageDown');
      }
      show[`${w} ${h}`] = seen.join(',');
      await t.keyboard.press('Escape');
      await whole.waitFor({timeout: 5000});
    }
    await t.setViewportSize({width: 1280, height: 900});
    await t.emulateMedia({media: 'print'});
    const sheetsOut = ((await t.pdf({preferCSSPageSize: true})).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    await t.emulateMedia({media: 'screen'});
    check(
      'flow: parents: the class on a big screen: no name on it, the mean of the week, each part fits, Esc closes, one page of paper',
      ![name, ...Object.values(mates)].some((n) => wholeText.includes(n)) && /50% ?сүүлийн долоо хоногийн дундаж/.test(wholeText) && Object.values(show).every((v) => v === 'Даалгавар,Тест,Идэвх,Сэдвүүд') && sheetsOut === 1,
      JSON.stringify({show, sheetsOut, wholeText: wholeText.slice(0, 600)}),
    );
    // The meeting room's internet gone with the report open: each of its tabs, and the next student, still open.
    await t.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await sheet.first().waitFor({timeout: 15000});
    await t.context().setOffline(true);
    const kept = {};
    await t.locator('a[aria-label^="Дараах"]').click();
    kept.next = await until(() => sheet.first().getAttribute('data-parent-sheet'), (v) => v !== uid, 5000);
    for (const n of ['Даалгавар', 'Ерөнхий']) {
      await t.getByRole('navigation', {name: 'Тайлан'}).getByRole('link', {name: n, exact: true}).click();
      kept[n] = await t.locator('main table').first().waitFor({timeout: 5000}).then(() => true, () => false);
    }
    await t.context().setOffline(false);
    check('flow: parents: without internet the open report still shows every tab and the next student', kept.next !== uid && kept['Даалгавар'] && kept['Ерөнхий'], JSON.stringify(kept));
    // Another class picked, and a uid nobody has: the student asked for, or no sheet at all; never someone else's.
    const other = o.C.localId;
    const theirs = await owner('GET', `users/${other}/name`);
    await t.locator('button', {hasText: '11_1'}).first().click();
    await t.goto(`${B}/admin/report?view=parents&s=${other}`);
    const got = await until(() => sheet.first().getAttribute('data-parent-sheet').catch(() => ''), Boolean, 15000);
    const gotText = await textOf(sheet.first());
    await t.goto(`${B}/admin/report?view=parents&s=nobody`);
    const nobody = await until(() => textOf(t.locator('main')), (v) => /олдсонгүй/.test(v), 15000);
    check('flow: parents: with another class picked, still the student asked for; an unknown one shows nobody\'s sheet', got === other && gotText.startsWith(theirs) && /олдсонгүй/.test(nobody) && !(await sheet.count()), JSON.stringify({got, other, gotText: gotText.slice(0, 80), nobody: nobody.slice(-120)}));
    await t.locator('button', {hasText: 'Бүх анги'}).first().click();
    await t.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await pick.waitFor({timeout: 15000});
    await pick.selectOption('all');
    await until(() => sheet.count(), (v) => v > 3, 5000);
    const n = await sheet.count();
    await t.emulateMedia({media: 'print'});
    const paper = await t.evaluate(() => ({
      ink: [...document.querySelectorAll('[data-parent-sheet] h3, [data-parent-sheet] dd')].every((e) => /^(rgb\(0, 0, 0\)|oklch\(0\.|lab\()|oklab/.test(getComputedStyle(e).color)),
      breaks: [...document.querySelectorAll('[data-parent-sheet]')].slice(0, -1).every((e) => getComputedStyle(e).breakAfter === 'page'),
      bar: [...document.querySelectorAll('[data-parent-sheets] select, main nav')].every((e) => !e.getClientRects().length),
    }));
    const pdf = String(await t.pdf({preferCSSPageSize: true}).then((x) => x.toString('latin1')));
    const sheets = (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    await t.emulateMedia({media: 'screen'});
    check('flow: parents: everyone\'s: a page each on paper, without the menus', n > 3 && sheets === n && paper.breaks && paper.bar, JSON.stringify({n, sheets, paper}));
    const m = await login(b, 'chkt', devices['Pixel 7'], 'light');
    pages.push(m);
    await m.goto(`${B}/admin/report?view=parents&s=${uid}`);
    await m.locator('[data-parent-sheet]').waitFor({timeout: 15000});
    const small = await smallTaps(m, '[data-parent-sheets]');
    check('flow: parents: on a phone: no tap under 44px; no page errors', !small.length && !t.errs.length && !m.errs.length, JSON.stringify({small, errs: [...t.errs, ...m.errs]}));
  } finally {
    for (let i = 0; i < 12; i++) await owner('DELETE', `assignments/chkL${i}`);
    for (const p of pages) await p.context().close().catch(() => {});
    for (const id of Object.keys(more)) await owner('DELETE', `assignments/${id}`);
    await owner('PUT', 'assignments/chkA', was.chkA);
    await owner('PUT', `history/${uid}`, was.history);
    await owner('PUT', `topicProgress/${uid}/CHK`, was.progress);
    for (const id of Object.keys(mates)) for (const x of ['users', 'history', 'people', 'pub', 'classRoster/CA']) await owner('DELETE', `${x}/${id}`);
    for (const id of Object.keys(more)) await owner('DELETE', `classWork/CA/${id}`);
  }
}

// «Асуултууд» (/questions) on a phone: the heading at once with the database 5s late and no empty sentence yet; each
// problem folded (a test's not downloaded until opened), no right answer in it; the freshest answer on top; taps 44px; no
// sideways scroll (320px, 200% text); no «seen» mark, delete or withdraw before the session is live, all three after; the
// empty state; the teacher's line. The questions are put back as they were.
async function questionsFlow(b, o) {
  const [A, C, now, hour] = [o.A.localId, o.C.localId, Date.now(), 3600e3];
  const teacherWas = await owner('GET', `users/${o.T.localId}`);
  const was = [await owner('GET', `questions/${A}`), await owner('GET', `questions/${C}`)];
  const ctx = (s, t, q, label) => ({s, t, q, label});
  const made = {
    chkQold: {text: 'Хуучин асуулт', at: now - 90 * hour, ctx: ctx('t', '1A', '0', 'Тест 1A · 1-р бодлого'), reply: {text: 'Шинэ хариу.', at: now}},
    chkQ: {text: 'Яагаад?', at: now - 5 * hour, ctx: ctx('p', 'CHK', 'c1', 'Шалгах сэдэв · 1-р бодлого'), reply: {text: 'Ингэнэ.', at: now - hour}},
    chkQwait: {text: 'Хүлээж буй асуулт', at: now - 2 * hour, ctx: ctx('p', 'CHK', 'c3', 'Шалгах сэдэв · 3-р бодлого')},
  };
  const pages = [];
  const open = async (user, hold, sent) => {
    const pg = await login(b, user, devices['Pixel 7'], 'dark');
    pages.push(pg);
    await sleep(1500);
    if (hold) pg.held = await holdBack(pg, hold, 6000, sent);
    return pg;
  };
  const card = (pg, text) => pg.locator('main li').filter({hasText: text});
  try {
    await owner('PUT', `questions/${A}`, made);
    await owner('DELETE', `questions/${C}`);

    const late = await open('chk1', /./);
    const t0 = Date.now();
    await late.goto(`${B}/questions`);
    const frame = await late.locator('main h1').waitFor({timeout: 4000}).then(() => Date.now() - t0, () => null);
    await sleep(800);
    const early = await textOf(late.locator('main'));
    check('flow: questions: database slow: the heading at once with a loading line, no empty-state sentence', frame !== null && frame < 2000 && /Асуултуудыг ачаалж байна/.test(early) && !/алга|товчоор асууна/.test(early), `${frame}ms; ${early.slice(0, 150)}`);
    await late.context().close();

    const p = await open('chk1');
    const asked = [];
    p.on('request', (r) => asked.push(r.url()));
    await p.goto(`${B}/questions`);
    await card(p, 'Хуучин асуулт').waitFor({timeout: 15000});
    await sleep(1000);
    const order = await p.locator('main li').allInnerTexts();
    check('flow: questions: the freshest answer on top, though asked first', order.length === 3 && /Хуучин асуулт/.test(order[0]) && /Яагаад/.test(order[1]), order.map((x) => x.slice(0, 30)).join(' | '));
    const folded = await textOf(p.locator('main'));
    const testLoaded = () => asked.some((u) => /test1A/.test(u));
    const loadedEarly = testLoaded();
    check('flow: questions: problems folded, the test not downloaded', !/Нэгдүгээр/.test(folded) && !loadedEarly && (await p.locator('main details[open]').count()) === 0, `${loadedEarly}; ${folded.slice(0, 150)}`);
    await card(p, 'Яагаад').locator('summary').click();
    await card(p, 'Хуучин асуулт').locator('summary').click();
    const shown = await until(() => textOf(p.locator('main')), (v) => /Нэгдүгээр/.test(v) && !/ачаалж/.test(v));
    await sleep(500);
    // The choices all look the same: none is marked as the right one.
    const looks = await card(p, 'Яагаад').locator('details b').evaluateAll((bs) => new Set(bs.map((x) => x.parentElement.className)).size);
    check('flow: questions: a tap opens the problem, with no right answer marked', /Нэгдүгээр/.test(shown) && testLoaded() && looks === 1 && !/Зөв хариу/.test(shown), `${looks} looks; ${shown.slice(0, 200)}`);
    const taps = await smallTaps(p, 'main');
    check('flow: questions: no tap under 44px', !taps.length, taps.join(', '));
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await p.setViewportSize({width: 320, height: 640});
    await sleep(500);
    const w320 = await wide();
    await p.setViewportSize({width: 390, height: 664});
    await p.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await sleep(600);
    const w200 = await wide();
    check('flow: questions: no sideways scroll at 320px and at 390px with 200% text, problems open', w320 <= 0 && w200 <= 0, `${w320}px, ${w200}px`);
    check('flow: questions: no page errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();

    await owner('PUT', `questions/${A}`, made);
    const sent = [];
    const gate = await open('chk1', /users\/|admins\//, sent);
    let dialogs = 0;
    gate.on('dialog', () => dialogs++);
    await gate.goto(`${B}/questions`);
    await card(gate, 'Хүлээж буй').waitFor({timeout: 5000}).catch(() => {});
    await card(gate, 'Хүлээж буй').getByRole('button', {name: 'Буцааж авах'}).click({timeout: 2000}).catch(() => {});
    await card(gate, 'Яагаад').getByRole('button', {name: 'Устгах'}).click({timeout: 2000}).catch(() => {});
    await sleep(800);
    const wrote = () => sent.filter((m) => m.a !== 'q' && /questions\//.test(`${m.p},${m.keys}`));
    const said = await textOf(gate.locator('main'));
    const kept = await owner('GET', `questions/${A}`);
    check(
      'flow: questions: before the session is live nothing is asked, deleted or marked seen; «Холбогдож байна» said',
      gate.held.size > 0 && !dialogs && !wrote().length && Object.keys(kept ?? {}).length === 3 && !kept.chkQ.seen && /Холбогдож байна/.test(said),
      `${dialogs} dialogs; ${wrote().length} writes; ${said.slice(0, 200)}`,
    );
    const seen = await until(() => owner('GET', `questions/${A}`), (v) => v?.chkQ?.seen && v?.chkQold?.seen, 12000);
    check('flow: questions: once live the answers are marked seen', seen?.chkQ?.seen === true && seen?.chkQold?.seen === true, JSON.stringify(seen));
    await card(gate, 'Хүлээж буй').getByRole('button', {name: 'Буцааж авах'}).click({timeout: 2000}).catch(() => {});
    await card(gate, 'Яагаад').getByRole('button', {name: 'Устгах'}).click({timeout: 2000}).catch(() => {});
    const left = await until(() => owner('GET', `questions/${A}`), (v) => Object.keys(v ?? {}).length === 1);
    check('flow: questions: once live, withdraw and delete ask and then work', dialogs === 2 && Object.keys(left ?? {}).join() === 'chkQold' && !gate.errs.length, `${dialogs} dialogs; ${Object.keys(left ?? {})}; ${gate.errs.join(' | ')}`);
    await gate.context().close();

    const none = await open('chk2');
    await none.goto(`${B}/questions`);
    const empty = await until(() => textOf(none.locator('main')), (v) => /энд гарна/.test(v), 15000);
    check('flow: questions: no questions: one line says so and how to ask', /Бодлогын доорх «Багшаас асуух» дарж асуусан асуулт чинь энд гарна\. ?Сэдвүүд/.test(empty) && !none.errs.length, empty.slice(0, 200));
    await none.context().close();

    // The teacher with no student profile (the seeded one has one, and so is a student too).
    await owner('DELETE', `users/${o.T.localId}`);
    const teacher = await open('chkt');
    await teacher.goto(`${B}/questions`);
    const line = await until(() => textOf(teacher.locator('main')), (v) => /самбарын/.test(v), 15000);
    check('flow: questions: the teacher is sent to the dashboard, as before', /Сурагчдын асуулт самбарын «Асуулт» хэсэгт ирдэг\./.test(line) && !teacher.errs.length, line.slice(0, 200));
  } finally {
    for (const pg of pages) await pg.context().close().catch(() => {});
    await owner('PUT', `users/${o.T.localId}`, teacherWas);
    for (const [i, uid] of [A, C].entries()) await (was[i] === null ? owner('DELETE', `questions/${uid}`) : owner('PUT', `questions/${uid}`, was[i]));
  }
}

// The «Agent» runner (scripts/agent.mjs plan, as on its runs): a new split request starts; one the teacher dropped
// stays dropped, and one with pages missing fails. The start is one step (a transaction), so a request dropped or removed
// while the runner reads the list is not started or brought back.
async function agentClaim() {
  const tmp = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'agent-'));
  const env = {...process.env, FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000', CLAUDE: 'true', PROMPT_FILE: `${tmp}/split.md`, PAGES_DIR: `${tmp}/pages`};
  delete env.GITHUB_OUTPUT;
  const plan = () => execSync('node scripts/agent.mjs plan', {cwd: __dirname + '/..', env, encoding: 'utf8'});
  const img = 'data:image/jpeg;base64,eA==';
  const split = (title, pages, at, status) => ({kind: 'split', title, pages, at, status});
  try {
    await owner('PUT', 'agentTasks', {chkag1: split('a', 1, 1, 'rejected'), chkag2: split('b', 1, 2, 'new')});
    await owner('PUT', 'agentPages', {chkag1: {p1: img}, chkag2: {p1: img}});
    const out = plan();
    const t = (await owner('GET', 'agentTasks')) ?? {};
    check('agent runner: a new request starts, a dropped one stays dropped', /task=chkag2/.test(out) && t.chkag2?.status === 'working' && typeof t.chkag2?.startedAt === 'number' && t.chkag2?.title === 'b' && t.chkag1?.status === 'rejected', out + JSON.stringify(t));
    await owner('PUT', 'agentTasks', {chkag3: split('c', 2, 3, 'new')});
    await owner('PUT', 'agentPages', {chkag3: {p1: img}});
    plan();
    const c = (await owner('GET', 'agentTasks/chkag3')) ?? {};
    check('agent runner: a request with pages missing fails, and keeps its fields', c.status === 'failed' && c.title === 'c' && c.kind === 'split', JSON.stringify(c));
  } finally {
    for (const p of ['agentTasks', 'agentPages', 'agentRunner', 'insights']) await owner('DELETE', p);
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}

// The week's problem numbers (scripts/insights.mjs, as on the agent's runs) from made-up students' tests, and the report
// on them (check/insights.cjs): a share only from 3 students up.
async function insights() {
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  const {initializeApp, getApps} = require('firebase-admin/app');
  const {getDatabase} = require('firebase-admin/database');
  const app = getApps().find((x) => x.name === 'check') ?? initializeApp({projectId: 'rgtbn-bb94f', databaseURL: `${DB}?${NS}`}, 'check');
  const {updateInsights} = await import('../scripts/insights.mjs');
  const fake = ['chkf1', 'chkf2', 'chkf3'];
  const at = Date.now() - 1000;
  await owner('DELETE', 'insights');
  await owner('PUT', 'keys/99A', 'ABCD-');
  await owner('PUT', 'keys/98A', 'AAAAA');
  for (const [i, f] of fake.entries()) {
    await owner('PUT', `users/${f}`, {username: f, name: 'Шалгах', class: 'CA'});
    await owner('PUT', `results/${f}/99A/r1`, {answers: ['ABCDE', 'ABCAE', 'BBCAE'][i], seconds: 60, at});
    if (i < 2) await owner('PUT', `results/${f}/98A/r1`, {answers: 'AAAAA', seconds: 60, at});
  }
  try {
    const r = await updateInsights(getDatabase(app));
    const week = Object.keys((await owner('GET', 'insights')) ?? {}).sort().pop();
    const w = (await fetch(`${DB}/insights/${week}.json?${NS}`).then((x) => x.json())) ?? {};
    const t = w.tests ?? {};
    check('problem numbers: worked out, a share from 3 students up', r.weeks === 2 && t['99A']?.n === 3 && t['99A']?.avg === 75 && t['99A']?.q?.q1 === 33 && t['99A']?.q?.q4 === 67 && !('q5' in (t['99A']?.q ?? {})) && t['98A']?.n === 2 && !('q' in t['98A']) && !('avg' in t['98A']), JSON.stringify(t));
    const s = await require('./insights.cjs').summary(`${DB}/?${NS}`);
    check('problem numbers: the report reads them', /99A: 3 students, average 75%/.test(s.text) && /4-р бодлого: 67% wrong/.test(s.text) && /98A: 2 students \(too few/.test(s.text), s.text.slice(0, 600));
  } finally {
    for (const f of fake) (await owner('DELETE', `users/${f}`), await owner('DELETE', `results/${f}`));
    for (const p of ['keys/99A', 'keys/98A', 'insights']) await owner('DELETE', p);
  }
}

// The phones' notifications (scripts/push.mjs) and the evening's reminder (scripts/remind.mjs), on an evening of the
// season, for made-up students: to whom, which line, once an evening, fewer to those who don't come. (Against the
// emulators what would go is written to pushLog.)
async function reminders() {
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  const {initializeApp, getApps} = require('firebase-admin/app');
  const {getDatabase} = require('firebase-admin/database');
  const app = getApps().find((x) => x.name === 'check') ?? initializeApp({projectId: 'rgtbn-bb94f', databaseURL: `${DB}?${NS}`}, 'check');
  const db = getDatabase(app);
  const {homework, sendPushes, SEASON} = await import('../scripts/push.mjs');
  const {remind} = await import('../scripts/remind.mjs');
  // Which runs wait, and for what (the season's first morning, its ice feast's, each evening).
  const {hourFor} = await import('../scripts/hours.mjs');
  const near = (n, time) => {
    const h = hourFor(Date.parse(`${SEASON.from}T${time}:00+08:00`) + n * DAY);
    return h ? `${h.evening ? 'evening' : 'morning'} ${Math.floor((h.at - Date.parse(`${SEASON.from}T00:00:00+08:00`)) / DAY) - n} ${new Date(h.at + 8 * 3600e3).toISOString().slice(11, 16)}` : '-';
  };
  const ice = SEASON.feasts[1].from;
  const hours = [near(-1, '04:00'), near(-1, '13:20'), near(-1, '13:49'), near(-1, '20:48'), near(-1, '21:40'), near(0, '03:00'), near(0, '04:30'), near(0, '11:30'), near(0, '13:10'), near(0, '14:00'), near(ice, '05:00'), near(ice + 1, '05:00')];
  const E = 'evening 0 19:00';
  const M = 'morning 0 10:00';
  check('reminder: a run waits for its evening or a first morning when it can, goes on at once a little after it, and ends otherwise', hours.join() === ['-', '-', E, E, '-', '-', M, M, '-', E, M, '-'].join(), hours.join());
  const evening = (d) => Date.parse(`${d}T19:00:00+08:00`);
  const now = evening('2027-01-05');
  const day = (n) => new Date(now + 8 * 3600e3 + n * DAY).toISOString().slice(0, 10);
  const days = (...ns) => Object.fromEntries(ns.map((n) => [day(n), 5]));
  // Each: stats, what else is theirs, and the line expected (null: none).
  const who = {
    chkr1: {user: {class: 'CR'}, line: /^Даалгавар дуусаагүй байна: Шалгах гэрийн даалгавар, маргааш 21:00 хүртэл\.$/},
    chkr2: {stats: {streak: 5, last: day(-1), rest: day(-4), days: days(-1)}, line: /^5 өдрийн streak-тэй байна\. Өнөөдөр 5 бодлого бодвол үргэлжилнэ\.$/},
    chkr3: {stats: {streak: 5, last: day(-2), days: days(-2)}, line: /^5 өдрийн streak-тэй байна/},
    chkr4: {stats: {streak: 5, last: day(-1), days: days(-3, -2, -1)}, line: /^Winter Pass: 3 бэлэг чинь нээгээгүй байна\.$/},
    chkr5: {line: /^Winter Pass: өнөөдрийн дасгалаа хийвэл дараагийн бэлэг нээгдэнэ: «Pine» frame\.$/},
    chkr6: {stats: {streak: 9, last: day(-9), ayan: {w26: 107, w26g: 511}}, line: /^Winter Pass: дараагийн бэлэг хүртэл 11 оноо\. Өдрийн дасгал 10 оноо\.$/},
    chkr7: {stats: {streak: 5, last: day(0), days: days(0)}, line: null}, // practised today
    chkr20: {stats: {streak: 1, last: day(-9), ayan: {w26: 50, w26g: 15}}, line: /^Winter Pass: өнөөдрийн дасгалаа хийвэл гэнэтийн бэлэг нээгдэнэ\.$/}, // the next one is a surprise: not named
    chkr21: {stats: {streak: 1, last: day(-9), ayan: {w26: 143, w26g: 4095}}, line: /^Winter Pass: гэнэтийн бэлэг хүртэл 11 оноо\. Өдрийн дасгал 10 оноо\.$/},
    chkr8: {timeOn: {pX: {all: 60, at: now - 3600e3}}, line: null}, // at a topic today
    chkr9: {line: null}, // signed in today
    chkr10: {user: {prefs: {remindOff: true}}, line: null},
    chkr11: {user: {disabled: true}, line: null},
    chkr12: {remind: {at: now - 2 * DAY, n: 3}, line: null}, // three evenings already: a week's rest
    chkr13: {remind: {at: now - 7 * DAY, n: 3}, line: /./},
    chkr14: {remind: {at: now - 30 * DAY, n: 6}, line: null}, // six: no more
    chkr15: {remind: {at: now - 9 * DAY, n: 6}, stats: {streak: 1, last: day(-5)}, line: /./}, // came since
    chkr16: {line: null}, // told something else an hour ago
    chkr17: {admin: true, line: null},
    chkr18: {user: {class: 'CP'}, stats: {streak: 1, last: day(-1), days: days(-1)}, line: /^Найз Нь өнөөдрийн дасгалаа хийсэн\.$/}, // the friend has practised today
    chkr19: {user: {class: 'CP'}, stats: {streak: 1, last: day(-4), days: days(-4)}, line: /^Winter Pass: 1 бэлэг чинь/}, // theirs has not
  };
  const kept = {};
  for (const x of ['assignments', 'pushTokens', 'pushState', 'pushLog', 'history/chkr1', 'ayanPal', 'classDays/CP', 'classRoster/CP']) kept[x] = await owner('GET', x);
  const each = (path) => Object.keys(who).map((u) => [path(u), null]);
  const clear = () => owner('PATCH', '', Object.fromEntries([...each((u) => `users/${u}`), ...each((u) => `stats/${u}`), ...each((u) => `timeOn/${u}`), ['admins/chkr17', null], ['signIns/chkr17', null], ['topics/CHKR', null], ['topicSigs', null], ['people/chkrf', null], ['people/chkrg', null], ...each((u) => `fresh/${u}`)]));
  try {
    const put = {};
    for (const [u, w] of Object.entries(who)) {
      put[`users/${u}`] = {username: u, name: 'Шалгах', ...w.user};
      if (w.stats) put[`stats/${u}`] = w.stats;
      if (w.timeOn) put[`timeOn/${u}`] = w.timeOn;
    }
    await owner('PATCH', '', {
      ...put,
      'admins/chkr17': true,
      'ayanPal/w26/CP': {chkr18: {to: 'chkrf', at: 1}, chkr19: {to: 'chkrg', at: 1}},
      'classRoster/CP': {chkrf: 'Найз Нь', chkrg: 'Нөгөө Нь'},
      'people/chkrf': {name: '@chkrf', cls: 'CP'},
      'people/chkrg': {name: '@chkrg', cls: 'CP'},
      [`classDays/CP/${Math.floor((now + 8 * 3600e3) / DAY)}/chkrf`]: 1,
      [`classDays/CP/${Math.floor((now + 8 * 3600e3) / DAY) - 1}/chkrg`]: 1,
      'topics/CHKR': {title: 'Шалгах гэрийн даалгавар', published: true, order: 1, createdAt: 1, classes: {CR: true}, problems: [{id: 'q0', kind: 'choice', text: '1', choices: ['1', '2'], k: true}]},
      assignments: {
        chkT: {kind: 'test', ref: '1A', due: now + 0.5 * DAY, createdAt: now - 5 * DAY, classes: {CR: true}},
        chkH: {kind: 'topic', ref: 'CHKR', due: evening('2027-01-06') + 2 * 3600e3, createdAt: now - 2 * DAY, classes: {CR: true}},
      },
      // (The test was done the week before Saturday's reset: only the history knows.)
      'history/chkr1': {[Date.parse('2027-01-02T00:00:00+08:00') - 7 * DAY]: {'1A': {score: 1, total: 30, n: 1}}},
      pushTokens: Object.fromEntries(Object.keys(who).map((u) => [u, {d1: {t: `t-${u}`, at: now - 40 * DAY}, ...(u === 'chkr2' ? {d2: {t: 't2', at: now - DAY}} : {})}])),
      pushState: {remind: Object.fromEntries(Object.entries(who).filter(([, w]) => w.remind).map(([u, w]) => [u, w.remind]))},
      pushLog: null,
    });
    const work = await homework(db, now);
    check('push: homework: a test done before the weekly reset counts as done, a topic not finished does not', (await work.done('chkr1', work.live.find((a) => a.id === 'chkT'))) === true && (await work.done('chkr1', work.live.find((a) => a.id === 'chkH'))) === false);
    const opts = {now, dry: true, seen: async () => ({chkr9: now - 2 * 3600e3, chkr1: now - 3 * DAY}), told: new Set(['chkr16'])};
    const r = await remind(db, opts);
    const log = (await owner('GET', 'pushLog')) ?? {};
    const lines = (u) => Object.values(log[u] ?? {}).map((m) => m.body);
    const wrong = Object.entries(who).filter(([u, w]) => (w.line ? lines(u).length !== 1 || !w.line.test(lines(u)[0]) : lines(u).length));
    check('reminder: one line each to those who did not come, the right one; none to the rest', !wrong.length, wrong.map(([u]) => `${u}: ${JSON.stringify(lines(u))}`).join('; '));
    const one = Object.values(log.chkr1 ?? {})[0];
    check('reminder: it leads where the work is, to every device, not after midnight', one?.href === '/topics/CHKR' && one.ttl === 5 * 3600 && Object.values(log.chkr2 ?? {})[0]?.n === 2 && Object.values(log.chkr2 ?? {})[0]?.href === '/daily' && r.reminded === 12, JSON.stringify([one, r]));
    const state = (await owner('GET', 'pushState')) ?? {};
    check('reminder: counted: once more, or from one again for those who came', state.reminded === '2027-01-05' && state.remind?.chkr13?.n === 4 && state.remind?.chkr15?.n === 1 && state.remind?.chkr5?.n === 1 && state.remind?.chkr14?.n === 6, JSON.stringify(state));
    const again = await remind(db, opts);
    const eve = await remind(db, {...opts, now: evening('2026-12-31')});
    check("reminder: once an evening, none on New Year's Eve", !!again.skipped && !!eve.skipped && JSON.stringify((await owner('GET', 'pushLog')) ?? {}) === JSON.stringify(log), JSON.stringify([again, eve]));
    // What is new goes by the usual way, once, and says to whom.
    await owner('PUT', 'announcements/chkr', {text: 'Шалгах мэдээ', at: Date.now(), classes: {CR: true}});
    // Someone else in the teacher's account, who cleared its list and changed the password.
    const real = Date.now();
    const s0 = Math.floor(real / 1000);
    await owner('PATCH', '', {
      'signIns/chkr17': {
        [s0 - 90000]: {at: real - 2 * DAY, d: 'Windows · Chrome', k: 'chkdevice1'},
        [s0 - 900]: {at: real - 60000, d: 'Redmi Note 12 · Chrome', k: 'chkdevice2'},
        [s0 - 300]: {at: real - 30000, d: 'Windows · Chrome', k: 'chkdevice1'},
      },
      'users/chkr17/out': real - 40000,
      'users/chkr17/prefs': {notesCleared: real},
      'pushTokens/chkr17/chkdevice2': {t: 't17b', at: real - DAY},
    });
    await owner('DELETE', 'pushState/last');
    const p1 = await sendPushes(db, {dry: true});
    const boss = Object.values((await owner('GET', 'pushLog/chkr17')) ?? {});
    const [came, pw] = [boss.filter((m) => /шинэ төхөөрөмжөөс нэвтэрсэн: Redmi Note 12 · Chrome, /.test(m.body)), boss.filter((m) => /нууц үг солигдлоо/.test(m.body))];
    check("push: a new device in the teacher's account and a changed password are told once each, though the list was cleared, not to the new device", boss.length === 2 && came.length === 1 && came[0].n === 1 && pw.length === 1 && pw[0].n === 2, JSON.stringify(boss));
    await owner('DELETE', 'pushState/last');
    const p2 = await sendPushes(db, {dry: true});
    const news = async (u) => Object.values((await owner('GET', `pushLog/${u}`)) ?? {}).filter((m) => /Шалгах мэдээ/.test(m.body)).length;
    const [theirs, others] = [await news('chkr1'), await news('chkr5')];
    // On a feast's day the practice counts twice, on the phones' side too.
    await owner('DELETE', 'pushLog/chkr6');
    await remind(db, {...opts, now: evening('2027-01-09')});
    const feast = Object.values((await owner('GET', 'pushLog/chkr6')) ?? {}).map((m) => m.body);
    const twice = [2, 3, 5, 6, 11, 12, 13, 14].map((i) => Number(SEASON.double(i)));
    check("reminder: on a feast's day the practice's points are counted twice", feast.length === 1 && /^Winter Pass: өнөөдрийн дасгалаа хийвэл дараагийн бэлэг нээгдэнэ: «Crystal» frame\.$/.test(feast[0]) && twice.join('') === '01100110' && SEASON.steps.length === 29 && SEASON.steps[28].name === 'Титмийн алт', JSON.stringify([feast, twice, SEASON.steps.length]));
    check('push: the teacher\'s news goes once, to the class', theirs === 1 && others === 0 && p1.to.includes('chkr1') && !p2.to.length, JSON.stringify([theirs, others, p1.to, p2.to]));
  } finally {
    await clear();
    await owner('DELETE', 'announcements/chkr');
    for (const [x, v] of Object.entries(kept)) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

// Someone else in a teacher's account: each sign-in leaves a line no one can take back; the dashboard says so on every
// other device until the teacher answers there, and their phones hear of it (scripts/push.mjs); a changed password puts
// every open page out at once, but not the one that changed it.
async function accountFlow(b, o) {
  const O = await account('chki');
  const [uid, tok, t, a] = [O.localId, O.idToken, o.T.idToken, o.A.idToken];
  const NOW = {'.sv': 'timestamp'};
  const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  // A sign-in as old as that (the emulator takes it unsigned).
  const from = (id, ago) => {
    const s = Math.floor(Date.now() / 1000);
    return `${b64({alg: 'none', typ: 'JWT'})}.${b64({iss: 'https://securetoken.google.com/rgtbn-bb94f', aud: 'rgtbn-bb94f', auth_time: s - ago, iat: s, exp: s + 3600, sub: id, user_id: id, firebase: {identities: {}, sign_in_provider: 'password'}})}.`;
  };
  const timeOf = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).auth_time;
  const setPassword = (password) =>
    fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/rgtbn-bb94f/accounts:update', {method: 'POST', headers: {'content-type': 'application/json', Authorization: 'Bearer owner'}, body: JSON.stringify({localId: uid, password})});
  const pages = [];
  const page = async (...x) => {
    const p = await login(b, ...x);
    pages.push(p);
    return p;
  };
  try {
    await owner('PUT', `users/${uid}`, {username: 'chki', name: 'Шалгах Багш Хоёр'});
    await owner('DELETE', `signIns/${uid}`);
    const line = {at: NOW, d: 'Windows · Chrome', k: 'chkdevice1'};
    const mine = `signIns/${uid}/${timeOf(tok)}`;
    const none = await as(tok, 'PUT', mine, line);
    await owner('PUT', `admins/${uid}`, true);
    const said = [none, await as(tok, 'PUT', `signIns/${uid}/${timeOf(tok) - 60}`, line), await as(t, 'PUT', mine, line), await as(tok, 'PUT', mine, {...line, at: 5}), await as(tok, 'PUT', mine, line)];
    check('rules: sign-ins: a teacher leaves their own, of this sign-in only', said.join() === '401,401,401,401,200', said.join());
    const back = [await as(tok, 'PUT', mine, {...line, d: 'Өөр'}), await as(tok, 'DELETE', mine), await as(tok, 'DELETE', `signIns/${uid}`), await as(tok, 'GET', `signIns/${uid}`), await as(t, 'GET', `signIns/${uid}`), await as(a, 'GET', `signIns/${uid}`), await as(tok, 'GET', 'signIns')];
    check('rules: sign-ins: no one changes or takes one back, and only the account itself reads them', back.join() === '401,401,401,200,401,401,401', back.join());
    // (A student's: a teacher may write any record.)
    const A = o.A.localId;
    const now = Date.now();
    const note1 = (token, v) => as(token, 'PUT', `users/${A}/out`, v);
    const out = [await note1(from(A, 900), now), await note1(from(A, 5), now + 60000), await note1(from(A, 5), now - 900000), await note1(o.C.idToken, now), await note1(from(A, 5), now - 5000), await as(from(A, 5), 'DELETE', `users/${A}/out`)];
    await owner('DELETE', `users/${A}/out`);
    check('rules: a changed password is noted only by the account, just after the password was given', out.join() === '401,401,401,401,200,401', out.join());
    await owner('DELETE', `signIns/${uid}`);

    // The teacher at the computer; someone else signs in on a phone.
    const pc = await page('chki', {viewport: {width: 1280, height: 900}}, 'light');
    await pc.goto(`${B}/admin`);
    await pc.getByRole('heading', {level: 1, name: 'Багшийн самбар'}).waitFor({timeout: 15000});
    const lines = async () => Object.values((await owner('GET', `signIns/${uid}`)) ?? {});
    for (let i = 0; i < 40 && !(await lines()).length; i++) await sleep(250);
    const alone = await pc.locator('[data-new-device]').count();
    const phone = await page('chki', devices['Pixel 7'], 'dark');
    const note = pc.locator('[data-new-device]');
    const told = await note.waitFor({timeout: 10000}).then(() => note.innerText(), () => '');
    check('flow: account: a sign-in on another device shows on the dashboard, with the device and the time; one\'s own does not', alone === 0 && /шинэ төхөөрөмжөөс нэвтэрсэн/.test(told) && /· Chrome, \d\d\.\d\d \(..\) \d\d:\d\d/.test(told), `${alone} ${told}`);
    // Whoever is in it answers on their own device only.
    await phone.goto(`${B}/admin`);
    await phone.locator('[data-new-device]').getByRole('button', {name: 'Би мөн'}).click();
    await phone.locator('[data-new-device]').waitFor({state: 'detached', timeout: 5000});
    await pc.reload();
    const still = await note.waitFor({timeout: 10000}).then(() => true, () => false);
    check("flow: account: answered on the other device, it still shows on the teacher's", still);
    // «Би биш»: a new password. What it asks for of a teacher's.
    await note.getByRole('button', {name: 'Би биш'}).click();
    const sheet = pc.getByRole('dialog');
    const boxes = sheet.locator('input');
    const fill = async (...v) => {
      for (const [i, x] of v.entries()) await boxes.nth(i).fill(x);
      // (Pressed as a finger would: «Солих» says what is missing.)
      await sheet.getByRole('button', {name: 'Солих', exact: true}).evaluate((x) => x.click());
    };
    const asks = async () => (await sheet.getByRole('status').innerText().catch(() => '')) || (await sheet.innerText());
    const says = [];
    await fill(PASS, 'abc12345', 'abc12345');
    says.push(await asks());
    await fill(PASS, 'abcdefghijk', 'abcdefghijk');
    says.push(await asks());
    await fill(PASS, 'chki-2026-aa', 'chki-2026-aa');
    says.push(await asks());
    check('flow: account: a teacher\'s password is 10 long, with letters and digits, without the login name; the browser doesn\'t fill the old one in', /10 тэмдэгт/.test(says[0]) && /үсэг, тоотой/.test(says[1]) && /Нэвтрэх нэрээ/.test(says[2]) && (await boxes.first().getAttribute('autocomplete')) === 'one-time-code', says.join(' | '));
    // (Another tab of the same browser shares the sign-in: it stays.)
    const tab = await pc.context().newPage();
    await tab.goto(`${B}/admin?tab=settings`);
    await tab.locator('[data-sign-ins] li').first().waitFor({timeout: 15000});
    const at = Date.now();
    await fill(PASS, 'nuuts-2026-x', 'nuuts-2026-x');
    await sheet.getByText('Нууц үг солигдлоо').waitFor({timeout: 10000});
    const gone = await phone
      .waitForFunction(() => !localStorage.getItem('batnab.session'), null, {timeout: 15000})
      .then(() => Date.now() - at, () => -1);
    const locked = await phone.getByText(/нэвтэрнэ үү|Нэвтрэх/).first().waitFor({timeout: 5000}).then(() => true, () => false);
    check('flow: account: the password changed, the other device\'s open page is out in seconds', gone > 0 && gone < 12000 && locked, `${gone}ms`);
    await sheet.getByRole('button', {name: 'Болсон'}).click();
    await sleep(4000);
    await pc.reload();
    await pc.getByRole('heading', {level: 1, name: 'Багшийн самбар'}).waitFor({timeout: 15000});
    const quiet = (await note.count()) === 0 && (await tab.evaluate(() => JSON.parse(localStorage.getItem('batnab.session') ?? '{}').admin === true)) && (await tab.locator('[data-sign-ins] li').count()) > 0;
    await pc.goto(`${B}/admin?tab=settings`);
    const box = pc.locator('[data-sign-ins]');
    await box.locator('li').first().waitFor({timeout: 10000});
    const list = await box.locator('li').allInnerTexts();
    check('flow: account: the browser that changed it stays in (every tab), the note is gone, and the settings list the sign-ins', quiet && list.length === 3 && /энэ төхөөрөмж/.test(list[0]) && list.slice(1).every((x) => /гарсан/.test(x)), JSON.stringify(list));
    const errs = pages.flatMap((p) => p.errs);
    check('flow: account: no script errors', !errs.length, errs.join(' | '));
  } finally {
    for (const p of pages) await p.context().close();
    await setPassword(PASS);
    for (const p of [`admins/${uid}`, `users/${uid}`, `signIns/${uid}`, `fresh/${uid}`]) await owner('DELETE', p);
  }
}

// A student forgot their password: the teacher gives a new one from the student's page. No page reads it back or sets a
// teacher's; the run is started with the teacher's key, sets it (scripts/passwords.mjs) and prints counts only; the page
// says so, the student's open page is out, the old one is refused and the new one signs in, with their work kept.
async function passwordFlow(b, o) {
  const W = await account('chkw');
  const [uid, tok, t, T] = [W.localId, W.idToken, o.T.idToken, o.T.localId];
  const NOW = {'.sv': 'timestamp'};
  const env = {...process.env, FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099'};
  const run = () => execSync('node scripts/passwords.mjs', {cwd: ROOT, env, encoding: 'utf8'});
  const signIn = async (email, password) => (await (await fetch(`${AUTH}:signInWithPassword?key=x`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({email, password, returnSecureToken: true})})).json()).localId ?? '';
  const mail = (name) => `${name}@batnab.web.app`;
  const at = `passwordResets/${uid}`;
  const kept = await owner('GET', 'agentDispatch');
  const boss = (await owner('GET', `users/${T}/username`)) ?? '';
  const pages = [];
  try {
    await owner('PUT', `users/${uid}`, {username: 'chkw', name: 'Шалгах Мартсан', nickname: 'Мартдаг'});
    await owner('PUT', `stats/${uid}`, {streak: 4});
    const one = {p: 'shine-7', s: {at: NOW, by: T}};
    const no = [
      await as(tok, 'PUT', at, {...one, s: {at: NOW, by: uid}}),
      await as(t, 'PUT', `passwordResets/${T}`, one),
      await as(t, 'PUT', 'passwordResets/chkNobodyAtAll', one),
      await as(t, 'PUT', at, {...one, p: 'abc12'}),
      await as(t, 'PUT', at, {...one, s: {at: 5, by: T}}),
      await as(t, 'PUT', at, {...one, s: {at: NOW, by: uid}}),
      await as(t, 'PUT', at, {...one, s: {at: NOW, by: T, done: NOW}}),
      await as(t, 'PUT', at, {...one, x: 1}),
    ];
    const yes = [await as(t, 'PUT', at, one), await as(t, 'GET', `${at}/s`), await as(t, 'DELETE', at)];
    check('rules: a new password: only a teacher gives one, to a student, in their own name', no.every((x) => x === 401) && yes.every((x) => x === 200), `${no.join()} ${yes.join()}`);
    await as(t, 'PUT', at, one);
    const read = [await as(t, 'GET', `${at}/p`), await as(t, 'GET', at), await as(t, 'GET', 'passwordResets'), await as(tok, 'GET', at), await as(tok, 'GET', `${at}/s`)];
    check('rules: a new password: no page reads it back', read.every((x) => x === 401), read.join());
    await owner('DELETE', at);

    // The student is on their phone; the teacher at the computer.
    const phone = await login(b, 'chkw', devices['Pixel 7'], 'dark');
    const pc = await login(b, boss, {viewport: {width: 1280, height: 900}}, 'light');
    pages.push(phone, pc);
    const started = [];
    await pc.context().route('https://api.github.com/**', (r) => {
      if (r.request().method() === 'POST') started.push(r.request().url());
      return r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: ''});
    });
    await owner('PUT', 'agentDispatch', {token: `github_pat_${'x'.repeat(30)}`, at: Date.now()});
    await pc.goto(`${B}/admin/student/${uid}`);
    await pc.getByRole('button', {name: 'Нууц үг солих'}).click();
    const sheet = pc.getByRole('dialog');
    const box = sheet.getByLabel('Шинэ нууц үг');
    const offered = await box.inputValue();
    // (It covers the page to its edges, whatever column it was opened from.)
    const whole = await pc.waitForFunction(() => { const r = document.querySelector('[role=dialog]').getBoundingClientRect(); return r.top === 0 && r.left === 0 && r.bottom === innerHeight && r.right === document.documentElement.clientWidth; }, null, {timeout: 3000}).then(() => true, () => false);
    await sheet.getByRole('button', {name: 'Өөр нууц үг'}).click();
    const other = await box.inputValue();
    await box.fill('abc');
    await sheet.getByRole('button', {name: 'Солих', exact: true}).click();
    const short = await sheet.getByRole('status').innerText();
    const none = await owner('GET', at);
    check('flow: a new password: one is offered, another at a tap; a short one is not taken, and it says why', whole && offered.length >= 6 && other.length >= 6 && offered !== other && /6 тэмдэгтээс/.test(short) && none === null, `${whole} ${offered.length} ${other.length} ${short}`);
    await box.fill(' shine nuuts 7 ');
    await sheet.getByRole('button', {name: 'Солих', exact: true}).click();
    await sheet.locator('[data-password="waiting"]').waitFor({timeout: 10000});
    const shown = await sheet.innerText();
    const left = await owner('GET', at);
    check('flow: a new password: it waits with the login name beside it, and its own run is started', /chkw/.test(shown) && /shine nuuts 7/.test(shown) && left?.p === 'shine nuuts 7' && left?.s?.by === T && started.filter((u) => u.endsWith('/batnab-password.yml/dispatches')).length === 1, `${JSON.stringify(left)} ${started.join()}`);
    const was = Date.now();
    const said = run();
    await sheet.locator('[data-password="done"]').waitFor({timeout: 10000});
    const out = await phone.waitForFunction(() => !localStorage.getItem('batnab.session'), null, {timeout: 15000}).then(() => Date.now() - was, () => -1);
    const after = await owner('GET', at);
    const tries = [await signIn(mail('chkw'), PASS), await signIn(mail('chkw'), 'shine nuuts 7')];
    const work = await owner('GET', `stats/${uid}/streak`);
    check('flow: a new password: set, the page says so, the student\'s open page is out, only the new one signs in, their work kept', out > 0 && !after?.p && after?.s?.done > 0 && tries[0] === '' && tries[1] === uid && work === 4, `${out}ms ${JSON.stringify(after)} ${tries.join()}`);
    check('flow: a new password: the run says only how many', /^passwords: \{"set":1,"not":0,"failed":\[\]\}\s*$/.test(said), said);
    await sheet.getByRole('button', {name: 'Болсон'}).click();
    const line = await pc.locator('[data-password-was]').innerText();
    // Signed in with it on the phone: in, and it stays in.
    await phone.goto(`${B}/login`);
    await phone.fill('input[autocomplete=username]', 'chkw');
    await phone.fill('input[type=password]', 'shine nuuts 7');
    await phone.click('form button:has-text("Нэвтрэх")');
    const back = await phone.waitForURL((x) => !x.pathname.startsWith('/login'), {timeout: 15000}).then(() => sleep(5000)).then(() => phone.evaluate(() => !!localStorage.getItem('batnab.session')), () => false);
    check('flow: a new password: signed in with it, and it stays so; the student\'s page says when it was changed', back && /Нууц үгийг сольсон: \d{4}/.test(line), `${back} ${line}`);

    // What the run doesn't do, whoever put it there: a teacher's, one asked for by someone who isn't a teacher, one from
    // the day before yesterday, one for a student who is gone (it makes no record of them).
    await owner('PUT', 'passwordResets', {
      [T]: {p: 'abuu-owner-1', s: {at: Date.now(), by: T}},
      [uid]: {p: 'ulaan-7', s: {at: Date.now(), by: o.C.localId}},
      [o.A.localId]: {p: 'hotsorson-7', s: {at: Date.now() - 2 * DAY, by: T}},
      chkGoneStudent: {p: 'baihgui-7', s: {at: Date.now(), by: T}},
    });
    const none4 = run();
    const s = (await owner('GET', 'passwordResets')) ?? {};
    const same = [await signIn(mail(boss), PASS), await signIn(mail('chkw'), 'shine nuuts 7'), await signIn(mail('chk1'), PASS)];
    check('runner: a new password: never a teacher\'s, nor for someone who isn\'t one, nor a day late, nor a student who is gone', /"set":0,"not":4/.test(none4) && same.every(Boolean) && [T, uid, o.A.localId, 'chkGoneStudent'].map((u) => s[u]?.s?.error).join() === 'no,no,late,gone' && Object.values(s).every((x) => !x.p) && (await owner('GET', 'users/chkGoneStudent')) === null, `${none4} ${same.map(Boolean).join()} ${JSON.stringify(s)}`);
    const errs = pages.flatMap((p) => p.errs);
    check('flow: a new password: no script errors', !errs.length, errs.join(' | '));
  } finally {
    for (const p of pages) await p.context().close();
    await owner('PUT', 'agentDispatch', kept);
    for (const p of ['passwordResets', `users/${uid}`, `stats/${uid}`, `fresh/${uid}`]) await owner('DELETE', p);
    await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/rgtbn-bb94f/accounts:update`, {method: 'POST', headers: {'content-type': 'application/json', Authorization: 'Bearer owner'}, body: JSON.stringify({localId: uid, password: PASS})});
  }
}

// KaTeX (components/katexLoad) is downloaded only for a text with $math$: not on pages without any; a problem reads as
// plain text and placeholders while it is on its way, and as its source if it never comes (no reload, answers kept), and
// is typeset once it can be; a math game doesn't start, and takes no daily try or second tap, before it is here.
async function mathFlow(b, o) {
  const C = o.C.localId;
  const KATEX = '**/*katexFull*';
  const day = Math.floor((Date.now() + 8 * 3600_000) / DAY);
  const pages = [];
  const tries = await owner('GET', `gameTries/${C}`);
  const stats = await owner('GET', `stats/${C}`);
  const page = async (user) => {
    const p = await login(b, user, {...devices['Pixel 7'], serviceWorkers: 'block'}, 'dark');
    pages.push(p);
    return p;
  };
  // Holds KaTeX back until `release` (or refuses it).
  const block = async (p, how) => {
    const held = [];
    await p.route(KATEX, (r) => (how === 'abort' ? r.abort() : held.push(r)));
    return {
      held,
      release: async () => {
        await p.unroute(KATEX);
        for (const r of held.splice(0)) await r.continue().catch(() => {});
      },
    };
  };
  const formulas = (p) => p.locator('main .katex').count();
  const main = (p) => textOf(p.locator('main'));
  const SOURCE = /\$|\\(d?frac|cdot|log|sqrt)/;
  try {
    const c = await page('chk2');
    const asked = [];
    c.on('request', (r) => /katex/i.test(r.url()) && asked.push(r.url().replace(B, '')));
    for (const url of ['/games', '/mistakes', '/profile', '/results']) {
      await c.goto(B + url);
      await c.locator('main h1').first().waitFor();
      await sleep(2000);
    }
    check('flow: math: pages without formulas don\'t download KaTeX', !asked.length, asked.join(' '));

    const a = await page('chk1');
    let k = await block(a, 'hold');
    await a.goto(`${B}/topics/CHK`);
    const holder = a.locator('main [aria-label="Томьёо ачаалж байна"]');
    await holder.first().waitFor({timeout: 8000});
    const waiting = await main(a);
    const n = await holder.count();
    const none = await formulas(a);
    await k.release();
    await a.locator('main .katex').first().waitFor({timeout: 8000}).catch(() => {});
    const fonts = await until(() => a.evaluate(() => [...document.fonts].filter((f) => /^KaTeX/.test(f.family) && f.status === 'loaded').length), (v) => v > 0, 5000);
    check('flow: math: KaTeX on its way: plain text and placeholders, no source; then the formulas, in KaTeX\'s fonts', /Нэгдүгээр|Хоёрдугаар/.test(waiting) && !SOURCE.test(waiting) && n > 0 && none === 0 && (await formulas(a)) > 0 && (await holder.count()) === 0 && fonts > 0, JSON.stringify({n, none, fonts, waiting: waiting.slice(0, 200)}));

    k = await block(a, 'abort');
    await a.goto(`${B}/test/1A`);
    await a.locator('#q29').waitFor({state: 'attached', timeout: 20000});
    await a.evaluate(() => (window.__same = true));
    await sleep(1500);
    const source = await main(a);
    await a.locator('#q0 button', {has: a.locator('span', {hasText: /^А$/})}).first().click();
    const stored = () => a.evaluate((x) => JSON.parse(localStorage.getItem(x) ?? 'null'), `batnab.attempt.${o.A.localId}.1A`);
    const kept = (await until(stored, (x) => x?.answers.some((v) => v !== null), 3000))?.answers.filter((v) => v !== null).length;
    await sleep(1500);
    const same = await a.evaluate(() => window.__same === true);
    check('flow: math: KaTeX fails on a test: the formulas\' source is readable, no reload, the answer kept', SOURCE.test(source) && (await formulas(a)) === 0 && kept === 1 && same, JSON.stringify({kept, same, source: source.slice(0, 200)}));
    await k.release();
    await a.evaluate(() => window.dispatchEvent(new Event('online')));
    await a.locator('main .katex').first().waitFor({timeout: 8000}).catch(() => {});
    check('flow: math: back online: the same page draws the formulas, the answer still there', (await formulas(a)) > 0 && (await a.evaluate(() => window.__same === true)) && (await stored()).answers.filter((v) => v !== null).length === 1, String(await formulas(a)));

    // The day's challenge made a math game (whatever today's is).
    const g = await page('chk2');
    const sent = [];
    await watchSocket(g, sent);
    await g.route('**/src/lib/games.ts*', async (r) => {
      const res = await r.fetch();
      await r.fulfill({response: res, body: (await res.text()).replace(/gameOf\(day < WITH_ANGLES[^;]*;/, 'gameOf("tf");')});
    });
    const writes = () => sent.filter((x) => x.a !== 'q' && /gameTries/.test(`${x.p} ${x.keys}`)).length;
    const go = g.locator('main button', {hasText: /^\s*Эхлэх$/});
    await owner('DELETE', `gameTries/${C}`);
    k = await block(g, 'abort');
    await g.goto(`${B}/games/daily`);
    await go.click({timeout: 15000});
    const said = await until(() => main(g), (v) => /Эхлүүлж чадсангүй/.test(v), 8000);
    await sleep(1000);
    check('flow: math: KaTeX fails: a math game says it can\'t start, no daily try taken', /Эхлүүлж чадсангүй/.test(said) && writes() === 0 && (await owner('GET', `gameTries/${C}/${day}`)) === null, JSON.stringify({writes: writes(), said: said.slice(0, 200)}));
    await k.release();

    k = await block(g, 'hold');
    await g.goto(`${B}/games/daily`);
    await go.click({timeout: 15000});
    await sleep(500);
    const again = await go.count();
    await g.locator('header a[href="/"]').first().click();
    await sleep(500);
    await k.release();
    await sleep(2500);
    check('flow: math: left while KaTeX was on its way: no daily try taken', again === 0 && writes() === 0 && (await owner('GET', `gameTries/${C}/${day}`)) === null, JSON.stringify({again, writes: writes()}));

    k = await block(g, 'hold');
    await g.goto(`${B}/games/daily`);
    await go.dblclick({timeout: 15000});
    await sleep(500);
    const before = writes();
    await k.release();
    await until(() => owner('GET', `gameTries/${C}/${day}`), (v) => !!v, 8000);
    await sleep(1500);
    check('flow: math: a double tap while waiting starts once, one daily try, after KaTeX is here', before === 0 && writes() === 1, JSON.stringify({before, writes: writes()}));
    const errs = pages.flatMap((p) => p.errs).filter((e) => !/dynamically imported module|katex/i.test(e));
    check('flow: math: no page errors', !errs.length, errs.join(' | '));
  } finally {
    for (const p of pages) await p.context().close().catch(() => {});
    for (const [x, v] of [[`gameTries/${C}`, tries], [`stats/${C}`, stats]]) await (v === null ? owner('DELETE', x) : owner('PUT', x, v));
  }
}

async function main() {
  const t0 = Date.now();
  const run = (name, cmd) => {
    try {
      execSync(cmd, {cwd: ROOT, stdio: 'pipe'});
      check(name, true);
    } catch (e) {
      check(name, false, `${e.stdout ?? ''}${e.stderr ?? ''}`);
    }
  };
  if (PART !== 2) run('typecheck (npm run lint)', 'npm run lint');
  run('build (npm run build)', 'npm run build');
  const fb = (() => {
    try {
      execSync('firebase --version', {stdio: 'ignore'});
      return ['firebase', []];
    } catch {
      return ['npx', ['-y', 'firebase-tools@14']];
    }
  })();
  await serve('emulators', `${DB}/.json?${NS}`, fb[0], [...fb[1], 'emulators:start', '--project', 'rgtbn-bb94f', '--only', 'auth,database']);
  // (The database answers before sign-in does.)
  for (let i = 0; i < 60 && !(await up('http://127.0.0.1:9099/')); i++) await sleep(1000);
  await serve('site', B, 'npx', ['vite', '--port', '3458', '--strictPort'], {VITE_FIREBASE_EMULATORS: 'true'});
  const o = await seed();
  const b = await chromium.launch();
  try {
    const looks = PART === 2 ? [] : BIG ? ['dark', 'light'] : [null];
    for (const look of looks) {
      const s = await login(b, 'chk1', devices['Pixel 7'], look ?? 'dark');
      for (const u of STUDENT(o)) await sweep(s, u, `student ${look ?? 'dark'} ${u}`, {text200: BIG, taps: BIG && look === 'dark'});
      await s.context().close();
      const t = await login(b, 'chkt', {viewport: {width: 1280, height: 900}}, look ?? 'light');
      for (const u of TEACHER(o)) await sweep(t, u, `teacher ${look ?? 'light'} ${u}`, {text200: BIG});
      await t.context().close();
    }
    if (BIG) {
      const steps = [
        [1, () => rules(o)],
        [1, () => usage()],
        [1, () => insights()],
        [1, () => agentClaim()],
        [1, () => reminders()],
        [1, () => flows(b, o)],
        [1, () => cardsFlow(b, o)],
        [1, () => commonWhyFlow(b, o)],
        [1, () => resultsFlow(b, o)],
        [1, () => gamesFlow(b, o)],
        [1, () => playFlow(b, o)],
        [1, () => englishFlow(b, o)],
        [1, () => narrowFlow(b, o)],
        [1, () => profileFlow(b, o)],
        [2, () => profileEditFlow(b, o)],
        [2, () => profileMoreFlow(b, o)],
        [1, () => ownColorsFlow(b, o)],
        [2, () => accountFlow(b, o)],
        [2, () => passwordFlow(b, o)],
        [1, () => bankFlow(b, o)],
        [2, () => questionsFlow(b, o)],
        [2, () => promoFlow(b, o)],
        [2, () => secretFlow(b, o)],
        [2, () => shelfFlow(b, o)],
        [2, () => booksFlow(b, o)],
        [2, () => introFlow(b, o)],
        [2, () => tasksFlow(b, o)],
        [2, () => leadFlow(b, o)],
        [2, () => ayanFlow(b, o)],
        [2, () => pushFlow(b, o)],
        [1, () => dailyFlow(b, o)],
        [2, () => openingFlow(b, o)],
        [2, () => sledFlow(b, o)],
        [2, () => parentsFlow(b, o)],
        [2, () => teacherPhoneFlow(b, o)],
        [2, () => keptFlow(b, o)],
        [2, () => studentsFlow(b, o)],
        [2, () => learnFlow(b, o)],
        [2, () => liveFlow(b, o)],
        [2, () => gameFlow(b, o)],
        [2, () => keysFlow(b)],
        [2, () => mathFlow(b, o)],
        [2, () => testFlow(b, o)],
      ];
      for (const [half, step] of steps) if (!PART || PART === half) await step();
    }
  } finally {
    await b.close();
    stop();
  }
  console.log(`\n${BIG ? 'big' : 'small'} check${PART ? `, part ${PART}` : ''}, ${Math.round((Date.now() - t0) / 1000)}s: ${fails ? `${fails} FAILED\n- ${failed.join('\n- ')}` : 'all ok'}`);
  process.exit(fails ? 1 : 0);
}

if (require.main === module)
  main().catch((e) => {
    console.error(e);
    stop();
    process.exit(1);
  });
// (For a closer look at one page: the servers, the made-up data and signing in.)
module.exports = {flows, dailyFlow, leadFlow, smallTaps, serve, stop, seed, seedResults, clearResults, seedGames, clearGames, seedProfile, clearProfile, seedBank, clearBank, BANKS, holdBack, login, sweep, testFlow, resultsFlow, gamesFlow, playFlow, sledFlow, englishFlow, parentsFlow, teacherPhoneFlow, narrowFlow, profileFlow, profileEditFlow, profileMoreFlow, ownColorsFlow, accountFlow, passwordFlow, bankFlow, questionsFlow, promoFlow, secretFlow, shelfFlow, booksFlow, introFlow, tasksFlow, ayanFlow, pushFlow, openingFlow, learnFlow, liveFlow, reminders, rules, keptFlow, studentsFlow, gameFlow, cardsFlow, commonWhyFlow, STUDENT, TEACHER, sleep, B, DB, NS, up, mathFlow};
