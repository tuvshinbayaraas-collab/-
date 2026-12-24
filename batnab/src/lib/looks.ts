// More of a student's own on their profile, all picked from what is there (nothing typed): the colour of their name
// (users/{uid}/accent), a small sign beside it (mood) and a title under it (title: a badge they earned, lib/stats).
// Shown on their profile and, for others, from people/{uid} (lib/people). A colour's id that starts with «c» is the
// student's own, one or two going into each other (lib/own).
import {pairAccent} from './own';
import {ALL_BADGES} from './stats';

export interface Accent {
  id: string;
  name: string;
  color: string;
  light: string;
  /** Of two colours, left to right: on the dark look and on the light one. */
  stops?: [string, string, string];
  lightStops?: [string, string, string];
  /** A season's (lib/ayan): on the profile's card its colours move. */
  earn?: {badge: string; season: true; hint: string};
}

export const ACCENTS: readonly Accent[] = [
  {id: 'sky', name: 'Цэнхэр', color: '#38bdf8', light: '#0369a1'},
  {id: 'mint', name: 'Ногоон', color: '#34d399', light: '#047857'},
  {id: 'violet', name: 'Нил ягаан', color: '#a78bfa', light: '#6d28d9'},
  {id: 'rose', name: 'Ягаан', color: '#f472b6', light: '#be185d'},
  {id: 'amber', name: 'Шар', color: '#fbbf24', light: '#b45309'},
  {id: 'orange', name: 'Улбар шар', color: '#fb923c', light: '#c2410c'},
  {id: 'red', name: 'Улаан', color: '#f87171', light: '#b91c1c'},
  {id: 'teal', name: 'Оюу', color: '#2dd4bf', light: '#0f766e'},
  {id: 'frost', name: 'Frost', color: '#7dd3fc', light: '#0369a1', stops: ['#e0f2fe', '#38bdf8', '#a5b4fc'], lightStops: ['#075985', '#0369a1', '#4338ca'], earn: {badge: 'w26n3', season: true, hint: 'Winter Pass, level 3'}},
  {id: 'aurora', name: 'Aurora', color: '#34d399', light: '#047857', stops: ['#34d399', '#22d3ee', '#c4b5fd'], lightStops: ['#047857', '#0e7490', '#6d28d9'], earn: {badge: 'w26n11', season: true, hint: 'Winter Pass, level 11'}},
  {id: 'sunrise', name: 'Sunrise', color: '#fb923c', light: '#c2410c', stops: ['#fde047', '#fb923c', '#f9a8d4'], lightStops: ['#92400e', '#b91c1c', '#9d174d'], earn: {badge: 'w26n19', season: true, hint: 'Winter Pass, level 19'}},
];

export const MOODS = [
  {id: 'star', emoji: '⭐'},
  {id: 'fire', emoji: '🔥'},
  {id: 'rocket', emoji: '🚀'},
  {id: 'brain', emoji: '🧠'},
  {id: 'book', emoji: '📚'},
  {id: 'pencil', emoji: '✏️'},
  {id: 'target', emoji: '🎯'},
  {id: 'bolt', emoji: '⚡'},
  {id: 'crown', emoji: '👑'},
  {id: 'smile', emoji: '😎'},
  {id: 'heart', emoji: '💙'},
  {id: 'clover', emoji: '🍀'},
  {id: 'snow', emoji: '❄️', earn: {badge: 'w26n2', season: true, hint: 'Winter Pass, level 2'}},
  {id: 'skate', emoji: '⛸️', earn: {badge: 'w26n9', season: true, hint: 'Winter Pass, level 9'}},
  {id: 'peak', emoji: '🏔️', earn: {badge: 'w26n17', season: true, hint: 'Winter Pass, level 17'}},
] as {id: string; emoji: string; earn?: {badge: string; season?: true; hint: string}}[];

/** The colour on the dark look; `light` is the same hue, deep enough to read on the light look's white. */
export const accentOf = (id: string | null | undefined): Accent | null => (id ? (ACCENTS.find((a) => a.id === id) ?? pairAccent(id)) : null);
export const moodOf = (id: string | null | undefined) => MOODS.find((m) => m.id === id)?.emoji;
/** The title's words and sign: the badge's. */
export const titleOf = (id: string | null | undefined) => ALL_BADGES.find((b) => b.id === id) ?? null;
