// The opening as a video: ./film's pictures with the season's gifts and games cut in between them, and its sound (40 seconds).
// The page (components/Opening) shows it between the door and the menu, which ./film draws; where one turns into the other
// they have the same picture, so nothing jumps. A phone that can't play it, or whose internet can't keep up with it, goes
// on with ./film.
import file from './opening.mp4';

const LENGTH = 40;
/** The menu comes out (seconds); the sound goes on to the end. */
export const MENU_AT = 38.2;
/** Up to here the film has the same picture as the video (seconds). */
export const SAME = 3.9;
/** The film's own moment at the video's `T`, near its two ends (up to there; from the blow on). */
export const filmAt = (T: number) => (T < 4 ? T + 0.5 : T - 19.5);
/** How much has to have come in for each second of it (KB). */
const NEED = [
  94, 181, 369, 711, 1052, 1425, 1817, 2049, 2396, 2585, 2846, 2954, 3184, 3391, 3617, 4014, 4384, 4538, 4657, 4844, 4980,
  5073, 5161, 5273, 5442, 5601, 5710, 5825, 6048, 6346, 6606, 6774, 6919, 7069, 7222, 7422, 7579, 7694, 7817, 7939, 7998,
];

/** Its picture, width by height (1080 × 2400). */
const SHAPE = 0.45;
/** Wider than this it doesn't get: a lower window cuts its top and foot away, a wider one has room at its sides. (.op-video) */
const WIDEST = 0.587;
/** Of what is cut away, so much at the top (the headings stand there, under the buttons). */
const HIGH = 0.35;
/** What a window of this shape shows of the video's height: how much of it, and from where (0–1). */
export function seen(aspect: number) {
  const part = Math.min(1, SHAPE / Math.min(aspect, WIDEST));
  return {part, top: HIGH * (1 - part)};
}

/**
 * The light's way through it, where it is seen: from, to (seconds), then twenty times a second how far from the left and
 * from the top (in 1296ths of the picture) and how wide (in 12960ths of its height), two signs each.
 */
