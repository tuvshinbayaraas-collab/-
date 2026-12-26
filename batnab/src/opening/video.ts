// The opening as a video: ./film's pictures with the season's gifts and games cut in between them, and its sound (40 seconds).
// The page (components/Opening) shows it between the door and the menu, which ./film draws; where one turns into the other
// they have the same picture, so nothing jumps. It is played once it is in whole, so that no internet can stop it on the way;
// a phone that can't play it, or a student who won't wait for it, has ./film.
import file from './opening.mp4';

/** How large it is, where the server doesn't say (bytes). */
const SIZE = 8e6;
/** Nothing more of it for so long, with someone waiting: it isn't coming (ms). */
const GONE = 10_000;
/** The menu comes out (seconds); the sound goes on to the end. */
export const MENU_AT = 38.2;
/** Up to here the film has the same picture as the video (seconds). */
export const SAME = 3.9;
/** The film's own moment at the video's `T`, near its two ends (up to there; from the blow on). */
export const filmAt = (T: number) => (T < 4 ? T + 0.5 : T - 19.5);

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

/** A phone that can play it. */
export const plays = () => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') !== '';
/**
 * One that spares its internet, or has next to none: the video only where it is asked for. (What a browser calls «3g» tells
 * nothing: it goes by how long an answer takes, and from here to the servers that is long on the fastest internet too.)
 */
export function spares() {
  const {connection: c} = navigator as Navigator & {connection?: {saveData?: boolean; effectiveType?: string}};
  return !!c?.saveData || /2g/.test(c?.effectiveType ?? '');
}

export type Show = ReturnType<typeof makeShow>;
/** The video in `into`, beginning to come in. `told`: how much of it is in (0–1; 1: it can be played); null: it can't be had. */
export function makeShow(into: HTMLElement, told: (part: number | null) => void) {
  const v = document.createElement('video');
  v.className = 'op-video';
  v.setAttribute('playsinline', '');
  Object.assign(v, {playsInline: true, preload: 'auto', disablePictureInPicture: true, disableRemotePlayback: true, tabIndex: -1});
  // Where the window is wider than it, its own colours go on at its sides, soft and darker outwards.
  const [sides, small] = [document.createElement('canvas'), document.createElement('canvas')];
  Object.assign(sides, {className: 'op-sides', width: 12, height: 6});
  Object.assign(small, {width: 48, height: 24});
  into.append(sides, v);

  /** When it last went on, where it was then, and for how long it has stood in all (ms). */
  let [moved, was, stood] = [0, 0, 0];
  let started = false;
  let refused = false;
  /** Tried from its address too. */
  let again = false;
  let gone = false;
  let since = 0;
  let painted = 0;
  const go = () => void v.play().catch((e: Error) => (refused ||= e.name === 'NotAllowedError'));

  // The whole of it, into the phone's memory.
  const coming = new AbortController();
  let mine = '';
  let came = performance.now();
  let wait = 0;
  const bring = async () => {
    const r = await fetch(file, {signal: coming.signal});
    if (!r.ok || !r.body) throw new Error(`${r.status}`);
    const all = Number(r.headers.get('content-length')) || SIZE;
    const from = r.body.getReader();
    const parts: BlobPart[] = [];
    for (let got = 0; ; ) {
      const {done, value} = await from.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      came = performance.now();
      told(Math.min(0.99, got / all));
    }
    v.src = mine = URL.createObjectURL(new Blob(parts, {type: 'video/mp4'}));
  };
  bring()
    .then(
      () => gone || told(1),
      () => gone || told(null),
    )
    .finally(() => clearInterval(wait));

  const off = () => {
    if (gone) return;
    gone = true;
    document.removeEventListener('visibilitychange', hid);
    clearInterval(wait);
    coming.abort();
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
    sides.remove();
    if (mine) URL.revokeObjectURL(mine);
  };
  const hid = () => {
    came = moved = performance.now();
    if (!started) return;
    if (document.hidden) v.pause();
    else go();
  };
  document.addEventListener('visibilitychange', hid);
  v.addEventListener('ended', () => !show.on && off());

  const show = {
    /** It has the screen: from the tap to the menu. */
    on: false,
    time: () => v.currentTime,
    /** It is in. */
    ready: () => !!mine,
    /** Asked for by a tap, before it is in. (Told to play at once: an iPhone lets it sound later only so.) */
    ask() {
      void v.play().catch(() => {});
      came = performance.now();
      wait ||= window.setInterval(() => !document.hidden && performance.now() - came > GONE && coming.abort(), 1000);
    },
    /** (From a tap, or after one: a browser lets sound begin only so.) */
    start(sound: boolean) {
      show.on = started = true;
      moved = performance.now();
      v.muted = !sound;
      go();
    },
    /** It can't go on: not allowed, broken, or still for too long, at once or bit by bit (a phone too slow for it). */
    lost(now: number) {
      const T = v.currentTime;
      if (T !== was || document.hidden) {
        if (was > 0 && now - moved > 300) stood += now - moved;
        [was, moved] = [T, now];
      }
      const still = now - moved;
      // (A phone that doesn't play it out of its memory: once more, from its address.)
      if (!again && T <= 0 && (v.error || still > 2500)) {
        again = true;
        moved = now;
        v.src = file;
        go();
        return false;
      }
      return refused || !!v.error || still > 5000 || still + stood > 8000;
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
