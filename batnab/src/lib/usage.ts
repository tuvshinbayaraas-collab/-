// Which places students open, counted for the site's upkeep (what is used most, what is hardly found), per day
// (Ulaanbaatar date) and place: usage/{day}/{place} = {n: times opened, u: students (each device once a day)}.
// Counts only, no names or ids: anyone may read them (check/usage.cjs sums them up), and a signed-in student adds one
// at a time (database.rules.json). The teacher's own visits aren't counted.
import {increment, ref, update} from 'firebase/database';
import {useEffect} from 'react';
import {db} from './firebase';
import {isStudent, useSession} from './session';
import {dayKey} from './stats';

/**
 * The place a page is: the first part of its address (`home` for the front page), `-item` for one thing inside it (a
 * topic, a test, a game; «Чарга» by its own name), and the tab, a game being played or a book being read where the address says so.
 */
export function placeOf(path: string, query: URLSearchParams): string | null {
  const parts = path.split('/').filter(Boolean);
  let place = parts[0] ?? 'home';
  if (parts.length > 1) place += path === '/games/sled' ? '-sled' : '-item';
  const tab = query.get('tab');
  if (tab) place += `-${tab}`;
  if (query.has('play')) place += '-play';
  if (query.has('read')) place += '-read';
  place = place.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  return /^[a-z0-9][a-z0-9-]*$/.test(place) ? place : null;
}

const SEEN = 'batnab.usage';

/** This device hasn't opened the place yet today (then it counts as one more student there). */
function firstToday(day: string, place: string) {
  try {
    const kept = JSON.parse(localStorage.getItem(SEEN) ?? 'null') as {day?: string; seen?: string[]} | null;
    const seen = kept?.day === day && Array.isArray(kept.seen) ? kept.seen : [];
    if (seen.includes(place)) return false;
    localStorage.setItem(SEEN, JSON.stringify({day, seen: [...seen, place]}));
    return true;
  } catch {
    // storage blocked: counted as a student each time
    return true;
  }
}

/** One more of `place` (a page opened, or something in it), and one more student of it today. */
export function countUse(place: string) {
  const day = dayKey();
  const add: Record<string, object> = {n: increment(1)};
  if (firstToday(day, place)) add.u = increment(1);
  update(ref(db, `usage/${day}/${place}`), add).catch(() => {});
}

/** Counts a student's visit each time the page changes. */
export function useUsage(path: string, query: URLSearchParams) {
  const session = useSession();
  const student = session.ready && isStudent(session) && !session.admin;
  // (Not «Аниме», a few friends' place: these counts are for the lessons, and anyone may read them.)
  const place = path === '/promo' ? null : placeOf(path, query);
  useEffect(() => {
    if (student && place) countUse(place);
  }, [student, place, path]);
}
