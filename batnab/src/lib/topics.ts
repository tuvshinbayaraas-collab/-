// Topics ("Сэдэв"): a lesson (text with $math$, pictures, videos) and problems the teacher writes in the dashboard.
//   topics/{tid}              title, intro, published, classes (none = every class), order, lesson[], problems[]
//   topicSigs/{tid}           a signature of the topic (lib/keptLive): students' devices keep the topics and download only
//                             the changed ones; the teacher's page writes it whenever the topics change
//   topicImages/{tid}/{iid}   pictures as data URLs, loaded only when shown
//   topicTrash/{tid}/{iid} = {img, at, pid?, field?}   a picture taken out of the topic (by an edit, the text import):
//                             kept 30 days to be put back (where it was: problem pid's `img`/`solImg`, or the lesson)
//   topicKeys/{tid}/{pid}     the right answer ("A"…"E", or a short written answer), teacher only
//   topicProgress/{uid}/{tid}/{pid} = {a, at}   a student's first answer; only after it is written may they read that
//                             problem's key (the rules check), so the first try is honest and the teacher sees it.
//                             A problem without a key takes an answer too: it goes to the teacher to check.
//   topicMarks/{uid}/{tid}/{pid} = {ok, at, note?}   the teacher's word on an answer (right or wrong, a note): for a
//                             problem without a key, or instead of the key's (a written answer put another way).
//   topicRounds/{uid}/{tid}/{n}/{pid} = {a, at}   the topic done again from the start (n = 2, 3…), once all its
//                             problems were answered: each time's answers, kept apart. The first (topicProgress) is still
//                             the one that counts (the teacher, the mistakes notebook).
//   topicWork/{uid}/{tid}/{pid} = {img, at}   a photo of the student's working, sent with the answer (or added while
//                             the teacher hasn't checked it yet); the answer then carries `w: true` (its text may
//                             be empty), so the teacher's page knows there is one without loading every photo.
import {get, onValue, push, ref, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useMemo, useState, useSyncExternalStore} from 'react';
import {auth, db} from './firebase';
import {keepSigs, keptLive} from './keptLive';
import {sharedLive, useLive, useSignIns} from './live';
import {sendKept} from './outbox';
import {changed, useAnswers} from './students';
import {loadImage} from './photo';
import {kicked} from './pushKick';
import {useSession} from './session';

/** A part of the lesson: text, a picture, or a video (a YouTube, Google Drive… link). */
export type Block = {t: 'text'; text: string} | {t: 'img'; img: string} | {t: 'vid'; url: string};

export interface Problem {
  id: string;
  /** The question, with $math$. */
  text: string;
  img?: string;
  /** "choice": А–Д buttons (texts optional, e.g. when the picture shows them); "answer": the student writes it. */
  kind: 'choice' | 'answer';
  choices?: Partial<Record<Letter, string>>;
  /** How to solve it, shown after answering. */
  sol?: string;
  solImg?: string;
  /** A video explanation (a link), shown with the solution. */
  vid?: string;
  /** Whether the teacher has set the right answer (the answer itself is in topicKeys); without it the teacher checks. */
  k?: boolean;
  /** Its number in the book ("18." printed on its picture); the problems are still in the topic's order. */
  no?: number;
}

/**
 * The numbers problems go by, in their order: always one after another, none twice, none going back. The book's own
 * («18.», read off its page or typed) when the whole list's run on like that (12, 13, 14…; one with no number of its
 * own goes on from the one before); otherwise 1, 2, 3… (a test's second part numbered from 1 again, a page added twice,
 * a problem moved or taken out).
 */
export function problemNos(ps: readonly {no?: number}[]): number[] {
  const first = ps[0]?.no;
  const run = typeof first === 'number' && ps.every((p, i) => p.no === undefined || p.no === first + i);
  return ps.map((_, i) => (run ? first + i : i + 1));
}
/** The number the `i`-th of `ps` goes by (see problemNos). */
export const problemNo = (ps: readonly {no?: number}[], i: number) => problemNos(ps)[i] ?? i + 1;

