// What a student picks to show on their profile card, each from a ready list (nothing typed, nothing for the teacher to
// check): «Showcase», up to 4 of their medals and badges in their own order (users/{uid}/pins), «Зорилго», the ЭЕШ score
// they aim for (goal), and «Дуртай сэдэв» (fav). people/{uid} carries the same three (lib/people).
import {SKILLS, type Skill} from '../tests/skills';
import type {Medal} from './leaderboard';
import {ALL_BADGES} from './stats';

export const PINS_MAX = 4;
export const GOALS = ['500', '600', '700', '750', '800'] as const;

/** «700+» (800 is the most there is); undefined for what isn't on the list. */
export const goalText = (goal?: string) => (goal && (GOALS as readonly string[]).includes(goal) ? (goal === '800' ? goal : `${goal}+`) : undefined);
export const favText = (fav?: string) => (fav && Object.prototype.hasOwnProperty.call(SKILLS, fav) ? SKILLS[fav as Skill] : undefined);

type Badge = (typeof ALL_BADGES)[number];
/** A medal or a badge they have: its key is how `pins` names it, `m:<medal key>` or `b:<badge id>`. */
export type Pin = {key: string; medal: Medal; badge?: undefined} | {key: string; badge: Badge; medal?: undefined};

export const pinsOf = (pins?: string) => [...new Set((pins ?? '').split(',').filter(Boolean))].slice(0, PINS_MAX);

/** All there is to pick from: the medals (as given, newest first), then the badges earned (`ids`). */
export function pinnable(medals: Medal[], ids: string[]): Pin[] {
  const have = new Set(ids);
  return [...medals.map((m): Pin => ({key: `m:${m.key}`, medal: m})), ...ALL_BADGES.filter((b) => have.has(b.id)).map((b): Pin => ({key: `b:${b.id}`, badge: b}))];
}

/**
 * The (up to) 4 on the card: the ones picked, in their order, of those they really have (a key written by hand shows
 * nothing). None picked: medals by metal (gold, silver, bronze; the newest first within one), then badges.
 */
export function showcased(pins: string | undefined, all: Pin[]): {list: Pin[]; chosen: boolean} {
  const by = new Map(all.map((p) => [p.key, p]));
  const picked = pinsOf(pins).flatMap((k) => by.get(k) ?? []);
  if (picked.length) return {list: picked, chosen: true};
  return {list: [...all].sort((a, b) => (a.medal?.place ?? 4) - (b.medal?.place ?? 4)).slice(0, PINS_MAX), chosen: false};
}
