// The English words' learning, without the database (lib/english keeps them): a pasted list read into words, a typed
// answer checked, how well a word is known (boxes: spaced repetition) and a quiz's questions picked at random.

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
 * How well a word is known: its box (1–5: one step up each time it's known when due, back to 1 when missed), the day
 * it's due again (`today()`), times right and wrong.
 */
export interface Seen {
  b: number;
  d: number;
  r: number;
  w: number;
}

export const MAX_EN = 100;
export const MAX_MN = 200;
export const MAX_EX = 300;
export const MAX_TITLE = 80;
export const MAX_WORDS = 500;

/** Days a word waits after reaching each box. */
export const INTERVAL = [0, 1, 2, 4, 8, 16];
/** From this box a word counts as learned (known when due 4 times running, over a week or more). */
export const LEARNED = 4;
/** Answers a day the «today» bar asks for. */
export const DAY_GOAL = 20;

/** Today as a day number, by the device's clock and time zone. */
export const today = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);

/** How well a word is known after an answer on `day`. Known before it's due: left where it is (only counted). */
export function after(s: Seen | undefined, right: boolean, day: number): Seen {
  const r = (s?.r ?? 0) + (right ? 1 : 0);
  const w = (s?.w ?? 0) + (right ? 0 : 1);
  if (!right) return {b: 1, d: day, r, w};
  if (s && s.d > day) return {b: s.b, d: s.d, r, w};
  const b = Math.min(5, (s?.b ?? 0) + 1);
  return {b, d: day + INTERVAL[b], r, w};
}

export type Level = 'new' | 'learning' | 'learned';
export const levelOf = (s: Seen | undefined): Level => (!s ? 'new' : s.b >= LEARNED ? 'learned' : 'learning');
/** Seen before and due again by `day` (a missed one is due at once). */
export const isDue = (s: Seen | undefined, day: number) => !!s && s.d <= day;

/** Days running, up to today, with an answer (yesterday's still counts while today has none yet). */
export function streak(days: Record<number, number>, day: number) {
  let d = days[day] ? day : day - 1;
  let n = 0;
  while (days[d] > 0) {
    n++;
    d--;
  }
  return n;
}

// ---- a list pasted in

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
 * spreadsheet), an example after « | » («apple - алим | I eat an apple.»). The Mongolian first works too. Lines that
 * aren't a word and a meaning come back in `bad`.
 */
export function parseList(text: string): {words: Parsed[]; bad: string[]} {
  const words: Parsed[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;
    const [main, ...rest] = line.split(/\s+\|\s+|\s*\|\s*(?=[A-Za-z])/);
    const m = SEP.exec(main);
    if (!m || m.index === 0) {
      bad.push(raw.trim());
      continue;
    }
    let en = main.slice(0, m.index).trim();
    let mn = main.slice(m.index + m[0].length).trim();
    // Mongolian first, English after: turned round.
    if (CYR.test(en) && !CYR.test(mn) && LAT.test(mn)) [en, mn] = [mn, en];
    const ex = rest.join(' | ').trim();
    if (!LAT.test(en) || !mn || en.length > MAX_EN || mn.length > MAX_MN || ex.length > MAX_EX) {
      bad.push(raw.trim());
      continue;
    }
    words.push({en, mn, ...(ex ? {ex} : {})});
  }
  return {words, bad};
}

// ---- an answer checked

/** Lower case, one kind of apostrophe, single spaces, no full stop at the end. */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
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

export type Kind = 'en-mn' | 'mn-en' | 'type' | 'listen' | 'cloze';
export interface Question {
  word: PoolWord;
  kind: Kind;
  /** The choices (for a typed answer none). */
  options: string[];
  /** The right choice (or the word, typed). */
  answer: string;
  /** For `cloze`: the example with the word left out. */
  sentence?: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The example with the word blanked out (its -s, -ed, -ing forms too), or null when the word isn't in it. */
export function blankOut(ex: string | undefined, en: string) {
  if (!ex) return null;
  const word = bare(norm(en.split(/\s*[/;,]\s*/)[0] ?? ''));
  if (!word) return null;
  const re = new RegExp(`(^|[^A-Za-z])${escape(word)}(?:s|es|ed|d|ing)?(?![A-Za-z])`, 'i');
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
 * (its meaning picked, or heard), a known one recalled (the English picked or typed, the example filled in). A kind
 * that can't be made (too few words to choose from, no example with the word) gives way to one that can; typing
 * always can.
 */
export function makeQuestion(word: PoolWord, pool: PoolWord[], s: Seen | undefined, kinds: Kind[], rng: () => number = Math.random): Question {
  const early = !s || s.b <= 1;
  const prefer: Kind[] = early ? ['en-mn', 'listen', 'mn-en', 'cloze', 'type'] : ['type', 'mn-en', 'cloze', 'listen', 'en-mn'];
  // The first two of those the quiz allows are as likely as each other; the rest are fallbacks.
  const allowed = prefer.filter((k) => kinds.includes(k));
  const order = allowed.length > 1 ? [...shuffled(allowed.slice(0, 2), rng), ...allowed.slice(2)] : allowed;
  for (const kind of [...order, 'type' as const]) {
    if (kind === 'type') return {word, kind, options: [], answer: word.en};
    if (kind === 'cloze') {
      const sentence = blankOut(word.ex, word.en);
      const options = sentence && choices(word, pool, 'en', rng);
      if (sentence && options) return {word, kind, options, answer: word.en, sentence};
      continue;
    }
    const side = kind === 'mn-en' ? 'en' : 'mn';
    const options = choices(word, pool, side, rng);
    if (options) return {word, kind, options, answer: word[side]};
  }
  return {word, kind: 'type', options: [], answer: word.en};
}

/** The kinds a quiz asks, by what was chosen: all mixed, picking only, typing only, listening only. */
export type Mode = 'mix' | 'pick' | 'type' | 'listen';
export function kindsOf(mode: Mode, canHear: boolean): Kind[] {
  const hear: Kind[] = canHear ? ['listen'] : [];
  if (mode === 'pick') return ['en-mn', 'mn-en', 'cloze', ...hear];
  if (mode === 'type') return ['type'];
  if (mode === 'listen') return canHear ? ['listen'] : ['en-mn'];
  return ['en-mn', 'mn-en', 'type', 'cloze', ...hear];
}
