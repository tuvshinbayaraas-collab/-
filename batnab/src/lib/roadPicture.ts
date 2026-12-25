// «Миний зам» (components/RoadPicture): where a student is on the season's road, as a picture to keep or to send to a
// friend. Made on the phone itself from the road's own drawings (lib/winterScene), the words in the site's letters;
// nothing is sent anywhere by it.
import {iceStage, isBig, levelOf, season, towardNext, type Fact} from './ayan';
import {bulbs, sculptures} from './iceFeast';
import {FAR, FRONT, front, ground, lantern, MID, mid, NODES, placeOf, roadTo} from './winterScene';
import {aurora, far, H, moon, stars, W} from './winterSky';

export const WIDE = 1080;
export const HIGH = 1350;
// How much of the road is in it, how much sky is over the scene, and the scale.
const V = 430;
const S = WIDE / V;
const TOP = HIGH / S - H;
const FONT = "'Inter Variable', Inter, Roboto, sans-serif";

const MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="128" height="128"><defs><linearGradient id="m" x2="1" y2="1"><stop stop-color="#6b86ff"/><stop offset="1" stop-color="#2f3fc9"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#m)"/><path d="M6.6 16.9 10.4 15.2 14.3 23.4 19.5 8.7H25.8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22.7" cy="16.9" r="2.55" fill="#fbbf24"/></svg>';

const ramp = (p: number, a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));
const sky = (id: string, stops: [number, string][], opacity: number) =>
  opacity > 0
    ? `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${-TOP / 2}" x2="0" y2="${H}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect y="${-TOP}" width="${V}" height="${H + TOP}" fill="url(#${id})" opacity="${opacity}"/>`
    : '';
const whole = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-TOP} ${V} ${H + TOP}" width="${WIDE}" height="${HIGH}">${inside}</svg>`;
const image = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => no(new Error('Зураг гарсангүй. Дахин оролдоорой.'));
    im.src = src;
  });
const drawing = async (svg: string) => {
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
  try {
    return await image(url);
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** The student's own picture as it stands on the road (`pic`: that element), in a circle at x, y. */
async function face(c: CanvasRenderingContext2D, pic: Element, x: number, y: number, r: number) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  const [svg, img] = [pic.querySelector('svg'), pic.querySelector('img')];
  if (svg || img) {
    const im = svg ? await drawing(new XMLSerializer().serializeToString(svg).replace(/ (width|height)="\d+"/g, ' $1="200"')) : await image(img!.src);
    const k = (2 * r) / Math.min(im.width, im.height);
    c.drawImage(im, x - (im.width * k) / 2, y - (im.height * k) / 2, im.width * k, im.height * k);
  } else {
    const el = [...pic.querySelectorAll<HTMLElement>('div')].pop() ?? (pic as HTMLElement);
    const look = getComputedStyle(el);
    const colors = (look.backgroundImage !== 'none' ? look.backgroundImage : look.backgroundColor).match(/rgba?\([^)]+\)/g) ?? ['#334155'];
    const slope = look.backgroundImage.includes('135deg') ? r : 0;
    const g = c.createLinearGradient(x - slope, y - r, x + slope, y + r);
    colors.forEach((color, i) => g.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, color));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    const text = el.textContent!.trim();
    const letter = /\p{L}/u.test(text);
    c.font = letter ? `600 ${r * 0.86}px ${FONT}` : `${r * 1.12}px sans-serif`;
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y + r * (letter ? 0.04 : 0.08));
  }
  c.restore();
}

/** Text that stays inside `most`, made smaller if it has to be. */
function say(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight: number, color: string, most: number, align: CanvasTextAlign = 'left') {
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.fillStyle = color;
  let s = size;
  do c.font = `${weight} ${s}px ${FONT}`;
  while (c.measureText(text).width > most && (s -= 2) > 20);
  c.fillText(text, x, y);
}

