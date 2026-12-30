// The English words' learning, without the database (lib/english keeps them): a pasted list read into words, a typed
// answer checked, how well a word is known (spaced repetition, for years of use), the progress over time and a quiz's
// questions picked at random.

export interface Word {
  id: string;
  en: string;
  /** The Mongolian meaning. */
  mn: string;
  /** An example sentence (English). */
  ex?: string;
  at: number;
}
/** A word in a quiz: which note (set) it is from, for where how well it's known is kept. */
export interface PoolWord extends Word {
  set: string;
}
/**
 * How well a word is known (spaced repetition, FSRS as Anki does it): the days until it's asked again (`i`, 0 while
 * being learned again after a miss; it is also the word's stability, see `after`), how easily it comes (`e`, 130–300:
 * the FSRS difficulty 10…1 on the scale the older ease used, so records from before read the same way), the day it's
 * due (`today()`), times right and wrong, the day it was first asked (`f`).
 */
export interface Seen {
  i: number;
  e: number;
  d: number;
  r: number;
  w: number;
  f: number;
}
export const MAX_EN = 100;
export const MAX_MN = 200;
export const MAX_EX = 300;
export const MAX_TITLE = 80;
export const MAX_WORDS = 500;
/** Answers a day to aim for, and new words a day, as the learner may choose (the first is the default). */
export const GOALS = [20, 10, 30, 50];
export const FRESH = [10, 5, 15, 20, 30];

/** How well a word is known, packed small for the database: "i,e,d,r,w,f" (a big word bank comes down fast). */
export const packSeen = (s: Seen) => `${s.i},${s.e},${s.d},${s.r},${s.w},${s.f}`;
/** Unpacked (an object as it was once kept is read too); null when it isn't one. */
export function unpackSeen(v: unknown): Seen | null {
  if (typeof v === 'string') {
    const p = v.split(',').map(Number);
    if (p.length !== 6 || p.some((x) => !Number.isFinite(x))) return null;
    return {i: p[0], e: p[1], d: p[2], r: p[3], w: p[4], f: p[5]};
  }
  const o = v as Record<string, unknown> | null;
  if (o && typeof o === 'object' && typeof o.i === 'number' && typeof o.d === 'number') {
    const n = (x: unknown, or: number) => (typeof x === 'number' ? x : or);
    return {i: o.i, e: n(o.e, EASE), d: o.d, r: n(o.r, 0), w: n(o.w, 0), f: n(o.f, o.d)};
  }
  return null;
}

/** How an answer went: missed; known with effort (or only recognised); known; known at once. */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

/** From this many days apart a word counts as learned, and from this many as mastered. */
export const MATURE = 21;
export const MASTER = 180;
/** No word waits longer than ten years. */
export const MAX_INTERVAL = 3650;
export const EASE = 250;
const MIN_EASE = 130;
const MAX_EASE = 300;
const clampEase = (e: number) => Math.min(MAX_EASE, Math.max(MIN_EASE, Math.round(e)));

/** Today as a day number, by the device's clock and time zone. */
export const today = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);
/** A day number as a date ("2026-12-01"). */
export const dateOf = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10);

/*
 * FSRS-6 with its default weights (open-spaced-repetition/ts-fsrs, MIT). A word's memory is its stability S (the days
 * until the chance to recall it falls to 90%) and its difficulty D (1–10). Words come back when that chance falls to
 * 90%, so the wait equals S: the saved wait `i` is the stability, and `e` holds D. Nothing else needs saving.
 */
const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
const DECAY = -W[20];
const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
const RATING: Record<Grade, number> = {again: 1, hard: 2, good: 3, easy: 4};
/** The chance to recall a word `t` days after it was last gone over, at stability `s`. */
export const recall = (t: number, s: number) => Math.pow(1 + (FACTOR * t) / s, DECAY);
const clampD = (d: number) => Math.min(10, Math.max(1, d));
const firstD = (g: number) => W[4] - Math.exp((g - 1) * W[5]) + 1;
const nextD = (d: number, g: number) => clampD(W[7] * firstD(4) + (1 - W[7]) * (d - (W[6] * (g - 3) * (10 - d)) / 9));
/** Stability after a word is recalled with chance `r` (a word recalled late, when harder, grows more). */
const grow = (d: number, s: number, r: number, g: number) =>
  s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
