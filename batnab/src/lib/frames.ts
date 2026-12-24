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
  {id: 'snow', name: 'Snow', bg: 'linear-gradient(160deg, #ffffff, #bae6fd 45%, #60a5fa)', earn: {badge: 'w26s2', season: true, hint: 'Winter Pass-д 40 оноо цуглуулах'}},
  {id: 'frost', name: 'Ice Crown', bg: 'conic-gradient(from 20deg, #e0f2fe, #38bdf8, #818cf8, #e0f2fe, #22d3ee, #6366f1, #e0f2fe)', earn: {badge: 'w26s5', season: true, hint: 'Winter Pass-д 150 оноо цуглуулах'}},
  {id: 'lead', name: 'Ангийн дарга', bg: 'linear-gradient(135deg, #5eead4, #0f766e)', earn: {lead: true, hint: 'Ангийн дарга болоход'}},
];

export const frameOf = (id: string | null | undefined): Frame | null => (id ? (FRAMES.find((f) => f.id === id) ?? pairFrame(id)) : null);

/** Whether a frame is open to the student: a plain one always, a special one once its badge (ids) or role is theirs. */
export const isOpen = (f: Frame, badges: Set<string>, lead: boolean) => !f.earn || (f.earn.lead ? lead : !!f.earn.badge && badges.has(f.earn.badge));
