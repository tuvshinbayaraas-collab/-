// «Бодоо», the step lessons' companion: what it says and how it feels, student by student.
//
// It never names a feeling. What it feels shows in its face and moves (components/Buddy) and in how it answers next:
// - Who the student is: their group, from their lessons so far (groupOf): new (under 6 answers), low (under half right
//   at the first try), mid (under 80%), high. Each group has lines of its own, and its own patience before Бодоо says
//   something to a student who has been on a question long (NUDGE).
// - How it is with them now (chill, 0 to 3): a wrong tap too fast to have read makes it cross (2) and its next words
//   come short; poked again and again it gets cross, then turns away (3) and answers in a word, or not at all, until a
//   right answer, when it glances back (1), and at the next one it makes up (0). Three questions missed in a row and it
//   softens, turned away or not. A student who left it turned away is met coolly next time.
// - How close they are (warm): from the days and lessons done together (buddyMine bond) and the answers right at once
//   now. Close, it jokes and uses their name more.
// - What it remembers of them (buddyMine/{uid}): days in a row, the run of questions right at once across lessons and
//   its best (it notices a new best), whether it was left turned away, and the wears they have earned (WEARS).
// - What worked with many students: a line is counted in buddyStats/{group}/{kind}/{line} as said (s) and as gone well
//   (g) by what came after it: a wrong answer's line, the next try right; a right answer's, the next question right at
//   once; a hello, the lesson finished; the end's, the student going on. Which line to say is drawn by Thompson
//   sampling among the lines of its tone: each line's rate of going well is Beta(g+1, s−g+1), one draw each, the
//   highest is said. So the lines (and the faces) that help a group come up more often for it, and a new line still
//   gets its turns. Counts only, nothing about who.
// - On a topic's page (/topics/{id}, Brain with `topic`): the same Бодоо sits in a corner while the student solves.
//   The first answer counts and stays (the solution shows), so a wrong one gets a line that points at the solution,
//   and the tries after it («Дахин бодох») are practice. An answer is not taken as rushed there (it may have been
//   worked out on paper before). It can be picked up with a long press and carried (it looks down, says so), shaken
//   while carried (it gets dizzy, and shaken again in a sitting it is cross after), and left alone a while it dozes off
//   and wakes when the student is back (components/FloatBuddy).
// A right answer's line starts with «Зөв», a wrong one's with «Яг биш», so the line itself is the verdict. «{n}» is
// where the student's nickname goes (with a comma before it), or nothing; «{d}» a number (days in a row, problems
// left).

export type Mood = 'idle' | 'wave' | 'happy' | 'cheer' | 'proud' | 'wow' | 'oops' | 'think' | 'sad' | 'frown' | 'sulk' | 'sleep' | 'dizzy';
export type Group = 'new' | 'low' | 'mid' | 'high';
export const GROUPS: readonly Group[] = ['new', 'low', 'mid', 'high'];
/** The groups as the teacher sees them. */
export const GROUP_NAMES: Record<Group, string> = {new: 'Шинэ сурагч', low: 'Шууд зөв нь талаас бага', mid: 'Шууд зөв нь 50–80%', high: 'Шууд зөв нь 80%-иас дээш'};

/** The moods as the teacher sees them. */
export const MOOD_NAMES: Record<Mood, string> = {idle: 'тайван', wave: 'гар даллана', happy: 'баярласан', cheer: 'их баярласан', proud: 'бахархсан', wow: 'гайхсан', oops: 'алдчихлаа', think: 'бодолхийлсэн', sad: 'гунигласан', frown: 'уурласан', sulk: 'гомдсон', sleep: 'нойрмог', dizzy: 'толгой нь эргэсэн'};

/** How a line sounds: cool (cross, or not quite over it), turned away (a word at most), close (a friend of long);
 * none: as usual. */
export type Tone = 'c' | 's' | 'w';
/** The tones as the teacher sees them. */
export const TONE_NAMES: Record<Tone, string> = {c: 'дургүйцсэн үед', s: 'гомдсон үед', w: 'дотно болсон үед'};

/** What is waited for to know a line went well: the next try right, the next question right at once, the lesson
 * finished, the student going on from the end; null: not learned (a poke). */
export type Test = 'try' | 'first' | 'finish' | 'go' | null;
export const TEST_NAMES: Record<Exclude<Test, null>, string> = {try: 'дараагийн оролдлого зөв', first: 'дараагийн асуулт шууд зөв', finish: 'хичээлээ дуусгасан', go: 'цааш үргэлжлүүлсэн'};

