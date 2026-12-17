// The problem bank («Бодлого» in the teacher's dashboard, «Бодлогын сан» for students): problems kept in folders (folders
// in folders too), cut from photographed pages or PDFs (by the agent or on the device), and taken into a topic when
// needed («Сангаас нэмэх» in the topic editor copies them, pictures and right answers with them). The teacher writes it;
// a folder the teacher publishes is open to students, who solve its problems.
//   bankFolders/{fid} = {name, parent ('' at the top), at, published? (true: open to students)}
//   bankProblems/{fid}/{pid} = {text, img? (bankImages id), kind: 'choice' | 'answer' | 'boxes', choices? {A–E},
//                              boxes? (a part-2 problem's cells, «a bc de»), no? (its number in the book), at}: students
//                              read a published folder's
//   bankKeys/{fid}/{pid} = the right answer (a letter code, the written answer, or a part-2 problem's digits «2 31 -5»):
//                          a student reads it only once they have answered (an older problem may still carry it as
//                          bankProblems/…/key: moved here)
//   bankAnswers/{uid}/{pid} = {a, at, fid}: a student's answer, once
//   bankStats/{fid}/{pid} = {n (students who answered), ok (of them, right)}: worked out on the teacher's dashboard from
//                           the answers and right answers, for students to read once they have answered
//   bankImages/{iid} = a picture (data URL), as topicImages holds them
import {equalTo, get, onValue, orderByChild, push, query, ref, serverTimestamp, set, update} from 'firebase/database';
import {useEffect, useState} from 'react';
import {auth, db} from './firebase';
import {useLive, useSignIns} from './live';
import {compress, LETTER_CODES, normalize, verdict, type Letter, type Problem} from './topics';

/**
 * How a bank problem is answered: «choice» А–Д, «answer» written, or «boxes» as the ЭЕШ's second part has it: cells
 * a, b, c… each holding one digit or a minus sign, some cells making one number together ([bc] = 31).
 */
export type BankKind = Problem['kind'] | 'boxes';

export interface BankFolder {
  id: string;
  name: string;
  parent: string;
  at: number;
  /** Open to students. */
  published: boolean;
}

export interface BankProblem {
  id: string;
  folder: string;
  text: string;
  img?: string;
  kind: BankKind;
  choices?: Partial<Record<Letter, string>>;
  /** A part-2 problem's cells, «a bc de» (a number of its own each). */
  boxes?: string;
  key?: string;
  /** Still kept in the problem itself (from before keys had their own place): moved out when seen. */
  oldKey?: boolean;
  no?: number;
  at: number;
}

export const MAX_NAME = 80;

// ---- part-2 problems: cells a, b, c… ----

const isLayout = (v: unknown): v is string => typeof v === 'string' && /^[a-z]+( [a-z]+)*$/.test(v) && v.length <= 60;

/** The most cells a part-2 problem has: a to z. */
export const MAX_CELLS = 26;

/**
 * A part-2 right answer as the teacher types it: digits and minus signs, a space between the numbers («2 31 -5»: a=2,
 * bc=31, de=−5); «a=2, bc=31» and «−» read as well. At most 26 cells (a–z) and 40 characters (what the database keeps).
 */