export const LETTER_CODES = ['A', 'B', 'C', 'D', 'E'] as const;
export type Letter = (typeof LETTER_CODES)[number];
export const LETTER_LABELS: Record<Letter, string> = {A: 'А', B: 'Б', C: 'В', D: 'Г', E: 'Д'};
/**
 * The letters a choice problem offers: those whose choice is written (a test of four has no Д), or all five when its
 * picture shows the choices.
 */
export function lettersOf(p: {choices?: Partial<Record<Letter, string>>}): readonly Letter[] {
  const written = LETTER_CODES.filter((l) => p.choices?.[l]?.trim());
  return written.length ? written : LETTER_CODES;
}

export interface Topic {
  id: string;
  title: string;
  intro?: string;
  published: boolean;
  /** Classes that see it; none = every class. */
  classes?: Record<string, true>;
  order: number;
  createdAt: number;
  lesson: Block[];
  problems: Problem[];
  /** Who saved it last (a stamp each editor makes up): an editor that didn't, doesn't write over it unasked. */
  edit?: string;
}

const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? v.filter(Boolean) : v && typeof v === 'object' ? Object.values(v) : []) as T[];

function parse(id: string, v: Partial<Topic> | null): Topic | null {
  if (!v || typeof v.title !== 'string') return null;
  return {
    id,
    title: v.title,
    intro: typeof v.intro === 'string' ? v.intro : undefined,
    published: v.published === true,
    classes: v.classes && typeof v.classes === 'object' ? v.classes : undefined,
    order: typeof v.order === 'number' ? v.order : (v.createdAt ?? 0),
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
    lesson: asArray<Block>(v.lesson).filter((b) => (b.t === 'text' && typeof b.text === 'string') || (b.t === 'img' && typeof b.img === 'string') || (b.t === 'vid' && typeof b.url === 'string')),
    problems: asArray<Problem>(v.problems).filter((p) => typeof p.id === 'string'),
    edit: typeof v.edit === 'string' ? v.edit : undefined,
  };
}

const parseAll = (v: unknown) =>
  Object.entries((v ?? {}) as Record<string, Partial<Topic>>)
    .flatMap(([id, t]) => parse(id, t) ?? [])
    .sort((a, b) => a.order - b.order);
// Kept on the device, which downloads only what has changed; read whole and live where the teacher edits them
// (useLiveTopics), and by no one signed in.
const live = sharedLive('topics', parseAll, [] as Topic[]);
const kept = keptLive('topics', 'topicSigs', parseAll, [] as Topic[]);
const waiting = {subscribe: () => () => {}, get: () => null};

/** Every topic the reader may see (the teacher: all, drafts too), in the teacher's order; null while loading. */
export function useTopics(): Topic[] | null {
  const s = useSession();
  const from = !s.ready ? waiting : s.user ? kept : live;
  return useSyncExternalStore(from.subscribe, from.get);
}

/** As useTopics, but the copy kept on the device is there before the database answers: for showing only, never write from it. */
export function useTopicsSeen(): Topic[] | null {
  const s = useSession();
  const from = !s.ready ? waiting : s.user ? kept : live;
  return useSyncExternalStore(from.subscribe, s.ready && s.user ? kept.getSeen : from.get);
}

// The teacher's page keeps the topics' signatures right (lib/keptLive), so everyone's devices know what has changed. For
// that it reads every topic whole: where topics are edited, and once a day wherever it is (what was changed outside the site).
let keeping: (() => void) | null = null;
const CHECKED = 'batnab.topicsChecked';
/** From now until the teacher signs out: every topic live, their signatures kept right. */
export function watchTopics() {
  if (!keeping) {
    keeping = keepSigs('topics', 'topicSigs');
    try {
      localStorage.setItem(CHECKED, String(Date.now()));
    } catch {
      // (Storage off: looked at on every visit.)
    }
  }
  kept.readWhole();
}
/** On every page of the teacher's: started when there are no signatures, or it is a day since this device last looked. */
export function keepTopicSigs() {
  let last = 0;
  try {
    last = Number(localStorage.getItem(CHECKED)) || 0;
  } catch {
    // (Storage off.)
  }
  if (!(Date.now() - last < 86_400_000)) watchTopics();
  const stop = onValue(
    ref(db, 'topicSigs'),
    (s) => s.exists() || watchTopics(),
    () => {},
  );
  return () => {
    stop();
    keeping?.();
    keeping = null;
  };
}
/** For the pages that edit topics: every topic as the database has it now, live; null until it has come. */
export function useLiveTopics(): Topic[] | null {
  const s = useSession();
  const on = s.ready && !!s.user;
  const from = on ? kept : waiting;
  const v = useSyncExternalStore(from.subscribe, on ? kept.getWhole : waiting.get);
  useEffect(() => {
    if (on && s.admin) watchTopics();
  }, [on, s.admin, s.user]);
  return v;
}