export type Line = readonly [Mood, string] | readonly [Mood, string, Tone];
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
      ['wave', 'Сайн уу{n}! Намайг Бодоо гэдэг. Хамт эхэлье.'],
      ['wow', 'Өө, шинэ хүн! Сайн уу{n}, би Бодоо.'],
      ['happy', 'Сайн уу{n}! Би Бодоо. Намайг хөндөж болно, гэхдээ асуултаа мартуузай.'],
      ['wave', 'Сайн уу{n}! Би Бодоо. Тоо тоолох миний ажил.'],
      ['happy', 'Сайн уу{n}! Би Бодоо. Хоёулаа бодвол хурдан.'],
    ],
  },
  hello: {
    name: 'Мэндлэхдээ',
    test: 'finish',
    all: [
      ['wave', 'Сайн уу{n}! Нэг алхмаар эхэлье.'],
      ['wave', 'Сайн уу{n}! Бэлэн үү? Эхэлье.'],
      ['happy', 'Чамайг хүлээж байлаа{n}! Эхэлье.'],
      ['wave', 'Ирлээ юу{n}! Өнөөдөр юу сурах бол, харъя.'],
      ['happy', 'Сайн уу{n}! Цаас, харандаагаа бэлдчихээрэй.'],
      ['idle', 'Сайн уу{n}. Эхний асуултаас эхэлье.'],
      ['wave', 'Сайн байна уу{n}! Хамтдаа нэг хичээл давъя.'],
      ['wave', 'Сайн уу{n}! Өнөөдөр бас нэг шинэ юм сурна.'],
      ['happy', 'Ирсэн үү{n}? Сайн. Эхэлье.'],
      ['cheer', 'Сайн уу{n}! Хөөх, чи ирлээ. Эхэлье!', 'w'],
      ['happy', 'Өө{n}! Чамайг ирэх болов уу гээд хаалга руу харж байлаа.', 'w'],
      ['wave', 'Сайн уу{n}! Чамтай дахиад нэг хичээл. Явъя!', 'w'],
      ['wave', 'Сайн уу{n}! Өнөөдрийн нэг алхмыг хамт хийе.'],
      ['idle', 'Ирлээ юу{n}. Би бэлэн, чи бэлэн үү?'],
      ['happy', 'Сайн уу{n}! Тархиа халаая.'],
      ['wave', 'Сайн уу{n}! Нэг аяга цай уучихаад эхэлье.'],
      ['cheer', 'Сайн уу{n}! Чамайг харангуут антенн минь гэрэлтчихлээ.', 'w'],
    ],
    new: [
      ['wave', 'Сайн уу{n}! Алдвал дахиад оролдож болно.'],
      ['think', 'Сайн уу{n}! Хариулах бүрт яагаад гэдгийг нь харуулна.'],
    ],
    low: [
      ['wave', 'Сайн уу{n}! Яаралгүй, алхам алхмаар явъя.'],
      ['happy', 'Ирсэн чинь сайн байна{n}. Хамтдаа бодъё.'],
      ['idle', 'Сайн уу{n}. Өнөөдөр нэг юмыг сайн ойлгоход л хангалттай.'],
      ['think', 'Сайн уу{n}! Асуултаа удаан уншвал алдаа цөөрдөг юм.'],
    ],
    mid: [
      ['happy', 'Сайн уу{n}! Өнөөдөр нэг алхам урагшилъя.'],
      ['think', 'Сайн уу{n}! Энэ удаа эхний оролдлогоороо олохыг хичээгээрэй.'],
    ],
    high: [
      ['wow', 'Сайн уу{n}! Өнөөдөр ч нэг ч алдахгүй юу?'],
      ['happy', 'Сайн уу{n}! Хурдан эхэлье, чи удаан хүлээх дургүй.'],
      ['proud', 'Сайн уу{n}! Өнөөдөр ямар хурдтай явах бол, харъя.'],
    ],
  },
  helloDays: {
    name: 'Өдөр дараалан ирэхэд',
    test: 'finish',
    all: [
      ['cheer', '{d} дахь өдөр дараалан ирлээ{n}! Үргэлжлүүлье.'],
      ['happy', 'Өдөр бүр ирж байна{n}. {d} өдөр дараалан шүү.'],
      ['proud', 'Дараалсан {d} дахь өдөр. Ингэж л сурдаг юм.'],
      ['wave', 'Өчигдөр ч ирсэн, өнөөдөр ч ирлээ{n}. Эхэлье.'],
    ],
  },
  helloMorning: {
    name: 'Өглөө мэндлэхдээ',
    test: 'finish',
    all: [
      ['wave', 'Өглөөний мэнд{n}! Тархи сэргэг үед эхэлье.'],
      ['happy', 'Өглөөний мэнд{n}! Өдрөө нэг хичээлээр эхэлье.'],
      ['wow', 'Эрт боссон юм уу{n}? Эхэлье!'],
      ['idle', 'Өглөө болжээ{n}. Нэг хичээлээр сэргэе.'],
    ],
  },
  helloNight: {
    name: 'Орой мэндлэхдээ',
    test: 'finish',
    all: [
      ['think', 'Орой болжээ{n}. Нэг хичээл хийгээд унтъя.'],
      ['wave', 'Оройн мэнд{n}! Унтахын өмнө нэг хичээл.'],
      ['idle', 'Шөнө болж байна{n}. Ядарсан бол маргааш үргэлжлүүлж болно.'],
      ['wow', 'Ийм орой юу{n}? За, хамт хийе.'],
    ],
  },
  helloCool: {
    name: 'Өмнө нь гомдоогоод явсан бол',
    test: 'finish',
    all: [
      ['sulk', 'Ирлээ юу.'],
      ['sulk', 'Хм. Ирчихэж.'],
      ['idle', 'За. Эхэлье.'],
      ['sulk', 'Өнгөрсөн удаа юу болсныг санаж байна шүү.'],
      ['idle', 'Хичээлээ хийе. Бусдыг дараа ярина.'],
      ['idle', 'Хм. Сайн уу.'],
    ],
  },
  back: {
    name: 'Дутуу хичээлдээ буцаж ирэхэд',
    test: 'finish',
    all: [
      ['wave', 'Тавтай морил{n}! Зогссон газраасаа үргэлжлүүлье.'],
      ['happy', 'Буцаад ирлээ{n}! Өмнөхөө үргэлжлүүлье.'],
      ['idle', 'Хаана зогссоныг чинь тэмдэглээд авсан. Үргэлжлүүлье{n}.'],
      ['wave', 'Дутуу орхисон хичээл чинь хүлээж байна{n}. Явъя.'],
      ['think', 'Өнгөрсөн удаа хаана зогссоныг тэмдэглэчихсэн{n}. Үргэлжлүүлье.'],
      ['wave', 'Үлдсэн хэдийг нь хамт дуусгая{n}.'],
    ],
    low: [
      ['proud', 'Буцаад ирсэн чинь сайн{n}. Үлдсэнийг хамт хийе.'],
      ['happy', 'Эргэж ирсэн чинь чухал{n}. Үргэлжлүүлье.'],
    ],
    high: [['wow', 'Хагас дээр нь орхисон юм уу{n}? Чамд ховор юм. Дуусгая.']],
  },
  missed: {
    name: 'Олон хоног ирээгүй бол',
    test: 'finish',
    all: [
      ['sulk', 'Хаачсан юм бэ{n}? Зөв хариулж байж л ярина.'],
      ['sad', 'Удсан шүү{n}. Хаалга руу харсаар л байлаа.'],
      ['happy', 'Ирлээ{n}! Их удсан шүү. Хамтдаа эхэлье.'],
      ['wow', 'Өө{n}! Намайг мартчихсан гэж бодлоо. Эхэлье.'],
      ['idle', 'Хэд хоног болжээ{n}. Эхнээс нь нэг сэргээе.'],
      ['think', 'Сайн уу{n}. Хэд хоногт юу мартсаныг нэг шалгая.'],
      ['wave', 'Буцаад ирлээ{n}. Эхний асуултаас аажуухан.'],
    ],
    low: [['happy', 'Эргээд ирсэн чинь сайн{n}. Аажуухан эхэлье.']],
    high: [
      ['sulk', 'Удаан ирсэнгүй шүү{n}. Зөв хариулаад л ярилцъя.'],
      ['frown', 'Хэд хоног алга байлаа{n}. Хурдаа алдаагүй гэдгээ харуул.'],
    ],
  },
  right: {
    name: 'Шууд зөв хариулахад',
    test: 'first',
    all: [
      ['happy', 'Зөв! Яг тийм.'],
      ['happy', 'Зөв! Сайн бодлоо.'],
      ['happy', 'Зөв! Чи ойлгож байна.'],
      ['happy', 'Зөв! Ингээд цааш.'],
      ['happy', 'Зөв! Тэр шүү.'],
      ['cheer', 'Зөв! Тийм байх ёстой.'],
      ['happy', 'Зөв! Нэгийг нь давлаа.'],
      ['wow', 'Зөв! Хурдан олчихлоо.'],
      ['happy', 'Зөв! Яг оносон.'],
      ['proud', 'Зөв! Тархи чинь ажиллаж байна.'],
      ['happy', 'Зөв! Нэг асуулт ардаа үлдлээ.'],
      ['idle', 'Зөв.', 'c'],
      ['idle', 'Зөв. Уншаад дарвал болдог юм байна шүү дээ.', 'c'],
      ['think', 'Зөв. Ингээд тайван явъя.', 'c'],
      ['idle', 'Зөв. Цааш.', 'c'],
      ['sulk', 'Зөв.', 's'],
      ['sulk', 'Зөв. Хм.', 's'],
      ['cheer', 'Зөв! Би чамд итгэж байсан{n}.', 'w'],
      ['cheer', 'Зөв! Хоёулаа сайн баг болжээ.', 'w'],
      ['happy', 'Зөв! Чи намайг ажилгүй болгох нь{n}.', 'w'],
      ['wow', 'Зөв! Чамаас өөр юм хүлээгээгүй.', 'w'],
      ['cheer', 'Зөв! Чамтай баг болсон маань азтай.', 'w'],
      ['happy', 'Зөв! Цэвэрхэн бодлоо.'],
      ['happy', 'Зөв! Алхам бүр нь таарсан.'],
      ['cheer', 'Зөв! Антенн минь эргэчихлээ.'],
      ['proud', 'Зөв! Энийг чи өөрөө оллоо.'],
      ['happy', 'Зөв! Нэг оноо нэмлээ.'],
      ['idle', 'Зөв. Ингээд л болох байсан юм.', 'c'],
      ['cheer', 'Зөв! Тав өгөөч{n}.', 'w'],
      ['happy', 'Зөв! Чамаас өөр хариу гарахгүй гэдгийг мэдэж байсан.', 'w'],
    ],
    new: [
      ['proud', 'Зөв! Чи хурдан сурч байна.'],
      ['happy', 'Зөв! Эхнээсээ л зөв явж байна.'],
    ],
    low: [
      ['proud', 'Зөв! Харав уу, чи чадна.'],
      ['cheer', 'Зөв! Ингэж л явна.'],
      ['proud', 'Зөв! Нэг удаад оллоо шүү.'],
    ],
    mid: [
      ['happy', 'Зөв! Эхний оролдлогоороо.'],
      ['proud', 'Зөв! Ахиж байгаа чинь харагдаж байна.'],
      ['happy', 'Зөв! Ингээд л явбал болно.'],
    ],
    high: [
      ['wow', 'Зөв! Хурдан юм аа.'],
      ['happy', 'Зөв! Чамд амархан байна уу?'],
      ['wow', 'Зөв! Би бодоод амжаагүй байхад шүү.'],
    ],
  },
  streak: {
    name: 'Дараалан шууд зөв хариулахад',
    test: 'first',
    all: [
      ['cheer', 'Зөв! Сайн явж байна.'],
      ['cheer', 'Зөв! Хэмнэлээ олжээ.'],
      ['cheer', 'Зөв! Битгий зогс.'],
      ['cheer', 'Зөв! Дараалаад л байна.'],
      ['wow', 'Зөв! Хэд дараалав аа?'],
      ['cheer', 'Зөв! Энэ хурдаараа.'],
      ['cheer', 'Зөв! Зогсоох хүн алга.'],
      ['idle', 'Зөв. Дараалаад зөв байна.', 'c'],
      ['sulk', 'Зөв. Хм.', 's'],
      ['cheer', 'Зөв! Би бүжиглэж эхэллээ{n}.', 'w'],
      ['cheer', 'Зөв! Алга ташиж байна шүү{n}.', 'w'],
      ['cheer', 'Зөв! Хоёулаа нэг хэмнэлтэй байна{n}.', 'w'],
      ['cheer', 'Зөв! Ингээд л цувуулаад бай.'],
      ['wow', 'Зөв! Би тоолохоо болилоо.'],
      ['cheer', 'Зөв! Хойноос чинь гүйж амжихгүй нь.'],
      ['cheer', 'Зөв! Тав өгөөч, дахиад нэг тав.', 'w'],
    ],
    low: [
      ['proud', 'Зөв! Дараалаад зөв байна. Чи чадаж байна.'],
      ['cheer', 'Зөв! Харав уу, дараалаад зөв.'],
    ],
    high: [
      ['wow', 'Зөв! Чамайг барих аргагүй нь.'],
      ['cheer', 'Зөв! Алдаа гэж юу байдгийг мартчихсан уу?'],
    ],
  },
  record: {
    name: 'Өөрийн дээд амжилтаа ахиулахад',
    test: 'first',
    all: [
      // No number: the run goes on from the last lesson, the lesson's own «N дараалан» does not.
      ['wow', 'Зөв! Ийм олон дараалан шууд зөв хариулж байгаагүй шүү.'],
      ['cheer', 'Зөв! Шинэ дээд амжилт. Би тоолсоор л байна.'],
      ['wow', 'Зөв! Өмнөх дээд амжилтаа давлаа.'],
    ],
  },
  rightLate: {
    name: 'Дахин оролдоод зөв хариулахад',
    test: 'first',
    all: [
      ['happy', 'Зөв. Одоо олчихлоо.'],
      ['proud', 'Зөв. Алдаанаасаа сурлаа.'],
      ['proud', 'Зөв. Бууж өгөөгүй нь сайн.'],
      ['happy', 'Зөв. Хоёр дахь удаадаа оллоо.'],
      ['think', 'Зөв. Эхний удаа юуг андуурснаа нэг бодоорой.'],
      ['happy', 'Зөв. Засаад оллоо.'],
      ['happy', 'Зөв. Хоёр дахь оролдлого ч тоолно.'],
      ['proud', 'Зөв. Засах нь бас ур чадвар.'],
      ['idle', 'Зөв. Эхнээсээ уншчихвал хурдан шүү.', 'c'],
      ['idle', 'Зөв.', 'c'],
      ['sulk', 'Зөв.', 's'],
      ['happy', 'Зөв! Хоёр дахь удаадаа ч гэсэн олсон нь олсон{n}.', 'w'],
      ['happy', 'Зөв. Хоёр дахь оролдлого ч оролдлого.'],
      ['think', 'Зөв. Одоо яагаад гэдгийг нь чи мэдэж байна.'],
    ],
    low: [
      ['proud', 'Зөв! Оролдсоор байгаад оллоо.'],
      ['happy', 'Зөв! Алдаагаа засах бол сурах.'],
    ],
  },
  comeback: {
    name: 'Хэцүүг давж зөв хариулахад',
    test: 'first',
    all: [
      ['proud', 'Зөв! Хэцүү байсан ч чи оллоо.'],
      ['cheer', 'Зөв! Тэвчээр чинь үр дүнгээ өглөө.'],
      ['proud', 'Зөв! Бууж өгөөгүй чинь хамгийн чухал.'],
      ['cheer', 'Зөв! Ээ, ингэж л давдаг юм.'],
      ['wow', 'Зөв! Тэр хэцүүг давчихлаа.'],
      ['proud', 'Зөв! Хэцүү асуултыг ялчихлаа.'],
      ['idle', 'Зөв. За, давлаа.', 'c'],
      ['sulk', 'Зөв.', 's'],
      ['cheer', 'Зөв! Тэврэх гээд гараа дэлгэчихлээ{n}.', 'w'],
      ['proud', 'Зөв! Хэцүү хэсгийг ард нь орхилоо.'],
      ['wow', 'Зөв! Ингэж эргэж ирдэг юм уу?'],
    ],
    low: [['proud', 'Зөв! Харав уу, хэцүү ч гэсэн чадлаа.']],
  },
  thaw: {
    name: 'Гомдсон үедээ эхний зөв хариултад',
    test: 'first',
    all: [
      ['idle', 'Зөв. Хм.'],
      ['sulk', 'Зөв. Тийм л байна.'],
      ['idle', 'Зөв. Нүднийхээ булангаар харлаа шүү.'],
      ['idle', 'Зөв. Дахиад нэг зөв хариулбал эргэж харна.'],
      ['idle', 'Зөв. Харлаа, харлаа.'],
      ['sulk', 'Зөв. Тэгсэн ч гараа задлаагүй шүү.'],
    ],
  },
  forgive: {
    name: 'Эвлэрэхдээ',
    test: 'first',
    all: [
      ['happy', 'Зөв! За, болъё. Цааш явъя.'],
      ['happy', 'Зөв! За за, ярилцъя.'],
      ['cheer', 'Зөв! За, эргээд харлаа.'],
      ['wave', 'Зөв! За, гараа өгье.'],
      ['happy', 'Зөв! Тэгвэл эвлэрье.'],
      ['wave', 'Зөв! За, гараа задаллаа. Цааш.'],
      ['happy', 'Зөв! Болсон юм болсон. Цааш явъя.'],
    ],
  },
  wrong: {
    name: 'Анх алдахад',
    test: 'try',
    all: [
      ['oops', 'Яг биш. Зүгээр дээ.'],
      ['oops', 'Яг биш. Алдаа бол сурах зам.'],
      ['think', 'Яг биш. Тайван бодоорой.'],
      ['think', 'Яг биш. Нөхцөлөө нэг дахин уншчих.'],
      ['think', 'Яг биш. Аль алхамдаа андуурав? Нэг шалгачих.'],
      ['think', 'Яг биш. Тэмдгээ нэг шалгаарай.'],
      ['oops', 'Яг биш. Дахиад нэг оролдъё.'],
      ['think', 'Яг биш. Нэг алхмаа ухраад харъя.'],
      ['think', 'Яг биш. Юу асууж байгааг нь дахин хар.'],
      ['frown', 'Яг биш. Уншсан уу?', 'c'],
      ['idle', 'Яг биш. Дахиад.', 'c'],
      ['frown', 'Яг биш. Дахиад нэг анхааралтай.', 'c'],
      ['sulk', 'Яг биш.', 's'],
      ['sulk', 'Яг биш. Хм.', 's'],
      ['oops', 'Яг биш. Санаа зоволтгүй{n}, би энд байна.', 'w'],
      ['think', 'Яг биш. Чи үүнийг олно гэдгийг би мэдэж байна.', 'w'],
      ['think', 'Яг биш. Нэг хэсгээ цаасан дээр бичээд үз.'],
      ['oops', 'Яг биш. Ойрхон байна шүү.'],
      ['think', 'Яг биш. Нөхцөлд юу өгөгдсөнийг тоолоод үз.'],
      ['think', 'Яг биш. Хамт нэг харъя{n}, хаана нь мухардав?', 'w'],
    ],
    new: [
      ['oops', 'Яг биш. Дахиад оролдож болно.'],
      ['think', 'Яг биш. Эхэндээ алдах нь хэвийн.'],
    ],
    low: [
      ['think', 'Яг биш. Хамтдаа дахиад нэг бодъё.'],
      ['sad', 'Яг биш. Хэцүү асуулт байна, тийм үү?'],
    ],
    mid: [['think', 'Яг биш. Бодолтоо мөр мөрөөр нь шалгаарай.']],
    high: [
      ['wow', 'Яг биш. Чамаас ийм алдаа ховор шүү.'],
      ['oops', 'Яг биш. Нэг алдаа юу ч биш.'],
      ['think', 'Яг биш. Хурдалсан юм биш биз?'],
    ],
  },
  wrongHint: {
    name: 'Дахин алдахад (сануулгатай)',
    test: 'try',
    all: [
      ['think', 'Яг биш. «Сануулга»-г нээгээд үзээрэй.'],
      ['think', 'Яг биш. Дээрх «Сануулга»-д дүрэм нь бий.'],
      ['think', 'Яг биш. «Сануулга»-аа нэг хараад дахин оролдъё.'],
      ['frown', 'Яг биш. «Сануулга» байгаа шүү.', 'c'],
      ['sulk', 'Яг биш. «Сануулга».', 's'],
      ['think', 'Яг биш. «Сануулга»-г нээ, би ч бас хардаг юм{n}.', 'w'],
    ],
    low: [['think', 'Яг биш. «Сануулга»-д дүрэм бий. Хамт харъя.']],
  },
  wrongShow: {
    name: 'Дахин алдахад',
    test: 'try',
    all: [
      ['oops', 'Яг биш. Хариуг нь харж болно шүү.'],
      ['think', 'Яг биш. Хариуг нь хараад ойлгоё.'],
      ['think', 'Яг биш. Хариуг хараад яагаад гэдгийг нь уншаарай.'],
      ['oops', 'Яг биш. Энэ удаа хариугаас нь сурцгаая.'],
      ['think', 'Яг биш. Хариуг нь хараад, дараагийнх дээр хэрэглээрэй.'],
      ['idle', 'Яг биш. Хариуг нь хар.', 'c'],
      ['sulk', 'Яг биш.', 's'],
    ],
  },
  rush: {
    name: 'Уншилгүй яараад дарахад',
    test: 'try',
    all: [
      ['frown', 'Яг биш. Хүлээ, хүлээ! Уншаад бодоорой.'],
      ['frown', 'Яг биш. Таамгаар дарвал болохгүй шүү.'],
      ['think', 'Яг биш. Нэг амьсгаа аваад дахиад уншъя.'],
      ['frown', 'Яг биш. Ийм хурдан уу? Эхлээд уншаад.'],
      ['frown', 'Яг биш. Би асуултаа уншиж амжаагүй байхад шүү.'],
      ['think', 'Яг биш. Хариултуудыг бүгдийг нь уншаад сонго.'],
      ['frown', 'Яг биш. Дахиад л яарлаа.', 'c'],
      ['frown', 'Яг биш. Уншаач.', 'c'],
      ['frown', 'Яг биш. Би гараа зөрүүлчихлээ шүү.', 'c'],
      ['sulk', 'Яг биш.', 's'],
      ['frown', 'Яг биш. Хуруу чинь тархинаас түрүүлчихлээ.'],
      ['think', 'Яг биш. Нэг, хоёр, гурав гэж тоолоод дараарай.'],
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
      ['sad', 'Яг биш. Энэ хэсэг хэцүү нь мэдэгдэж байна. Хамт явъя.'],
      ['think', 'Яг биш. Түр завсарлаад ус уучихвал ч болно.'],
      ['sad', 'Яг биш. Ийм өдөр байдаг. Нэг нэгээр нь явъя.'],
      ['think', 'Яг биш. Энэ асуултыг дараа нь давтаад үзье.'],
      ['think', 'Яг биш. Хамгийн энгийн жишээнээс эхэлье.'],
      ['sad', 'Яг биш. Би ч бас толгойгоо маажиж байна. Хамт бодъё.'],
    ],
    low: [['sad', 'Яг биш. Би хажууд чинь байна. Хамт явъя.']],
  },
  stuck: {
    name: 'Удаан бодоход (сануулгатай)',
    test: 'try',
    all: [
      ['think', 'Гацсан уу? Дээрх «Сануулга»-г нээгээд үз.'],
      ['think', 'Яарах хэрэггүй. Дүрмээ «Сануулга»-аас хараарай.'],
      ['think', 'Удаан бодож байна аа. «Сануулга» туслах байх.'],
      ['idle', 'Би хүлээж байна. «Сануулга» нээлттэй шүү.'],
      ['idle', '«Сануулга».', 'c'],
    ],
  },
  stuckPlain: {
    name: 'Удаан бодоход',
    test: 'try',
    all: [
      ['think', 'Яарах хэрэггүй. Асуултаа дахиад нэг уншаарай.'],
      ['idle', 'Тайван бод. Чи чадна.'],
      ['think', 'Цаасан дээр зурж үзвэл амар болох уу?'],
      ['idle', 'Би хүлээж байна. Хүссэн үедээ хариулаарай.'],
      ['think', 'Мэдэх хэсгээсээ эхлээд бод.'],
      ['think', 'Асуултын гол үгийг олоод үз.'],
      ['idle', 'Хм.', 'c'],
      ['think', 'Жижиг жишээ сонгоод туршаад үз.'],
      ['idle', 'Би энд сууж байна. Яаравчлах хэрэггүй.'],
    ],
    high: [['wow', 'Чамайг ингэж удаан бодохыг ховор хардаг.']],
  },
  shown: {
    name: 'Хариуг нь харахад',
    test: 'first',
    all: [
      ['idle', 'Одоо ойлгосон бол цааш явъя.'],
      ['idle', 'Дараагийнх дээр чи чадна.'],
      ['think', 'Яагаад тэр хариу гэдгийг нь сайн хараарай.'],
      ['idle', 'Хариуг мэдсэн чинь сурсан хэрэг. Цааш.'],
      ['think', 'Дараагийн удаа үүнийг санаарай.'],
      ['idle', 'За. Цааш.', 'c'],
      ['sulk', 'Хм.', 's'],
      ['think', 'Хариу ба бодолтыг харьцуулаад, аль алхамд зөрснийг ол.'],
      ['idle', 'Дараагийнх дээр энэ санаа хэрэг болно.'],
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
      ['happy', 'Юу вэ? Асуулт байна уу?'],
      ['wave', 'Сайн уу! Дахиад сайн уу!'],
      ['wow', 'Хөөе! Би унтаагүй ээ.'],
      ['wow', 'Ай! Хамар минь.'],
      ['idle', 'Хм?', 'c'],
      ['frown', 'Юу вэ.', 'c'],
      ['happy', 'Чи намайг хөндөх дуртай юм аа{n}.', 'w'],
      ['cheer', 'Хи хи! Чамтай байхад уйдах завгүй.', 'w'],
      ['wow', 'Ай! Антенн минь эргэлдчихлээ.'],
      ['happy', 'Хи хи. Тэр миний гижигтэй газар.'],
      ['idle', 'Тийм ээ? Би сонсож байна.'],
      ['wave', 'Тав өгөх үү?'],
      ['cheer', 'Хөөе{n}! Чи л намайг ингэж хөндөж зүрхэлдэг.', 'w'],
    ],
  },
  pokeMore: {
    name: 'Дахин дахин хөндөхөд',
    test: null,
    all: [
      ['frown', 'Хөөе, больё доо.'],
      ['frown', 'Намайг биш, асуултаа дараарай!'],
      ['frown', 'За за, ойлголоо. Одоо хичээлээ хийе.'],
      ['frown', 'Би гараа зөрүүллээ шүү.'],
      ['frown', 'Дахиад хөндвөл нүүрээ буруулна шүү.'],
      ['frown', 'Хичээлээ хийгээч.'],
      ['frown', 'Би хэврэг шүү.'],
      ['frown', 'Антенн минь гэмтэчихнэ.'],
    ],
  },
  pokeSulk: {
    name: 'Хэт олон хөндөхөд',
    test: null,
    all: [
      ['sulk', 'Хм.'],
      ['sulk', 'За, би ярихгүй.'],
      ['sulk', 'Зөв хариулахаас нааш ярихгүй.'],
      ['sulk', 'Би одоо хана руу харна.'],
    ],
  },
  pokeIgnore: {
    name: 'Гомдсон үедээ хөндөхөд',
    test: null,
    all: [['sulk', '…']],
  },
  // The end screen says «Хичээл дууслаа» itself: these only add to it.
  endAll: {
    name: 'Бүгдийг шууд зөв хийж дуусахад',
    test: 'go',
    all: [
      ['cheer', 'Бүгдийг шууд зөв хийлээ. Гайхалтай!'],
      ['cheer', 'Нэг ч алдаагүй. Гайхалтай!'],
      ['cheer', 'Бүгд шууд зөв! Хоёр гараа өргөчихлөө.'],
      ['wow', 'Алдаагүй дуусгалаа. Дараагийнх руу шууд оръё.'],
      ['idle', 'Бүгд шууд зөв. За, хүлээн зөвшөөрье.', 'c'],
      ['cheer', 'Бүгд шууд зөв{n}! Хоёулаа бүжиглэе.', 'w'],
      ['cheer', 'Нэг ч алдаагүй! Антенн минь гялалзаж байна.'],
      ['wow', 'Бүгд шууд зөв. Би тоолж амжсангүй.'],
    ],
    high: [['wow', 'Дахиад л алдаагүй. Чамд илүү хэцүү хичээл хэрэгтэй юм шиг.']],
  },
  end: {
    name: 'Алдаатай дуусахад',
    test: 'go',
    all: [
      ['happy', 'Алдсанаа нэг давтвал бүр бат болно.'],
      ['happy', 'Алдсан асуултаа дахиад нэг хийгээд үзье.'],
      ['think', 'Дуусгалаа. Алдсан хэдээ нэг давтъя.'],
      ['happy', 'Сайн явлаа. Алдсанаа давтвал бүрэн болно.'],
      ['happy', 'Дуусгалаа. Алдсанаа давтвал дараагийнх амар болно.'],
      ['idle', 'Дууслаа. Алдсанаа давт.', 'c'],
      ['happy', 'Сайн явлаа{n}. Алдсанаа хамт давтъя, би туслана.', 'w'],
      ['think', 'Дуусгалаа. Алдсан хэд чинь дараагийн удаад хамгийн амар нь болно.'],
      ['happy', 'Дууслаа. Алдсанаа нэг давтъя, тэгээд л болно.'],
    ],
    low: [
      ['proud', 'Дуусгалаа! Алдсанаа давтвал бүр амархан болно.'],
      ['proud', 'Дуусгалаа. Энэ бол ахиц.'],
    ],
  },
  endHard: {
    name: 'Ихэнхийг алдаж дуусахад',
    test: 'go',
    all: [
      ['proud', 'Хэцүү хичээл байсан ч дуусгалаа.'],
      ['proud', 'Бууж өгөлгүй дуусгалаа. Алдсанаа хамт давтъя.'],
      ['proud', 'Хэцүү байсан ч эцэс хүртэл явлаа. Энэ чухал.'],
      ['think', 'Энэ хичээл хэцүү байлаа. Давтвал хоёр дахь удаад амар.'],
      ['proud', 'Хэцүү байсан ч орхиогүй.'],
      ['idle', 'Дууслаа. Алдсанаа давтъя.', 'c'],
      ['proud', 'Хэцүү байсан ч хамт дуусгалаа{n}. Гараа өг.', 'w'],
      ['proud', 'Хэцүү хичээл байсан. Эцэст нь хүрсэн нь чухал.'],
      ['think', 'Энэ хичээл дээр хоёулаа дахиад нэг ирэх хэрэгтэй.'],
    ],
    low: [['proud', 'Дуусгасан чинь өөрөө ахиц. Алдсанаа давтъя.']],
  },
  endDone: {
    name: 'Асуултгүй хичээл дуусахад',
    test: 'go',
    all: [
      ['happy', 'Сайн ажиллалаа.'],
      ['happy', 'Нэг алхмаар урагшиллаа.'],
      ['idle', 'Уншиж дууслаа. Цааш явъя.'],
    ],
  },
  review: {
    name: 'Алдсанаа давтаж дуусахад',
    test: 'go',
    all: [
      ['happy', 'Одоо илүү бат боллоо.'],
      ['happy', 'Сайн байна. Давтах тусам амархан болно.'],
      ['proud', 'Алдсанаа засчихлаа.'],
      ['happy', 'Давтлага дууслаа. Эдгээр чинь одоо чамд амар.'],
      ['happy', 'Давтсан чинь дэмий биш.'],
      ['happy', 'Алдсан бүхэн одоо ойлгомжтой боллоо.'],
      ['proud', 'Давтаж дуусгалаа. Одоо эдгээр чинь чиний мэддэг юм.'],
    ],
    low: [['proud', 'Давтаж дуусгалаа. Энэ чинь жинхэнэ ахиц.']],
  },
  // A right answer at the first try after thinking long (as long as Бодоо's patience, NUDGE): the thinking paid.
  rightSlow: {
    name: 'Удаан бодож байгаад шууд зөв хариулахад',
    test: 'first',
    all: [
      ['proud', 'Зөв! Удаан бодсон нь дэмий байсангүй.'],
      ['proud', 'Зөв! Яараагүй нь зөв байжээ.'],
      ['happy', 'Зөв! Сайн бодоход ийм л үр дүн гардаг.'],
      ['wow', 'Зөв! Би хүлээгээд л байсан, чи олчихлоо.'],
      ['think', 'Зөв! Бодолт чинь цаасан дээр ч сайхан харагдаж байгаа байх.'],
      ['idle', 'Зөв. Удсан ч оллоо.', 'c'],
      ['sulk', 'Зөв.', 's'],
      ['proud', 'Зөв! Чамайг бодож байхад би чимээгүй л суусан{n}.', 'w'],
    ],
    low: [['proud', 'Зөв! Удаан бодоод олох бол жинхэнэ сурах.']],
  },
  // On a topic's page (/topics/{id}): Бодоо sits in a corner, the student can move it (lib/buddy Brain.topic…).
  topicIntro: {
    name: 'Сэдэв дээр анх гарахдаа',
    test: null,
    all: [
      ['wave', 'Сайн уу{n}! Би Бодоо. Энд ч хажууд чинь сууна. Намайг удаан дараад зөөж болно.'],
      ['wave', 'Би энд суугаад харж байя{n}. Саад болбол намайг удаан дараад зөөчих.'],
    ],
  },
  topicHello: {
    name: 'Сэдэв нээхэд',
    test: null,
    all: [
      ['wave', 'Сайн уу{n}! Энэ сэдвийн бодлогуудыг хамт бодъё.'],
      ['think', 'Эхлээд хичээлийг нь уншаад, дараа нь бодлого руу оръё{n}.'],
      ['idle', 'Цаас, харандаа бэлэн үү{n}? Бодлогууд доор байна.'],
      ['wave', 'Нэг нэгээр нь бодъё{n}. Яарах хэрэггүй.'],
      ['happy', 'Шинэ сэдэв{n}! Нэгдүгээр бодлогоос эхэлье.'],
      ['idle', 'Би энд сууж байя. Эхэл{n}.'],
      ['idle', 'За. Бодлогоо бод.', 'c'],
      ['cheer', 'Хоёулаа энэ сэдвийг ч бас давна{n}.', 'w'],
    ],
    low: [['think', 'Хичээлийг нь эхлээд сайн уншвал бодлого амар болдог{n}.']],
    high: [['wow', 'Энэ сэдвийг хэр хурдан бодох бол{n}? Харъя.']],
  },
  topicBack: {
    name: 'Дутуу сэдэвтээ буцаж ирэхэд',
    test: null,
    all: [
      ['wave', 'Буцаад ирлээ{n}! {d} бодлого үлдсэн.'],
      ['idle', 'Үргэлжлүүлье{n}. Үлдсэн {d} бодлого чамайг хүлээж байна.'],
      ['think', 'Хаана зогссоноо задаргаанаас харж болно{n}. {d} үлдсэн.'],
      ['idle', '{d} бодлого үлдсэн.', 'c'],
      ['happy', 'Чи эргээд ирнэ гэдгийг мэдэж байсан{n}. {d} үлдлээ.', 'w'],
    ],
  },
  topicDone: {
    name: 'Бодож дуусгасан сэдвээ нээхэд',
    test: null,
    all: [
      ['proud', 'Энэ сэдвийг бүгдийг нь бодчихсон байна{n}.'],
      ['think', 'Бодоод дууссан сэдэв. Алдсанаа «Дахин бодох»-оор бодоод үзэх үү?'],
      ['idle', 'Энд бүх бодлого бодогдсон. Дахин эхнээс нь бодвол улам бат болно.'],
      ['idle', 'Энэ сэдэв дууссан.', 'c'],
    ],
  },
  // The first answer counts and stays: the right answer and the solution show under the problem.
  topicWrong: {
    name: 'Сэдвийн бодлогыг анх алдахад',
    test: 'first',
    all: [
      ['oops', 'Яг биш. Доор бодолт нь байна, нэг хараарай.'],
      ['think', 'Яг биш. Бодолтыг нь хараад «Дахин бодох»-оор дахиад бодоод үз.'],
      ['think', 'Яг биш. Алдаа хаана байгааг олбол хагас нь болсон.'],
      ['think', 'Яг биш. Аль алхамдаа андуурснаа бодолттой харьцуулаарай.'],
      ['oops', 'Яг биш. Нэг алдаа бол дараагийнхыг зөв бодох шалтгаан.'],
      ['frown', 'Яг биш. Бодолтыг нь хар.', 'c'],
      ['sulk', 'Яг биш.', 's'],
      ['oops', 'Яг биш. Санаа зоволтгүй{n}, бодолтыг нь хамт харъя.', 'w'],
    ],
    low: [['think', 'Яг биш. Бодолтыг нь мөр мөрөөр нь уншаарай, тэгээд дахин бод.']],
    high: [['wow', 'Яг биш. Чамд ховор. Бодолтоос юу өөр байгааг хар.']],
  },
  topicWait: {
    name: 'Багш шалгах хариулт илгээхэд',
    test: null,
    all: [
      ['idle', 'Илгээлээ. Багш шалгаад хэлнэ.'],
      ['think', 'Багш хараад дүгнэнэ. Дараагийнх руу явъя.'],
      ['idle', 'Илгээчихлээ. Бодолтын зураг тод гарсан бол багшид амар.'],
      ['idle', 'Илгээлээ.', 'c'],
    ],
  },
  practiceRight: {
    name: 'Дахин бодоод зөв гаргахад',
    test: null,
    all: [
      ['happy', 'Зөв. Энэ удаа оллоо.'],
      ['proud', 'Зөв! Одоо ойлгосон байна.'],
      ['proud', 'Зөв! Алдаанаасаа сурсан нь энэ.'],
      ['happy', 'Зөв! Дүнд нь орохгүй ч толгойд чинь орлоо.'],
      ['idle', 'Зөв.', 'c'],
      ['sulk', 'Зөв.', 's'],
    ],
  },
  practiceWrong: {
    name: 'Дахин бодоод алдахад',
    test: null,
    all: [
      ['think', 'Яг биш. Бодолтыг нь дахин нэг хараарай.'],
      ['think', 'Яг биш. Бодолтын эхний мөрийг дагаад бодоод үз.'],
      ['oops', 'Яг биш. Хатуухан бодлого юм аа.'],
      ['idle', 'Яг биш.', 'c'],
      ['sulk', 'Яг биш.', 's'],
    ],
  },
  topicAll: {
    name: 'Сэдвийн бүх бодлогыг зөв бодоход',
    test: null,
    all: [
      ['cheer', 'Бүгдийг нь зөв бодлоо. Гайхалтай!'],
      ['cheer', 'Нэг ч алдаагүй сэдэв. Гайхалтай!'],
      ['wow', 'Бүгд зөв! Антенн минь гялалзаж байна.'],
      ['idle', 'Бүгд зөв. За, хүлээн зөвшөөрье.', 'c'],
      ['cheer', 'Бүгд зөв{n}! Хоёулаа бүжиглэе.', 'w'],
    ],
  },
  topicEnd: {
    name: 'Сэдвийн бүх бодлогыг бодож дуусахад',
    test: null,
    all: [
      ['happy', 'Бүгдийг нь бодлоо. Алдсанаа «Дахин бодох»-оор нэг давтаарай.'],
      ['think', 'Сэдэв дууслаа. Алдсан бодлогуудаа дахин нэг бодоод үзээрэй.'],
      ['proud', 'Бодож дуусгалаа. Бодолтуудыг нь нэг гүйлгээд харчих.'],
      ['idle', 'Дууслаа. Алдсанаа давт.', 'c'],
      ['proud', 'Бүгдийг нь хамт бодлоо{n}. Алдсанаа давтвал бүрэн.', 'w'],
    ],
  },
  topicEndWait: {
    name: 'Сэдвийг дуусгахад багш шалгах нь үлдвэл',
    test: null,
    all: [
      ['happy', 'Бүгдийг нь бодлоо. Үлдсэнийг нь багш шалгана.'],
      ['idle', 'Дууслаа. Багш шалгаад дүнг чинь хэлнэ.'],
    ],
  },
  // Picked up and carried (a long press), put down, shaken while carried, woken.
  lift: {
    name: 'Өргөж зөөхөд',
    test: null,
    all: [
      ['wow', 'Өө! Өндөр юм аа.'],
      ['wow', 'Хаашаа явах вэ?'],
      ['wow', 'Болгоомжтой!'],
      ['wow', 'Ий, нисэж байна!'],
      ['wow', 'Хөлөө татчихлаа.'],
      ['idle', 'Хм.', 'c'],
    ],
  },
  drop: {
    name: 'Тавихад',
    test: null,
    all: [
      ['idle', 'За, эндээс харъя.'],
      ['happy', 'Ингээд суучихлаа.'],
      ['idle', 'Энд чамд саад болохгүй.'],
      ['wave', 'Шинэ газар. Эндээс бүх юм харагдаж байна.'],
      ['happy', 'Буулаа! Хөл минь газар хүрлээ.'],
      ['idle', 'За.', 'c'],
    ],
  },
  dizzy: {
    name: 'Сэгсрэхэд',
    test: null,
    all: [
      ['dizzy', 'Толгой эргэлээ…'],
      ['dizzy', 'Ай ай, бүх юм эргэлдэж байна.'],
      ['dizzy', 'Зогсоо, зогсоо… Од харагдаж байна.'],
      ['dizzy', 'Би одоо тоогоо ч тоолж чадахгүй нь…'],
    ],
  },
  wake: {
    name: 'Нойрноос сэрэхдээ',
    test: null,
    all: [
      ['wow', 'Аа! Би нүдээ аниагүй шүү.'],
      ['think', 'Хм? Би унтаагүй ээ, бодож байсан.'],
      ['wave', 'Аа-аа… За, сэрлээ. Хаана хүрсэн билээ?'],
      ['wow', 'Өө, эргээд ирлээ юу? Үргэлжлүүлье.'],
      ['idle', 'Хм. Сэрлээ.', 'c'],
    ],
  },
});
export type Kind = keyof typeof KINDS;
export type EndKind = 'endAll' | 'end' | 'endHard' | 'endDone' | 'review';

