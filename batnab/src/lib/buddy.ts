// «Бодоо», the step lessons' companion: what it says at each answer. The lines are kept here so they are easy to
// change. A right answer's line starts with «Зөв», a wrong one's with «Яг биш», so the line itself is the verdict.

export type Mood = 'idle' | 'wave' | 'happy' | 'cheer' | 'oops' | 'think';

/** One thing said: how it looks while saying it, the words, and a count that changes with every new saying (to play
 * the movement again). */
export interface Talk {
  mood: Mood;
  text: string;
  n: number;
}

export const LINES = {
  hello: ['Сайн уу! Би Бодоо. Хамтдаа явъя.', 'Сайн уу! Нэг алхмаар эхэлье.', 'Сайн уу! Бэлэн үү? Эхэлье.'],
  back: ['Тавтай морил! Зогссон газраасаа үргэлжлүүлье.', 'Сайн уу! Өмнөхөө үргэлжлүүлье.'],
  right: ['Зөв! Яг тийм.', 'Зөв! Сайн бодлоо.', 'Зөв! Чи ойлгож байна.', 'Зөв! Хурдан олчихлоо.', 'Зөв! Ингээд цааш.'],
  rightLate: ['Зөв. Одоо олчихлоо.', 'Зөв. Алдаанаасаа сурлаа.', 'Зөв. Бууж өгөөгүй нь сайн.'],
  streak: ['Зөв! Сайн явж байна.', 'Зөв! Хэмнэлээ олжээ.', 'Зөв! Битгий зогс.'],
  wrong: ['Яг биш. Зүгээр дээ.', 'Яг биш. Алдаа бол сурах зам.', 'Яг биш. Тайван бодоорой.', 'Яг биш. Нэг алдаа юу ч биш.'],
  wrongHint: ['Яг биш. «Сануулга»-г нээгээд үзээрэй.', 'Яг биш. Дээрх «Сануулга»-д дүрэм нь бий.'],
  wrongShow: ['Яг биш. Хариуг нь харж болно шүү.', 'Яг биш. Хариуг нь хараад ойлгоё.'],
  shown: ['Одоо ойлгосон бол цааш явъя.', 'Дараагийнх дээр чи чадна.'],
  stuck: ['Гацсан уу? Дээрх «Сануулга»-г нээгээд үз.', 'Яарах хэрэггүй. Дүрмээ «Сануулга»-аас хараарай.'],
  stuckPlain: ['Яарах хэрэггүй. Асуултаа дахиад нэг уншаарай.', 'Тайван бод. Чи чадна.'],
  // The end screen says «Хичээл дууслаа» itself: these only add to it.
  endAll: ['Бүгдийг шууд зөв хийлээ. Гайхалтай!', 'Нэг ч алдаагүй. Гайхалтай!'],
  end: ['Алдсанаа нэг давтвал бүр бат болно.', 'Алдсан асуултаа дахиад нэг хийгээд үзье.'],
  endDone: ['Сайн ажиллалаа.', 'Нэг алхмаар урагшиллаа.'],
  review: ['Одоо илүү бат боллоо.', 'Сайн байна. Давтах тусам амархан болно.'],
};

const last: Partial<Record<keyof typeof LINES, number>> = {};

/** A line of the kind, not the same as the one said last time. */
export function line(kind: keyof typeof LINES): string {
  const all = LINES[kind];
  let k = Math.floor(Math.random() * all.length);
  if (all.length > 1 && k === last[kind]) k = (k + 1) % all.length;
  last[kind] = k;
  return all[k];
}

let count = 0;
export const talk = (mood: Mood, kind: keyof typeof LINES): Talk => ({mood, text: line(kind), n: ++count});