const dOf = (e: number) => 1 + ((MAX_EASE - clampEase(e)) * 9) / (MAX_EASE - MIN_EASE);
const eOf = (d: number) => clampEase(MAX_EASE - ((clampD(d) - 1) * (MAX_EASE - MIN_EASE)) / 9);

/**
 * How well a word is known after an answer on `day`. Missed: learned again from the start (asked again today), and
 * it comes harder from then on. Known before it's due: only counted. New and known: asked again tomorrow (once
 * more before it's left longer), at once known: after FSRS's first stability. Known when due: the stability grows
 * by FSRS from how long it really waited (a word known after days away grows more), less when it took effort, more
 * when it came at once; a little spread so words learned together don't all come back on one day.
 */
export function after(s: Seen | undefined, grade: Grade, day: number, rng: () => number = Math.random): Seen {
  const f = s?.f ?? day;
  const r = (s?.r ?? 0) + (grade === 'again' ? 0 : 1);
  const w = (s?.w ?? 0) + (grade === 'again' ? 1 : 0);
  const g = RATING[grade];
  const d = s ? nextD(dOf(s.e), g) : clampD(firstD(g));
  if (grade === 'again') return {i: 0, e: eOf(d), d: day, r, w, f};
  if (s && s.d > day) return {...s, r, w, f};
  let i: number;
  if (!s) i = grade === 'easy' ? Math.round(W[3]) : 1;
  else if (s.i === 0) i = Math.round(W[g - 1]);
  else {
    const waited = Math.max(s.i, day - (s.d - s.i));
    i = Math.round(grow(dOf(s.e), s.i, recall(waited, s.i), g));
  }
  if (i >= 3) i = Math.round(i * (0.95 + rng() * 0.1));
  // Known on time never comes back sooner than last time.
  if (s && s.i > 0) i = Math.max(i, s.i + 1);
  i = Math.min(MAX_INTERVAL, Math.max(1, i));
  return {i, e: eOf(d), d: day + i, r, w, f};
}

export type Level = 'new' | 'learning' | 'learned' | 'mastered';
export const levelOf = (s: Seen | undefined): Level => (!s ? 'new' : s.i >= MASTER ? 'mastered' : s.i >= MATURE ? 'learned' : 'learning');
/** Seen before and due again by `day` (a missed one is due at once). */
export const isDue = (s: Seen | undefined, day: number) => !!s && s.d <= day;

/**
 * A quiz answer as a grade: a word recalled (typed, written down as heard, the English picked, a gap filled, its example
 * put in order) is known; one only recognised (its meaning picked, or heard) is known while it's young, but a word a
 * week or more apart has to be recalled to move on far. One letter off when typed: known with effort.
 */
export function gradeOf(kind: Kind, verdict: 'right' | 'near' | 'wrong', s: Seen | undefined): Grade {
  if (verdict === 'wrong') return 'again';
  if (verdict === 'near') return 'hard';
  const recognised = kind === 'en-mn' || kind === 'listen';
  return recognised && (s?.i ?? 0) >= 7 ? 'hard' : 'good';
}

/**
 * A day's answers (`n`, `ok` right), the words that reached «сурсан» that day (`m`: the season's board, lib/englishBoard)
 * and, at its end, how many words were started (`s`) and learned (`k`).
 */
export interface DayLog {
  n: number;
  ok: number;
  m?: number;
  s?: number;
  k?: number;
}