/** How long (ms) on a question before Бодоо says something, by group: sooner for those who find it hard. */
export const NUDGE: Record<Group, number> = {new: 30000, low: 35000, mid: 45000, high: 60000};
/** A wrong answer this soon after the question came (or after the last wrong try) was not read: rush. */
export const RUSH_FIRST = 2500;
export const RUSH_AGAIN = 1500;
/** Pokes closer than this add up (3: cross, 5: it turns away). */
export const POKE_GAP = 6000;
/** Away this many days: «missed». */
export const MISS_DAYS = 4;
/** How close (buddyMine bond: one for each day met and each lesson finished) for Бодоо to be close from the start, or
 * a step closer; and how close (that, and the answers right at once now) for it to talk like a friend. */
export const BOND_CLOSE = 25;
export const BOND_NEAR = 8;
export const WARM = 3;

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

/** A kind's lines for a group, every tone: the common ones and the group's own. */
export const linesOf = (kind: Kind, group: Group): Line[] => {
  const d: KindDef = KINDS[kind];
  return [...d.all, ...(d[group] ?? [])];
};

/** The lines to draw from in a tone: close adds its own to the usual; cool and turned away say only theirs (turned
 * away, if it has none, the cool ones), and fall back on the usual when the kind has none. */
export function linesFor(kind: Kind, group: Group, tone: Tone | null): Line[] {
  const all = linesOf(kind, group);
  const plain = all.filter((l) => !l[2]);
  if (!tone) return plain;
  const own = all.filter((l) => l[2] === tone);
  if (tone === 'w') return [...plain, ...own];
  if (own.length) return own;
  const cool = tone === 's' ? all.filter((l) => l[2] === 'c') : [];
  return cool.length ? cool : plain;
}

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