/** Whether a student of `classId` sees the topic. */
export const forClassOf = (t: Topic, classId: string | undefined) => t.published && (!t.classes || !Object.keys(t.classes).length || (!!classId && !!t.classes[classId]));

// ---- pictures ----

const images = new Map<string, Promise<string | null>>();
/** A topic picture (data URL), fetched once per visit. */
export function useTopicImage(tid: string, iid: string | undefined) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!iid) return;
    let live = true;
    const key = `${tid}/${iid}`;
    if (!images.has(key))
      images.set(
        key,
        get(ref(db, `topicImages/${key}`)).then(
          (s) => (typeof s.val() === 'string' ? s.val() : null),
          () => {
            images.delete(key);
            return null;
          },
        ),
      );
    images.get(key)!.then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [tid, iid]);
  return iid ? url : null;
}

/**
 * A picture made small enough for the database: the smaller of PNG (diagrams) and JPEG (photos), as sharp as fits in
 * `budget` characters. The teacher's pictures go up to 2400 px, so a page of text can still be read when zoomed in.
 * Too big, a photo first gives up a little JPEG quality (down to 0.7), and only then pixels: small writing stays
 * readable with fewer bits per pixel, not with fewer pixels.
 */
export async function compress(file: File, {max = 2400, quality = 0.9, budget = 900000} = {}) {
  const img = await loadImage(file);
  try {
    let scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    // (A photo's PNG is many times its budget: not made again once it is that far off.)
    let tryPng = true;
    for (let i = 0; i < 12; i++) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      const png = tryPng ? c.toDataURL('image/png') : '';
      if (png.length > budget * 4) tryPng = false;
      for (const q of [quality, quality - 0.1, quality - 0.2].filter((q, k) => k === 0 || q >= 0.69)) {
        const jpg = c.toDataURL('image/jpeg', q);
        const best = png && png.length < jpg.length ? png : jpg;
        if (best.length <= budget) return best;
      }
      scale *= 0.85;
    }
    throw new Error('Зураг хэт том байна. Жижиг зураг сонгоно уу.');
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

/** Stores a picture for the topic and returns its id (the topic itself is saved separately). */
export async function uploadTopicImage(tid: string, file: File) {
  const url = await compress(file);
  const iid = push(ref(db, `topicImages/${tid}`)).key!;
  await set(ref(db, `topicImages/${tid}/${iid}`), url);
  images.set(`${tid}/${iid}`, Promise.resolve(url));
  return iid;
}

export const imagesOf = (t: Pick<Topic, 'lesson' | 'problems'>) =>
  new Set([...t.lesson.flatMap((b) => (b.t === 'img' ? [b.img] : [])), ...t.problems.flatMap((p) => [p.img, p.solImg].filter((x): x is string => !!x))]);

// ---- the teacher ----

export const newId = () => push(ref(db, 'topics')).key!;

export async function createTopic(order: number) {
  const id = newId();
  await set(ref(db, `topics/${id}`), {title: 'Шинэ сэдэв', published: false, order, createdAt: serverTimestamp()});
  return id;
}

const clean = (s?: string) => (s?.trim() ? s.trim() : null);
/** A problem as stored: every field set (null for none; the database refuses undefined). */
const stored = (p: Problem, keyed: boolean) => ({
  id: p.id,
  text: p.text.trim(),
  img: p.img ?? null,
  kind: p.kind,
  choices: p.kind === 'choice' && p.choices && Object.values(p.choices).some((c) => c?.trim()) ? Object.fromEntries(Object.entries(p.choices).filter(([, c]) => c?.trim())) : null,
  sol: clean(p.sol),
  solImg: p.solImg ?? null,
  vid: clean(p.vid),
  k: keyed,
  no: typeof p.no === 'number' && p.no > 0 ? Math.round(p.no) : null,
});

/** Where each picture of a topic is: a problem's picture or solution picture, or the lesson. */
export function whereImages(t: Pick<Topic, 'lesson' | 'problems'>) {
  const at = new Map<string, {pid?: string; field?: 'img' | 'solImg'}>();
  for (const b of t.lesson) if (b.t === 'img') at.set(b.img, {});
  for (const p of t.problems) {
    if (p.img) at.set(p.img, {pid: p.id, field: 'img'});
    if (p.solImg) at.set(p.solImg, {pid: p.id, field: 'solImg'});
  }
  return at;
}

/** Pictures taken out are kept this long, to be put back. */
export const TRASH_DAYS = 30;

/**
 * The topic, its keys, and the pictures no longer used (gone) in one write; `edit` is this save's stamp and `prev` the
 * stamp of the version it was made from: the rules refuse it if another save came in since (then the editor asks). The
 * pictures gone are moved to topicTrash (with where they were, from `was`) rather than deleted.
 */
export async function saveTopic(t: Topic, keys: Record<string, string>, gone: string[], edit: string, prev: string | undefined, was?: Pick<Topic, 'lesson' | 'problems'>) {
  const where = was ? whereImages(was) : new Map();
  const trash: Record<string, unknown> = {};
  for (const iid of gone) {
    const img = (await get(ref(db, `topicImages/${t.id}/${iid}`)).catch(() => null))?.val();
    if (typeof img === 'string') trash[`topicTrash/${t.id}/${iid}`] = {img, at: serverTimestamp(), ...(where.get(iid) ?? {})};
  }
  return update(ref(db), {
    ...trash,
    [`topics/${t.id}`]: {
      title: t.title.trim().slice(0, 80) || 'Нэргүй сэдэв',
      intro: clean(t.intro),
      published: t.published,
      classes: t.classes && Object.keys(t.classes).length ? t.classes : null,
      order: t.order,
      createdAt: t.createdAt,
      lesson: t.lesson.filter((b) => (b.t === 'text' ? b.text.trim() : b.t === 'img' ? b.img : b.url.trim())).map((b) => (b.t === 'text' ? {t: 'text', text: b.text.trim()} : b.t === 'vid' ? {t: 'vid', url: b.url.trim()} : b)),
      problems: t.problems.map((p) => stored(p, !!keys[p.id])),
      edit,
      prev: prev ?? null,
    },
    [`topicKeys/${t.id}`]: Object.fromEntries(Object.entries(keys).filter(([pid, k]) => k && t.problems.some((p) => p.id === pid))),
    ...Object.fromEntries(gone.map((iid) => [`topicImages/${t.id}/${iid}`, null])),
  });
}

/** A copy of the topic (a draft, its pictures and answers too) for another class; returns the new id. */
export async function copyTopic(t: Topic, keys: Record<string, string>, order: number) {
  const id = newId();
  const ops: Record<string, unknown> = {};
  const map = new Map<string, string>();
  for (const iid of imagesOf(t)) {
    const url = (await get(ref(db, `topicImages/${t.id}/${iid}`))).val();
    if (typeof url !== 'string') continue;
    const nid = push(ref(db, `topicImages/${id}`)).key!;
    map.set(iid, nid);
    ops[`topicImages/${id}/${nid}`] = url;
  }
  const img = (i?: string) => (i ? (map.get(i) ?? null) : null);
  const pids = new Map(t.problems.map((p) => [p.id, newId()]));
  ops[`topics/${id}`] = {
    title: `${t.title} (хуулбар)`.slice(0, 80),
    intro: t.intro ?? null,
    published: false,
    classes: null,
    order,
    createdAt: serverTimestamp(),
    lesson: t.lesson.flatMap((b): Block[] => (b.t !== 'img' ? [b] : img(b.img) ? [{t: 'img', img: img(b.img)!}] : [])),
    problems: t.problems.map((p) => ({...stored(p, !!keys[p.id]), id: pids.get(p.id)!, img: img(p.img), solImg: img(p.solImg)})),
  };
  ops[`topicKeys/${id}`] = Object.fromEntries(Object.entries(keys).flatMap(([pid, k]) => (pids.has(pid) && k ? [[pids.get(pid)!, k]] : [])));
  await update(ref(db), ops);
  return id;
}

/** The topic with its pictures and keys, and (for these students) their answers, the teacher's marks, their photos. */
export const deleteTopic = (tid: string, uids: string[] = []) =>
  update(ref(db), {
    [`topics/${tid}`]: null,
    [`topicKeys/${tid}`]: null,
    [`topicImages/${tid}`]: null,
    [`topicTrash/${tid}`]: null,
    ...changed(uids, 'p'),
    ...Object.fromEntries(uids.flatMap((uid) => [`topicProgress/${uid}/${tid}`, `topicMarks/${uid}/${tid}`, `topicWork/${uid}/${tid}`, `topicRounds/${uid}/${tid}`, `timeOn/${uid}/p${tid}`].map((k) => [k, null]))),
  });

export interface Trashed {
  iid: string;
  img: string;
  at: number;
  pid?: string;
  field?: 'img' | 'solImg';
}

/** The pictures taken out of a topic in the last TRASH_DAYS (newest first); older ones are dropped as they're read. */
export function useTrash(tid: string) {
  return useLive(`topicTrash/${tid}`, (v) => {
    const all = Object.entries((v ?? {}) as Record<string, Partial<Trashed>>).flatMap(([iid, x]) =>
      typeof x?.img === 'string' ? [{iid, img: x.img, at: Number(x.at) || 0, ...(typeof x.pid === 'string' ? {pid: x.pid} : {}), ...(x.field === 'img' || x.field === 'solImg' ? {field: x.field} : {})}] : [],
    );
    return all.sort((a, b) => b.at - a.at);
  });
}

/** Drops the pictures kept longer than TRASH_DAYS. */
export function emptyOldTrash(tid: string, trash: Trashed[], now: number) {
  const old = trash.filter((x) => x.at && now - x.at > TRASH_DAYS * 86_400_000);
  return old.length ? update(ref(db), Object.fromEntries(old.map((x) => [`topicTrash/${tid}/${x.iid}`, null]))) : Promise.resolve();
}

/** Puts a picture back among the topic's (the editor then uses it again), out of the trash. */
export const untrash = (tid: string, x: Trashed) => update(ref(db), {[`topicImages/${tid}/${x.iid}`]: x.img, [`topicTrash/${tid}/${x.iid}`]: null});

export const setTopicOrder = (a: Topic, b: Topic) => update(ref(db), {[`topics/${a.id}/order`]: b.order, [`topics/${b.id}/order`]: a.order});

export const resetProgress = (uid: string, tid: string) =>
  update(ref(db), {...changed([uid], 'p'), [`topicProgress/${uid}/${tid}`]: null, [`topicMarks/${uid}/${tid}`]: null, [`topicWork/${uid}/${tid}`]: null, [`topicRounds/${uid}/${tid}`]: null, [`timeOn/${uid}/p${tid}`]: null});

/** The teacher's copy of a topic's keys; null while loading. */
export function useTopicKeys(tid: string) {
  const [keys, setKeys] = useState<Record<string, string> | null>(null);
  const signIns = useSignIns();
  useEffect(
    () =>
      onValue(
        ref(db, `topicKeys/${tid}`),
        (s) => setKeys((s.val() ?? {}) as Record<string, string>),
        () => setKeys({}),
      ),
    [tid, signIns],
  );
  return keys;
}

// ---- answers ----

/** Written answers are compared without spaces or case, with "," and "." the same. */
export const normalize = (a: string) => a.trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').slice(0, 40);

/** tid → pid → the first answer (`w`: a photo of the working came with it). */
export type Progress = Record<string, Record<string, {a: string; at: number; w?: boolean}>>;

/** A student's answers in every topic (topicProgress/{uid}); null while loading. */
export function useProgress(uid: string | undefined) {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onValue(
      ref(db, `topicProgress/${uid}`),
      (s) => setP((s.val() ?? {}) as Progress),
      () => setP({}),
    );
  }, [uid]);
  return uid ? p : {};
}