/** The whole picture, 1080×1350. */
export async function roadPicture({name, when, points, facts, pic}: {name: string; when: string; points: number; facts: Fact[]; pic: Element | null}): Promise<Blob> {
  const level = levelOf(points);
  const t = level >= NODES.length ? 0 : towardNext(points);
  const [mx, my] = placeOf(level, t);
  const x0 = Math.max(0, Math.min(W - V, mx - V / 2));
  const p = x0 / (W - V);
  const shift = (len: number) => (V - len) * p;
  const near = Math.min(...NODES.map(([a, b]) => Math.hypot(a - mx, b - my)));
  const pole = near < 42 ? 58 - near / 3 : 26;
  const [px, py, r] = [mx, my - pole - 27, 27];
  const seen = NODES.map(([x, y], i) => ({x, y, i, r: isBig(i) ? 32 : 24, got: i < level})).filter((n) => n.x > x0 - 40 && n.x < x0 + V + 40);
  // (The ice feast's sculptures, once they stand; its bulbs while it is on.)
  const ice = iceStage();
  const feast = ice === 'on' ? bulbs() + sculptures() : ice === 'after' ? sculptures() : '';
  const scene =
    sky('ra', [[0, '#0c163f'], [0.42, '#22337c'], [0.7, '#5668b8'], [1, '#93a8e0']], 1) +
    sky('rb', [[0, '#040819'], [0.45, '#0a1c46'], [0.72, '#12486b'], [1, '#2b8a97']], ramp(p, 0.2, 0.38) * (1 - ramp(p, 0.62, 0.8))) +
    sky('rc', [[0, '#2c3b92'], [0.14, '#6b5cad'], [0.28, '#c9789c'], [0.42, '#ffa883'], [0.62, '#ffd9a6']], ramp(p, 0.6, 0.85)) +
    `<g transform="translate(-320 ${-TOP})" opacity="${1 - 0.82 * ramp(p, 0.66, 0.86)}">${stars()}</g>` +
    `<g transform="translate(${V - 176} -16)" opacity="${1 - ramp(p, 0.52, 0.72)}">${moon()}</g>` +
    `<g transform="translate(${shift(FAR)} 0)"><g transform="translate(520 -6)" opacity="${0.9 * (1 - ramp(p, 0.5, 0.68))}" style="mix-blend-mode:screen">${aurora(0)}${aurora(1)}</g>${far()}</g>` +
    `<g transform="translate(${shift(MID)} 0)">${mid()}</g>` +
    `<g transform="translate(${-x0} 0)">${ground()}${feast}` +
    `<g fill="none" stroke-linecap="round"><path d="${roadTo(NODES.length)}" stroke="#5d79c4" stroke-width="15" opacity=".3"/><path d="${roadTo(NODES.length)}" stroke="#fff" stroke-width="11" opacity=".8"/><path d="${roadTo(level, t)}" stroke="#b86e06" stroke-width="9" opacity=".55"/><path d="${roadTo(level, t)}" stroke="#ffc53d" stroke-width="6"/><path d="${roadTo(level, t)}" stroke="#fff3c9" stroke-width="1.6"/></g>` +
    seen.map((n) => lantern(n.i, n.got)).join('') +
    `<defs><linearGradient id="rg" x2="0" y2="1"><stop stop-color="#ffe08a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient><linearGradient id="rn" x2="0" y2="1"><stop stop-color="#3b4d9c"/><stop offset="1" stop-color="#1a2660"/></linearGradient></defs>` +
    seen.map((n) => `<circle cx="${n.x}" cy="${n.y + 5}" r="${n.r + 2}" fill="${n.got ? '#b86e06' : '#7d92cd'}"/><circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="url(#${n.got ? 'rg' : 'rn'})" stroke="${n.got ? '#fff3c9' : '#dfe8ff'}" stroke-width="3"/>`).join('') +
    `<ellipse cx="${mx}" cy="${my}" rx="9" ry="4" fill="#0b1437" opacity=".35"/><rect x="${mx - 2.5}" y="${py}" width="5" height="${my - py}" rx="2.5" fill="#ffc53d"/><circle cx="${px}" cy="${py}" r="${r + 4}" fill="#ffc53d"/></g>`;
  const [back, before, mark] = await Promise.all([drawing(whole(scene)), drawing(whole(`<g transform="translate(${shift(FRONT)} 0)">${front()}</g>`)), drawing(MARK), document.fonts.load(`800 80px 'Inter Variable'`, `${name}Winter Өө`)]);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const c = canvas.getContext('2d')!;
  c.drawImage(back, 0, 0, WIDE, HIGH);
  const X = (x: number) => (x - x0) * S;
  const Y = (y: number) => (y + TOP) * S;
  for (const n of seen) say(c, String(n.i + 1), X(n.x), Y(n.y) + n.r * 0.86, n.r * 2.4, 800, n.got ? '#5b3200' : '#dfe8ff', 400, 'center');
  if (pic) await face(c, pic, X(px), Y(py), r * S);
  c.drawImage(before, 0, 0, WIDE, HIGH);
  // The words: whose road, how far; and under it what they did.
  const shade = c.createLinearGradient(0, 0, 0, 460);
  shade.addColorStop(0, 'rgba(5,10,31,0.72)');
  shade.addColorStop(1, 'rgba(5,10,31,0)');
  c.fillStyle = shade;
  c.fillRect(0, 0, WIDE, 460);
  c.drawImage(mark, 56, 50, 52, 52);
  say(c, 'Batnab', 122, 89, 38, 700, '#ffffff', 500);
  say(c, 'Winter Pass', 56, 202, 104, 800, '#ffffff', 720);
  say(c, name, 58, 270, 50, 700, '#ffffff', 720);
  say(c, when, 58, 318, 32, 500, '#dbe7ff', 720);
  c.save();
  c.translate(850, 52);
  c.scale(2.5, 2.5);
  const HEX = 'M33 3L62 20V54L33 71L4 54V20Z';
  for (const [d, fill] of [[HEX, '#1d3f9a'], ['M33 3L62 20L33 37L4 20Z', 'rgba(142,216,255,0.5)'], ['M33 37L62 20V54L33 71Z', 'rgba(12,28,85,0.55)'], ['M33 3L4 20V54L11 50V24Z', 'rgba(255,255,255,0.28)']]) {
    c.fillStyle = fill;
    c.fill(new Path2D(d));
  }
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  c.strokeStyle = '#ffc53d';
  c.stroke(new Path2D(HEX));
  c.restore();
  say(c, 'Level', 850 + 82, 52 + 74, 28, 700, '#dff3ff', 200, 'center');
  say(c, String(level), 850 + 82, 52 + 136, 68, 800, '#ffffff', 200, 'center');
  if (facts.length) {
    c.fillStyle = 'rgba(8,15,44,0.84)';
    c.beginPath();
    c.roundRect(40, 1188, WIDE - 80, 136, 40);
    c.fill();
    const w = (WIDE - 80) / facts.length;
    facts.forEach((f, i) => {
      say(c, String(f.n), 40 + w * (i + 0.5), 1259, 66, 800, '#ffffff', w - 24, 'center');
      say(c, f.of, 40 + w * (i + 0.5), 1300, 30, 500, '#c7d6ff', w - 24, 'center');
    });
  }
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Зураг гарсангүй. Дахин оролдоорой.'))), 'image/jpeg', 0.92));
}

export const yearOf = () => `${season.from.slice(0, 4)}–${season.to.slice(0, 4)} оны өвөл`;