/** Days running, up to today, with an answer (yesterday's still counts while today has none yet). */
export function streak(days: Record<number, DayLog>, day: number) {
  let d = days[day]?.n ? day : day - 1;
  let n = 0;
  while (days[d]?.n) {
    n++;
    d--;
  }
  return n;
}
/** The longest run of days with an answer, ever. */
export function bestStreak(days: Record<number, DayLog>) {
  const ds = Object.keys(days)
    .map(Number)
    .filter((d) => days[d].n > 0)
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  ds.forEach((d, k) => {
    run = k && ds[k - 1] === d - 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** Words to learn by, with roughly the level (CEFR) that many known words go with. */
export const MILESTONES: {n: number; level?: string}[] = [{n: 50}, {n: 100}, {n: 250}, {n: 500, level: 'A1'}, {n: 1000, level: 'A2'}, {n: 2000, level: 'B1'}, {n: 4000, level: 'B2'}, {n: 8000, level: 'C1'}];

/** Words missed often: at least twice, a third of the time or more (the most missed first). */
export const hardWords = <T extends {set: string; id: string}>(pool: T[], seen: (w: T) => Seen | undefined) =>
  pool
    .filter((w) => {
      const s = seen(w);
      return !!s && s.w >= 2 && s.w * 3 >= s.r + s.w;
    })
    .sort((a, b) => seen(b)!.w - seen(a)!.w);

/**
 * Today's work: the words due (the longest overdue first, up to `cap`), then new ones (as they were added, from
 * `freshPool`: notes put away give none) up to `fresh`.
 */
export function pickToday(pool: PoolWord[], seen: (w: PoolWord) => Seen | undefined, day: number, fresh: number, cap = 50, rng: () => number = Math.random, freshPool = pool) {
  const due = pool
    .filter((w) => isDue(seen(w), day))
    .map((w) => ({w, k: seen(w)!.d + rng() * 0.5}))
    .sort((a, b) => a.k - b.k)
    .slice(0, cap)
    .map((x) => x.w);
  const unseen = freshPool.filter((w) => !seen(w)).slice(0, Math.max(0, fresh));
  return [...due, ...unseen];
}

/** How many words come due on each of the next `n` days (today's including any overdue). */
export function forecast(all: Seen[], day: number, n = 7) {
  const out = Array.from({length: n}, () => 0);
  for (const s of all) {
    const k = Math.max(0, s.d - day);
    if (k < n) out[k]++;
  }
  return out;
}

/**
 * Growth over time for a chart: the words started and learned at the end of each day, week or month (by how long
 * it's been), carried over days without a record. Points: [first day of the stretch, started, learned].
 */
export function growth(days: Record<number, DayLog>, day: number): {unit: 'day' | 'week' | 'month'; points: [number, number, number][]} {
  const ds = Object.keys(days)
    .map(Number)
    .filter((d) => days[d].s !== undefined || days[d].k !== undefined)
    .sort((a, b) => a - b);
  if (!ds.length) return {unit: 'day', points: []};
  const span = day - ds[0];
  const unit = span <= 62 ? 'day' : span <= 730 ? 'week' : 'month';
  const startOf = (d: number) => {
    if (unit === 'day') return d;
    if (unit === 'week') return d - ((d + 3) % 7); // Monday (day 0 was a Thursday)
    const t = new Date(d * 86400000);
    return Math.floor(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) / 86400000);
  };
  const points: [number, number, number][] = [];
  let s = 0;
  let k = 0;
  let at = 0;
  for (let b = startOf(ds[0]); b <= day; ) {
    const next = unit === 'day' ? b + 1 : unit === 'week' ? b + 7 : startOf(b + 32);
    while (at < ds.length && ds[at] < next) {
      s = days[ds[at]].s ?? s;
      k = days[ds[at]].k ?? k;
      at++;
    }
    points.push([b, s, k]);
    b = next;
  }
  return {unit, points};
}

// ---- a list pasted in

/** Invisible characters a copy brings along: zero-width spaces and joiners, a byte-order mark, soft hyphens. */
const INVISIBLE = /[\u00AD\u200B-\u200F\u2060\uFEFF]/g;
/** Odd spaces (no-break, thin…), made plain. */
const SPACES = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
/**
 * What a copy (from a chat with an AI, a web page, a list) leaves at a word's edges: bullets and numbering, dashes,
 * stray dots and commas, quotes, markdown's stars. Not «?», «!» or brackets: those are part of a phrase.
 */
const LEAD = /^(?:[\s\-–—•·*+.,:;"'“”‘’«»`_>]+|\d{1,4}\s*[.)]\s+)+/;
const TRAIL = /[\s\-–—•·*+.,:;"'“”‘’«»`_]+$/;
const plain = (s: string) => s.replace(INVISIBLE, '').replace(SPACES, ' ').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ');
/** A word or meaning as it should be kept: «- apple.», «1. **apple**», « “apple”, » all become «apple». */
export const tidy = (s: string) => plain(s).replace(LEAD, '').replace(TRAIL, '');
/** An example sentence: its start cleaned the same way, its own full stop kept, and so are the marks of what someone says in it. */
export const tidyEx = (s: string) => {
  const ex = plain(s).trim();
  return /^[“"«][^“"«]*[”"»]/.test(ex) ? ex : ex.replace(LEAD, '').trim();
};

const CYR = /[Ѐ-ӿ]/;
const LAT = /[A-Za-z]/;
/** "1. ", "2) ", "- ", "• " before a line. */
const BULLET = /^\s*(?:\d{1,4}\s*[.)]|[-•*·])\s+/;
/** Between the word and its meaning: a tab, a dash with spaces, "=", ":". */
const SEP = /\t+|\s+[-–—]\s+|\s*[=:]\s*|\s*[–—]\s*/;

export interface Parsed {
  en: string;
  mn: string;
  ex?: string;
}

/**
 * Words from a pasted list, a line each: «apple - алим», «apple = алим», «apple: алим», «apple<tab>алим» (from a
 * spreadsheet), an example after « | » («apple - алим | I eat an apple.»). The Mongolian first works too. English
 * alone on a line comes back in `bare` (to be translated); other lines that aren't a word and a meaning in `bad`.
 */
export function parseList(text: string): {words: Parsed[]; bad: string[]; bare: string[]} {
  const words: Parsed[] = [];
  const bad: string[] = [];
  // English alone on a line (its meaning still to come: translated all at once).
  const bare: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;
    const [main, ...rest] = line.split(/\s+\|\s+|\s*\|\s*(?=[A-Za-z])/);
    const m = SEP.exec(main);
    if (!m || m.index === 0) {
      if (!m && !rest.length && LAT.test(line) && !CYR.test(line) && tidy(line).length <= MAX_EN) bare.push(tidy(line));
      else bad.push(raw.trim());
      continue;
    }
    let en = tidy(main.slice(0, m.index));
    let mn = tidy(main.slice(m.index + m[0].length));
    // Mongolian first, English after: turned round.
    if (CYR.test(en) && !CYR.test(mn) && LAT.test(mn)) [en, mn] = [mn, en];
    const ex = tidyEx(rest.join(' | '));
    if (!LAT.test(en) || !mn || en.length > MAX_EN || mn.length > MAX_MN || ex.length > MAX_EX) {
      bad.push(raw.trim());
      continue;
    }
    words.push({en, mn, ...(ex ? {ex} : {})});
  }
  return {words, bad, bare};
}

/** English words alone on their lines given their meanings, line by line in the same order (as a translator gives them). */
export function pairUp(bare: string[], meanings: string): {words: Parsed[]; count: number} {
  const ms = meanings
    .split(/\r?\n/)
    .map((l) => tidy(l.replace(BULLET, '')))
    .filter(Boolean);
  // A «?» line: a word still without its meaning (left out, its line kept so the rest stay with their words).
  const words = bare.flatMap((en, i) => (ms[i] && ms[i] !== '?' && ms[i].length <= MAX_MN ? [{en, mn: ms[i]}] : []));
  return {words, count: ms.length};
}

// ---- an answer checked

/** Lower case, one kind of apostrophe, single spaces, no full stop at the end. */
/** An answer as compared: small letters, one kind of apostrophe, nothing at its edges (lib tidy) nor «!», «?». */
export const norm = (s: string) =>
  tidy(s.toLowerCase().replace(/[’‘´]/g, "'"))
    .replace(/[.!?;,]+$/, '')
    .trim();
/** Without «to», «a», «an», «the» before it: «to run» and «run» are the same answer. */
const bare = (s: string) => s.replace(/^(?:to|a|an|the) /, '');

/** The ways the word may be written: «colour / color», «big, large» are two each. */
export const answersOf = (en: string) => [...new Set([norm(en), ...en.split(/\s*[/;,]\s*/).map(norm)].filter(Boolean).flatMap((a) => [a, bare(a)]))];

/** Letters to change, add or take away to make `a` into `b`. */
export function distance(a: string, b: string) {
  const row = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/** A typed answer: right; one letter off (still not right: spelling is what's practised); or wrong. */
export function checkTyped(typed: string, en: string): 'right' | 'near' | 'wrong' {
  const t = bare(norm(typed));
  if (!t) return 'wrong';
  const ok = answersOf(en);
  if (ok.includes(t)) return 'right';
  return ok.some((a) => a.length >= 4 && distance(t, a) === 1) ? 'near' : 'wrong';
}

// ---- a quiz

export type Kind = 'en-mn' | 'mn-en' | 'type' | 'listen' | 'cloze' | 'order' | 'dictate';
export interface Question {
  word: PoolWord;
  kind: Kind;
  /** The choices (for a typed answer, `type` or `dictate` (heard, then typed), none). */
  options: string[];
  /** The right choice (the word, typed; for `order` the example's words in order). */
  answer: string;
  /** For `cloze`: the example with the word left out. */
  sentence?: string;
  /** For `order`: the example's words mixed up. */
  words?: string[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Verbs that don't take -ed (the common ones in school lists).
const IRREGULAR: Record<string, string> = {
  be: 'am is are was were been being', become: 'became', begin: 'began begun', break: 'broke broken', bring: 'brought',
  build: 'built', buy: 'bought', catch: 'caught', choose: 'chose chosen', come: 'came', do: 'did done does', draw: 'drew drawn',
  drink: 'drank drunk', drive: 'drove driven', eat: 'ate eaten', fall: 'fell fallen', feel: 'felt', fight: 'fought',
  find: 'found', fly: 'flew flown', forget: 'forgot forgotten', get: 'got gotten', give: 'gave given', go: 'went gone goes',
  grow: 'grew grown', have: 'had has', hear: 'heard', hide: 'hid hidden', hold: 'held', keep: 'kept', know: 'knew known',
  lead: 'led', leave: 'left', lend: 'lent', lie: 'lay lain lying lied', lose: 'lost', make: 'made', mean: 'meant', meet: 'met',
  pay: 'paid', ride: 'rode ridden', ring: 'rang rung', rise: 'rose risen', run: 'ran', say: 'said', see: 'saw seen',
  sell: 'sold', send: 'sent', shake: 'shook shaken', shoot: 'shot', show: 'showed shown', sing: 'sang sung', sit: 'sat',
  sleep: 'slept', speak: 'spoke spoken', spend: 'spent', stand: 'stood', steal: 'stole stolen', swim: 'swam swum',
  take: 'took taken', teach: 'taught', tear: 'tore torn', tell: 'told', think: 'thought', throw: 'threw thrown',
  understand: 'understood', wake: 'woke woken', wear: 'wore worn', win: 'won', write: 'wrote written', die: 'dying',
};
/**
 * A word as it may stand in a sentence: -s, -es, -ed, -ing (cry → cried, save → saving, cut → cutting), the verbs above
 * as they go (no «bed» for «be»), a plural one without its -s.
 */
function formsOf(w: string) {
  const f = new Set([w, w + 's', w + 'ing']);
  if (!IRREGULAR[w]) f.add(w + (/e$/.test(w) ? 'd' : 'ed'));
  if (/(?:s|x|z|ch|sh|o)$/.test(w)) f.add(w + 'es');
  if (/[^aeiou]y$/.test(w)) for (const e of ['ies', 'ied']) f.add(w.slice(0, -1) + e);
  if (/[^e]e$/.test(w)) f.add(w.slice(0, -1) + 'ing');
  if (/(?:^|[^aeiou])[aeiou][bdgklmnprt]$/.test(w)) for (const e of ['ed', 'ing']) f.add(w + w.at(-1) + e);
  if (w.length >= 4 && /[^su]s$/.test(w)) f.add(w.slice(0, -1));
  for (const v of IRREGULAR[w]?.split(' ') ?? []) f.add(v);
  return [...f].sort((a, b) => b.length - a.length).map(escape).join('|');
}
/**
 * The example with the word blanked out, or null when the word isn't in it. Its forms count (runs, cried, won), and for
 * a phrase the first and last words' forms (takes care of, checked in, fossil fuel).
 */
export function blankOut(ex: string | undefined, en: string) {
  if (!ex) return null;
  const word = bare(norm(en.split(/\s*[/;,]\s*/)[0] ?? ''));
  if (!word) return null;
  const parts = word.split(' ');
  const body =
    parts.length === 1
      ? `(?:${formsOf(word)})`
      : [`(?:${formsOf(parts[0])})`, ...parts.slice(1, -1).map(escape), `(?:${formsOf(parts.at(-1) ?? '')})`].join('\\s+');
  const re = new RegExp(`(^|[^A-Za-z])${body}(?![A-Za-z])`, 'i');
  const m = re.exec(ex);
  if (!m) return null;
  return ex.slice(0, m.index + m[1].length) + '_____' + ex.slice(m.index + m[0].length);
}

const shuffled = <T,>(xs: T[], rng: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** An example's words, the punctuation at their edges taken off («don't», «well-known» kept whole). */
export const tokensOf = (ex: string | undefined) => (ex ?? '').split(/\s+/).map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
/** Words put in order the same as the example's (capitals don't matter). */
export const sameOrder = (a: string[], b: string[]) => a.join(' ').toLowerCase() === b.join(' ').toLowerCase();

/**
 * The words a quiz asks, `n` of them at random from `pool`: those due to be gone over first, then new ones, then the
 * rest (each lot in random order). With `dueOnly` just the due ones.
 */
export function pickWords(pool: PoolWord[], seen: (w: PoolWord) => Seen | undefined, n: number, day: number, rng: () => number = Math.random, dueOnly = false) {
  const due: PoolWord[] = [];
  const fresh: PoolWord[] = [];
  const rest: PoolWord[] = [];
  for (const w of pool) {
    const s = seen(w);
    if (isDue(s, day)) due.push(w);
    else if (!s) fresh.push(w);
    else rest.push(w);
  }
  const order = dueOnly ? shuffled(due, rng) : [...shuffled(due, rng), ...shuffled(fresh, rng), ...shuffled(rest, rng)];
  return order.slice(0, Math.max(0, n));
}

/** Other words' meanings (or words) to choose from beside the right one: up to 3, none the same as it. */
function choices(word: PoolWord, pool: PoolWord[], side: 'en' | 'mn', rng: () => number) {
  const right = word[side];
  const seen = new Set([norm(right)]);
  const others: string[] = [];
  for (const w of shuffled(pool, rng)) {
    const v = w[side];
    if (seen.has(norm(v))) continue;
    seen.add(norm(v));
    others.push(v);
    if (others.length === 3) break;
  }
  return others.length ? shuffled([right, ...others], rng) : null;
}

/**
 * A question on `word`, of a kind from `kinds` that suits how well it's known: a new or missed word is recognised
 * (its meaning picked, or heard), a known one recalled (the English picked, typed or written down as heard, the
 * example filled in or put back in order). A kind that can't be made (too few words to choose from, no example with
 * the word) gives way to one that can; typing always can.
 */
export function makeQuestion(word: PoolWord, pool: PoolWord[], s: Seen | undefined, kinds: Kind[], rng: () => number = Math.random): Question {
  const early = !s || s.i < 3;
  const prefer: Kind[] = early ? ['en-mn', 'listen', 'mn-en', 'cloze', 'order', 'type', 'dictate'] : ['type', 'dictate', 'mn-en', 'order', 'cloze', 'listen', 'en-mn'];
  // As likely as each other: the first two ways the quiz allows to recognise a new word, the first four to recall a
  // known one. The rest are fallbacks (a new word is never written down from hearing it).
  const allowed = prefer.filter((k) => kinds.includes(k));
  const even = allowed.filter((k) => (early ? ['en-mn', 'listen', 'mn-en'] : ['type', 'dictate', 'mn-en', 'order', 'cloze']).includes(k)).slice(0, early ? 2 : 4);
  const order = [...shuffled(even, rng), ...allowed.filter((k) => !even.includes(k))];
  for (const kind of [...order, 'type' as const]) {
    if (kind === 'type' || kind === 'dictate') return {word, kind, options: [], answer: word.en};
    if (kind === 'cloze') {
      const sentence = blankOut(word.ex, word.en);
      const options = sentence && choices(word, pool, 'en', rng);
      if (sentence && options) return {word, kind, options, answer: word.en, sentence};
      continue;
    }
    if (kind === 'order') {
      // An example of 4 to 12 words with the word in it, mixed up (never left as it was).
      const words = tokensOf(word.ex);
      if (words.length < 4 || words.length > 12 || !blankOut(word.ex, word.en)) continue;
      let mixed = shuffled(words, rng);
      if (sameOrder(mixed, words)) mixed = [...words.slice(1), words[0]];
      if (!sameOrder(mixed, words)) return {word, kind, options: [], answer: words.join(' '), words: mixed};
      continue;
    }
    const side = kind === 'mn-en' ? 'en' : 'mn';
    const options = choices(word, pool, side, rng);
    if (options) return {word, kind, options, answer: word[side]};
  }
  return {word, kind: 'type', options: [], answer: word.en};
}

/**
 * The kinds a quiz asks, by what was chosen: all mixed, picking only, typing only (dictation too), listening only (a
 * known word written down as heard). Nothing heard on a device without an English voice.
 */
export type Mode = 'mix' | 'pick' | 'type' | 'listen';
export function kindsOf(mode: Mode, canHear: boolean): Kind[] {
  const hear: Kind[] = canHear ? ['listen'] : [];
  const dictate: Kind[] = canHear ? ['dictate'] : [];
  if (mode === 'pick') return ['en-mn', 'mn-en', 'cloze', 'order', ...hear];
  if (mode === 'type') return ['type', ...dictate];
  if (mode === 'listen') return canHear ? ['listen', 'dictate'] : ['en-mn'];
  return ['en-mn', 'mn-en', 'type', 'cloze', 'order', ...hear, ...dictate];
}

/** The kinds of practice «AI-тай дасгал» prepares. */
export type AiKind = 'write' | 'read' | 'talk';
/** The level the words learned so far come to (the ladder's, from A1). */
export const levelFor = (learned: number) => [...MILESTONES].reverse().find((m) => m.level && learned >= m.n)?.level ?? 'A1';
/**
 * A prompt to paste into Claude (or another AI chat) for practising one's own words, written the way Anthropic's prompt
 * course teaches: the role and the learner's level first, the words apart in tags, numbered steps, one thing at a time,
 * a set form for the summary. Mongolian for the explanations, English at the learner's level.
 */
export function aiPrompt(kind: AiKind, words: {en: string; mn: string}[], level: string) {
  const list = words.map((w) => `${w.en} — ${w.mn}`).join('\n');
  const head = `Чи миний англи хэлний багш. Би монгол сурагч, түвшин ойролцоогоор ${level}.\n\n<words>\n${list}\n</words>\n\n`;
  const steps: Record<AiKind, string> = {
    write: `Дасгал: эдгээр үгээр англи өгүүлбэр бичих.
1. Нэг удаад нэг үг өг. Би тэр үгээр нэг өгүүлбэр бичнэ.
2. Миний өгүүлбэр алдаатай бол зөв хариуг шууд бүү хэл, эхлээд надаар засуул.
3. Дахин буруу бичвэл зөв хувилбарыг өгөөд яагаад гэдгийг монголоор нэг хоёр өгүүлбэрээр тайлбарла.
4. Бүх үг дуусахад алдаануудыг хүснэгтээр гарга: миний бичсэн | зөв | тайлбар.`,
    read: `Дасгал: унших.
1. Эдгээр үгийг бүгдийг нь ашиглан ${level} түвшний 120–150 үгтэй богино өгүүллэг англиар бич. Эдгээр үгийг тодоор бич.
2. Дараа нь өгүүллэгийн талаар 5 асуулт асуу. Нэг удаад нэг асуулт асуугаад миний хариултыг хүлээ.
3. Хариулт бүрийг шалга. Буруу бол өгүүллэгээс тохирох өгүүлбэрийг иш татаж монголоор тайлбарла.
4. Зөв хариуг би асуухаас нааш бүү харуул.`,
    talk: `Дасгал: ярилцах.
1. Надтай англиар энгийн яриа өрнүүл, сэдэв нь сургууль, өдөр тутмын амьдрал. Нэг удаад нэг асуулт асуу.
2. Асуултаараа намайг эдгээр үгийг хэрэглэхэд хүргэ.
3. Хариулт бүрийн төгсгөлд миний алдааг монголоор богино засаж хэл.
4. 10 асуултын дараа аль үгийг зөв, аль үгийг буруу хэрэглэснийг хэл.`,
  };
  return `${head}${steps[kind]}\n\nАнгли өгүүлбэрүүд ${level} түвшинд байг. Тайлбарыг монголоор, товч бич. Эхэлцгээе.`;
}