// How many problems of each topic one has answered, as last seen on this device. The kept topics are shown before the answers
// have come: with these the list stands in its right order at once, and doesn't move under the finger a moment later.
const DONE = 'batnab.done';
const doneSeen = (uid: string): Record<string, number> | null => {
  try {
    const s = JSON.parse(localStorage.getItem(DONE) ?? 'null') as {uid?: unknown; n?: Record<string, number>} | null;
    return s?.uid === uid && s.n ? s.n : null;
  } catch {
    return null;
  }
};

/**
 * Topic id → how many of its problems are answered; null until that is known (from the answers, or before them from here).
 * Before the answers, a topic not in it may still have been begun on another device: say nothing of it, neither 0 nor «Шинэ».
 */
export function useDone(uid: string | undefined, topics: Topic[] | null, progress: Progress | null): Record<string, number> | null {
  const n = useMemo(() => {
    if (!topics) return null;
    if (!progress) return uid ? doneSeen(uid) : null;
    return Object.fromEntries(topics.flatMap((t) => [[t.id, t.problems.filter((p) => progress[t.id]?.[p.id]).length] as const]).filter(([, d]) => d));
  }, [uid, topics, progress]);
  // (Nothing answered is kept too: such a student's list needn't wait for the answers the next time.)
  const text = uid && progress && n ? JSON.stringify({uid, n}) : '';
  useEffect(() => {
    try {
      if (text) localStorage.setItem(DONE, text);
    } catch {
      // (No room or not allowed: the count comes with the answers, as before.)
    }
  }, [text]);
  return n;
}