export function cleanBoxes(s: string) {
  let cells = 0;
  const out = s
    .replace(/[a-z]+\s*=/gi, ' ')
    .replace(/[−–—]/g, '-')
    .replace(/[^0-9\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[0-9-]/g, (c) => (++cells <= MAX_CELLS ? c : ''));
  return out.slice(0, 40).replace(/\s+/g, ' ').trim();
}

/** The cells of a part-2 right answer: «2 31 -5» → «a bc de». */
export const boxLayout = (key: string) => {
  let i = 0;
  return key
    .split(' ')
    .filter(Boolean)
    .map((g) => [...g].map(() => String.fromCharCode(97 + Math.min(25, i++))).join(''))
    .join(' ');
};

/** The numbers (groups of cells) of a part-2 problem's answer that are right, out of how many. */
export function boxScore(a: string, key: string) {
  const want = key.split(' ');
  const got = a.split(' ');
  return {right: want.filter((g, i) => got[i] === g).length, total: want.length};
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const parseFolders = (v: unknown): BankFolder[] =>
  Object.entries((v ?? {}) as Record<string, {name?: unknown; parent?: unknown; at?: unknown; published?: unknown}>)
    .flatMap(([id, f]) => (f && typeof f.name === 'string' ? [{id, name: f.name, parent: str(f.parent), at: num(f.at), published: f.published === true}] : []))
    .sort((a, b) => a.name.localeCompare(b.name, 'mn', {numeric: true}));

/** Every folder, by name (the teacher's). */
export const useBankFolders = (on = true) => useLive(on ? 'bankFolders' : null, parseFolders);

function parseProblem(folder: string, id: string, v: unknown, key?: unknown): BankProblem | null {
  const p = v as Record<string, unknown> | null;
  if (!p || typeof p !== 'object' || typeof p.text !== 'string') return null;
  const c = (p.choices ?? {}) as Record<string, unknown>;
  const choices = Object.fromEntries(LETTER_CODES.filter((k) => typeof c[k] === 'string').map((k) => [k, c[k] as string]));
  return {
    id,
    folder,
    text: p.text,
    img: str(p.img) || undefined,
    kind: p.kind === 'answer' || p.kind === 'boxes' ? p.kind : 'choice',
    ...(Object.keys(choices).length ? {choices} : {}),
    ...(p.kind === 'boxes' && isLayout(p.boxes) ? {boxes: p.boxes} : {}),
    key: str(key) || str(p.key) || undefined,
    ...(str(p.key) ? {oldKey: true} : {}),
    no: num(p.no) || undefined,
    at: num(p.at),
  };
}

// As added: page after page, each in the book's order (ids made in one go come in order). Not by number: a test's second
// part numbered from 1 again (2.1, 2.2, … as 1, 2, …) would land among the first part's.
const inOrder = (a: BankProblem, b: BankProblem) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every folder's problems with their right answers: folder id → its problems, in the book's order (then as added). */
export function useBankProblems(on = true) {
  const raw = useLive(on ? 'bankProblems' : null, (v) => (v ?? {}) as Record<string, Record<string, unknown>>);
  const keys = useLive(on ? 'bankKeys' : null, (v) => (v ?? {}) as Record<string, Record<string, unknown>>);
  if (!raw || !keys) return null;
  return Object.fromEntries(
    Object.entries(raw).map(([fid, ps]) => [
      fid,
      Object.entries(ps ?? {})
        .flatMap(([pid, p]) => parseProblem(fid, pid, p, keys[fid]?.[pid]) ?? [])
        .sort(inOrder),
    ]),
  ) as Record<string, BankProblem[]>;
}

/**
 * Right answers still kept in the problems (from before they had their own place, where students can't read them):
 * moved to bankKeys, in one write. Done before a folder is published, and whenever the teacher opens the bank.
 */
export function moveOldKeys(ps: BankProblem[]) {
  const ops: Record<string, unknown> = {};
  for (const p of ps)
    if (p.oldKey) {
      ops[`bankKeys/${p.folder}/${p.id}`] = p.key ?? null;
      ops[`bankProblems/${p.folder}/${p.id}/key`] = null;
    }
  return Object.keys(ops).length ? update(ref(db), ops) : Promise.resolve();
}

/** A folder opened to students, or closed again (its problems' old right answers moved out of reach first). */
export const setPublished = (folder: BankFolder, ps: BankProblem[], on: boolean) =>
  moveOldKeys(ps).then(() => set(ref(db, `bankFolders/${folder.id}/published`), on ? true : null));

/** The folders inside `fid`, every level down (for counting and deleting). */
export function within(folders: BankFolder[], fid: string): BankFolder[] {
  const kids = folders.filter((f) => f.parent === fid);
  return kids.flatMap((k) => [k, ...within(folders, k.id)]);
}

/** The way from the top to `fid`: its folder, its folder's folder… */
export function pathTo(folders: BankFolder[], fid: string) {
  const out: BankFolder[] = [];
  for (let f = folders.find((x) => x.id === fid); f && out.length < 30; f = folders.find((x) => x.id === f!.parent)) out.unshift(f);
  return out;
}

export async function addFolder(name: string, parent: string) {
  const id = push(ref(db, 'bankFolders')).key!;
  await set(ref(db, `bankFolders/${id}`), {name: name.trim().slice(0, MAX_NAME), parent, at: serverTimestamp()});
  return id;
}

export const renameFolder = (fid: string, name: string) => set(ref(db, `bankFolders/${fid}/name`), name.trim().slice(0, MAX_NAME));

/** A folder with everything in it (its folders, their problems and pictures), in one write. */
export function deleteFolder(folders: BankFolder[], problems: Record<string, BankProblem[]>, fid: string) {
  const gone = [fid, ...within(folders, fid).map((f) => f.id)];
  const ops: Record<string, null> = {};
  for (const id of gone) {
    ops[`bankFolders/${id}`] = null;
    ops[`bankProblems/${id}`] = null;
    ops[`bankKeys/${id}`] = null;
    ops[`bankStats/${id}`] = null;
    for (const p of problems[id] ?? []) if (p.img) ops[`bankImages/${p.img}`] = null;
  }
  return update(ref(db), ops);
}

// ---- ЭЕШ materials: folders by year and variant («ЭЕШ 2025 · A хувилбар», «ЭШ-2025-Математик-А-хувилбар», or a
// year's folder «2025» with «A хувилбар» in it) ----

/** The variants' letters in their order (А, Б, В… mean the same: the first, the second, the third…). */
export const VARIANTS = 'ABCDE';
const CYRILLIC = 'АБВГД';
/** A name's words: «ЭШ-2025-Математик-А-хувилбар» → ЭШ, 2025, Математик, А, хувилбар. */
const words = (name: string) => name.trim().split(/[\s\-_.·,/|›]+/).filter(Boolean);
/** The year in a folder's name («2025», «2025 он», «ЭШ-2025-…»). */
export const yearOf = (name: string) =>
  words(name)
    .map((w) => /^((?:19|20)\d\d)(он)?$/i.exec(w)?.[1])
    .find(Boolean);
/** The variant in a folder's name, by its place (0: A or А, 1: B or Б, 2: C or В…): a word of one letter. */
export function variantOf(name: string) {
  for (const w of words(name)) {
    if (w.length !== 1) continue;
    const u = w.toUpperCase();
    const i = VARIANTS.includes(u) ? VARIANTS.indexOf(u) : CYRILLIC.indexOf(u);
    if (i >= 0) return i;
  }
  return undefined;
}

export interface ExamRow {
  year: string;
  /** The year's own folder, when its variants are folders in it. */
  folder?: BankFolder;
  cells: {v: number; folder: BankFolder}[];
}

/**
 * The folders in `at` that are ЭЕШ variants (their names say the year and the variant, or a year's folder holds
 * them), as a table: the years (newest first), each with its variants; every variant there is (the columns); and the
 * other folders. Null when fewer than two variants are there.
 */
export function examGrid(folders: BankFolder[], at: string) {
  const kids = folders.filter((f) => f.parent === at);
  const rows = new Map<string, ExamRow>();
  const used = new Set<string>();
  const put = (year: string, v: number, folder: BankFolder) => {
    const row = rows.get(year) ?? {year, cells: []};
    rows.set(year, row);
    if (row.cells.some((c) => c.v === v)) return false;
    row.cells.push({v, folder});
    return true;
  };
  for (const k of kids) {
    const year = yearOf(k.name);
    if (!year) continue;
    const v = variantOf(k.name);
    if (v !== undefined) {
      if (put(year, v, k)) used.add(k.id);
      continue;
    }
    // A year's folder: the variants in it.
    let any = false;
    for (const f of folders.filter((x) => x.parent === k.id)) {
      const fv = variantOf(f.name);
      if (fv !== undefined) any = put(year, fv, f) || any;
    }
    if (any) {
      used.add(k.id);
      rows.get(year)!.folder = k;
    }
  }
  const list = [...rows.values()].filter((r) => r.cells.length).sort((a, b) => b.year.localeCompare(a.year));
  if (list.reduce((n, r) => n + r.cells.length, 0) < 2) return null;
  const columns = [...new Set(list.flatMap((r) => r.cells.map((c) => c.v)))].sort((a, b) => a - b);
  return {rows: list, columns, rest: kids.filter((k) => !used.has(k.id))};
}

/**
 * The folder for one ЭЕШ variant in `at`: the one there already (its name saying the year and variant, or in the
 * year's folder), else a new «ЭЕШ 2025 · A хувилбар». Returns its id.
 */
export async function examFolder(folders: BankFolder[], at: string, year: string, v: number) {
  for (const k of folders.filter((f) => f.parent === at && yearOf(f.name) === year)) {
    const kv = variantOf(k.name);
    if (kv === v) return k.id;
    const inner = kv === undefined && folders.find((f) => f.parent === k.id && variantOf(f.name) === v);
    if (inner) return inner.id;
  }
  return addFolder(`ЭЕШ ${year} · ${VARIANTS[v]} хувилбар`, at);
}

// ---- how the class did on each problem (bankStats) ----

/** Every student's answers (the teacher's): student → problem → answer. */
export const useAllBankAnswers = (on: boolean) =>
  useLive(on ? 'bankAnswers' : null, (v) => (v ?? {}) as Record<string, Record<string, {a?: unknown; at?: unknown; fid?: unknown} | null> | null>);

export interface ProblemStat extends BankStat {
  /** How many picked each letter (a choice problem's). */
  picks: Record<string, number>;
}

/** How the class did on each problem: problem id → who answered, how many right (when it has a right answer), picks. */
export function classStats(problems: BankProblem[], answers: ReturnType<typeof useAllBankAnswers>) {
  const byId = new Map(problems.map((p) => [p.id, p]));
  const out: Record<string, ProblemStat> = {};
  for (const mine of Object.values(answers ?? {}))
    for (const [pid, x] of Object.entries(mine ?? {})) {
      const p = byId.get(pid);
      if (!p || !x || typeof x.a !== 'string') continue;
      const s = (out[pid] ??= {n: 0, ok: 0, picks: {}});
      s.n++;
      if (p.key && verdict(x.a, p.key)) s.ok++;
      if (p.kind === 'choice') s.picks[x.a] = (s.picks[x.a] ?? 0) + 1;
    }
  return out;
}

/**
 * The class's results kept where students can read them (bankStats), changed only where they differ from `now`:
 * problems with a right answer and at least one student's answer. Done from the teacher's dashboard.
 */
export function saveStats(problems: BankProblem[], stats: Record<string, ProblemStat>, now: Record<string, Record<string, BankStat>>) {
  const ops: Record<string, unknown> = {};
  const want = new Map(problems.filter((p) => p.key && stats[p.id]?.n).map((p) => [`${p.folder}/${p.id}`, stats[p.id]]));
  for (const [at, s] of want) {
    const [fid, pid] = at.split('/');
    const was = now[fid]?.[pid];
    if (!was || was.n !== s.n || was.ok !== s.ok) ops[`bankStats/${at}`] = {n: s.n, ok: s.ok};
  }
  for (const [fid, ps] of Object.entries(now)) for (const pid of Object.keys(ps)) if (!want.has(`${fid}/${pid}`)) ops[`bankStats/${fid}/${pid}`] = null;
  return Object.keys(ops).length ? update(ref(db), ops) : Promise.resolve();
}

/** Every folder's class results as kept (the teacher's). */
export const useSavedStats = (on: boolean) =>
  useLive(on ? 'bankStats' : null, (v) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).map(([fid, x]) => [fid, parseStats(fid, x)])) as Record<string, Record<string, BankStat>>);