const WAY: [number, number, string][] = [
  [
    0, 4,
    'idk4aoidk4aoidk5aoidk6aoidk8aoidk9aoidkaaoidkcaridkdayidkebaidkfbridkgcbidkfcwidkedlidkceaidk9f0idk6fridk2giidjxh9icjshxicjnij' +
    'icjij2icjcjhicj7jricj2jwicixjzibisk1ibiok3ibilk5ibiik7ibigkaiaigkfi8ihkli5ilksi1irkzhvizl4hmj7l9hcjglbh1jplagojwl6gak2kzfvk5kn' +
    'fhk5k8f3k3jqeujyj8epjsipepjni8eujihtf3jfhpfejfhkfsjghgg7jjhcgojmhah8jqhlhujui6iijziyj6k3jtjsk7kskbkalrkokdmqktkfnmkpkgobkckgom' +
    'jukgoqjbkfosirkfoti9kfothqkfosh7kfopgnkgokg2khogffkjodepkloadxkno9d3kpoac8kpocbekoogaokmoja5kiom9wkdom9zk7oj',
  ],
  [
    4, 5.97,
    'hggrjmhegujmhcgxjmhah0jmh8h4jmh6h9jmh5hejmh5hjjmh5hpjmh6hvjmh8i0jmhbi6jmheiajmhiifjmhmijjmhqimjmhuipjmhyisjmi1iujmi4ixjmi6izjm' +
    'i7j2jmi6j6jmi4jajmi0jejmhujjjmhnjojmhfjtjmh5jxjmguk1jmgik5jmg5k7jmfqk6jmf8k2jmekjtjmdvjdjmd6iojmclhojmc9ggl4clfgzo',
  ],
  [
    14, 15.97,
    'ncrhgxnerdgxncragxn7r6gxmxr2gxmjqygxm1qvgxlfqsgxkpqrgxjyqqgxj5qqgxicqrgxhiqsgxgpqrgxfwqqgxf5qngxegqkgxduqhgxdaqegxcuqagxciq7gx' +
    'c9q4gxc5q2gxc5q1gxc9q1gxchq1gxctq1gxd9q2gxdsq2gxeeq2gxf3q1gxfsq0gxgjpygxh9pvgxi0psgxiqpogxjgplgxk7pigxkwpfgxllpdgx',
  ],
  [
    28, 30,
    'cjv5hzb0v6i09ov5i18pv3i286uzi385uvi48quri59zuli6bsufi7dyu8i8g4u1i9i1tuiajktmibkltficl1t9ifkvt2igk6swihj2sriihosmijg7siikesseil' +
    'dmsbimcrsainccs8iocbs8ipcqsaiqdgscirefsgisfjskiugmspivhlssiwicsvixiuswiyj1suizizsqj0ipshj1ias2j2hrrfj3hdqnj5h4pwj7h1paj7',
  ],
  [
    30, 33.98,
    'htf6q4hsf5q4hrf3q4hqf1q4hqezq4hqexq4hqevq4hqesq4hqeqq4hqeoq4hrelq4hsejq4htehq4hvefq4hwedq4hyebq4i0eaq4i2e8q4i4e7q4i7e6q4i9e5q4' +
    'ice4q4ife4q4ihe3q4ike3q4ime2q4ioe2q4ire2q4ise2q4iue1q4ive0q4ixdyq4ixdwq4iyduq4iydrq4iydoq4ixdlq4iwdiq4ivdeq4itdbq4ird7q4iod3q4' +
    'imczq4ijcwq4ifcsq4ibcoq4i8clq4i3chq4hzceq4hvccq4hqc9q4hlc7q4hhc5q4hcc3qah8c2qlh4c1qwh0c0r8gwbzrjgtbzrvgqbys5gobysggmbysrgkbyt0' +
    'gjbwtagjbqtjgibhtsgjb6u0gkauu8glaiuegna6ukgp9wuogs9purgw9luth09kuuh59luuha9vuuhgaiuuhnboushudjuohzg7uii4jiu9',
  ]
];
/** Where a picture stands in the window: its middle, how wide, how clearly seen. */
export type Spot = {x: number; y: number; wide: number; clear: number};
/** Where the light is at `T` in a window of `w` by `h`. */
export function lightAt(T: number, w: number, h: number): Spot | null {
  const part = WAY.find(([from, to]) => T >= from && T < to);
  if (!part) return null;
  const [from, to, way] = part;
  const k = Math.min((T - from) * 20, way.length / 6 - 1.001);
  const [i, f] = [Math.floor(k), k % 1];
  const [x, y, wide] = [0, 2, 4].map((n) => {
    const [a, b] = [i, i + 1].map((j) => parseInt(way.slice(j * 6 + n, j * 6 + n + 2), 36));
    return (a + (b - a) * f) / 1296;
  });
  const {part: shown, top} = seen(w / h);
  const high = h / shown;
  // (It comes and goes with the scene; where only the camera changes, it stays.)
  const [come, go] = [from === 0 || from === 4 || from === 30 ? 1 : (T - from) / 0.15, to === 4 || to === 30 ? 1 : (to - 0.02 - T) / 0.1];
  return {x: w / 2 + (x - 0.5) * SHAPE * high, y: (y - top) * high, wide: (wide / 10) * high, clear: Math.max(0, Math.min(1, come, go))};
}
/** Where the picture in the last gift's frame is at `T` (an owl's is drawn there: the student's own goes over it). */
export function frameAt(T: number, w: number, h: number): Spot | null {
  const t = T - 31;
  const out = Math.max(0, (T - 33.26) / 0.22) ** 2;
  if (t <= 0 || out >= 1) return null;
  // (It springs up, breathes, and sinks away.)
  const turn = 2.1 * 2 * Math.PI;
  const grown = 1 - Math.exp(-7 * t) * (Math.cos(turn * t) + (7 / turn) * Math.sin(turn * t));
  const {part, top} = seen(w / h);
  const high = h / part;
  const y = (1736 + 90 * out + 4 * Math.sin(T * 1.9)) / 2400;
  // (A little wider than the owl's ground, which would look out from under it.)
  const wide = (254 / 2400) * high * grown * (1 + 0.012 * Math.sin(T * 2.3)) + 2;
  // (Clearer than the owl, which fades with its frame: it is never seen through the student.)
  return {x: w / 2, y: (y - top) * high, wide, clear: Math.min(1, grown * 3, 2 * (1 - out))};
}

/** A phone that can play it, whose internet is neither slow nor to be spared. (An iPhone doesn't tell: it is seen once it plays.) */
export function plays() {
  const {connection: c} = navigator as Navigator & {connection?: {saveData?: boolean; effectiveType?: string}};
  if (c?.saveData || /[23]g/.test(c?.effectiveType ?? '')) return false;
  return document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') !== '';
}

