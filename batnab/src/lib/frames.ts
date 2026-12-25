// A frame around the student's picture (users/{uid}/frame; pub/{uid}/frame for classmates, like the photo). The plain
// ones anyone may take; the special ones open with a badge (lib/stats), a medal (a test's or a game's) or being a class leader.
// The site checks what is earned; the rules check the medal and the class leader (the rest is only how one looks).
// An id that starts with «c» is a ring in the student's own two colours (lib/own).
import {pairFrame} from './own';

export interface Frame {
  id: string;
  name: string;
  /** The ring's paint (a colour or a gradient). */
  bg: string;
  /** Light around the ring, near and far (big pictures only). */
  glow?: [string, string];
  /** Two thin rings in place of one: the outer, the inner. */
  double?: [string, string];
  /** «Ice Crown»: how many treasures are set in it (lib/ayan STONES). */
  stones?: number;
  /** What opens it: a badge's id (lib/stats), a step of a season (lib/ayan; `season`: only then), or being a class leader. */
  earn?: {badge?: string; lead?: true; season?: true; hint: string};
}

export const FRAMES: Frame[] = [
  {id: 'sky', name: 'Цэнхэр', bg: '#38bdf8'},
  {id: 'mint', name: 'Ногоон', bg: '#34d399'},
  {id: 'violet', name: 'Нил ягаан', bg: '#a78bfa'},
  {id: 'rose', name: 'Ягаан', bg: '#f472b6'},
  {id: 'amber', name: 'Шар', bg: '#fbbf24'},
  {id: 'white', name: 'Цагаан', bg: '#e5e5e5'},
  {id: 'dawn', name: 'Dawn', bg: 'linear-gradient(135deg, #f472b6, #fb923c, #fde047)'},
  {id: 'aqua', name: 'Aqua', bg: 'linear-gradient(135deg, #22d3ee, #6366f1)'},
  // The special ones carry an ornament too (components/FrameOrnament).
  {id: 'fire', name: 'Flame', bg: 'conic-gradient(from 200deg, #f97316, #ef4444, #facc15, #f97316)', earn: {badge: 'streak7', hint: '7 өдөр дараалан өдрийн дасгал хийх'}},
  {id: 'perfect', name: 'Perfect', bg: 'linear-gradient(135deg, #86efac, #16a34a)', earn: {badge: 'perfect', hint: 'Тестэд бүх бодлогыг зөв бодох'}},
  {id: 'master', name: 'Master', bg: 'linear-gradient(135deg, #67e8f9, #2563eb)', earn: {badge: 'master', hint: 'Сэдвийн бүх бодлогыг эхний оролдлогоор зөв бодох'}},
  {id: 'rainbow', name: 'Rainbow', bg: 'conic-gradient(#ef4444, #f97316, #facc15, #22c55e, #3b82f6, #8b5cf6, #ef4444)', earn: {badge: 'topics5', hint: '5 сэдвийг бүрэн бодох'}},
  {id: 'gold', name: 'Gold', bg: 'linear-gradient(135deg, #fde68a, #d97706, #fef3c7)', earn: {badge: 'medal', hint: 'Тест эсвэл тоглоомоос медаль авах'}},
  {id: 'galaxy', name: 'Galaxy', bg: 'linear-gradient(135deg, #a78bfa, #6366f1, #f0abfc)', earn: {badge: 'streak30', hint: '30 өдөр дараалан өдрийн дасгал хийх'}},
  // The winter season's (lib/ayan).
  {id: 'pine', name: 'Pine', bg: 'linear-gradient(160deg, #dcfce7, #22c55e 38%, #14532d)', earn: {badge: 'w26n1', season: true, hint: 'Winter Pass, level 1'}},
  {id: 'snow', name: 'Snow', bg: 'linear-gradient(160deg, #ffffff, #bae6fd 45%, #60a5fa)', earn: {badge: 'w26n8', season: true, hint: 'Winter Pass, level 8'}},
  {id: 'crystal', name: 'Crystal', bg: 'conic-gradient(from 30deg, #ecfeff, #22d3ee, #0e7490, #a5f3fc, #06b6d4, #ecfeff)', earn: {badge: 'w26n10', season: true, hint: 'Winter Pass, level 10'}},
  {id: 'aurora', name: 'Northern Lights', bg: 'conic-gradient(from 210deg, #34d399, #22d3ee, #a78bfa, #f0abfc, #5eead4, #34d399)', glow: ['#5eead4', '#a78bfa'], earn: {badge: 'w26n16', season: true, hint: 'Winter Pass, level 16'}},
  {id: 'leopard', name: 'Snow Leopard', bg: 'linear-gradient(150deg, #ffffff, #dbe3ef 50%, #a3b1c6)', earn: {badge: 'w26n18', season: true, hint: 'Winter Pass, level 18'}},
  {id: 'frost', name: 'Ice Crown', bg: 'conic-gradient(from 20deg, #e0f2fe, #38bdf8, #818cf8, #e0f2fe, #22d3ee, #6366f1, #e0f2fe)', earn: {badge: 'w26n24', season: true, hint: 'Winter Pass, level 24'}},
  {id: 'lead', name: 'Ангийн дарга', bg: 'linear-gradient(135deg, #5eead4, #0f766e)', earn: {lead: true, hint: 'Ангийн дарга болоход'}},
];

/** The crown with its first `n` treasures: frost1 … frost5, of gold with the last. */
function crown(n: number): Frame {
  const plain = FRAMES.find((f) => f.id === 'frost')!;
  return {...plain, id: `frost${n}`, stones: n, ...(n === 5 ? {bg: 'conic-gradient(from 20deg, #fef3c7, #f59e0b, #7dd3fc, #fde68a, #d97706, #e0f2fe, #fbbf24, #fef3c7)'} : {}), earn: {badge: `w26n${24 + n}`, season: true, hint: plain.earn!.hint}};
}
export const frameOf = (id: string | null | undefined): Frame | null => (id ? (FRAMES.find((f) => f.id === id) ?? (/^frost[1-5]$/.test(id) ? crown(Number(id[5])) : pairFrame(id))) : null);
/** A frame as the student has it: the crown with the treasures they have opened (`badges`). */
export const mine = (f: Frame, badges: Set<string>) => {
  const n = f.id === 'frost' ? [5, 4, 3, 2, 1].find((k) => badges.has(`w26n${24 + k}`)) : 0;
  return n ? crown(n) : f;
};

/** Whether a frame is open to the student: a plain one always, a special one once its badge (ids) or role is theirs. */
export const isOpen = (f: Pick<Frame, 'earn'>, badges: Set<string>, lead: boolean) => !f.earn || (f.earn.lead ? lead : !!f.earn.badge && badges.has(f.earn.badge));
