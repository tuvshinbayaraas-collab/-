// «Бодоо», the step lessons' companion: what it says and how it feels, student by student.
//
// How it treats a student depends on who they are and on what they do:
// - Who: their group, from their lessons so far (groupOf): new (under 6 answers), low (under half right at the first
//   try), mid (under 80%), high. Each group has lines of its own besides the common ones, and its own patience
//   before Бодоо says something to a student who has been on a question long (NUDGE).
// - What they do now: a wrong tap too fast to have read (rush: it frowns), three questions in a row missed (it is sad
//   with them), right after a struggle (proud), poked again and again (annoyed, then it sulks until a right answer
//   makes up), back after days away (it may sulk at first, or just be glad).
// - What worked with many students: a line is counted in buddyStats/{group}/{kind}/{line} as said (s) and as gone well
//   (g) by what came after it: a wrong answer's line, the next try right; a right answer's, the next question right at
//   once; a hello, the lesson finished; the end's, the student going on. Which line to say is drawn by Thompson
//   sampling: each line's rate of going well is Beta(g+1, s−g+1), one draw each, the highest is said. So the lines (and
//   the feelings) that help a group come up more often for it, and a new line still gets its turns. Counts only,
//   nothing about who.
// A right answer's line starts with «Зөв», a wrong one's with «Яг биш», so the line itself is the verdict. «{n}» is
// where the student's nickname goes (with a comma before it), or nothing.

export type Mood = 'idle' | 'wave' | 'happy' | 'cheer' | 'proud' | 'wow' | 'oops' | 'think' | 'sad' | 'frown' | 'sulk';
export type Group = 'new' | 'low' | 'mid' | 'high';
export const GROUPS: readonly Group[] = ['new', 'low', 'mid', 'high'];
/** The groups as the teacher sees them. */
export const GROUP_NAMES: Record<Group, string> = {new: 'Шинэ сурагч', low: 'Шууд зөв нь талаас бага', mid: 'Шууд зөв нь 50–80%', high: 'Шууд зөв нь 80%-иас дээш'};

/** The moods as the teacher sees them. */
export const MOOD_NAMES: Record<Mood, string> = {idle: 'тайван', wave: 'гар даллана', happy: 'баярласан', cheer: 'их баярласан', proud: 'бахархсан', wow: 'гайхсан', oops: 'алдчихлаа', think: 'бодолхийлсэн', sad: 'гунигласан', frown: 'уурласан', sulk: 'гомдсон'};

/** What is waited for to know a line went well: the next try right, the next question right at once, the lesson
 * finished, the student going on from the end; null: not learned (a poke). */
export type Test = 'try' | 'first' | 'finish' | 'go' | null;
export const TEST_NAMES: Record<Exclude<Test, null>, string> = {try: 'дараагийн оролдлого зөв', first: 'дараагийн асуулт шууд зөв', finish: 'хичээлээ дуусгасан', go: 'цааш үргэлжлүүлсэн'};

type Line = readonly [Mood, string];
interface KindDef {
  /** When it is said, for the teacher. */
  name: string;
  test: Test;
  all: Line[];
  new?: Line[];
  low?: Line[];
  mid?: Line[];
  high?: Line[];
}

