// The teacher's backup ("Нөөц"): everything in the database the teacher can read, in one JSON file, and chosen
// parts of such a file put back. Putting back works record by record (a topic, a student, one result…): what the
// file has goes back to how it was then; what was added since stays. The sign-in accounts themselves (passwords) are
// not in the database, so they are neither saved nor put back.
import {get, ref, update} from 'firebase/database';
import {db} from './firebase';
import {isDrawn} from './avatars';
import {changed} from './students';

/** Every part saved: [the database node, how deep its records are (topics/{tid}: 1, results/{uid}/{test}/{id}: 3)]. */
const NODES: [string, number][] = [
  ['settings', 1],
  ['agentNotes', 1],
  ['classes', 1],
  ['users', 1],
  ['keys', 1],
  ['learn', 1],
  ['learnIndex', 1],
  ['topics', 1],
  ['topicImages', 2],
  ['bankFolders', 1],
  ['bankProblems', 2],
  ['bankKeys', 2],
  ['bankImages', 1],
  ['videoFolders', 1],
  ['videos', 2],
  ['videoKeys', 2],
  ['lessonList', 1],
  ['lessons', 1],
  ['codeProblems', 1],
  ['codeTests', 2],
  ['codeOuts', 2],
  ['englishSets', 1],
  ['englishSetWords', 2],
  ['topicKeys', 2],
  ['topicProgress', 3],
  ['topicMarks', 3],
  ['topicWork', 3],
  ['topicRounds', 3],
  ['results', 3],
  ['history', 3],
  ['medals', 2],
  ['gameMedals', 2],
  ['gameRounds', 1],
  ['englishMedals', 2],
  ['englishRounds', 1],
  ['exams', 1],
  ['examAnswers', 2],
  ['examEvents', 2],
  ['assignments', 1],
  ['announcements', 1],
  ['polls', 1],
  ['questions', 2],
  // The students' own (only they may write these): saved, not put back.
  ['mistakes', 0],
  ['mistakeTests', 0],
  ['stats', 0],
  ['learnDone', 0],
  ['timeOn', 0],
  ['pollVotes', 0],
  ['pollIdeas', 0],
  ['pollPicks', 0],
  ['classWork', 0],
  ['bankAnswers', 0],
  ['videoAnswers', 0],
  ['videoWatched', 0],
  ['lessonDone', 0],
  ['buddyStats', 0],
  ['buddyMine', 0],
  ['codeSubs', 0],
  ['englishMine', 0],
  ['englishWords', 0],
  ['englishLearn', 0],
  ['englishDays', 0],
  ['englishStats', 0],
  ['englishEssays', 0],
  ['englishReviews', 0],
  ['classRoster', 0],
  ['classDays', 0],
  ['ayanRoad', 0],
  ['ayanPal', 0],
  ['classNudges', 0],
  ['classReminders', 0],
  ['classNotes', 0],
  ['reports', 0],
  ['helpQueue', 0],
  ['classPolls', 0],
  ['classPollVotes', 0],
  ['leaderboard', 0],
  ['gameScores', 0],
  ['gameTries', 0],
  ['gameDaily', 0],
  ['duels', 0],
  ['duelsOf', 0],
  ['duelLast', 0],
  ['englishBoard', 0],
  ['pub', 0],
  // The teacher's requests to the agents: saved, not put back (their state is the runner's, with branches on GitHub).
  ['agentTasks', 0],
];

