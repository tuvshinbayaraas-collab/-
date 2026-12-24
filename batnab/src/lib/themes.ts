// A profile's own colours and an effect over it, as on Discord: the card under the banner goes from one colour at the
// top to another at the bottom (users/{uid}/theme), and small things drift over it (users/{uid}/effect). Others see
// them from people/{uid} (lib/people). Like the frames and banners (lib/frames, lib/banners): most are open to all, the
// special ones open with a badge (lib/stats); the rules check the medal. An id that starts with «c» is a student's own
// two colours (lib/own).
import {cardOf, pairTheme, type Card} from './own';

export interface Earn {
  badge: string;
  /** Opened by a step of a season (lib/ayan): only then. */
  season?: true;
  hint: string;
}

export interface Theme extends Card {
  id: string;
  name: string;
  earn?: Earn;
}

// Each is made from two colours as a student's own are (lib/own): the darker the ones here, the darker the card.
export const THEMES: Theme[] = [
  {id: 'night', name: 'Night', ...cardOf('2b2a72', '3c1a78')},
  {id: 'ocean', name: 'Ocean', ...cardOf('0284c7', '1d4ed8')},
  {id: 'forest', name: 'Forest', ...cardOf('16a34a', '0f766e')},
  {id: 'sunset', name: 'Sunset', ...cardOf('db2777', 'f97316')},
  {id: 'fire', name: 'Fire', ...cardOf('dc2626', 'f59e0b')},
  {id: 'candy', name: 'Candy', ...cardOf('ec4899', '8b5cf6')},
  {id: 'mint', name: 'Mint', ...cardOf('14b8a6', '0ea5e9')},
  {id: 'galaxy', name: 'Galaxy', ...cardOf('7c3aed', '06b6d4')},
  {id: 'berry', name: 'Berry', ...cardOf('c026d3', '4f46e5')},
  {id: 'mono', name: 'Mono', ...cardOf('404040', '171717')},
  {id: 'gold', name: 'Gold', ...cardOf('facc15', 'd97706'), earn: {badge: 'medal', hint: 'Тест эсвэл тоглоомоос медаль авах'}},
  {id: 'ice', name: 'Ice', ...cardOf('38bdf8', 'a5b4fc'), earn: {badge: 'w26n7', season: true, hint: 'Winter Pass, level 7'}},
  {id: 'aurora', name: 'Northern Lights', ...cardOf('10b981', '7c3aed'), earn: {badge: 'w26n15', season: true, hint: 'Winter Pass, level 15'}},
  {id: 'alpine', name: 'Alpine Glow', ...cardOf('fb7a3c', '4338ca'), earn: {badge: 'w26n23', season: true, hint: 'Winter Pass, level 23'}},
];

export interface Effect {
  id: string;
  name: string;
  /** How the bits move: down, up, in place, across; blown over the card by the wind, or going off in one place. */
  motion: 'fall' | 'rise' | 'twinkle' | 'shoot' | 'blow' | 'burst';
  /** What each bit is: a dot, a ring, a strip of paper, a streak, a heart, a firework, or one of the signs in `glyphs`. */
  shape: 'dot' | 'ring' | 'rect' | 'streak' | 'heart' | 'burst' | 'text';
  glyphs?: string[];
  colors: string[];
  /** Seconds for one bit to cross (each a little different). */
  speed: number;
  /** The bits' size in pixels (each a little different). */
  size: number;
  /** How many of them, against the usual number. */
  dense?: number;
  /** Swaying side to side as they go, or turning over. */
  extra?: 'sway' | 'spin';
  glow?: true;
  earn?: Earn;
}

export const EFFECTS: Effect[] = [
  {id: 'snow', name: 'Snow', motion: 'fall', shape: 'dot', colors: ['#ffffff', '#e0f2fe', '#bae6fd'], speed: 9, size: 5, extra: 'sway'},
  {id: 'stars', name: 'Sparkle', motion: 'twinkle', shape: 'text', glyphs: ['✦', '✧', '✦'], colors: ['#fef9c3', '#ffffff', '#c7d2fe'], speed: 3, size: 11},
  {id: 'bubbles', name: 'Bubbles', motion: 'rise', shape: 'ring', colors: ['#7dd3fc', '#a5f3fc', '#c4b5fd'], speed: 10, size: 9, extra: 'sway'},
  {id: 'hearts', name: 'Hearts', motion: 'rise', shape: 'heart', colors: ['#f472b6', '#fb7185', '#f9a8d4'], speed: 9, size: 10, extra: 'sway'},
  {id: 'math', name: 'Formula', motion: 'rise', shape: 'text', glyphs: ['π', '√', '∑', '∫', '∞', 'x²', 'Δ', '÷'], colors: ['#c7d2fe', '#a5f3fc', '#fde68a'], speed: 14, size: 13},
  {id: 'embers', name: 'Embers', motion: 'rise', shape: 'dot', colors: ['#fb923c', '#facc15', '#f87171'], speed: 7, size: 4, extra: 'sway', glow: true, earn: {badge: 'streak7', hint: '7 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'confetti', name: 'Confetti', motion: 'fall', shape: 'rect', colors: ['#f472b6', '#facc15', '#34d399', '#60a5fa', '#a78bfa'], speed: 8, size: 9, extra: 'spin', earn: {badge: 'perfect', hint: 'Тестэд бүх бодлогыг зөв бодох'}},
  {id: 'comets', name: 'Comets', motion: 'shoot', shape: 'streak', colors: ['#ffffff', '#c7d2fe', '#a5f3fc'], speed: 6, size: 10, earn: {badge: 'streak30', hint: '30 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'gold', name: 'Gold Dust', motion: 'twinkle', shape: 'text', glyphs: ['✦', '✧', '✦'], colors: ['#fde68a', '#fbbf24', '#fef3c7'], speed: 2.6, size: 12, glow: true, earn: {badge: 'medal', hint: 'Тест эсвэл тоглоомоос медаль авах'}},
  {id: 'flakes', name: 'Snowflakes', motion: 'fall', shape: 'text', glyphs: ['❄', '❅', '❆'], colors: ['#ffffff', '#bae6fd', '#c7d2fe'], speed: 11, size: 15, extra: 'spin', earn: {badge: 'w26n5', season: true, hint: 'Winter Pass, level 5'}},
  {id: 'fireworks', name: 'Fireworks', motion: 'burst', shape: 'burst', colors: ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#c4b5fd'], speed: 3.6, size: 58, dense: 0.6, earn: {badge: 'w26n13', season: true, hint: 'Winter Pass, level 13'}},
  {id: 'blizzard', name: 'Blizzard', motion: 'blow', shape: 'dot', colors: ['#ffffff', '#e0f2fe', '#ffffff'], speed: 2.8, size: 3, dense: 2.4, earn: {badge: 'w26n21', season: true, hint: 'Winter Pass, level 21'}},
];

export const themeOf = (id: string | null | undefined): Theme | null => (id ? (THEMES.find((t) => t.id === id) ?? pairTheme(id)) : null);
export const effectOf = (id: string | null | undefined) => (id ? (EFFECTS.find((e) => e.id === id) ?? null) : null);

/** Open to the student: a plain one always, a special one once its badge (ids) is theirs. */
export const isOpenTo = (x: {earn?: Earn}, badges: Set<string>) => !x.earn || badges.has(x.earn.badge);