export type Show = ReturnType<typeof makeShow>;
/** The video in `into`, beginning to come in. `broken`: it can't be had, told before it was asked for. */
export function makeShow(into: HTMLElement, broken: () => void) {
  const v = document.createElement('video');
  v.className = 'op-video';
  v.setAttribute('playsinline', '');
  Object.assign(v, {playsInline: true, preload: 'auto', disablePictureInPicture: true, disableRemotePlayback: true, tabIndex: -1, src: file});
  // Where the window is wider than it, its own colours go on at its sides, soft and darker outwards.
  const [sides, small] = [document.createElement('canvas'), document.createElement('canvas')];
  Object.assign(sides, {className: 'op-sides', width: 12, height: 6});
  Object.assign(small, {width: 48, height: 24});
  into.append(sides, v);

  /** When it was asked for and last seen to go on; where it was then; for how long it has stood in all (ms). */
  let [asked, moved, was, stood] = [0, 0, 0, 0];
  /** How much of it was in when it was asked for (KB). */
  let had = 0;
  let refused = false;
  let gone = false;
  let since = 0;
  let painted = 0;
  const go = () => void v.play().catch((e: Error) => (refused ||= e.name !== 'AbortError'));
  const off = () => {
    if (gone) return;
    gone = true;
    document.removeEventListener('visibilitychange', hid);
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
    sides.remove();
  };
  const hid = () => {
    if (!asked) return;
    moved = performance.now();
    if (document.hidden) v.pause();
    else go();
  };
  document.addEventListener('visibilitychange', hid);
  v.addEventListener('error', () => !asked && !gone && broken());
  v.addEventListener('ended', () => !show.on && off());

  const need = (T: number) => {
    const i = Math.min(LENGTH - 1, Math.floor(T));
    return NEED[i] + (NEED[i + 1] - NEED[i]) * Math.min(1, T - i);
  };
  /** How much of it is in (KB). (Chrome tells how much of the file, as if its seconds were all as large.) */
  const inside = () => {
    const end = v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0;
    return 'userAgentData' in navigator ? (end / LENGTH) * NEED[LENGTH] : need(end);
  };
  /** Will the rest be in by the time it is shown, if it goes on coming nearly as fast as it has since it was asked for? */
  const enough = (now: number) => {
    const [T, has] = [v.currentTime, inside()];
    if (has > need(T + 7)) return true;
    const speed = (0.85 * (has - had)) / ((now - asked) / 1000);
    for (let t = Math.ceil(T); t <= LENGTH; t++) if (need(t) > has + speed * (t - T)) return false;
    return true;
  };

  const show = {
    /** It has the screen: from the tap to the menu. */
    on: false,
    time: () => v.currentTime,
    /** From a tap (a browser lets sound begin only so). */
    start(sound: boolean) {
      show.on = true;
      asked = moved = performance.now();
      had = inside();
      v.muted = !sound;
      go();
    },
    /** For how long it has stood still (ms), with someone looking on. */
    still(now: number) {
      if (v.currentTime !== was || document.hidden) {
        if (was > 0 && now - moved > 300) stood += now - moved;
        [was, moved] = [v.currentTime, now];
      }
      return now - moved;
    },
    /**
     * It can't go on: refused, broken, still for too long (at once or bit by bit), or its internet can't keep up. (In its
     * first four seconds that is told early: the film has the same picture and takes over unseen.)
     */
    lost(now: number) {
      const T = v.currentTime;
      const still = show.still(now);
      return refused || !!v.error || still > (T <= 0 ? 6000 : T < SAME ? 1200 : 4000) || still + stood > 6000 || (T > 3 && T < SAME && !enough(now));
    },
    /** Its picture over what is under it, or away again. */
    up(yes: boolean) {
      if (yes === !!since) return;
      since = yes ? performance.now() : 0;
      into.toggleAttribute('data-up', yes);
    },
    /** Nothing under it is seen. */
    covers: (now: number) => since > 0 && now - since > 320,
    /** The colours at its sides: its own third next to each, turned over at the edge. (A little of each new picture: calm.) */
    colour(now: number) {
      const [W, w] = [into.clientWidth, v.clientWidth];
      if (W <= w + 1 || now - painted < 60) return;
      painted = now;
      const {part, top} = seen(W / into.clientHeight);
      const [third, y, h] = [v.videoWidth / 3, v.videoHeight * top, v.videoHeight * part];
      const [from, pen] = [small.getContext('2d')!, sides.getContext('2d')!];
      const wide = (48 * (1 - w / W)) / 2;
      for (const right of [0, 1]) {
        from.setTransform(-1, 0, 0, 1, right ? 96 - wide : wide, 0);
        from.drawImage(v, right * 2 * third, y, third, h, right * (48 - wide), 0, wide, 24);
      }
      pen.globalAlpha = 0.2;
      pen.drawImage(small, 0, 0, 12, 6);
    },
    quiet(yes: boolean) {
      v.muted = yes;
    },
    /** The menu comes: its picture goes, its sound stays to the end. */
    leave() {
      show.on = false;
      show.up(false);
      if (v.ended) off();
    },
    /** Away at once, with its sound. */
    cut() {
      show.on = false;
      v.pause();
      into.toggleAttribute('data-up', false);
      setTimeout(off, 300);
    },
    /** Its sound dies away. (An iPhone keeps it as loud, to its end.) */
    fade() {
      const from = v.volume;
      let i = 0;
      const id = setInterval(() => {
        v.volume = Math.max(0, from * (1 - ++i / 10));
        if (i === 10) clearInterval(id);
      }, 40);
    },
    end: off,
  };
  return show;
}