/** A picture into the bank; returns its id. */
export async function uploadBankImage(file: File) {
  const url = await compress(file);
  const iid = push(ref(db, 'bankImages')).key!;
  await set(ref(db, `bankImages/${iid}`), url);
  images.set(iid, Promise.resolve(url));
  return iid;
}

/** Problems cut from a page, with their right answers, into a folder. */
export function addProblems(fid: string, ps: Problem[], keys: Record<string, string>) {
  const ops: Record<string, unknown> = {};
  for (const p of ps) {
    const choices = p.choices && Object.values(p.choices).some(Boolean) ? p.choices : null;
    ops[`bankProblems/${fid}/${p.id}`] = {text: p.text, img: p.img ?? null, kind: p.kind, choices, no: p.no ?? null, at: serverTimestamp()};
    if (keys[p.id]) ops[`bankKeys/${fid}/${p.id}`] = keys[p.id];
  }
  return update(ref(db), ops);
}

/** A problem's right answer set (a part-2 problem's cells with it, from how many digits each number has). */
export function setKey(p: BankProblem, key: string) {
  const k = p.kind === 'boxes' ? cleanBoxes(key) : key;
  return update(ref(db), {
    [`bankKeys/${p.folder}/${p.id}`]: k || null,
    ...(p.kind === 'boxes' ? {[`bankProblems/${p.folder}/${p.id}/boxes`]: k ? boxLayout(k) : null} : {}),
    ...(p.oldKey ? {[`bankProblems/${p.folder}/${p.id}/key`]: null} : {}),
  });
}
export const setKind = (p: BankProblem, kind: BankKind) =>
  update(ref(db), {
    [`bankProblems/${p.folder}/${p.id}/kind`]: kind,
    [`bankProblems/${p.folder}/${p.id}/boxes`]: null,
    [`bankProblems/${p.folder}/${p.id}/key`]: null,
    [`bankKeys/${p.folder}/${p.id}`]: null,
  });

