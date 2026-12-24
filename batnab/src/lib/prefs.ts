// A user's own settings (the menu's "Тохиргоо"), kept in users/{uid}/prefs so they follow the account to every
// device. Every one is off by default and stored only while on.
import {ref, set} from 'firebase/database';
import {auth, db} from './firebase';
import {useSession, type Session} from './session';

export type PrefKey = 'lbOff' | 'lbHideRank' | 'hideTimer' | 'autoNext' | 'bigText' | 'fullCards' | 'profileHidden' | 'buddyOff' | 'buddyTopicOff' | 'remindOff';

/**
 * lbOff: keep my scores off the leaderboard. lbHideRank: don't show my place after a test. hideTimer: no running
 * clock while practising. autoNext: go on to the next question after answering. bigText: larger text. fullCards: the
 * home page's daily practice, notebook and questions as cards with their names (off: just the icons). profileHidden:
 * not in the students' directory, the profile not open to others (lib/people). buddyOff: no «Бодоо» anywhere
 * (components/Buddy). buddyTopicOff: no Бодоо on the topics' pages only (components/FloatBuddy). remindOff: no
 * evening reminder on the phone (scripts/remind.mjs).
 */
export type Prefs = Record<PrefKey, boolean>;

export function usePrefs(): Prefs {
  const p = useSession().profile?.prefs ?? {};
  return {lbOff: !!p.lbOff, lbHideRank: !!p.lbHideRank, hideTimer: !!p.hideTimer, autoNext: !!p.autoNext, bigText: !!p.bigText, fullCards: !!p.fullCards, profileHidden: !!p.profileHidden, buddyOff: !!p.buddyOff, buddyTopicOff: !!p.buddyTopicOff, remindOff: !!p.remindOff};
}

/** Who sees «Бодоо» for now, while it is tried out: the teacher and these students (login names). The rest don't see
 * it anywhere, nor its switches in Тохиргоо. */
const BUDDY_FOR = ['battushig04'];
export const buddyFor = (s: Session) => s.admin || BUDDY_FOR.includes(s.profile?.username ?? '');

/** Бодоо shows: to those it is open to (buddyFor), unless they turned it off. */
export function useBuddyOn(): boolean {
  const s = useSession();
  return buddyFor(s) && !s.profile?.prefs?.buddyOff;
}

export const savePref = (key: PrefKey, on: boolean) => set(ref(db, `users/${auth.currentUser!.uid}/prefs/${key}`), on || null);
