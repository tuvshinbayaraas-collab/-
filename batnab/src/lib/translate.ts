// Translation inside the site, for «Англи хэл»'s words: Google Translate's web endpoint (the one its own pages and
// browsers' translate buttons use), asked straight from the browser on a tap. Nobody leaves the page: on a phone with
// the Google Translate app, a link to Google Translate opens that app, and coming back to paste is a chore. The word
// asked goes to Google (only on «Орчуулах»); nothing else does. When it can't be reached, the page offers the link.
import {tidy} from './englishQuiz';

export interface Translation {
  /** The translation. */
  text: string;
  /** Other meanings from its dictionary (for a single word): a few, to pick from. */
  alts: string[];
}
export type Lang = 'en' | 'mn';

/** Google Translate opened on `text` in the browser (or its app), from one language to the other. */
export const translateUrl = (text: string, from: Lang) => `https://translate.google.com/?sl=${from}&tl=${from === 'en' ? 'mn' : 'en'}&text=${encodeURIComponent(text)}&op=translate`;

/** A whole sentence keeps its marks; a word or a few of them lose what stands around them. */
const whole = (t: string) => /[.!?…][”"’»)]*\s*$/.test(t) && t.trim().split(/\s+/).length > 4;
const bare = (t: string, sentence: boolean) => (sentence ? t.replace(/\s+/g, ' ').trim() : tidy(t));

/** Google's answer read: its sentences joined, its dictionary's words (all parts of speech) after it. */
function parseTranslation(v: unknown, sentence: boolean): Translation | null {
  if (!Array.isArray(v)) return null;
  const parts = Array.isArray(v[0]) ? (v[0] as unknown[]) : [];
  const text = bare(parts.map((p) => (Array.isArray(p) && typeof p[0] === 'string' ? p[0] : '')).join(''), sentence);
  if (!text) return null;
  const alts: string[] = [];
  if (Array.isArray(v[1]))
    for (const pos of v[1] as unknown[])
      if (Array.isArray(pos) && Array.isArray(pos[1])) for (const t of pos[1] as unknown[]) if (typeof t === 'string') alts.push(tidy(t));
  const seen = new Set([text.toLowerCase()]);
  return {text, alts: alts.filter((a) => a && !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase())).slice(0, 6)};
}

const kept = new Map<string, Translation>();

/** `text` translated (null when it can't be: offline, refused, too slow). Asked once a visit for the same text. */
export async function translate(text: string, from: Lang): Promise<Translation | null> {
  const sentence = whole(text);
  const q = bare(text, sentence).slice(0, 500);
  if (!q) return null;
  const key = `${from}:${q.toLowerCase()}`;
  const hit = kept.get(key);
  if (hit) return hit;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10_000);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${from === 'en' ? 'mn' : 'en'}&dt=t&dt=bd&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, {signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!r.ok) return null;
    const t = parseTranslation(await r.json(), sentence);
    if (t) kept.set(key, t);
    return t;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Many words, each on its own (a word alone translates better than in a list), four at a time; `step` counts them. */
export async function translateAll(words: string[], from: Lang, step?: (done: number) => void): Promise<(Translation | null)[]> {
  const out: (Translation | null)[] = new Array(words.length).fill(null);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < words.length) {
      const i = next++;
      out[i] = await translate(words[i], from);
      step?.(++done);
    }
  };
  await Promise.all(Array.from({length: Math.min(4, words.length)}, worker));
  return out;
}
