// The essay that the «Үгийн анчин» title needs: a student writes it with 50 of their own words, the teacher reads it
// and lets it through (or sends it back with a note).
//   englishEssays/{uid}/w50 = {text, total (words in it), used (their words found in it), words (those, «,»-joined),
//                              at, status ('sent' | 'ok' | 'back'), note? (the teacher's)}
// A student only sends (status 'sent'), never once it's let through; the teacher's page sets 'ok' or 'back'.
// Their words are found in the text with their endings (s, ed, ing, er, est, ly, the usual irregular forms), and a
// phrase («give up», «in addition») word by word.
import {ref, serverTimestamp, set, update} from 'firebase/database';
import {db} from './firebase';
import {useLive} from './live';

/** Words of one's own the essay needs, and words it needs in all. */
export const NEED = 50;
export const MIN_TOTAL = 150;
export const MAX_TEXT = 8000;
export const MAX_NOTE = 500;
export const GOAL = 'w50';

export type EssayStatus = 'sent' | 'ok' | 'back';
export interface Essay {
  text: string;
  total: number;
  used: number;
  words: string[];
  at: number;
  status: EssayStatus;
  note: string;
}

const parse = (v: unknown): Essay | null => {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x.text !== 'string' || (x.status !== 'sent' && x.status !== 'ok' && x.status !== 'back')) return null;
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0);
  return {
    text: x.text,
    total: num(x.total),
    used: num(x.used),
    words: typeof x.words === 'string' && x.words ? x.words.split(',') : [],
    at: num(x.at),
    status: x.status,
    note: typeof x.note === 'string' ? x.note : '',
  };
};

/** One's essay (null while loading, undefined when there's none). */
export const useEssay = (uid: string | null | undefined) => useLive(uid ? `englishEssays/${uid}/${GOAL}` : null, (v) => parse(v) ?? undefined);

/** Every student's essay (the teacher's page), by uid. */
export const useAllEssays = (on: boolean) =>
  useLive(on ? 'englishEssays' : null, (v) =>
    Object.entries((v ?? {}) as Record<string, Record<string, unknown> | null>).flatMap(([uid, x]) => {
      const e = parse(x?.[GOAL]);
      return e ? [{uid, ...e}] : [];
    }),
  );

/** The essay sent to the teacher (a new send takes back an earlier note). */
export const sendEssay = (uid: string, text: string, total: number, used: string[]) =>
  set(ref(db, `englishEssays/${uid}/${GOAL}`), {
    text: text.slice(0, MAX_TEXT),
    total,
    used: used.length,
    words: used.join(',').slice(0, 4000),
    at: serverTimestamp(),
    status: 'sent',
  });

/** The teacher's answer: let through, or back with a note. */
export const judgeEssay = (uid: string, ok: boolean, note: string) =>
  update(ref(db, `englishEssays/${uid}/${GOAL}`), {status: ok ? 'ok' : 'back', note: note.trim().slice(0, MAX_NOTE) || null});

// ---- finding one's words in a text

const IRREGULAR = `be is am are was were been being|have has had having|do does did done doing|go goes went gone going
give gave given|find found|make made|take took taken|get got gotten|come came|run ran|keep kept|think thought
buy bought|bring brought|catch caught|teach taught|fight fought|see saw seen|speak spoke spoken|write wrote written
eat ate eaten|drink drank drunk|swim swam swum|begin began begun|sing sang sung|know knew known|grow grew grown
throw threw thrown|fly flew flown|draw drew drawn|wear wore worn|choose chose chosen|break broke broken|wake woke woken
steal stole stolen|freeze froze frozen|forget forgot forgotten|lose lost|win won|sell sold|tell told|hold held
stand stood|understand understood|feel felt|leave left|meet met|pay paid|say said|lead led|spend spent|lend lent
send sent|build built|hear heard|sleep slept|mean meant|rise rose risen|ride rode ridden|drive drove driven
hide hid hidden|bite bit bitten|fall fell fallen|shake shook shaken|hang hung|become became|show shown|sit sat
feed fed|dig dug|shoot shot|beat beaten|forgive forgave forgiven|overcome overcame|lie lay lain|fit fitted
child children|person people|man men|woman women|tooth teeth|foot feet|mouse mice|life lives|wife wives
knife knives|leaf leaves|wolf wolves|half halves|thief thieves|shelf shelves|crisis crises|analysis analyses
phenomenon phenomena|criterion criteria|good better best well|bad worse worst badly|far further farther furthest
many more most|much more most|little less least`;
const irregular = new Map<string, string[]>();
for (const group of IRREGULAR.split(/[|\n]/)) {
  const forms = group.trim().split(/\s+/);
  for (const f of forms) irregular.set(f, [...new Set([...(irregular.get(f) ?? []), ...forms])]);
}