/** What can be put back, in the parts the teacher picks from. */
export const PARTS = [
  {id: 'topics', label: 'Сэдвүүд', sub: 'хичээл, бодлого, зураг, зөв хариулт', nodes: ['topics', 'topicImages', 'topicKeys']},
  {id: 'bank', label: 'Бодлогын сан', sub: 'хавтас, бодлого, зураг, зөв хариулт', nodes: ['bankFolders', 'bankProblems', 'bankKeys', 'bankImages']},
  {id: 'videos', label: 'Видео хичээл', sub: 'хавтас, видеоны холбоос, тэмдэг, бодлого', nodes: ['videoFolders', 'videos', 'videoKeys']},
  {id: 'lessons', label: 'Алхамт хичээл', sub: 'алхам, асуулт, график', nodes: ['lessonList', 'lessons']},
  {id: 'code', label: 'C++ бодлого', sub: 'нөхцөл, тест (далд тестийн хариутай)', nodes: ['codeProblems', 'codeTests', 'codeOuts']},
  {id: 'english', label: 'Англи үгс', sub: 'багшийн ангид бэлдсэн үгс', nodes: ['englishSets', 'englishSetWords']},
  {id: 'classes', label: 'Ангиуд', sub: '', nodes: ['classes']},
  {id: 'users', label: 'Сурагчдын бүртгэл', sub: 'нэр, анги (нэвтрэх нууц үг биш)', nodes: ['users']},
  {id: 'work', label: 'Сурагчдын хариулт, дүн', sub: 'тест, сэдэв, багшийн шалгалт, түүх, медаль', nodes: ['results', 'history', 'topicProgress', 'topicMarks', 'topicWork', 'topicRounds', 'medals', 'gameMedals', 'gameRounds', 'englishMedals', 'englishRounds']},
  {id: 'tasks', label: 'Даалгавар, мэдээ, асуулт', sub: 'санал асуулга ч', nodes: ['assignments', 'announcements', 'polls', 'questions']},
  {id: 'keys', label: 'Тестүүдийн түлхүүр', sub: '', nodes: ['keys']},
  {id: 'learn', label: 'Тестийн бодолт', sub: '«Сурах» хэсэг', nodes: ['learn', 'learnIndex']},
  {id: 'exams', label: 'Шалгалтууд', sub: 'товлол, хариулт', nodes: ['exams', 'examAnswers', 'examEvents']},
  {id: 'settings', label: 'Тохиргоо', sub: 'Agent-д өгсөн заавар ч', nodes: ['settings', 'agentNotes']},
] as const;
export type PartId = (typeof PARTS)[number]['id'];

export interface Backup {
  app: 'batnab';
  v: 1;
  at: number;
  data: Record<string, unknown>;
}

/**
 * Reads it all (`onStep`: which part, out of how many). A part that can't be read fails the whole backup (a file
 * missing a part would pass for a full one); only one the rules don't let the teacher read (none now) is left out.
 */
export async function makeBackup(onStep?: (done: number, total: number) => void): Promise<Backup> {
  const data: Record<string, unknown> = {};
  let done = 0;
  await Promise.all(
    NODES.map(async ([node]) => {
      const v = await get(ref(db, node)).then(
        (s) => s.val(),
        (e: Error) => {
          if (/permission/i.test(e.message)) return undefined;
          throw new Error(`«${node}» хэсгийг уншиж чадсангүй (${e.message})`);
        },
      );
      if (v !== undefined && v !== null) data[node] = v;
      onStep?.(++done, NODES.length);
    }),
  );
  return {app: 'batnab', v: 1, at: Date.now(), data};
}

/** The file read back, or why it isn't a backup. */
export function readBackup(text: string): Backup | string {
  let v: Partial<Backup>;
  try {
    v = JSON.parse(text);
  } catch {
    return 'Файлыг уншиж чадсангүй: JSON биш байна.';
  }
  if (!v || v.app !== 'batnab' || v.v !== 1 || typeof v.at !== 'number' || !v.data || typeof v.data !== 'object') return 'Энэ файл Batnab-ийн нөөц биш байна.';
  return v as Backup;
}

/** Each record of a node down to its depth: path → value. */
function records(node: string, value: unknown, depth: number) {
  const out: [string, unknown][] = [];
  const walk = (path: string, v: unknown, left: number) => {
    if (left === 0 || !v || typeof v !== 'object' || Array.isArray(v)) return void out.push([path, v]);
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(`${path}/${k}`, x, left - 1);
  };
  walk(node, value, depth);
  return out;
}

/** How many records each part has in the file. */
export const partCounts = (b: Backup) =>
  Object.fromEntries(
    PARTS.map((p) => [
      p.id,
      p.nodes.reduce((a, node) => {
        const depth = NODES.find(([n]) => n === node)![1];
        return a + (b.data[node] === undefined ? 0 : records(node, b.data[node], depth).length);
      }, 0),
    ]),
  ) as Record<PartId, number>;

/** One write stays under this (a topic's pictures can be large: they go a few at a time). */
const LIMIT = 4_000_000;

