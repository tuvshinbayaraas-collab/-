// Site settings the teacher controls (settings/…, readable by everyone).
import {onValue, ref, set, update} from 'firebase/database';
import {useSyncExternalStore} from 'react';
import {db} from './firebase';

export interface Settings {
  /** The test guests may try without an account; '' for none. */
  trial: string;
  /** Whether students may take a test again. */
  retakes: boolean;
  /** Whether the weekly leaderboard (and its medals) is on. */
  leaderboard: boolean;
  /** Whether students may put up their own photo (off: only ready-made pictures, photos already up are hidden). */
  photos: boolean;
  /** Whether each attempt shows a question's choices in an order of its own (on unless turned off). */
  shuffleChoices: boolean;
  /** Whether students may ask their class a poll of their own (lib/classPolls). */
  studentPolls: boolean;
  /** The class leader's powers (lib/lead): reminders, notes, reports of a mistake, answering classmates' questions. */
  leadRemind: boolean;
  leadNotes: boolean;
  leadReports: boolean;
  leadHelp: boolean;
  /** Whether the math games (src/games) are open to students. */
  games: boolean;
  /** An exam to count the days to on students' pages («ЭЕШ хүртэл 186 өдөр»): its name and day ('' for none). */
  examName: string;
  examDate: string;
}

const DEFAULTS: Settings = {trial: '1A', retakes: true, leaderboard: true, photos: true, shuffleChoices: true, studentPolls: true, leadRemind: true, leadNotes: true, leadReports: true, leadHelp: true, games: true, examName: 'ЭЕШ', examDate: ''};

let current: Settings | null = null;
const listeners = new Set<() => void>();
let started = false;

function start() {
  if (started) return;
  started = true;
  onValue(
    ref(db, 'settings'),
    (s) => {
      const v = (s.val() ?? {}) as Partial<Settings>;
      current = {
        trial: typeof v.trial === 'string' ? v.trial : DEFAULTS.trial,
        retakes: v.retakes !== false,
        leaderboard: v.leaderboard !== false,
        photos: v.photos !== false,
        shuffleChoices: v.shuffleChoices !== false,
        studentPolls: v.studentPolls !== false,
        leadRemind: v.leadRemind !== false,
        leadNotes: v.leadNotes !== false,
        leadReports: v.leadReports !== false,
        leadHelp: v.leadHelp !== false,
        games: v.games !== false,
        examName: typeof v.examName === 'string' && v.examName.trim() ? v.examName : DEFAULTS.examName,
        examDate: typeof v.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.examDate) ? v.examDate : '',
      };
      listeners.forEach((l) => l());
    },
    () => {
      current = DEFAULTS;
      listeners.forEach((l) => l());
    },
  );
}

const subscribe = (l: () => void) => {
  start();
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether a photo (not a ready-made picture) may be shown to classmates right now. */
export const photosAllowed = () => current?.photos !== false;

/** Null while loading. */
export const useSettings = () => useSyncExternalStore(subscribe, () => current);

/** The settings once they are in (the defaults if they haven't come within `ms`, say offline). */
export function settingsReady(ms = 4000): Promise<Settings> {
  start();
  if (current) return Promise.resolve(current);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      listeners.delete(done);
      resolve(current ?? DEFAULTS);
    };
    const timer = setTimeout(done, ms);
    listeners.add(done);
  });
}

export const saveSetting = <K extends keyof Settings>(name: K, value: Settings[K]) => set(ref(db, `settings/${name}`), value);

/** The exam counted down to on students' pages: its name and day, or none (an empty day). */
export const saveExam = (name: string, date: string) => update(ref(db, 'settings'), {examName: name.trim().slice(0, 40) || null, examDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null});