// ---- what Бодоо remembers of a student (buddyMine/{uid}), and what they earn

/** Things Бодоо can wear, each earned once and kept. */
export type Wear = 'cap' | 'scarf' | 'glasses' | 'flower' | 'crown';
/** What is counted towards a wear: lessons finished, finished with no miss, days in a row, questions right at once in
 * a row (the best). */
export interface Progress {
  done: number;
  perfect: number;
  days: number;
  best: number;
}
export const WEARS: readonly {id: Wear; name: string; goal: number; of: keyof Progress; need: string}[] = [
  {id: 'cap', name: 'Малгай', goal: 3, of: 'done', need: 'хичээл дуусгах'},
  {id: 'scarf', name: 'Ороолт', goal: 3, of: 'days', need: 'өдөр дараалан хичээл хийх'},
  {id: 'glasses', name: 'Нүдний шил', goal: 10, of: 'best', need: 'асуултад дараалан шууд зөв хариулах'},
  {id: 'flower', name: 'Цэцэг', goal: 8, of: 'done', need: 'хичээл дуусгах'},
  {id: 'crown', name: 'Титэм', goal: 5, of: 'perfect', need: 'хичээлийг нэг ч алдаагүй дуусгах'},
];
const WEAR_IDS = new Set<string>(WEARS.map((w) => w.id));

