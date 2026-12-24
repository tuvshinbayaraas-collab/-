// Colours worked out from a picked one (a student's own, lib/own). Two scales: HSL for the sliders, as everyone knows it
// (a hue, how strong, how light), and OKLCH for what is made from it, where the same lightness looks the same whatever
// the hue, so a colour can be taken deeper or paler until words read on it.
// OKLab: Björn Ottosson, bottosson.github.io/posts/oklab (public domain).

/** Lightness 0–1, chroma 0–0.37, hue 0–360. */
export type Lch = [number, number, number];
/** Hue 0–360, saturation and lightness 0–100. */
export type Hsl = [number, number, number];

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const toLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const toGamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const channels = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const hexOf = (rgb: number[]) => rgb.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('');

/** A colour as it is kept and passed on: six digits, no «#». */
export function toLch(hex: string): Lch {
  const [r, g, b] = channels(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

function linear(L: number, C: number, H: number) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** Back to a colour the screen has: too strong for it at this lightness, it loses strength, never its hue or lightness. */
export function fromLch(L: number, C: number, H: number) {
  const fits = (c: number) => linear(L, c, H).every((x) => x > -0.0002 && x < 1.0002);
  let lo = 0;
  let hi = C;
  if (fits(C)) lo = C;
  else
    for (let i = 0; i < 14; i++) {
      const c = (lo + hi) / 2;
      if (fits(c)) lo = c;
      else hi = c;
    }
  return hexOf(linear(L, lo, H).map((x) => toGamma(Math.max(0, x))));
}

/** How light it is to the eye, 0–1 (WCAG). */
export function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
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

/** The colour half way between two, for a gradient that stays bright in the middle: round the circle by the shorter side,
 * straight across (greyer) the nearer they are to being opposite, so it never jumps from one side to the other. */
export function between(a: string, b: string) {
  const [L1, C1, H1] = toLch(a);
  const [L2, C2, H2] = toLch(b);
  const L = (L1 + L2) / 2;
  const x = (C1 * Math.cos((H1 * Math.PI) / 180) + C2 * Math.cos((H2 * Math.PI) / 180)) / 2;
  const y = (C1 * Math.sin((H1 * Math.PI) / 180) + C2 * Math.sin((H2 * Math.PI) / 180)) / 2;
  const straight = Math.hypot(x, y);
  // A grey has no hue of its own to go round by.
  if (C1 < 0.03 || C2 < 0.03) return fromLch(L, straight, ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  const turn = ((H2 - H1 + 540) % 360) - 180;
  const round = (C1 + C2) / 2;
  const w = clamp((180 - Math.abs(turn)) / 50, 0, 1);
  return fromLch(L, straight + (round * 0.96 - straight) * w, (H1 + turn / 2 + 360) % 360);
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