const kinds = <T extends Record<string, KindDef>>(x: T) => x;
export const KINDS = kinds({
  intro: {
    name: 'Анх танилцахдаа',
    test: 'finish',
    all: [
      ['wave', 'Сайн уу{n}! Би Бодоо. Хичээл бүрт хажууд чинь байна.'],
      ['wave', 'Сайн уу{n}! Би Бодоо. Алдаж болно, хамтдаа сурна.'],
      ['happy', 'Танилцсандаа баяртай байна{n}! Би Бодоо. Эхэлье.'],
    ],
  },
  hello: {
    name: 'Мэндлэхдээ',
    test: 'finish',
    all: [
      ['wave', 'Сайн уу{n}! Нэг алхмаар эхэлье.'],
      ['wave', 'Сайн уу{n}! Бэлэн үү? Эхэлье.'],
      ['happy', 'Чамайг хүлээж байлаа{n}! Эхэлье.'],
    ],
    new: [['wave', 'Сайн уу{n}! Алдвал дахиад оролдож болно.']],
    low: [
      ['wave', 'Сайн уу{n}! Яаралгүй, алхам алхмаар явъя.'],
      ['happy', 'Ирсэн чинь сайн байна{n}. Хамтдаа бодъё.'],
    ],
    mid: [['happy', 'Сайн уу{n}! Өнөөдөр нэг алхам урагшилъя.']],
    high: [
      ['wow', 'Сайн уу{n}! Өнөөдөр ч нэг ч алдахгүй юу?'],
      ['proud', 'Сайн уу{n}! Чамтай хичээл хийх их хөгжилтэй.'],
    ],
  },
  back: {
    name: 'Дутуу хичээлдээ буцаж ирэхэд',
    test: 'finish',
    all: [
      ['wave', 'Тавтай морил{n}! Зогссон газраасаа үргэлжлүүлье.'],
      ['happy', 'Буцаад ирлээ{n}! Өмнөхөө үргэлжлүүлье.'],
    ],
    low: [['proud', 'Буцаад ирсэн чинь сайн{n}. Үлдсэнийг хамт хийе.']],
  },
  missed: {
    name: 'Олон хоног ирээгүй бол',
    test: 'finish',
    all: [
      ['sulk', 'Хаачсан юм бэ{n}? Санаад гомдчихлоо. Нэг зөв хариулбал уучилна.'],
      ['sad', 'Удсан шүү{n}. Чамайг санаж байлаа. Эхэлье.'],
      ['happy', 'Ирлээ{n}! Их удсан шүү. Хамтдаа эхэлье.'],
    ],
    high: [['sulk', 'Удаан ирсэнгүй шүү{n}. Гомдсон. Зөв хариулаад аргадаарай.']],
  },
  right: {
    name: 'Шууд зөв хариулахад',
    test: 'first',
    all: [
      ['happy', 'Зөв! Яг тийм.'],
      ['happy', 'Зөв! Сайн бодлоо.'],
      ['happy', 'Зөв! Чи ойлгож байна.'],
      ['happy', 'Зөв! Ингээд цааш.'],
    ],
    new: [['proud', 'Зөв! Чи хурдан сурч байна.']],
    low: [
      ['proud', 'Зөв! Харав уу, чи чадна.'],
      ['cheer', 'Зөв! Ингэж л явна.'],
    ],
    high: [
      ['wow', 'Зөв! Хурдан юм аа.'],
      ['happy', 'Зөв! Хурдан олчихлоо.'],
    ],
  },
  streak: {
    name: 'Дараалан шууд зөв хариулахад',
    test: 'first',
    all: [
      ['cheer', 'Зөв! Сайн явж байна.'],
      ['cheer', 'Зөв! Хэмнэлээ олжээ.'],
      ['cheer', 'Зөв! Битгий зогс.'],
    ],
    low: [['proud', 'Зөв! Дараалаад зөв байна. Чи чадаж байна.']],
    high: [['wow', 'Зөв! Чамайг барих аргагүй нь.']],
  },
  rightLate: {
    name: 'Дахин оролдоод зөв хариулахад',
    test: 'first',
    all: [
      ['happy', 'Зөв. Одоо олчихлоо.'],
      ['proud', 'Зөв. Алдаанаасаа сурлаа.'],
      ['proud', 'Зөв. Бууж өгөөгүй нь сайн.'],
    ],
    low: [['proud', 'Зөв! Оролдсоор байгаад оллоо.']],
  },
  comeback: {
    name: 'Хэцүүг давж зөв хариулахад',
    test: 'first',
    all: [
      ['proud', 'Зөв! Хэцүү байсан ч чи оллоо.'],
      ['cheer', 'Зөв! Тэвчээр чинь үр дүнгээ өглөө.'],
      ['proud', 'Зөв! Бууж өгөөгүй чинь хамгийн чухал.'],
    ],
  },
  forgive: {
    name: 'Гомдсоноо уучлахдаа',
    test: 'first',
    all: [
      ['happy', 'Зөв! За, уучиллаа.'],
      ['cheer', 'Зөв! Гомдол минь тарчихлаа.'],
    ],
  },
  wrong: {
    name: 'Анх алдахад',
    test: 'try',
    all: [
      ['oops', 'Яг биш. Зүгээр дээ.'],
      ['oops', 'Яг биш. Алдаа бол сурах зам.'],
      ['think', 'Яг биш. Тайван бодоорой.'],
    ],
    new: [['oops', 'Яг биш. Дахиад оролдож болно.']],
    low: [
      ['think', 'Яг биш. Хамтдаа дахиад нэг бодъё.'],
      ['sad', 'Яг биш. Хэцүү асуулт байна, тийм үү?'],
    ],
    high: [
      ['wow', 'Яг биш. Чамаас ийм алдаа ховор шүү.'],
      ['oops', 'Яг биш. Нэг алдаа юу ч биш.'],
    ],
  },
  wrongHint: {
    name: 'Дахин алдахад (сануулгатай)',
    test: 'try',
    all: [
      ['think', 'Яг биш. «Сануулга»-г нээгээд үзээрэй.'],
      ['think', 'Яг биш. Дээрх «Сануулга»-д дүрэм нь бий.'],
    ],
    low: [['think', 'Яг биш. «Сануулга»-д дүрэм бий. Хамт харъя.']],
  },
  wrongShow: {
    name: 'Дахин алдахад',
    test: 'try',
    all: [
      ['oops', 'Яг биш. Хариуг нь харж болно шүү.'],
      ['think', 'Яг биш. Хариуг нь хараад ойлгоё.'],
    ],
  },
  rush: {
    name: 'Уншилгүй яараад дарахад',
    test: 'try',
    all: [
      ['frown', 'Яг биш. Хүлээ, хүлээ! Уншаад бодоорой.'],
      ['frown', 'Яг биш. Таамгаар дарвал би уурлана шүү.'],
      ['think', 'Яг биш. Нэг амьсгаа аваад дахиад уншъя.'],
    ],
    high: [['frown', 'Яг биш. Хурдан ч гэлээ уншаад дар.']],
  },
  frustrated: {
    name: 'Гурван асуулт дараалан алдахад',
    test: 'try',
    all: [
      ['sad', 'Яг биш. Хэцүү байна уу? Би ч бас андуурдаг.'],
      ['sad', 'Яг биш. Хэцүү байгааг ойлгож байна. Алхам алхмаар явъя.'],
      ['think', 'Яг биш. Зүгээр. Дүрмээ нэг харчихаад дахиад бодъё.'],
    ],
  },
  stuck: {
    name: 'Удаан бодоход (сануулгатай)',
    test: 'try',
    all: [
      ['think', 'Гацсан уу? Дээрх «Сануулга»-г нээгээд үз.'],
      ['think', 'Яарах хэрэггүй. Дүрмээ «Сануулга»-аас хараарай.'],
    ],
  },
  stuckPlain: {
    name: 'Удаан бодоход',
    test: 'try',
    all: [
      ['think', 'Яарах хэрэггүй. Асуултаа дахиад нэг уншаарай.'],
      ['idle', 'Тайван бод. Чи чадна.'],
    ],
  },
  shown: {
    name: 'Хариуг нь харахад',
    test: 'first',
    all: [
      ['idle', 'Одоо ойлгосон бол цааш явъя.'],
      ['idle', 'Дараагийнх дээр чи чадна.'],
    ],
    low: [['think', 'Хариуг харах бас сурах арга. Цааш явъя.']],
  },
  poke: {
    name: 'Бодоог хөндөхөд',
    test: null,
    all: [
      ['happy', 'Хи хи, гижигтэй байна!'],
      ['wave', 'Би энд байна шүү.'],
      ['wow', 'Өө! Намайг цочоочихлоо.'],
    ],
  },
  pokeMore: {
    name: 'Дахин дахин хөндөхөд',
    test: null,
    all: [
      ['frown', 'Хөөе, больё доо.'],
      ['frown', 'Намайг биш, асуултаа дараарай!'],
    ],
  },
  pokeSulk: {
    name: 'Хэт олон хөндөхөд',
    test: null,
    all: [
      ['sulk', 'За, гомдлоо. Нэг зөв хариулбал уучилна.'],
      ['sulk', 'Гомдчихлоо. Зөв хариулбал л ярина.'],
    ],
  },
  // The end screen says «Хичээл дууслаа» itself: these only add to it.
  endAll: {
    name: 'Бүгдийг шууд зөв хийж дуусахад',
    test: 'go',
    all: [
      ['cheer', 'Бүгдийг шууд зөв хийлээ. Гайхалтай!'],
      ['cheer', 'Нэг ч алдаагүй. Гайхалтай!'],
    ],
    high: [['wow', 'Нэг ч алдаагүй! Дараагийнх руу шууд оръё.']],
  },
  end: {
    name: 'Алдаатай дуусахад',
    test: 'go',
    all: [
      ['happy', 'Алдсанаа нэг давтвал бүр бат болно.'],
      ['happy', 'Алдсан асуултаа дахиад нэг хийгээд үзье.'],
    ],
    low: [['proud', 'Дуусгалаа! Алдсанаа давтвал бүр амархан болно.']],
  },
  endHard: {
    name: 'Ихэнхийг алдаж дуусахад',
    test: 'go',
    all: [
      ['proud', 'Хэцүү хичээл байсан ч дуусгалаа. Би чамаар бахархаж байна.'],
      ['proud', 'Бууж өгөлгүй дуусгалаа. Алдсанаа хамт давтъя.'],
    ],
  },
  endDone: {
    name: 'Асуултгүй хичээл дуусахад',
    test: 'go',
    all: [
      ['happy', 'Сайн ажиллалаа.'],
      ['happy', 'Нэг алхмаар урагшиллаа.'],
    ],
  },
  review: {
    name: 'Алдсанаа давтаж дуусахад',
    test: 'go',
    all: [
      ['happy', 'Одоо илүү бат боллоо.'],
      ['happy', 'Сайн байна. Давтах тусам амархан болно.'],
    ],
    low: [['proud', 'Давтаж дуусгалаа. Энэ чинь жинхэнэ ахиц.']],
  },
});
export type Kind = keyof typeof KINDS;
export type EndKind = 'endAll' | 'end' | 'endHard' | 'endDone' | 'review';