/** Problems moved to another folder (their pictures stay where they are). */
export function moveProblems(ps: BankProblem[], to: string) {
  const ops: Record<string, unknown> = {};
  for (const p of ps) {
    if (p.folder === to) continue;
    ops[`bankProblems/${p.folder}/${p.id}`] = null;
    ops[`bankKeys/${p.folder}/${p.id}`] = null;
    ops[`bankStats/${p.folder}/${p.id}`] = null;
    ops[`bankProblems/${to}/${p.id}`] = {text: p.text, img: p.img ?? null, kind: p.kind, choices: p.choices ?? null, boxes: p.boxes ?? null, no: p.no ?? null, at: p.at || serverTimestamp()};
    ops[`bankKeys/${to}/${p.id}`] = p.key ?? null;
  }
  return update(ref(db), ops);
}

export function deleteProblems(ps: BankProblem[]) {
  const ops: Record<string, null> = {};
  for (const p of ps) {
    ops[`bankProblems/${p.folder}/${p.id}`] = null;
    ops[`bankKeys/${p.folder}/${p.id}`] = null;
    ops[`bankStats/${p.folder}/${p.id}`] = null;
    if (p.img) ops[`bankImages/${p.img}`] = null;
  }
  return update(ref(db), ops);
}

const images = new Map<string, Promise<string | null>>();
/** A bank picture, fetched once per visit. */
export function bankImage(iid: string) {
  if (!images.has(iid))
    images.set(
      iid,
      get(ref(db, `bankImages/${iid}`)).then(
        (s) => (typeof s.val() === 'string' ? s.val() : null),
        () => {
          images.delete(iid);
          return null;
        },
      ),
    );
  return images.get(iid)!;
}

