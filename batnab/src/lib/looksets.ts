// «Бэлэн загвар»: a frame, a banner, the card's colours, an effect and the name's colour that go together, put on at once
// (Profile's SetSheet). All of them are open to everyone; each part can still be changed by itself afterwards.
import type {Profile} from './session';

export const LOOK_KEYS = ['frame', 'banner', 'theme', 'effect', 'accent'] as const;
export type Look = Record<(typeof LOOK_KEYS)[number], string | null>;

export const SETS: readonly {id: string; name: string; look: Look}[] = [
  {id: 'ocean', name: 'Ocean', look: {frame: 'aqua', banner: 'sea', theme: 'ocean', effect: 'bubbles', accent: 'sky'}},
  {id: 'sunset', name: 'Sunset', look: {frame: 'dawn', banner: 'sunset', theme: 'sunset', effect: 'stars', accent: 'orange'}},
  {id: 'night', name: 'Night', look: {frame: 'violet', banner: 'night', theme: 'night', effect: 'stars', accent: 'violet'}},
  {id: 'forest', name: 'Forest', look: {frame: 'mint', banner: 'forest', theme: 'forest', effect: null, accent: 'mint'}},
  {id: 'candy', name: 'Candy', look: {frame: 'rose', banner: 'dusk', theme: 'candy', effect: 'hearts', accent: 'rose'}},
  {id: 'snow', name: 'Snow', look: {frame: 'white', banner: 'dusk', theme: 'mint', effect: 'snow', accent: 'teal'}},
  {id: 'math', name: 'Math', look: {frame: 'amber', banner: 'notebook', theme: 'mono', effect: 'math', accent: 'amber'}},
  {id: 'berry', name: 'Berry', look: {frame: 'sky', banner: 'night', theme: 'berry', effect: 'bubbles', accent: 'rose'}},
];

/** What a profile wears now. */
export const lookOf = (p: Profile) => Object.fromEntries(LOOK_KEYS.map((k) => [k, p[k] ?? null])) as Look;
export const sameLook = (a: Look, b: Look) => LOOK_KEYS.every((k) => a[k] === b[k]);
