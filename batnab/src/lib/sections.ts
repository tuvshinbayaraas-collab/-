// The site's places in sections, so a student finds what they need at once: the menus show the sections (Математик,
// Англи хэл, Даалгавар, Ном, C++, Тоглоом, Анги) and a section's own places inside it, and a page of a section with several places
// shows them along its top (components/SectionBar). One list for the top bar, the phone's menu and the section bars.
import {useLearnIndex} from './learn';
import {useSettings} from './settings';
import {BookMarked, BookOpen, BookOpenCheck, ClipboardList, Code2, Flame, Footprints, Gamepad2, Home, Languages, Library, ListChecks, MessageCircleQuestion, NotebookPen, PlayCircle, Popcorn, Trophy, Users, Zap, type LucideIcon} from 'lucide-react';

export interface Place {
  href: string;
  label: string;
  /** A shorter name where room is short (the section bar). */
  short?: string;
  icon: LucideIcon;
}
export interface Section {
  id: string;
  label: string;
  icon: LucideIcon;
  places: Place[];
}

/** What's turned on: «Сурах» once a test has its solutions, the leaderboard, the games. */
export interface Turned {
  learn: boolean;
  leaderboard: boolean;
  games: boolean;
}

/** The student's sections, in the order they're shown. */
export function sectionsFor(on: Turned): Section[] {
  const s: Section[] = [
    {id: 'home', label: 'Нүүр', icon: Home, places: [{href: '/', label: 'Нүүр', icon: Home}]},
    {
      id: 'math',
      label: 'Математик',
      icon: BookOpen,
      places: [
        // (What is done every day first, then where to learn.)
        {href: '/topics', label: 'Сэдвүүд', icon: BookOpen},
        {href: '/daily', label: 'Өдрийн дасгал', icon: Flame},
        {href: '/mistakes', label: 'Алдааны дэвтэр', icon: NotebookPen},
        {href: '/bank', label: 'Бодлогын сан', icon: Library},
        {href: '/lessons', label: 'Алхамт хичээл', short: 'Хичээл', icon: Footprints},
        {href: '/videos', label: 'Видео хичээл', short: 'Видео', icon: PlayCircle},
        ...(on.learn ? [{href: '/learn', label: 'Сурах', icon: BookOpenCheck}] : []),
        {href: '/live', label: 'Live тэмцээн', icon: Zap},
        {href: '/results', label: 'Миний дүн', icon: ListChecks},
      ],
    },
    {id: 'english', label: 'Англи хэл', icon: Languages, places: [{href: '/english', label: 'Англи хэл', icon: Languages}]},
    {id: 'tasks', label: 'Даалгавар', icon: ClipboardList, places: [{href: '/tasks', label: 'Даалгавар', icon: ClipboardList}]},
    {id: 'books', label: 'Ном', icon: BookMarked, places: [{href: '/books', label: 'Ном', icon: BookMarked}]},
    {id: 'code', label: 'C++', icon: Code2, places: [{href: '/code', label: 'C++ програмчлал', short: 'C++', icon: Code2}]},
    ...(on.games ? [{id: 'games', label: 'Тоглоом', icon: Gamepad2, places: [{href: '/games', label: 'Тоглоом', icon: Gamepad2}]}] : []),
    {
      id: 'class',
      label: 'Анги',
      icon: Users,
      places: [
        {href: '/people', label: 'Сурагчид', icon: Users},
        {href: '/questions', label: 'Асуултууд', icon: MessageCircleQuestion},
        ...(on.leaderboard ? [{href: '/leaderboard', label: 'Leaderboard', icon: Trophy}] : []),
      ],
    },
  ];
  return s;
}

/** «Аниме» (lib/promo): in the menus of Owner and of those let in with a code only. */
export const PROMO: Place = {href: '/promo', label: 'Аниме', icon: Popcorn};

// Whether the menus of this device show it: Owner or a member has been in on it (no one else is shown it, and no
// one's visit reads the database for it).
const HERE = 'batnab.promo';
export function keepHere(uid: string, on: boolean) {
  try {
    if (on) localStorage.setItem(HERE, uid);
    else if (localStorage.getItem(HERE) === uid) localStorage.removeItem(HERE);
  } catch {
    // storage blocked: the link still works
  }
}
export function promoHere(uid: string | undefined) {
  try {
    return !!uid && localStorage.getItem(HERE) === uid;
  } catch {
    return false;
  }
}

/** The places gathered under «Бусад», on a phone and on a computer alike (a phone's has the class's and one's own too). */
export const OTHER = ['books', 'code', 'games'];

/** Whether `path` is the place `href` (or a page under it: a topic under /topics, a game under /games). */
export const isAt = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));

/** The section `path` is in (null: none, e.g. the profile). */
export const sectionOf = (sections: Section[], path: string) => sections.find((s) => s.places.some((p) => isAt(path, p.href))) ?? null;

/** The sections as they are now for the one signed in (what's turned on read live). */
export function useSections() {
  const settings = useSettings();
  const learnIndex = useLearnIndex();
  return sectionsFor({learn: !!learnIndex && Object.keys(learnIndex).length > 0, leaderboard: !!settings?.leaderboard, games: settings?.games !== false});
}