/** Everyone's answers, for the teacher (`on` false: not read): kept on their device, live (lib/students). */
export const useAllProgress = (on = true) => useAnswers(on) as Record<string, Progress> | null;

// ---- the teacher's checking ----

export interface Mark {
  ok: boolean;
  at: number;
  note?: string;
}
/** tid → pid → mark. */
export type Marks = Record<string, Record<string, Mark>>;

/** The teacher's marks on a student's answers; null while loading. */
export function useMarks(uid: string | undefined) {
  const [m, setM] = useState<Marks | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onValue(
      ref(db, `topicMarks/${uid}`),
      (s) => setM((s.val() ?? {}) as Marks),
      () => setM({}),
    );
  }, [uid]);
  return uid ? m : {};
}

/** Every student's marks (uid → tid → pid), for the teacher (`on` false: not read). */
export function useAllMarks(on = true) {
  const [m, setM] = useState<Record<string, Marks> | null>(null);
  const signIns = useSignIns();
  useEffect(
    () =>
      on
        ? onValue(
            ref(db, 'topicMarks'),
            (s) => setM((s.val() ?? {}) as Record<string, Marks>),
            () => setM({}),
          )
        : undefined,
    [on, signIns],
  );
  return m;
}

/** Every topic's keys, for the teacher (`on` false: not read). */
export const useAllTopicKeys = (on = true) => useLive(on ? 'topicKeys' : null, (v) => (v ?? {}) as Record<string, Record<string, string>>);