export function useBankImage(iid: string | undefined) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!iid) return;
    let live = true;
    void bankImage(iid).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [iid]);
  return iid ? url : null;
}

/**
 * Bank problems as a topic's: new ids, their pictures copied into the topic's (so the topic never depends on the bank),
 * their right answers as the topic's answers. `onUploaded` hears of each picture copied (the editor deletes those the
 * topic ends up not using).
 */
export async function toTopic(tid: string, ps: BankProblem[], newId: () => string, onUploaded: (iid: string) => void) {
  const out: Problem[] = [];
  const keys: Record<string, string> = {};
  for (const p of ps) {
    let img: string | undefined;
    if (p.img) {
      const url = await bankImage(p.img);
      if (!url) throw new Error(`${p.no ?? ''}-р бодлогын зураг олдсонгүй.`.trim());
      img = push(ref(db, `topicImages/${tid}`)).key!;
      await set(ref(db, `topicImages/${tid}/${img}`), url);
      onUploaded(img);
    }
    const id = newId();
    // A topic has no cells: a part-2 problem is answered there by writing its digits one after another («2315»).
    const boxes = p.kind === 'boxes';
    const text = boxes ? [p.text, `Хариултаа ${p.boxes ? p.boxes.replace(/ /g, '').split('').join(', ') : 'a, b, c…'} нүдний дарааллаар залгаж бичнэ.`].filter(Boolean).join('\n\n') : p.text;
    out.push({id, text, kind: p.kind === 'boxes' ? 'answer' : p.kind, ...(img ? {img} : {}), ...(p.choices && !boxes ? {choices: p.choices} : {}), ...(p.no ? {no: p.no} : {})});
    if (p.key) keys[id] = boxes ? normalize(p.key) : p.key;
  }
  return {problems: out, keys};
}

// ---- students: the published folders, their problems, their answers ----

/** The folders open to students (only these can be read), every one of whose folders above is open too. */
export function usePublishedFolders(on = true) {
  const [state, setState] = useState<{folders: BankFolder[]} | null>(null);
  useEffect(() => {
    if (!on) return;
    return onValue(
      query(ref(db, 'bankFolders'), orderByChild('published'), equalTo(true)),
      (s) => {
        const all = parseFolders(s.val());
        const open = new Set(all.map((f) => f.id));
        // A folder shows when the way to it is open all along.
        const shown = (f: BankFolder): boolean => !f.parent || (open.has(f.parent) && shown(all.find((x) => x.id === f.parent)!));
        setState({folders: all.filter(shown)});
      },
      () => setState({folders: []}),
    );
  }, [on]);
  return state?.folders ?? null;
}

