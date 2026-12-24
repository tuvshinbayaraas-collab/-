// A look in a student's own two colours: the card, the banner, the frame and the name (components/ColorMaker). Kept where
// the ready ones' ids are (users/{uid}/theme, banner, frame, accent), as the colours themselves:
//   theme, accent   c{hex}-{hex}            the card from the first (top) to the second; the name the same, left to right
//   banner          c{hex}-{hex}-{pattern}  the two colours under a pattern (lib/ownBanner PATTERNS)
//   frame           c{hex}-{hex}-{ring}     the ring around the picture (RINGS)
// (database.rules.json takes just these forms.) The colours are kept as picked; what is drawn is made from them here, so
// every word on the card reads whatever was picked: deep under light words on the dark look, pale under dark ones on the
// light one. lib/themes, banners, frames and looks ask here for an id that starts with «c».
import {between, clamp, fromLch, toLch} from './color';

export interface Own {
  a: string;
  b: string;
  /** The banner's pattern or the frame's ring. */
  style?: string;
}

const FORM = /^c([0-9a-f]{6})-([0-9a-f]{6})(?:-([a-z]{2,8}))?$/;
export function parseOwn(id: string | null | undefined): Own | null {
  const m = id ? FORM.exec(id) : null;
  return m && {a: m[1], b: m[2], style: m[3]};
}
export const ownId = (a: string, b: string, style?: string) => `c${a}-${b}${style ? `-${style}` : ''}`;
export const OWN_NAME = 'Өөрийн';

const css = (...hex: string[]) => hex.map((h) => `#${h}`);
/** Dark, a yellow turns to gold and brown, not to olive. */
export const warm = (H: number) => (H > 72 && H < 118 ? 72 + (H - 72) * 0.25 : H);

/** The card on the dark look: the same hue, deep enough for the light words (and the greys index.css .profile-theme sets). */
export const deep = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.2, 0.37), Math.min(C, 0.17), warm(H));
};
/** The card on the light look: pale, but its colour still plain to see. */
export const pale = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.9, 0.96), Math.min(C * 0.62, 0.1), H);
};
/** The thin edge around the card: as picked, never so dark or light that it goes out. */
export const edge = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.55, 0.86), C, H);
};
/** The name on the dark look and on the light one: as picked where it reads, else lighter or deeper until it does. */
export const nameOnDark = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(Math.max(L, 0.76), C, H);
};
export const nameOnLight = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(Math.min(L, 0.47), C, L > 0.47 ? warm(H) : H);
};
/** The ring around a picture. */
const ring = (hex: string) => {
  const [L, C, H] = toLch(hex);
  return fromLch(clamp(L, 0.48, 0.94), C, H);
};

/** How the two colours go round a picture. (Never by colour alone at a list's size: they are only looks.) */
export const RINGS: readonly {id: string; name: string; bg: (a: string, b: string) => string; glow?: true; double?: true}[] = [
  {id: 'flow', name: 'Урсгал', bg: (a, b) => `conic-gradient(from 210deg, #${a}, #${between(a, b)}, #${b}, #${between(a, b)}, #${a})`},
  {id: 'half', name: 'Хагас', bg: (a, b) => `linear-gradient(135deg, #${a} 50%, #${b} 50%)`},
  {id: 'quarter', name: 'Дөрөв', bg: (a, b) => `conic-gradient(#${a} 90deg, #${b} 90deg 180deg, #${a} 180deg 270deg, #${b} 270deg)`},
  {id: 'stripes', name: 'Судал', bg: (a, b) => `repeating-conic-gradient(#${a} 0 15deg, #${b} 15deg 30deg)`},
  {id: 'double', name: 'Давхар', bg: (_, b) => `#${b}`, double: true},
  {id: 'neon', name: 'Гэрэл', bg: (a, b) => `linear-gradient(135deg, #${a}, #${between(a, b)}, #${b})`, glow: true},
];
export const DEFAULT_RING = 'flow';

const ringOf = (id?: string) => RINGS.find((r) => r.id === id) ?? RINGS[0];

/** A profile's card (index.css .profile-theme): its colours from top to bottom, on the dark look and on the light one, and
 * its thin edge. */
export interface Card {
  dark: [string, string, string];
  light: [string, string, string];
  edge: [string, string, string];
}
export function cardOf(a: string, b: string): Card {
  const down = (x: string, y: string) => css(x, between(x, y), y) as [string, string, string];
  return {dark: down(deep(a), deep(b)), light: down(pale(a), pale(b)), edge: down(edge(a), edge(b))};
}

/** Each is worked out once: a list shows the same looks many times over. */
export function kept<T>(make: (o: Own, id: string) => T) {
  const had = new Map<string, T>();
  return (id: string | null | undefined): T | null => {
    const o = parseOwn(id);
    if (!o) return null;
    if (!had.has(id!)) {
      if (had.size > 400) had.clear();
      had.set(id!, make(o, id!));
    }
    return had.get(id!)!;
  };
}
export const pairTheme = kept(({a, b}, id) => ({id, name: OWN_NAME, ...cardOf(a, b)}));

export const pairAccent = kept(({a, b}, id) => {
  const stops = (on: (hex: string) => string) => {
    const [x, y] = [on(a), on(b)];
    return css(x, between(x, y), y) as [string, string, string];
  };
  const [dark, light] = [stops(nameOnDark), stops(nameOnLight)];
  return {id, name: OWN_NAME, color: dark[0], light: light[0], ...(a !== b ? {stops: dark, lightStops: light} : {})};
});

export const pairFrame = kept(({a, b, style}, id) => {
  const r = ringOf(style);
  const [x, y] = [ring(a), ring(b)];
  const two = [`#${x}`, `#${y}`] as [string, string];
  return {id, name: OWN_NAME, bg: r.bg(x, y), ...(r.glow ? {glow: two} : {}), ...(r.double ? {double: two} : {})};
});