/**
 * Marks these students' answers to a problem right or wrong (null takes the mark back). A note given (empty to take it
 * off) replaces each one's; none given (a whole group marked at once) keeps the notes they have.
 */
export function setMarks(uids: string[], tid: string, pid: string, ok: boolean | null, note?: string) {
  const ops: Record<string, unknown> = {};
  for (const uid of uids) {
    const at = `topicMarks/${uid}/${tid}/${pid}`;
    if (ok === null) {
      ops[at] = null;
      continue;
    }
    ops[`${at}/ok`] = ok;
    ops[`${at}/at`] = serverTimestamp();
    if (note !== undefined) ops[`${at}/note`] = note.trim() ? note.trim().slice(0, 300) : null;
  }
  return ok === null ? update(ref(db), ops) : kicked(update(ref(db), ops));
}

/**
 * How an answer went: the teacher's mark first, else against the key (an answer sent before the key was given is
 * compared as written answers are); null while it waits for the teacher.
 */
export const verdict = (a: string | undefined, key: string | null | undefined, mark?: Mark | null) => (mark ? mark.ok : key ? a === key || (a !== undefined && normalize(a) === key) : null);

/**
 * A student's photo of their working: 1800 px across and more squeezed than the teacher's pictures (there are many of
 * them, kept for good), which a page of handwriting reads well at (a phone's photo of a page: ~170 KB).
 */