export interface Mem {
  /** Days met and lessons finished together, one each. */
  bond: number;
  /** The last day met (days since 1970 where the student is), and days in a row up to it. */
  day: number;
  days: number;
  /** Questions right at once in a row now (across lessons), and the most ever. */
  run: number;
  best: number;
  /** Left turned away. */
  sulk: boolean;
  wear?: Wear;
  /** The wears earned (and shown to the student as new). */
  got: Partial<Record<Wear, true>>;
}
export const blankMem = (): Mem => ({bond: 0, day: 0, days: 0, run: 0, best: 0, sulk: false, got: {}});
/** buddyMine/{uid} as read, cleaned. */
export function parseMem(v: unknown): Mem {
  const x = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const got: Mem['got'] = {};
  if (x.got && typeof x.got === 'object') for (const [k, on] of Object.entries(x.got)) if (WEAR_IDS.has(k) && on === true) got[k as Wear] = true;
  const wear = typeof x.wear === 'string' && WEAR_IDS.has(x.wear) ? (x.wear as Wear) : undefined;
  return {bond: whole(x.bond), day: whole(x.day), days: whole(x.days), run: whole(x.run), best: whole(x.best), sulk: x.sulk === true, ...(wear ? {wear} : {}), got};
}
/** A write to buddyMine/{uid}: fields (and «got/{wear}») to set. */
export type Remember = (patch: Record<string, number | boolean | string | null>) => void;