/** How long (ms) on a question before Бодоо says something, by group: sooner for those who find it hard. */
export const NUDGE: Record<Group, number> = {new: 30000, low: 35000, mid: 45000, high: 60000};
/** A wrong answer this soon after the question came (or after the last wrong try) was not read: rush. */
export const RUSH_FIRST = 2500;
export const RUSH_AGAIN = 1500;
/** Pokes closer than this add up (3: annoyed, 5: sulks). */
export const POKE_GAP = 6000;
/** Away this many days: «missed». */
export const MISS_DAYS = 4;

/** A line's id in buddyStats: a short hash of its mood and words, so a changed line starts afresh. */
export function idOf([mood, text]: Line): string {
  let h = 0x811c9dc5;
  const s = `${mood}|${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** A kind's lines for a group: the common ones and the group's own. */
export const linesOf = (kind: Kind, group: Group): Line[] => {
  const d: KindDef = KINDS[kind];
  return [...d.all, ...(d[group] ?? [])];
};

/** Every line by its id, for the teacher's view. */
export const LINE_BY_ID: Map<string, {kind: Kind; mood: Mood; text: string}> = new Map(
  (Object.keys(KINDS) as Kind[]).flatMap((kind) => GROUPS.flatMap((g) => linesOf(kind, g)).map((l) => [idOf(l), {kind, mood: l[0], text: l[1]}] as const)),
);

export interface Count {
  s: number;
  g: number;
}
/** One group's counts: kind → line id → counts. */
export type Stats = Partial<Record<string, Record<string, Count>>>;

const whole = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
/** buddyStats/{group} as read, cleaned (g never above s). */
export function parseStats(v: unknown): Stats {
  const out: Stats = {};
  if (!v || typeof v !== 'object') return out;
  for (const [kind, ls] of Object.entries(v as Record<string, unknown>)) {
    if (!ls || typeof ls !== 'object') continue;
    const row: Record<string, Count> = {};
    for (const [id, c] of Object.entries(ls as Record<string, unknown>)) {
      const x = (c ?? {}) as {s?: unknown; g?: unknown};
      const s = whole(x.s);
      if (s) row[id] = {s, g: Math.min(whole(x.g), s)};
    }
    out[kind] = row;
  }
  return out;
}

// ---- drawing a line

const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** Gamma(k, 1) for k ≥ 1 (Marsaglia and Tsang). */
function gamma(k: number, r: () => number): number {
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      x = normal(r);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = r();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
/** A draw from Beta(a, b), a, b ≥ 1. */
export function beta(a: number, b: number, r: () => number = Math.random): number {
  const x = gamma(a, r);
  return x / (x + gamma(b, r));
}

// ---- the student

interface DoneLike {
  first: number;
  miss: number[];
  at: number;
}
type Mine = Record<string, DoneLike> | null | undefined;

/** The student's group, from their lessons so far (the first time through each). */
export function groupOf(mine: Mine): Group {
  let right = 0;
  let all = 0;
  for (const d of Object.values(mine ?? {})) {
    right += d.first;
    all += d.first + d.miss.length;
  }
  return all < 6 ? 'new' : right / all < 0.5 ? 'low' : right / all < 0.8 ? 'mid' : 'high';
}

/** Days since the student last did a lesson step (0: never). */
export function daysAway(mine: Mine, now: number): number {
  let at = 0;
  for (const d of Object.values(mine ?? {})) at = Math.max(at, d.at || 0);
  return at ? Math.max(0, (now - at) / 864e5) : 0;
}

/** What to call the student in a line: their nickname, if short enough. */
export const nameOf = (nickname?: string) => {
  const n = (nickname ?? '').trim().replace(/\s+/g, ' ');
  return n.length > 0 && n.length <= 20 ? n : '';
};

/** One thing said: the face while saying it, the words, a count that changes with every saying (to play the movement
 * again), and which line it was. */
export interface Talk {
  mood: Mood;
  text: string;
  n: number;
  kind?: Kind;
  id?: string;
}

let count = 0;
/** A face with no words (Бодоо beside the lesson between answers). */
export const quiet = (mood: Mood): Talk => ({mood, text: '', n: ++count});

/** Adds to buddyStats/{group}/{kind}/{id}: said, gone well, or both. */
export type Write = (kind: Kind, id: string, add: {s?: true; g?: true}) => void;

/**
 * Бодоо for one sitting of one student: picks each line, keeps what it is waiting to see (did the line help?) and
 * writes it down. `write` only for a student (not the teacher looking through).
 */
export class Brain {
  readonly group: Group;
  stats: Stats;
  /** Offended (poked too much, or away long): until a right answer. */
  sulking = false;
  private name: string;
  private write?: Write;
  private now: () => number;
  private rand: () => number;
  private last: Partial<Record<Kind, string>> = {};
  private waiting: {kind: Kind; id: string; test: Exclude<Test, null>}[] = [];
  private missRun = 0;
  private stepAt = 0;
  private wrongAt = -1e12;
  private pokes = 0;
  private pokeAt = -1e12;

  constructor(o: {group: Group; name?: string; stats?: Stats; write?: Write; now?: () => number; rand?: () => number}) {
    this.group = o.group;
    this.name = o.name ?? '';
    this.stats = o.stats ?? {};
    this.write = o.write;
    this.now = o.now ?? Date.now;
    this.rand = o.rand ?? Math.random;
  }

  /** Says a line of the kind: the best by a draw from what went well with this group, never the last one again. */
  say(kind: Kind): Talk {
    const all = linesOf(kind, this.group);
    const test = KINDS[kind].test;
    const seen = this.stats[kind] ?? {};
    let pick = 0;
    let top = -1;
    all.forEach((l, k) => {
      const id = idOf(l);
      if (all.length > 1 && id === this.last[kind]) return;
      const c = seen[id] ?? {s: 0, g: 0};
      const v = test ? beta(c.g + 1, c.s - c.g + 1, this.rand) : this.rand();
      if (v > top) {
        top = v;
        pick = k;
      }
    });
    const [mood, words] = all[pick];
    const id = idOf(all[pick]);
    this.last[kind] = id;
    if (test) {
      this.waiting.push({kind, id, test});
      // A hello or an end line counts as said now: leaving without finishing (or going on) is how it went badly.
      if (test === 'finish' || test === 'go') this.write?.(kind, id, {s: true});
    }
    return {mood, text: words.replace('{n}', this.name ? `, ${this.name}` : ''), n: ++count, kind, id};
  }

  /** What was waited for happened (or not): writes down how the lines waiting for it went. */
  private settle(test: Exclude<Test, null>, good: boolean) {
    this.waiting = this.waiting.filter((w) => {
      if (w.test !== test) return true;
      if (test === 'try' || test === 'first') this.write?.(w.kind, w.id, good ? {s: true, g: true} : {s: true});
      else if (good) this.write?.(w.kind, w.id, {g: true});
      return false;
    });
  }

  /** The first words of a sitting. `back`: on from a lesson left halfway; `away`: days since the last lesson step;
   * `fresh`: no lesson ever. */
  hello(o: {back: boolean; away: number; fresh: boolean}): Talk {
    const t = this.say(o.fresh ? 'intro' : o.away >= MISS_DAYS ? 'missed' : o.back ? 'back' : 'hello');
    if (t.mood === 'sulk') this.sulking = true;
    return t;
  }

  /** A question came up. */
  step() {
    this.stepAt = this.now();
    this.waiting = this.waiting.filter((w) => w.test !== 'try');
  }

  /** An answer: `tries` before it on this question, `streak` questions right at once just before, `hint`: a
   * «Сануулга» to open. */
  answer(ok: boolean, tries: number, streak: number, hint: boolean): Talk {
    const t = this.now();
    this.settle('try', ok);
    if (tries === 0) this.settle('first', ok);
    const run = this.missRun;
    if (tries === 0) this.missRun = ok ? 0 : run + 1;
    let kind: Kind;
    if (ok) {
      if (this.sulking) {
        this.sulking = false;
        kind = 'forgive';
      } else kind = tries >= 2 || (tries === 0 && run >= 2) ? 'comeback' : tries ? 'rightLate' : streak + 1 >= 3 ? 'streak' : 'right';
    } else {
      const rush = tries === 0 ? t - this.stepAt < RUSH_FIRST : t - this.wrongAt < RUSH_AGAIN;
      this.wrongAt = t;
      kind = rush ? 'rush' : tries === 0 ? (run + 1 >= 3 ? 'frustrated' : 'wrong') : hint ? 'wrongHint' : 'wrongShow';
    }
    return this.say(kind);
  }

  /** The answer was looked at: what was said at the wrong try did not help. */
  show(): Talk {
    this.settle('try', false);
    return this.say('shown');
  }

  /** Long on a question. */
  stuck(hint: boolean): Talk {
    return this.say(hint ? 'stuck' : 'stuckPlain');
  }

  /** Poked: glad at first, annoyed if it goes on, and then it sulks. */
  poke(): Talk {
    const t = this.now();
    this.pokes = t - this.pokeAt < POKE_GAP ? this.pokes + 1 : 1;
    this.pokeAt = t;
    const kind = this.sulking || this.pokes >= 5 ? 'pokeSulk' : this.pokes >= 3 ? 'pokeMore' : 'poke';
    if (kind === 'pokeSulk') this.sulking = true;
    return this.say(kind);
  }

  /** The lesson (or the missed ones again) is done. */
  end(kind: EndKind): Talk {
    this.settle('finish', true);
    // No next question to tell how these went.
    this.waiting = this.waiting.filter((w) => w.test !== 'try' && w.test !== 'first');
    return this.say(kind);
  }

  /** From the end, the student went on (again, the missed ones, the next lesson, practice). */
  went() {
    this.settle('go', true);
  }
}

/** Which end line: all right at once, most missed, some missed, nothing asked, or the missed ones again. */
export const endKind = (review: boolean, total: number, first: number): EndKind => (review ? 'review' : total === 0 ? 'endDone' : first === total ? 'endAll' : (total - first) * 2 > total ? 'endHard' : 'end');
