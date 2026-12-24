// A banner across the top of the student's profile (users/{uid}/banner; people/{uid}/banner for others, lib/people),
// behind their picture. Like the frames (lib/frames): the plain ones anyone may take, the special ones open with a badge
// (lib/stats), a medal (a test's or a game's) or being a class leader; the rules check the medal and the class leader.
// An id that starts with «c» is the student's own: two colours under a pattern (lib/own). How each is drawn: lib/bannerArt,
// apart, so the home page doesn't bring the pictures down.

export interface Banner {
  id: string;
  name: string;
  /** How it moves, where motion is welcome (index.css): its first layer drifts or shines, or the whole glows. */
  fx?: 'drift' | 'shine' | 'glow';
  /** What opens it: a badge's id (lib/stats), a step of a season (lib/ayan; `season`: only then), or being a class leader. */
  earn?: {badge?: string; lead?: true; season?: true; hint: string};
}

export const BANNERS: Banner[] = [
  {id: 'dusk', name: 'Dusk'},
  {id: 'sea', name: 'Ocean'},
  {id: 'forest', name: 'Forest'},
  {id: 'sunset', name: 'Sunset'},
  {id: 'night', name: 'Night'},
  {id: 'notebook', name: 'Notebook'},
  {id: 'flame', name: 'Flame', fx: 'drift', earn: {badge: 'streak7', hint: '7 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'formulas', name: 'Formula', fx: 'drift', earn: {badge: 'perfect', hint: 'Тестэд бүх бодлогыг зөв бодох'}},
  {id: 'aurora', name: 'Aurora', fx: 'glow', earn: {badge: 'topics5', hint: '5 сэдвийг бүрэн бодох'}},
  {id: 'gold', name: 'Gold', fx: 'shine', earn: {badge: 'medal', hint: 'Тест эсвэл тоглоомоос медаль авах'}},
  {id: 'stars', name: 'Starlight', fx: 'drift', earn: {badge: 'streak30', hint: '30 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'winter', name: 'Winter Night', fx: 'drift', earn: {badge: 'w26n8', season: true, hint: 'Winter Pass, level 8'}},
  {id: 'taiga', name: 'Taiga', fx: 'drift', earn: {badge: 'w26n6', season: true, hint: 'Winter Pass, level 6'}},
  {id: 'lake', name: 'Frozen Lake', fx: 'drift', earn: {badge: 'w26n14', season: true, hint: 'Winter Pass, level 14'}},
  {id: 'altai', name: 'Altai', fx: 'drift', earn: {badge: 'w26n22', season: true, hint: 'Winter Pass, level 22'}},
  {id: 'lead', name: 'Ангийн дарга', earn: {lead: true, hint: 'Ангийн дарга болоход'}},
];