/** The day number where the student is (days since 1970 by their clock). */
export const localDay = (now: number) => Math.floor((now - new Date(now).getTimezoneOffset() * 6e4) / 864e5);

interface DoneLike {
  first: number;
  miss: number[];
  at: number;
  done?: number;
}
type Mine = Record<string, DoneLike> | null | undefined;

/** What counts towards the wears. */
export function progressOf(mine: Mine, mem: Mem): Progress {
  let done = 0;
  let perfect = 0;
  for (const d of Object.values(mine ?? {})) {
    if (!d.done) continue;
    done++;
    if (d.first > 0 && d.miss.length === 0) perfect++;
  }
  return {done, perfect, days: mem.days, best: mem.best};
}
/** Earned: kept once got, or reached now. */
export const hasWear = (w: (typeof WEARS)[number], p: Progress, mem: Mem) => !!mem.got[w.id] || p[w.of] >= w.goal;
/** Reached and not yet shown as new. */
export const newWears = (p: Progress, mem: Mem) => WEARS.filter((w) => !mem.got[w.id] && p[w.of] >= w.goal);

/** Things Бодоо tells a student who did a lesson with no miss (and a strong student at every end). */
export const FACTS: readonly string[] = [
  '1-ээс 100 хүртэлх тоог нэмбэл 5050. Гаусс үүнийг багадаа 1+100, 2+99 гэж 50 хос болгоод хурдан олсон гэдэг.',
  'Ямар ч гурвалжны дотоод өнцгүүдийн нийлбэр 180°.',
  'π тоо 3,14159… гэж үргэлжилсээр, хэзээ ч давтагдахгүй.',
  '0,999… (9 нь төгсгөлгүй) яг 1-тэй тэнцүү.',
  'Анхны тоо төгсгөлгүй олон. Үүнийг Евклид 2000 гаруй жилийн өмнө баталсан.',
  '2¹⁰ = 1024. Тиймээс компьютерт 1 КБ-ыг 1024 байт гэж тоолдог байсан.',
  'Хоёр сондгой тооны нийлбэр үргэлж тэгш.',
  'Тойргийн урт диаметрээсээ π дахин урт.',
  '23 хүнтэй ангид хоёр хүний төрсөн өдөр давхцах магадлал 50%-иас их.',
  'Пифагорын теорем: катетуудын квадратын нийлбэр гипотенузын квадраттай тэнцүү. 3, 4, 5 нь хамгийн энгийн жишээ.',
  'eˣ функцийн уламжлал нь өөрөө eˣ.',
  '1, 1, 2, 3, 5, 8, 13… бол Фибоначчийн дараалал. Наранцэцгийн үрийн эгнээнд ч гардаг.',
  'Хоёр шоо шидэхэд нийлбэр 7 гарах магадлал хамгийн их: 6/36.',
  'sin²x + cos²x = 1 нь ямар ч x-д үнэн.',
  '∫ тэмдэг уртасгасан «S» үсгээс гаралтай: нийлбэр гэсэн утгатай.',
  '10! = 3 628 800. Факториал маш хурдан өсдөг.',
  'Цаасыг 42 удаа хоёр нугалж чадвал зузаан нь Сар хүрнэ.',
  'Шатрын 64 нүдэнд 1, 2, 4, 8… гэж будаа давхарлавал сүүлийн нүдэнд 2⁶³ ширхэг болно.',
  'Квадрат тэгшитгэлийн дискриминант сөрөг бол бодит шийдгүй.',
  'Тоо 9-д хуваагдах эсэхийг цифрүүдийн нийлбэрээр нь мэдэж болно.',
];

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
 * again), which line it was, and what it did instead of words (read out for those who cannot see it). */
