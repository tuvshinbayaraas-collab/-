// Picking a colour (components/ColorMaker): the sliders' HSL, as everyone knows it (a hue, how strong, how light), its name,
// what goes with it. What is made from a picked one: lib/color, lib/own.
import {channels, clamp, fromLch, hexOf, luminance, toLch} from './color';

/** Hue 0–360, saturation and lightness 0–100. */
export type Hsl = [number, number, number];

/** WCAG contrast of two colours, 1–21. */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function toHsl(hex: string): Hsl {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l * 100];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, (d / (1 - Math.abs(2 * l - 1))) * 100, l * 100];
}
export function fromHsl(h: number, s: number, l: number) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return hexOf(
    [0, 8, 4].map((n) => {
      const k = (n + h / 30) % 12;
      return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    }),
  );
}

/**
 * The hue slider's scale. The strongest colour of each hue in a circle, but as far apart as they look: on the plain HSL
 * circle a third of the way round is all the same green, and orange is a hair's breadth. `hueAt` and `stepOf` go from a
 * step (0–359) to a hue and back.
 */
const FAR = (() => {
  const lab = Array.from({length: 361}, (_, h) => {
    const [L, C, H] = toLch(fromHsl(h % 360, 100, 50));
    return [L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];
  });
  const far = [0];
  for (let h = 1; h <= 360; h++) far.push(far[h - 1] + Math.hypot(...lab[h].map((x, i) => x - lab[h - 1][i])));
  return far.map((x) => (x / far[360]) * 360);
})();
export const stepOf = (hue: number) => {
  const h = Math.floor(hue);
  return FAR[h] + (FAR[Math.min(360, h + 1)] - FAR[h]) * (hue - h);
};
export function hueAt(step: number) {
  let h = 0;
  while (h < 359 && FAR[h + 1] <= step) h++;
  return h + clamp((step - FAR[h]) / (FAR[h + 1] - FAR[h]), 0, 1);
}

/** What a colour is called. */
export function colorName(hex: string) {
  const [L, C, H] = toLch(hex);
  if (C < 0.035) return L < 0.28 ? 'Хар' : L > 0.95 ? 'Цагаан' : 'Саарал';
  if (H < 15) return 'Ягаан';
  if (H < 40) return L < 0.4 ? 'Хүрэн улаан' : 'Улаан';
  if (H < 75) return L < 0.52 ? 'Хүрэн' : 'Улбар шар';
  if (H < 115) return L < 0.5 ? 'Хүрэн' : 'Шар';
  if (H < 165) return 'Ногоон';
  if (H < 205) return 'Оюу';
  if (H < 248) return 'Цэнхэр';
  if (H < 280) return 'Хөх';
  if (H < 316) return 'Нил ягаан';
  return 'Ягаан';
}

/** «#3b82f6», «3B82F6», «#38f»: six digits; null when it isn't a colour. */
export function parseHex(text: string) {
  const t = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(t)) return [...t].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(t) ? t : null;
}

/** The colours that go with one: its neighbours on the circle, the ones across from it, and itself, lighter or deeper. */
export function goWith(hex: string): string[] {
  const [L, C, H] = toLch(hex);
  const l = clamp(L, 0.62, 0.8);
  const c = Math.max(C, 0.13);
  const at = (d: number) => {
    const h = (H + d + 360) % 360;
    // (Nobody likes a dark yellow-green: lifted until it is yellow or lime.)
    return fromLch(h > 85 && h < 135 ? Math.max(l, 0.84) : l, c, h);
  };
  return [at(35), at(-35), at(120), at(180), at(-120), fromLch(L > 0.6 ? 0.42 : 0.86, C * 0.8, H)];
}
