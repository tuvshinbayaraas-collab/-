// Colours worked out from a picked one (a student's own, lib/own), in OKLCH, where the same lightness looks the same
// whatever the hue, so a colour can be taken deeper or paler until words read on it. (On every page; what only picking one
// needs is in lib/colorPick.)
// OKLab: Björn Ottosson, bottosson.github.io/posts/oklab (public domain).

/** Lightness 0–1, chroma 0–0.37, hue 0–360. */
export type Lch = [number, number, number];
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const toLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const toGamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
export const channels = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const hexOf = (rgb: number[]) => rgb.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('');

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