export interface Talk {
  mood: Mood;
  text: string;
  n: number;
  kind?: Kind;
  id?: string;
  act?: string;
}

let count = 0;
/** A face with no words (Бодоо beside the lesson between answers). */
export const quiet = (mood: Mood): Talk => ({mood, text: '', n: ++count});

/** Adds to buddyStats/{group}/{kind}/{id}: said, gone well, or both. */
export type Write = (kind: Kind, id: string, add: {s?: true; g?: true}) => void;

/**
 * Бодоо for one sitting of one student: how it is with them, picks each line, keeps what it is waiting to see (did the
 * line help?) and writes it down, and what it remembers of them. `write` and `remember` only for a student (not the
 * teacher looking through).
 */
export class Brain {
  readonly group: Group;
  stats: Stats;
  /** 0 as usual, 1 not quite over it, 2 cross, 3 turned away. */
  chill = 0;
  /** How close now: from the bond, up with each answer right at once, down with a rush or too many pokes. */
  warm: number;
  readonly mem: Mem;
  private name: string;
  private write?: Write;
  private remember?: Remember;
  private now: () => number;
  private rand: () => number;
  private last: Partial<Record<Kind, string>> = {};
  private waiting: {kind: Kind; id: string; test: Exclude<Test, null>}[] = [];
  private missRun = 0;
  private stepAt = 0;
  private wrongAt = -1e12;
  private pokes = 0;
  private pokeAt = -1e12;
  /** The best run when the sitting began: going past it is noticed (once). */
  private best0: number;
  private noticed = false;
  private told: number[] = [];
  private topic: boolean;
  private shakes = 0;
  private wakes = 0;

  constructor(o: {group: Group; name?: string; stats?: Stats; write?: Write; mem?: Mem; remember?: Remember; now?: () => number; rand?: () => number; topic?: boolean}) {
    this.topic = !!o.topic;
    this.group = o.group;
    this.name = o.name ?? '';
    this.stats = o.stats ?? {};
    this.write = o.write;
    this.mem = o.mem ? {...o.mem, got: {...o.mem.got}} : blankMem();
    this.remember = o.remember;
    this.now = o.now ?? Date.now;
    this.rand = o.rand ?? Math.random;
    this.warm = this.mem.bond >= BOND_CLOSE ? WARM : this.mem.bond >= BOND_NEAR ? 1 : 0;
    this.best0 = this.mem.best;
    this.stepAt = this.now();
  }

  /** Turned away (until a right answer). */
  get sulking() {
    return this.chill >= 3;
  }

  /** How it sounds now. */
  tone(): Tone | null {
    return this.chill >= 3 ? 's' : this.chill >= 1 ? 'c' : this.warm >= WARM ? 'w' : null;
  }

  private setChill(v: number) {
    const was = this.chill >= 3;
    this.chill = v;
    if (was !== this.chill >= 3) this.keepSulk(this.chill >= 3);
  }
  private keepSulk(on: boolean) {
    this.mem.sulk = on;
    this.remember?.({sulk: on});
  }