const VOWEL = /[aeiou]/;
/** A word's forms with the usual endings (more than real English has: only matched against what's written). */
export function formsOf(w: string): Set<string> {
  const out = new Set([w, ...(irregular.get(w) ?? [])]);
  const add = (...xs: string[]) => xs.forEach((x) => out.add(x));
  add(`${w}s`, `${w}es`, `${w}ed`, `${w}ing`, `${w}er`, `${w}est`, `${w}ly`);
  if (w.endsWith('e')) {
    const b = w.slice(0, -1);
    add(`${w}d`, `${w}r`, `${w}st`, `${b}ing`);
  }
  if (w.length > 2 && w.endsWith('y') && !VOWEL.test(w[w.length - 2])) {
    const b = w.slice(0, -1);
    add(`${b}ies`, `${b}ied`, `${b}ier`, `${b}iest`, `${b}ily`);
  }
  if (w.endsWith('ic')) add(`${w}ally`);
  // stop → stopped, big → bigger
  if (w.length >= 3 && /[^aeiou][aeiou][bdgklmnprt]$/.test(w)) {
    const d = w + w[w.length - 1];
    add(`${d}ed`, `${d}ing`, `${d}er`, `${d}est`);
  }
  return out;
}

/** A text's words in order, small letters, with where each is (curly quotes as straight ones, «'s» off). */
function tokensOf(text: string) {
  const out: {t: string; s: number; e: number}[] = [];
  for (const m of text.toLowerCase().replace(/[’‘]/g, "'").matchAll(/[a-z]+(?:'[a-z]+)?/g)) out.push({t: m[0].replace(/'s$/, ''), s: m.index, e: m.index + m[0].length});
  return out;
}
/** How many words a text has. */
export const countWords = (text: string) => tokensOf(text).length;

/**
 * How a note's word is looked for: «take care of (sb)» → take, care, of; «(be) keen on» → keen, on; «sth/sb» and
 * «...» dropped; of «a / b» or «a, b» the first. Empty when nothing's left to look for.
 */
export function partsOf(en: string): string[] {
  const first = en
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[/,;]/)[0];
  return (first.replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []).filter((t) => t !== 'sth' && t !== 'sb' && t !== 'smb' && t !== 'etc');
}

/** The little words a phrasal verb ends with: «bring me up», «let your team down» have words between. */
const PARTICLE = new Set(['up', 'down', 'out', 'off', 'on', 'in', 'away', 'back', 'over', 'with', 'for', 'to', 'of', 'about', 'around', 'after', 'into', 'through', 'along']);

/**
 * Of the words given (a note's `en`), those the text has, each found once: a word with its endings, a phrase word
 * after word (up to two words between, within a sentence, before its little word: «picks me up»). A word of the text
 * counts for one of them only, the one it's written as before one it's a form of («carefully» is «carefully» when
 * both it and «careful» are given). In the order given, with where each was found (for marking them).
 */
export function findWords(text: string, words: string[]): {found: string[]; spans: [number, number][]} {
  const tokens = tokensOf(text);
  const at = new Map<string, number[]>();
  tokens.forEach((x, i) => at.set(x.t, [...(at.get(x.t) ?? []), i]));
  const memo = new Map<string, Set<string>>();
  const forms = (w: string) => memo.get(w) ?? (memo.set(w, formsOf(w)), memo.get(w)!);
  // A word written as the note's, or as a form of it («fuel» for «fuels» too).
  const same = (p: string, t: string | undefined) => !!t && (p === t || forms(p).has(t) || forms(t).has(p));
  const places = (p: string) => [...new Set([...forms(p), p.endsWith('s') ? p.slice(0, -1) : p, p.endsWith('es') ? p.slice(0, -2) : p])].flatMap((f) => at.get(f) ?? []);
  const match = (i: number, parts: string[]): number[] | null => {
    const idx = [i];
    for (let j = 1; j < parts.length; j++) {
      const last = idx[idx.length - 1];
      let k = last + 1;
      if (!same(parts[j], tokens[k]?.t)) {
        if (!PARTICLE.has(parts[j])) return null;
        k = [last + 2, last + 3].find((x) => tokens[x] && same(parts[j], tokens[x].t) && !/[.!?;:]/.test(text.slice(tokens[last].e, tokens[x].s))) ?? -1;
        if (k < 0) return null;
      }
      idx.push(k);
    }
    return idx;
  };
  // Every place each word could be: written as itself (0), as a form or with words between (1).
  const hits: {k: number; idx: number[]; q: number}[] = [];
  const keys = new Set<string>();
  words.forEach((en, k) => {
    const key = en.trim().toLowerCase();
    const parts = partsOf(en);
    if (!parts.length || keys.has(key)) return;
    keys.add(key);
    for (const i of new Set(places(parts[0]))) {
      if (!same(parts[0], tokens[i].t)) continue;
      const idx = match(i, parts);
      if (!idx) continue;
      const exact = idx.every((x, j) => x === i + j && tokens[x].t === parts[j]);
      hits.push({k, idx, q: exact ? 0 : 1});
    }
  });
  hits.sort((a, b) => a.q - b.q || b.idx.length - a.idx.length || a.idx[0] - b.idx[0]);
  const taken = new Set<number>();
  const got = new Map<number, number[][]>();
  for (const h of hits) {
    if (h.idx.some((j) => taken.has(j))) continue;
    h.idx.forEach((j) => taken.add(j));
    got.set(h.k, [...(got.get(h.k) ?? []), h.idx]);
  }
  const found = words.filter((_, k) => got.has(k));
  // Marked: the words next to each other in one.
  const spans: [number, number][] = [];
  for (const idx of [...got.values()].flat())
    idx.forEach((x, j) => {
      if (j > 0 && x === idx[j - 1] + 1) spans[spans.length - 1][1] = tokens[x].e;
      else spans.push([tokens[x].s, tokens[x].e]);
    });
  return {found, spans: spans.sort((a, b) => a[0] - b[0])};
}