/** A student's record as it can go back: no class that no longer exists, no photo while photos are off. */
function fitUser(v: unknown, classes: Set<string>, photos: boolean) {
  if (!v || typeof v !== 'object') return v;
  const u = {...(v as Record<string, unknown>)};
  if (typeof u.class === 'string' && !classes.has(u.class)) delete u.class;
  if (typeof u.photo === 'string' && !isDrawn(u.photo) && !photos) delete u.photo;
  return u;
}

/**
 * Puts the chosen parts back, part by part (one that fails doesn't stop the others). Returns how many records were
 * written and the parts that failed, with why.
 */
const withoutStamp = (v: unknown) => {
  if (!v || typeof v !== 'object') return v;
  const {edit: _e, prev: _p, ...rest} = v as Record<string, unknown>;
  return rest;
};

/** The students whose record or answers are among these writes: their new marks (lib/students). */
function marksFor(batch: Record<string, unknown>) {
  const of = (node: string) => [...new Set(Object.keys(batch).flatMap((p) => (p.startsWith(`${node}/`) ? [p.split('/')[1]] : [])))];
  return {...changed(of('users'), 'u'), ...changed(of('topicProgress'), 'p')};
}

export async function restoreBackup(b: Backup, parts: PartId[], onStep?: (done: number, total: number) => void) {
  const chosen = PARTS.filter((x) => parts.includes(x.id));
  // What a student's record may point to: the classes there are (and those coming back), whether photos are on.
  const [classesNow, photosNow] = await Promise.all([get(ref(db, 'classes')).then((s) => s.val() ?? {}), get(ref(db, 'settings/photos')).then((s) => s.val())]);
  const classes = new Set([...Object.keys(classesNow as object), ...(parts.includes('classes') ? Object.keys((b.data.classes ?? {}) as object) : [])]);
  // Each part's writes, in batches of about LIMIT characters.
  const jobs: {part: (typeof PARTS)[number]; batch: Record<string, unknown>}[] = [];
  for (const part of chosen) {
    let cur: Record<string, unknown> = {};
    let size = 0;
    for (const node of part.nodes) {
      const depth = NODES.find(([n]) => n === node)![1];
      if (b.data[node] === undefined) continue;
      for (const [path, raw] of records(node, b.data[node], depth)) {
        // A topic put back goes without its save stamps (they'd be refused over a later save; editors take it in).
        let v = node === 'users' ? fitUser(raw, classes, photosNow !== false) : node === 'topics' ? withoutStamp(raw) : raw;
        // A bank problem from an older file still carries its right answer: that goes to bankKeys (out of students' reach).
        const extra: [string, unknown][] = [];
        if (node === 'bankProblems' && v && typeof v === 'object' && 'key' in (v as object)) {
          const {key, ...rest} = v as Record<string, unknown>;
          v = rest;
          if (typeof key === 'string' && key) extra.push([path.replace(/^bankProblems\//, 'bankKeys/'), key]);
        }
        for (const [p, x] of [[path, v] as [string, unknown], ...extra]) {
          const n = JSON.stringify(x ?? null).length + p.length;
          if (size && size + n > LIMIT) {
            jobs.push({part, batch: cur});
            cur = {};
            size = 0;
          }
          cur[p] = x;
          size += n;
        }
      }
    }
    if (size) jobs.push({part, batch: cur});
  }
  let written = 0;
  const failed = new Map<string, string>();
  for (const [i, job] of jobs.entries()) {
    if (!failed.has(job.part.label))
      await update(ref(db), {...job.batch, ...marksFor(job.batch)}).then(
        () => (written += Object.keys(job.batch).length),
        (e: Error) => failed.set(job.part.label, e.message),
      );
    onStep?.(i + 1, jobs.length);
  }
  return {written, failed: [...failed.entries()]};
}

const LAST = 'batnab.lastBackup';
/** When a backup was last saved from this device. */
export function lastBackup() {
  try {
    return Number(localStorage.getItem(LAST)) || null;
  } catch {
    return null;
  }
}
export function markBackedUp(at: number) {
  try {
    localStorage.setItem(LAST, String(at));
  } catch {
    // private window: no reminder then
  }
}