  /** Says a line of the kind in a tone: the best by a draw from what went well with this group, never the last one
   * again. */
  say(kind: Kind, vars: {d?: number} = {}, tone: Tone | null = this.tone()): Talk {
    const all = linesFor(kind, this.group, tone);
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
    const text = words
      .replace('{n}', this.name ? `, ${this.name}` : '')
      .replace('{d}', String(vars.d ?? ''));
    return {mood, text, n: ++count, kind, id};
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
   * `fresh`: no lesson ever. A new day met is remembered (days in a row, and a step closer). */
  hello(o: {back: boolean; away: number; fresh: boolean}): Talk {
    const now = this.now();
    const m = this.mem;
    this.meet();
    let kind: Kind;
    if (o.fresh) kind = 'intro';
    else if (m.sulk) {
      // Left turned away last time: cool until the first right answer makes up (and not carried on again).
      kind = 'helloCool';
      this.keepSulk(false);
      this.chill = 1;
    } else if (o.away >= MISS_DAYS) kind = 'missed';
    else if (o.back) kind = 'back';
    else {
      const h = new Date(now).getHours();
      const may: Kind[] = ['hello'];
      if (m.days >= 2) may.push('helloDays');
      if (h >= 21 || h < 5) may.push('helloNight');
      else if (h < 10) may.push('helloMorning');
      kind = may[Math.min(may.length - 1, Math.floor(this.rand() * may.length))];
    }
    const t = this.say(kind, {d: m.days}, kind === 'helloCool' ? null : this.tone());
    if (t.mood === 'sulk' && kind !== 'helloCool') this.setChill(3);
    return t;
  }

  /** A day met for the first time is remembered: days in a row, and a step closer. */
  private meet() {
    const m = this.mem;
    const today = localDay(this.now());
    if (this.remember && m.day !== today) {
      m.days = m.day === today - 1 ? m.days + 1 : 1;
      m.day = today;
      m.bond += 1;
      this.remember({day: m.day, days: m.days, bond: m.bond});
    }
  }

  /** The first words on a topic's page: `left` problems of `total` not answered yet (this time); `first`: Бодоо was
   * never on a topic's page on this device (it says it can be moved). */
  topicStart(o: {left: number; total: number; first: boolean}): Talk {
    this.meet();
    let kind: Kind;
    if (this.mem.sulk) {
      kind = 'helloCool';
      this.keepSulk(false);
      this.chill = 1;
    } else kind = o.first ? 'topicIntro' : o.left === 0 ? 'topicDone' : o.left < o.total ? 'topicBack' : 'topicHello';
    const t = this.say(kind, {d: o.left}, kind === 'helloCool' ? null : this.tone());
    if (t.mood === 'sulk' && kind !== 'helloCool') this.setChill(3);
    return t;
  }

  /** A question came up. */
  step() {
    this.stepAt = this.now();
    this.waiting = this.waiting.filter((w) => w.test !== 'try');
  }

  /** The run of questions right at once, across lessons, and its best. */
  private tally(ok: boolean) {
    const m = this.mem;
    if (!ok) {
      if (m.run) this.remember?.({run: 0});
      m.run = 0;
      return;
    }
    m.run += 1;
    const patch: Record<string, number> = {run: m.run};
    if (m.run > m.best) patch.best = m.best = m.run;
    this.remember?.(patch);
  }

  /** An answer: `tries` before it on this question, `streak` questions right at once just before, `hint`: a
   * «Сануулга» to open. */
  answer(ok: boolean, tries: number, streak: number, hint: boolean): Talk {
    const t = this.now();
    this.settle('try', ok);
    if (tries === 0) {
      this.settle('first', ok);
      this.tally(ok);
    }
    const run = this.missRun;
    if (tries === 0) this.missRun = ok ? 0 : run + 1;
    const tone = this.tone();
    if (ok) {
      // Turned away: a glance back at the first right answer, and made up at the next.
      if (this.chill >= 3) {
        this.setChill(1);
        return this.say('thaw', {}, null);
      }
      if (this.chill === 1) {
        this.chill = 0;
        return this.say('forgive', {}, null);
      }
      // Cross after a rush: this one is said coolly, and then it is over.
      if (this.chill === 2) this.chill = 0;
      if (tries === 0) this.warm = Math.min(this.warm + 1, WARM + 1);
      if (tries === 0 && !this.noticed && this.best0 >= 3 && this.mem.run > this.best0) {
        this.noticed = true;
        return this.say('record', {}, null);
      }
      // A try after the answer that counts, on a topic: practice.
      if (this.topic && tries) return this.say('practiceRight', {}, tone);
      // Long on it (as long as Бодоо waits before it says something) and then right at once: the thinking paid.
      const slow = tries === 0 && t - this.stepAt >= NUDGE[this.group];
      return this.say(tries >= 2 || (tries === 0 && run >= 2) ? 'comeback' : tries ? 'rightLate' : streak + 1 >= 3 ? 'streak' : slow ? 'rightSlow' : 'right', {}, tone);
    }
    // On a topic the first answer may have been worked out on paper long before it is put in: not taken as rushed.
    const rush = tries === 0 ? !this.topic && t - this.stepAt < RUSH_FIRST : t - this.wrongAt < RUSH_AGAIN;
    this.wrongAt = t;
    if (rush) {
      if (this.chill < 2) this.chill = 2;
      this.warm = Math.max(this.warm - 1, -2);
      return this.say('rush', {}, tone);
    }
    // Three missed in a row: it softens, whatever came before.
    if (tries === 0 && run + 1 >= 3) {
      if (this.chill > 1) this.setChill(1);
      return this.say('frustrated', {}, null);
    }
    if (this.topic) return this.say(tries === 0 ? 'topicWrong' : 'practiceWrong', {}, tone);
    return this.say(tries === 0 ? 'wrong' : hint ? 'wrongHint' : 'wrongShow', {}, tone);
  }

  /** On a topic: an answer sent for the teacher to check (no right answer to tell it by). */
  sent(): Talk {
    return this.say('topicWait');
  }

  /** On a topic: every problem answered (this time): all right, or not, or some wait for the teacher. A step closer. */
  topicEnd(all: boolean, wait: boolean): Talk {
    // No next question to tell how the last lines went.
    this.waiting = this.waiting.filter((w) => w.test !== 'try' && w.test !== 'first');
    if (this.remember) {
      this.mem.bond += 1;
      this.remember({bond: this.mem.bond});
    }
    return this.say(wait ? 'topicEndWait' : all ? 'topicAll' : 'topicEnd');
  }

  /** Turned away: no word for being picked up, put down or woken, only what it does. */
  private away(act: string): Talk {
    return {...this.say('pokeIgnore', {}, null), act};
  }

  /** Picked up with a long press. */
  lift(): Talk {
    return this.sulking ? this.away('Бодоо нүүрээ буруулав.') : this.say('lift');
  }

  /** Put down where the student carried it. */
  drop(): Talk {
    return this.sulking ? this.away('Бодоо нүүрээ буруулав.') : this.say('drop');
  }

  /** Shaken while carried: dizzy (turned away or not). Shaken again in the same sitting, it is cross after. */
  shake(): Talk {
    this.shakes += 1;
    if (this.shakes >= 2) {
      if (this.chill < 2) this.chill = 2;
      this.warm = Math.max(this.warm - 1, -2);
    }
    return this.say('dizzy', {}, null);
  }

  /** Woken from a doze (the student back after a while away from the page): a word the first two times in a sitting,
   * then only its face (a student who works long on paper would hear it too often). */
  wake(): Talk {
    this.wakes += 1;
    if (this.sulking) return this.away('Бодоо нүдээ нээгээд нүүрээ буруулав.');
    return this.wakes > 2 ? quiet('wow') : this.say('wake');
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

  /** Poked: glad at first, cross if it goes on, then it turns away, and while turned away it does not answer. */
  poke(): Talk {
    const t = this.now();
    this.pokes = t - this.pokeAt < POKE_GAP ? this.pokes + 1 : 1;
    this.pokeAt = t;
    if (this.chill >= 3) return {...this.say('pokeIgnore', {}, null), act: 'Бодоо нүүрээ буруулав.'};
    if (this.pokes >= 5) {
      this.setChill(3);
      return this.say('pokeSulk', {}, null);
    }
    if (this.pokes >= 3) {
      if (this.chill < 2) this.chill = 2;
      this.warm = Math.max(this.warm - 1, -2);
      return this.say('pokeMore', {}, null);
    }
    return this.say('poke');
  }

  /** The lesson (or the missed ones again) is done: a step closer. */
  end(kind: EndKind): Talk {
    this.settle('finish', true);
    // No next question to tell how these went.
    this.waiting = this.waiting.filter((w) => w.test !== 'try' && w.test !== 'first');
    if (this.remember) {
      this.mem.bond += 1;
      this.remember({bond: this.mem.bond});
    }
    return this.say(kind);
  }

  /** From the end, the student went on (again, the missed ones, the next lesson, practice). */
  went() {
    this.settle('go', true);
  }

  /** One of FACTS not yet told in this sitting. */
  fact(): string {
    const left = FACTS.map((_, k) => k).filter((k) => !this.told.includes(k));
    const k = left.length ? left[Math.min(left.length - 1, Math.floor(this.rand() * left.length))] : 0;
    this.told.push(k);
    return FACTS[k];
  }
}

/** Which end line: all right at once, most missed, some missed, nothing asked, or the missed ones again. */
export const endKind = (review: boolean, total: number, first: number): EndKind => (review ? 'review' : total === 0 ? 'endDone' : first === total ? 'endAll' : (total - first) * 2 > total ? 'endHard' : 'end');
