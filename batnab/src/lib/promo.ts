// «Аниме» (/promo): shows for a few friends of Owner's, opened with a promo code. Each video stays where its link
// points; nothing of it is stored here. A code is one person's: the first to use it is the one it lets in, and Owner
// closing it shuts them out at once. Another teacher is no one special here: the rules ask for Owner's mark on the
// account (batnabOwner, set by scripts/setup.mjs alone), so they neither see the place nor read its data. Codes and links live only in the database, and its rules (not this code,
// which anyone can read) check the code.
//   promoCodes/{code} = {name (whom it is for), at, by? (the uid that used it)}: only Owner reads them
//   promoMembers/{uid} = {code, at}: written together with the code's `by`; the member reads their own
//   promoShows/{sid} = {title, cover? (a picture's link), at, eps? {eid: {title?, url (https), n (its place)}}}
//   promoSeen/{uid}/{eid} = {t (seconds), d? (its length), done?, at}: where the one watching stopped, their own only
import type {User} from 'firebase/auth';
import {push, ref, remove, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {db} from './firebase';
import {useLive} from './live';

export const CODE_LENGTH = 8;
/** No 0/O or 1/I/L: a code is read out and typed by hand. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Cyrillic letters that look like Latin ones (typed with the Mongolian keyboard on). */
const LOOKS: Record<string, string> = {А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', Р: 'P', Т: 'T', Х: 'X', У: 'Y'};

/** What was typed or pasted (the whole link too) as a code. */
export const cleanCode = (s: string) =>
  [...(/[?&]code=([A-Za-z0-9]+)/.exec(s)?.[1] ?? s).toUpperCase()]
    .map((c) => LOOKS[c] ?? c)
    .join('')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
/** «ABCD-EFGH» */
export const showCode = (c: string) => (c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

function newCode() {
  let out = '';
  while (out.length < CODE_LENGTH) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    // The bytes past the last whole round are thrown away, so every letter is as likely.
    if (n < 256 - (256 % LETTERS.length)) out += LETTERS[n % LETTERS.length];
  }
  return out;
}

export interface Episode {
  id: string;
  /** Empty: «3-р анги» from its place. */
  title: string;
  url: string;
}
export interface Show {
  id: string;
  title: string;
  cover: string;
  at: number;
  eps: Episode[];
}
export interface Seen {
  t: number;
  d: number;
  done: boolean;
  at: number;
}
export interface PromoCode {
  code: string;
  name: string;
  at: number;
  by: string;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
type Raw = Record<string, Record<string, unknown> | null>;

const parseShows = (v: unknown): Show[] =>
  Object.entries((v ?? {}) as Raw)
    .flatMap(([id, x]) =>
      x && typeof x.title === 'string'
        ? [
            {
              id,
              title: x.title,
              cover: str(x.cover),
              at: num(x.at),
              eps: Object.entries((x.eps ?? {}) as Raw)
                .sort(([, a], [, b]) => num(a?.n) - num(b?.n))
                .flatMap(([eid, e]) => (e && typeof e.url === 'string' ? [{id: eid, title: str(e.title), url: e.url}] : [])),
            },
          ]
        : [],
    )
    .sort((a, b) => b.at - a.at);
const parseSeen = (v: unknown): Record<string, Seen> =>
  Object.fromEntries(Object.entries((v ?? {}) as Raw).flatMap(([id, x]) => (x ? [[id, {t: num(x.t), d: num(x.d), done: x.done === true, at: num(x.at)}]] : [])));
const parseCodes = (v: unknown): PromoCode[] =>
  Object.entries((v ?? {}) as Raw)
    .flatMap(([code, x]) => (x ? [{code, name: str(x.name), at: num(x.at), by: str(x.by)}] : []))
    .sort((a, b) => b.at - a.at);

/** The code the one signed in came in with ('' when they haven't; null while loading). */
export const useMyCode = (uid: string | null) => useLive(uid ? `promoMembers/${uid}` : null, (v) => str((v as {code?: unknown} | null)?.code));
export const useShows = (on: boolean) => useLive(on ? 'promoShows' : null, parseShows);
export const useSeen = (uid: string | null) => useLive(uid ? `promoSeen/${uid}` : null, parseSeen);
/** Every code (Owner's). */
export const useCodes = () => useLive('promoCodes', parseCodes);

/** Whether it is Owner who is signed in (null while finding out): the mark is in the sign-in token itself. */
export function useOwner(user: User | null, admin: boolean) {
  const [state, setState] = useState<{user: User; owner: boolean} | null>(null);
  useEffect(() => {
    if (!user || !admin) return;
    let on = true;
    user.getIdTokenResult().then(
      (t) => on && setState({user, owner: t.claims.batnabOwner === true}),
      () => on && setState({user, owner: false}),
    );
    return () => {
      on = false;
    };
  }, [user, admin]);
  return !user || !admin ? false : state?.user === user ? state.owner : null;
}

/** Which drawn picture (AnimeSky) each show has: from its id, and no two alike while there are others left. */
export function looksOf(shows: Show[], skies: number, places: number) {
  const looks: Record<string, number> = {};
  const used = {sky: new Set<number>(), place: new Set<number>()};
  const pick = (from: number, n: number, taken: Set<number>) => {
    if (taken.size >= n) taken.clear();
    let k = from % n;
    while (taken.has(k)) k = (k + 1) % n;
    taken.add(k);
    return k;
  };
  // (The oldest first: a new show doesn't change the others' pictures.)
  for (const s of [...shows].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    let h = 7;
    for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    looks[s.id] = pick(h, skies, used.sky) + skies * pick(h >>> 5, places, used.place);
  }
  return looks;
}

// bunny.net's own picture of a video (its oEmbed address); '' when it doesn't give one. Asked once a visit for each.
const pictures = new Map<string, Promise<string>>();
export function bunnyPicture(path: string) {
  let p = pictures.get(path);
  if (!p) {
    p = fetch(`https://video.bunnycdn.com/OEmbed?url=${encodeURIComponent(`https://iframe.mediadelivery.net/embed/${path}`)}`, {credentials: 'omit'})
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Record<string, unknown> | null) => str(j?.thumbnail_url ?? j?.thumbnailUrl))
      .then((u) => (/^https:\/\//.test(u) ? u : ''))
      .catch(() => '');
    pictures.set(path, p);
  }
  return p;
}

export const epName = (e: Episode, i: number) => e.title || `${i + 1}-р анги`;
/** With its number, named or not. */
export const epLong = (e: Episode, i: number) => `${i + 1}-р анги${e.title ? `: ${e.title}` : ''}`;

/** In with a code: refused when there is no such code or it is someone else's (which of the two isn't told). */
export const redeem = (uid: string, code: string) => update(ref(db), {[`promoCodes/${code}/by`]: uid, [`promoMembers/${uid}`]: {code, at: serverTimestamp()}});

export const saveSeen = (uid: string, eid: string, s: {t: number; d: number; done: boolean}) =>
  set(ref(db, `promoSeen/${uid}/${eid}`), {t: Math.max(0, Math.round(s.t)), d: Math.round(s.d) || null, done: s.done || null, at: serverTimestamp()});
export const clearSeen = (uid: string, eid: string) => remove(ref(db, `promoSeen/${uid}/${eid}`));

// ---- Owner's

export async function addCode(name: string) {
  const code = newCode();
  await set(ref(db, `promoCodes/${code}`), {name: name.trim().slice(0, 60), at: serverTimestamp()});
  return code;
}
/** The code gone, and with it the one who came in with it (unless another code let them in since). */
export const closeCode = (c: PromoCode, now: string | undefined) => update(ref(db), {[`promoCodes/${c.code}`]: null, ...(c.by && now === c.code ? {[`promoMembers/${c.by}`]: null} : {})});

export const MAX_EPISODES = 300;
/** Where a link given as http is just as good as https. */
const HTTPS_TOO = /^http:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be|drive\.google\.com|vimeo\.com|player\.vimeo\.com|facebook\.com|fb\.watch)\//i;

/** The episodes as written, one to a line or several («Нэр https://…», the name may be left out); `bad`: what is wrong, by line. */
export function readEpisodes(text: string): {eps: {title: string; url: string}[]; bad: string} {
  const eps: {title: string; url: string}[] = [];
  let bad = '';
  text.split('\n').forEach((line, i) => {
    // (Brackets and commas around the links alone, as a list is written: «{https://…, https://…}».)
    if (bad || !/[^\s{}[\](),;]/.test(line)) return;
    const links = [...line.matchAll(/https?:\/\/(?:(?!,https?:\/\/)\S)+/gi)];
    if (!links.length) return void (bad = `${i + 1}-р мөрөнд линк алга.`);
    let end = 0;
    links.forEach((m, k) => {
      if (bad) return;
      // What closes such a list isn't the link's own; a bracket is, when it was opened in it.
      const bare = m[0].replace(/[,;}\]>"'»]+$/, '');
      const link = bare.includes('(') ? bare : bare.replace(/[)}\],;]+$/, '');
      const url = HTTPS_TOO.test(link) ? link.replace(/^http:/i, 'https:') : link;
      if (!/^https:/i.test(url)) return void (bad = `${i + 1}-р мөрийн линк http байна. Сайт дээр https линк л тоглоно.`);
      if (url.length > 1000) return void (bad = `${i + 1}-р мөрийн линк хэт урт байна.`);
      // Its name: what is before it (and, the line's only one, after it), without the id bunny.net gives in brackets.
      const around = `${line.slice(end, m.index)} ${links.length === 1 ? line.slice(m.index + m[0].length) : ''}`;
      end = m.index + m[0].length;
      const title = around.replace(/\(?\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b\)?/gi, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s|:;,{}[\]"'«-]+|[\s|:;,{}[\]"'«(-]+$/g, '').slice(0, 120);
      eps.push({title: k > 0 && /^[).]+$/.test(title) ? '' : title, url: url.replace(/^https:/i, 'https:')});
    });
  });
  if (!bad && eps.length > MAX_EPISODES) bad = `Нэг цувралд ${MAX_EPISODES} хүртэл анги орно.`;
  return {eps, bad};
}
export const writeEpisodes = (eps: Episode[]) => eps.map((e) => (e.title ? `${e.title} ${e.url}` : e.url)).join('\n');

/**
 * A show saved whole. An episode keeps its id (and so everyone's place in it) while its link is there, or, with a new
 * link, while it stands on the same line.
 */
export async function saveShow(old: Show | null, d: {title: string; cover: string; eps: {title: string; url: string}[]}) {
  const left = new Map((old?.eps ?? []).map((e) => [e.id, e]));
  const ids = d.eps.map((e) => {
    const same = [...left.values()].find((x) => x.url === e.url);
    if (same) left.delete(same.id);
    return same?.id;
  });
  const eps = Object.fromEntries(
    d.eps.map((e, i) => {
      const there = old?.eps[i];
      const id = ids[i] ?? (there && left.delete(there.id) ? there.id : push(ref(db, 'promoShows')).key!);
      return [id, {title: e.title || null, url: e.url, n: i + 1}];
    }),
  );
  const sid = old?.id ?? push(ref(db, 'promoShows')).key!;
  await set(ref(db, `promoShows/${sid}`), {title: d.title.trim().slice(0, 120), cover: d.cover.trim() || null, at: old?.at || serverTimestamp(), eps});
  return sid;
}
export const deleteShow = (s: Show) => remove(ref(db, `promoShows/${s.id}`));