const WORK = {max: 1800, quality: 0.75, budget: 400000};

/** Records the student's first answer (kept on the phone until it is saved, lib/outbox), then reads the key (allowed only now). */
export async function answer(tid: string, pid: string, a: string, work?: File) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Нэвтэрнэ үү');
  if (!work) await sendKept(uid, `p:${tid}/${pid}`, {[`topicProgress/${uid}/${tid}/${pid}`]: {a, at: serverTimestamp()}});
  else {
    // The photo and the answer in one write: neither without the other.
    const img = await compress(work, WORK);
    await sendKept(uid, `p:${tid}/${pid}`, {
      [`topicWork/${uid}/${tid}/${pid}`]: {img, at: serverTimestamp()},
      [`topicProgress/${uid}/${tid}/${pid}`]: {a, at: serverTimestamp(), w: true},
    });
  }
  return readKey(tid, pid);
}

/** A photo of the working added to an answer already sent (or put in place of the one sent), while it waits for the teacher. */
export async function sendWork(tid: string, pid: string, file: File) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Нэвтэрнэ үү');
  const img = await compress(file, WORK);
  await sendKept(uid, `w:${tid}/${pid}`, {[`topicWork/${uid}/${tid}/${pid}`]: {img, at: serverTimestamp()}, [`topicProgress/${uid}/${tid}/${pid}/w`]: true});
  return img;
}

// ---- doing a topic again from the start ----

/** Each time after the first: n (2, 3…) → pid → the answer. */
export type Rounds = Record<string, Record<string, {a: string; at: number}>>;

/** The student's later times at a topic; null while loading. */
export const useRounds = (uid: string | undefined, tid: string) => useLive(uid ? `topicRounds/${uid}/${tid}` : null, (v) => (v ?? {}) as Rounds);

/** Everyone's later times (uid → tid → rounds), for the teacher (`on` false: not read). */
export const useAllRounds = (on = true) => useLive(on ? 'topicRounds' : null, (v) => (v ?? {}) as Record<string, Record<string, Rounds>>);

/** Records an answer in time n (≥ 2) at the topic, then reads the key. */
export async function answerRound(tid: string, pid: string, n: number, a: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Нэвтэрнэ үү');
  await sendKept(uid, `r:${tid}/${n}/${pid}`, {[`topicRounds/${uid}/${tid}/${n}/${pid}`]: {a, at: serverTimestamp()}});
  return readKey(tid, pid);
}

/** A student's photo of their working (theirs, or anyone's for the teacher), kept up to date (replaced while it
 * waits): undefined while loading, null if none. */
export function useWork(uid: string | undefined, tid: string, pid: string) {
  const k = `${uid}/${tid}/${pid}`;
  const [state, setState] = useState<{k: string; v: string | null} | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onValue(
      ref(db, `topicWork/${k}/img`),
      (s) => setState({k, v: typeof s.val() === 'string' ? (s.val() as string) : null}),
      () => setState({k, v: null}),
    );
  }, [k, uid]);
  return state?.k === k ? state.v : undefined;
}

const keyCache = new Map<string, string | null>();
/** One problem's key: the teacher may always read it, a student once they have answered. */
export async function readKey(tid: string, pid: string) {
  const k = `${tid}/${pid}`;
  if (keyCache.has(k)) return keyCache.get(k)!;
  const v = (await get(ref(db, `topicKeys/${k}`))).val();
  const key = typeof v === 'string' ? v : null;
  // "No key" isn't kept: the teacher may give one while the page is open.
  if (key !== null) keyCache.set(k, key);
  return key;
}