const parseOpen = (fid: string) => (v: unknown) =>
  Object.entries((v ?? {}) as Record<string, unknown>)
    .flatMap(([pid, p]) => parseProblem(fid, pid, p) ?? [])
    .map((p) => ({...p, key: undefined, oldKey: undefined}))
    .sort(inOrder);

/** One open folder's problems, in the book's order (no right answers: those come after answering). */
export const useFolderProblems = (fid: string | null) => useLive(fid ? `bankProblems/${fid}` : null, parseOpen(fid ?? ''));

/** Several folders' paths read live at once: folder id → what `parse` makes of it (null until every one is in). */
function useEach<T>(fids: string[] | null, path: (fid: string) => string, parse: (fid: string, v: unknown) => T) {
  const list = fids ? [...new Set(fids)].sort().join(',') : null;
  const key = `${useSignIns()}|${list}`;
  const [state, setState] = useState<{key: string; map: Record<string, T>; left: number} | null>(null);
  useEffect(() => {
    if (list === null) return;
    const ids = list ? list.split(',') : [];
    const map: Record<string, T> = {};
    const emit = () => setState({key, map: {...map}, left: ids.filter((f) => !(f in map)).length});
    if (!ids.length) emit();
    const stops = ids.map((fid) =>
      onValue(
        ref(db, path(fid)),
        (s) => {
          map[fid] = parse(fid, s.val());
          emit();
        },
        () => {
          map[fid] = parse(fid, null);
          emit();
        },
      ),
    );
    return () => stops.forEach((f) => f());
    // `path` and `parse` are plain functions of the folder; new ones each render don't need new listeners.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return list !== null && state?.key === key && state.left === 0 ? state.map : null;
}

/** Open folders' problems (as useFolderProblems), folder id → its problems: for today's ten, progress, counts. */
export const useProblemsOf = (fids: string[] | null) => useEach(fids, (f) => `bankProblems/${f}`, (f, v) => parseOpen(f)(v));

export interface BankStat {
  n: number;
  ok: number;
}
const parseStats = (_: string, v: unknown) =>
  Object.fromEntries(
    Object.entries((v ?? {}) as Record<string, {n?: unknown; ok?: unknown} | null>).flatMap(([pid, x]) => (x && num(x.n) > 0 ? [[pid, {n: num(x.n), ok: Math.min(num(x.n), num(x.ok))}]] : [])),
  ) as Record<string, BankStat>;

/** How the class did on open folders' problems: folder id → problem id → {n, ok}. */
export const useStatsOf = (fids: string[] | null) => useEach(fids, (f) => `bankStats/${f}`, parseStats);

export interface BankAnswer {
  a: string;
  at: number;
  fid: string;
}

/** A student's answers in the bank: problem id → answer. */
export const useBankAnswers = (uid: string | null | undefined) =>
  useLive(uid ? `bankAnswers/${uid}` : null, (v) =>
    Object.fromEntries(
      Object.entries((v ?? {}) as Record<string, {a?: unknown; at?: unknown; fid?: unknown} | null>).flatMap(([pid, x]) =>
        x && typeof x.a === 'string' ? [[pid, {a: x.a, at: num(x.at), fid: str(x.fid)}]] : [],
      ),
    ) as Record<string, BankAnswer>,
  );

/** A student answers a problem (once), then reads its right answer: null when the teacher hasn't given one. */
export async function answerBank(uid: string, p: BankProblem, a: string) {
  await set(ref(db, `bankAnswers/${uid}/${p.id}`), {a: a.slice(0, 300), at: serverTimestamp(), fid: p.folder});
  return bankKey(p);
}

const keyReads = new Map<string, Promise<string | null>>();
/** A problem's right answer, once the student has answered it (null: none given); read once per visit and person. */
export function bankKey(p: Pick<BankProblem, 'folder' | 'id'>) {
  const path = `${p.folder}/${p.id}`;
  const at = `${auth.currentUser?.uid ?? ''}|${path}`;
  if (!keyReads.has(at))
    keyReads.set(
      at,
      get(ref(db, `bankKeys/${path}`)).then(
        (s) => (typeof s.val() === 'string' ? (s.val() as string) : null),
        () => {
          keyReads.delete(at);
          return null;
        },
      ),
    );
  return keyReads.get(at)!;
}
