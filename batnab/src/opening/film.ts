// The opening of Winter Pass as a film, drawn on the phone itself (WebGL2, nothing to download): a light rises from a ger in
// the taiga, runs the season's road past its 24 levels, over the ice of Khövsgöl under the northern lights with the season's
// animals in stars above it, up the Altai at first light, and into the crown on the top. `draw(t)` paints the moment `t`,
// always the same for the same `t` (so it can be recorded picture by picture); ./score is its music, on the same times.
import {starsOf, runs, type Animal} from './animals';
import {add, attributes, lens, lerp3, picture, program, solid, type Shot, type Uniform} from './gl';
import {title} from './letters';
import * as S from './shaders';
import {seen} from './video';
import {clamp, crown, ger, ground, LAKE, land, LEVEL_Z, mix, onRoad, roadX, roadY, SHORE, smooth, spruce, TOP, woods, type V3} from './world';

/** Its moments, in seconds: 120 beats a minute, so that the music and the picture meet. */
export const RISE = 1;
export const GO = 2.5;
/** When the light reaches each level. */
export const LEVEL_T = Array.from({length: 24}, (_, i) => (i < 8 ? 3 + i * 0.5 : i < 16 ? 7.5 + (i - 8) * 0.5 : 11.75 + (i - 16) * 0.25));
/** Each animal's turn in the sky. */
export const ANIMAL_T: [Animal, number][] = [['hare', 7.5], ['reindeer', 8.25], ['fox', 9], ['horse', 9.75], ['eagle', 10.5]];
export const LEAP = 12.25;
/** The crown is seen, the music holds its breath, the light goes in. */
const CROWN = 13.75;
export const HUSH = 14;
export const HIT = 14.5;
/** Where the picture changes: above the forest, over the ice, up the mountain (then CROWN). */
const [ABOVE, ICE, UP] = [5, 7, 11.5];
/** The name stands until here; then the menu. */
export const END = 18.5;

/** Through points, never backwards. */
function along(points: [number, number][]) {
  const n = points.length;
  const d = points.slice(1).map(([t, v], i) => (v - points[i][1]) / (t - points[i][0]));
  const m = points.map((_, i) => (i === 0 || i === n - 1 ? (d[i] ?? d[i - 1]) : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (t: number) => {
    if (t <= points[0][0]) return points[0][1];
    if (t >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (t > points[i + 1][0]) i++;
    const [[a, p], [b, q]] = [points[i], points[i + 1]];
    const h = b - a;
    const x = (t - a) / h;
    return (1 + 2 * x) * (1 - x) ** 2 * p + x * (1 - x) ** 2 * h * m[i] + x * x * (3 - 2 * x) * q + x * x * (x - 1) * h * m[i + 1];
  };
}
/** How far along the road the light is. */
export const place = along([[GO - 0.6, 4], [GO, 9], ...LEVEL_T.map((t, i): [number, number] => [t, LEVEL_Z[i]]), [HUSH, TOP - 3.5]]);
const PEAK: V3 = [0, ground(0, TOP), TOP];
const GER: V3 = [roadX(4), ground(roadX(4), 4) - 0.1, 4];

/** Where the light itself is (`clock`: it hovers). */
function spark(t: number, clock = t): V3 {
  const z = place(t);
  const flying = smooth(GO - 0.5, GO + 0.7, t);
  const out = smooth(RISE, GO - 0.3, t);
  const rest: V3 = [GER[0], GER[1] + 4.2 + 3.4 * out + 0.2 * Math.sin(clock * 4), GER[2] - 1.2 * out];
  const run = onRoad(z, 2.6 + 0.35 * Math.sin(t * 7) + 1.6 * smooth(GO + 1.4, GO, t));
  const p = lerp3(rest, run, flying);
  if (t < CROWN) return p;
  // The end: once around the crown, over it, then in.
  const k = smooth(CROWN - 0.35, HUSH + 0.22, t);
  const a = -2.2 + k * 7.4;
  const r = 7.5 * (1 - k) ** 0.8;
  return add(PEAK, [Math.cos(a) * r, mix(0.5, 8.6, k) - 3 * smooth(HIT - 0.16, HIT, t), Math.sin(a) * r]);
}

const ease = (x: number) => x * x * (3 - 2 * x);
/** The camera. `tall`: a phone held upright sees less to the sides, so it stands farther back. */
function shot(t: number, tall: number, clock = t, menu = 0, words = 0): Shot {
  const sway = (k: number, a = 1): V3 => [Math.sin(clock * 0.9 + k) * 0.35 * a, Math.sin(clock * 1.3 + k * 2) * 0.2 * a, 0];
  const wide = 52 + 16 * tall;
  const light = spark(t);
  if (t < GO + 1.1) {
    // In front of the ger, low over the snow; then after the light, over the roof and into the trees.
    const start: V3 = [GER[0] - 1.6 + t * 0.25 + 0.5 * Math.sin(clock * 0.35), GER[1] + 2.1 + 0.15 * Math.sin(clock * 0.5), GER[2] - 23 - 5 * tall + t * 1.1];
    // (The ger stands over the words at the door: the camera looks as much lower as they are tall.)
    const far = GER[2] - start[2];
    const down = Math.atan((GER[1] - 0.6 - start[1]) / far) - Math.atan((1 - 2 * (0.95 - words)) * Math.tan((wide * Math.PI) / 360));
    const high = GER[1] + 5 + 2.2 * tall;
    const low = Math.min(high, start[1] + far * Math.tan(down));
    const at0: V3 = [GER[0] + 0.2, mix(low, high, smooth(0, GO - 0.5, t)) + smooth(RISE, GO, t) * 1.8, GER[2]];
    const k = ease(clamp((t - GO + 0.55) / 1.65));
    const chase = add(onRoad(place(t) - 17, 7.5), sway(1));
    return {eye: add(lerp3(start, chase, k), [0, 9 * Math.sin(k * Math.PI), 0]), look: lerp3(at0, add(light, [0, 0.6, 12]), k), fov: wide + 8 * k, roll: 0.05 * Math.sin(k * Math.PI)};
  }
  if (t < ABOVE) {
    const z = place(t);
    const turn = (roadX(z + 12) - roadX(z - 4)) * 0.011;
    // (From where the shot before left it, so that nothing jumps.)
    const k = smooth(GO + 1.1, GO + 2, t);
    const look = lerp3(add(light, [0, 0.6, 12]), add(lerp3(light, onRoad(z + 22, 3), 0.55), [0, 1.2, 0]), k);
    return {eye: add(onRoad(z - 17, 7.5 - 1.7 * smooth(3.6, 4.6, t)), sway(1)), look, fov: wide + 8 + 3 * smooth(3.6, 4.8, t), roll: -turn * k};
  }
  if (t < ICE) {
    // From above: the road through the forest, its levels lit one after another, and the lake beyond.
    const k = (t - ABOVE) / (ICE - ABOVE);
    const z = place(t);
    return {eye: [roadX(z - 20) - mix(15, 4, k), mix(36, 27, k), z - mix(50, 40, k)], look: [mix(roadX(z), roadX(z + 20), k), mix(-2, 6, k), z + mix(8, 34, k)], fov: wide - 2, roll: mix(-0.13, 0.02, k)};
  }
  if (t < UP) {
    // Low over the ice; the sky fills most of the picture.
    const k = clamp((t - ICE) / (UP - ICE));
    const z = place(t);
    const x = roadX(z) * 0.78;
    const eye = add([x, 6 + 1.6 * Math.sin(k * 5) + 13 * (1 - smooth(ICE, ICE + 0.9, t)), z - 30 - 10 * tall], sway(3, 1.4));
    return {eye, look: add(eye, [(roadX(z + 14) - x) * 0.25, 7 + 6.5 * tall, 40]), fov: wide + 6, roll: 0.035 * Math.sin(k * 7)};
  }
  if (t < CROWN) {
    // Up the mountain, the top ahead against the first light.
    const k = clamp((t - UP) / (CROWN - UP));
    const z = place(t);
    const x = roadX(z) * 0.72 - mix(9, 3, ease(k)) * (1 - 0.35 * tall);
    const back = z - mix(48, 40, k);
    const eye: V3 = [x, Math.max(ground(x, back) + 7, light[1] + mix(13, -3, smooth(0, 0.6, k))), back];
    return {eye: add(eye, sway(5, 1.5)), look: lerp3(add(light, [0, 5 + 3 * tall, 0]), add(PEAK, [0, 10, 0]), mix(0.36, 0.3, k)), fov: wide + 4 - 4 * k, roll: mix(-0.07, 0.03, k)};
  }
  // The crown.
  const s = t - CROWN;
  const push = smooth(0, HIT - CROWN, s);
  const after = Math.max(0, t - HIT);
  const back = 1 - Math.exp(-after * 1.5);
  const a = -0.42 + 0.1 * s + 0.05 * after + 0.05 * Math.sin(clock * 0.3) * back;
  const r = (mix(27, 17, push) + 8 * back + after * 0.35 + 5 * menu * tall) * (1 + 0.32 * tall);
  return {eye: add(PEAK, [Math.sin(a) * r, 3.1 + 1.2 * back, -Math.cos(a) * r]), look: add(PEAK, [0, 5.4 - 1.6 * back * tall - mix(1.6, 2.6, tall) * menu, 0]), fov: 46 + 12 * tall - 2 * push, roll: 0.03 * (1 - push)};
}
/**
 * Where the video (./video) and this film meet, the video's own camera: at its start it is this film's, composed for 9:16; at
 * its end, the name with its days over the crown.
 */
function filmed(t: number): Shot {
  if (t < HIT) return shot(t, 11 / 12);
  const h = t - HIT;
  const back = 1 - Math.exp(-h * 1.5);
  const a = -0.345 + 0.05 * h + 0.05 * Math.sin((t + 20) * 0.3) * back;
  const r = (17 + 11 * back + h * 0.35) * 1.32;
  return {eye: add(PEAK, [Math.sin(a) * r, 3.1 + 1.6 * back, -Math.cos(a) * r]), look: add(PEAK, [0, mix(6.2, 10.1, back), 0]), fov: 56, roll: 0};
}
/** Of the video's height, what was composed (9:16); the rest goes on above and below it. */
const MATTE = 1.25;
/** A moment of each of its parts, and two that take the longest to draw (the forest from above; the crown with the name). */
const WARM = [1, 3.4, 5.8, 7.6, 9.6, 11.6, 13, 14.2, 14.9, 16.2];
const HEAVY = [5.8, 15.6];
/** Where the picture jumps: no streaks of snow across a cut. */
const CUTS = [ABOVE, ICE, UP, CROWN];

/** The lights above, and the first light. */
const lights = (t: number) => 0.16 + 0.34 * smooth(3, 5.4, t) + 0.62 * smooth(ICE - 0.2, ICE + 0.7, t) - 0.62 * smooth(UP + 0.1, 13.5, t) - 0.3 * smooth(HIT, HIT + 2, t);
const dawn = (t: number) => 0.72 * smooth(UP - 0.4, 13.4, t) + 0.28 * smooth(HIT - 0.1, HIT + 1.6, t);

export interface Film {
  /**
   * Paints the moment `t` (`clock`: what goes on by itself, so that it can stand still; `menu` 0–1: the end makes room
   * below; `words`: how much of the height the words take at the door; `as` 0–1: the very picture the video has at this
   * moment, near its two ends). Returns where the light is on the picture (0–1 from the left and the top) and how wide (of
   * the height).
   */
  draw(t: number, clock?: number, menu?: number, words?: number, as?: number): {x: number; y: number; size: number};
  size(w: number, h: number): void;
  /** Every part of it drawn once, very small: a phone finishes a program at its first use, which would be felt in the middle of the film. */
  warm(): Promise<void>;
  /** How long one of its heavier pictures takes at the present size (ms). (Another has to be drawn over it at once.) */
  cost(): number;
  end(): void;
}
/** A moment for the page: what was tapped meanwhile is answered. */
const rest = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms));
/** `lite`: fewer trees and flakes, no smoothed edges. Made a piece at a time, so a slow phone still answers a tap. Throws when the phone can't draw it. */
export async function makeFilm(canvas: HTMLCanvasElement, {lite = false, numbers = true} = {}): Promise<Film> {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: !lite, depth: true, powerPreference: 'high-performance'});
  if (!gl) throw new Error('webgl2');
  const make = {
    land: [S.LAND_V, S.LAND_F],
    tree: [S.TREE_V, S.TREE_F],
    ger: [S.GER_V, S.GER_F],
    ice: [S.ICE_V, S.ICE_F],
    dome: [S.DOME_V, S.DOME_F],
    back: [S.BACK_V, S.BACK_F],
    star: [S.STAR_V, S.STAR_F],
    road: [S.ROAD_V, S.ROAD_F],
    glow: [S.GLOW_V, S.GLOW_F],
    snow: [S.SNOW_V, S.SNOW_F],
    line: [S.LINE_V, S.LINE_F],
    facet: [S.FACET_V, S.FACET_F],
    coin: [S.COIN_V, S.COIN_F],
    crown: [S.CROWN_V, S.CROWN_F],
    name: [S.NAME_V, S.NAME_F],
    wash: [S.WASH_V, S.WASH_F],
  } as const;
  const P = Object.fromEntries(Object.entries(make).map(([k, [v, f]]) => [k, program(gl, v, f)])) as Record<keyof typeof make, ReturnType<typeof program>>;

  // ---- what stands still ----
  // (The phone's compiler goes on with the programs beside it, where it can.)
  await rest();
  const field = solid(gl, land());
  await rest();
  const all = woods();
  await rest();
  const parts = {
    land: field,
    tree: solid(gl, spruce(), lite ? all.slice(0, Math.floor(all.length / 8) * 4) : all),
    ger: solid(gl, ger()),
    crown: solid(gl, crown()),
  };
  const name = title().map((l) => ({...l, draw: solid(gl, l.mesh)}));
  await rest();
  const own = (data: Float32Array | null, places: [number, number][], each = 0) => attributes(gl, data, places, each);
  const array = (f: () => void) => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    f();
    gl.bindVertexArray(null);
    return v;
  };
  const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const quad = array(() => own(QUAD, [[0, 2]]));
  // The stars: directions, and how bright each is.
  const starCount = lite ? 900 : 2200;
  const stars = array(() => {
    const at = new Float32Array(starCount * 4);
    for (let i = 0; i < starCount; i++) {
      const [a, y] = [((i * 0.7548777) % 1) * Math.PI * 2, (i * 0.569840291 + 0.13) % 1];
      const r = Math.sqrt(1 - y * y);
      at.set([Math.cos(a) * r, y, Math.sin(a) * r, ((i * 0.41421356) % 1) ** 2], i * 4);
    }
    own(at, [[0, 4]]);
  });
  // The road: pairs of corners, and which way is across.
  const steps = 420;
  const road = array(() => {
    const at = new Float32Array((steps + 1) * 12);
    for (let i = 0; i <= steps; i++) {
      const z = 9 + (i / steps) * (TOP - 5 - 9);
      const [x, y] = [roadX(z), roadY(z)];
      const s = (roadX(z + 0.5) - roadX(z - 0.5)) / 1;
      const l = Math.hypot(1, s);
      for (const [k, e] of [-1, 1].entries()) at.set([x, y, z, e, 1 / l, -s / l], (i * 2 + k) * 6);
    }
    own(at, [[0, 4], [1, 2]]);
  });
  const flakes = lite ? 380 : 900;
  const snow = array(() => {
    own(QUAD, [[0, 2]]);
    const at = new Float32Array(flakes * 4);
    for (let i = 0; i < flakes; i++) at.set([(i * 0.8191725) % 1, (i * 0.6710436) % 1, (i * 0.5497004) % 1, ((i * 0.7390851) % 1) ** 2], i * 4);
    own(at, [[1, 4]], 1);
  });
  // The glows: filled anew for each picture. x y z size, r g b a, kind and its number.
  const glows = new Float32Array(160 * 10);
  let glowCount = 0;
  let glowBuffer: WebGLBuffer;
  const glow = array(() => {
    own(QUAD, [[0, 2]]);
    glowBuffer = own(null, [[1, 4], [2, 4], [3, 2]], 1);
    gl.bufferData(gl.ARRAY_BUFFER, glows.byteLength, gl.DYNAMIC_DRAW);
  });
  const shine = (at: V3, size: number, [r, g, b]: V3, a: number, kind = 0, extra = 0) => {
    if (a <= 0.004 || glowCount >= 160) return;
    glows.set([...at, size, r, g, b, a, kind, extra], glowCount++ * 10);
  };
  // The animals: their lines and facets, moved for each picture.
  const herd = Object.fromEntries(
    ([...ANIMAL_T.map(([n]) => n), 'leopard'] as Animal[]).map((name) => {
      const s = starsOf(name);
      const lines = new Float32Array(s.lines.length * 5);
      const faces = new Float32Array(s.tri.length * 3 * 4);
      let [lb, fb]: (WebGLBuffer | null)[] = [null, null];
      const lineArray = array(() => {
        own(QUAD, [[0, 2]]);
        lb = own(null, [[1, 4], [2, 1]], 1);
        gl.bufferData(gl.ARRAY_BUFFER, lines.byteLength, gl.DYNAMIC_DRAW);
      });
      const faceArray = array(() => {
        fb = own(null, [[0, 2], [1, 2]]);
        gl.bufferData(gl.ARRAY_BUFFER, faces.byteLength, gl.DYNAMIC_DRAW);
      });
      // (Drawn from the head to the tail.)
      const from = (i: number) => clamp((104 - s.at[i][0]) / 130) * 0.62;
      const move = (t: number) => {
        const at = s.at.map((p) => runs(name, p, t, s.leg, s.swing).map((v, i) => v - [50, 45][i]) as [number, number]);
        s.lines.forEach(([a, b, k], i) => lines.set([...at[a], ...at[b], from(a) + (k < 1 ? 5 : 0)], i * 5));
        s.tri.forEach((tri, i) => {
          const h = ((i * 0.618034 + 0.3) % 1) ** 1.5;
          tri.forEach((v, j) => faces.set([...at[v], h, from(tri[0])], (i * 3 + j) * 4));
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, lb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, lines);
        gl.bindBuffer(gl.ARRAY_BUFFER, fb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, faces);
        return at;
      };
      return [name, {move, from, lineArray, faceArray, lines: s.lines.length, faces: s.tri.length * 3}];
    }),
  );
  // The levels' numbers.
  const NUM = 24;
  const digits = numbers ? document.createElement('canvas') : null;
  let pic: WebGLTexture | null = null;
  let coinBuffer: WebGLBuffer | null = null;
  const coins = new Float32Array(NUM * 8);
  const coin = array(() => {
    own(QUAD, [[0, 2]]);
    coinBuffer = own(null, [[1, 4], [2, 4]], 1);
    gl.bufferData(gl.ARRAY_BUFFER, coins.byteLength, gl.DYNAMIC_DRAW);
  });
  if (digits) {
    digits.width = digits.height = 640;
    const c = digits.getContext('2d')!;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 74px system-ui, sans-serif';
    for (let i = 0; i < NUM; i++) {
      const [x, y] = [(i % 5) * 128 + 64, Math.floor(i / 5) * 128 + 64];
      c.shadowColor = 'rgba(255,190,90,.95)';
      c.shadowBlur = 16;
      c.fillStyle = '#fff6df';
      c.fillText(String(i + 1), x, y + 4);
      c.fillText(String(i + 1), x, y + 4);
    }
    pic = picture(gl, digits);
  }

  // The programs, one by one: ready, or waited for.
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  for (const p of Object.values(P)) {
    for (let i = 0; beside && i < 400 && !gl.isContextLost() && !gl.getProgramParameter(p.p, beside.COMPLETION_STATUS_KHR); i++) await rest(16);
    p.check();
    await rest();
  }

  // ---- the sky, painted small first: the ice shows it again ----
  const [DW, DH] = lite ? [512, 80] : [1024, 144];
  const dome = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, dome);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, DW, DH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dome, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let [W, H] = [canvas.width, canvas.height];
  let before: {t: number; eye: V3} | null = null;
  let shown = 0;

  function draw(t: number, clock = t, menu = 0, words = 0, as = 0) {
    const aspect = W / H;
    const tall = mix(clamp((1.25 - aspect) / 0.75), 11 / 12, as);
    const cam = shot(Math.min(t, END), tall, clock, menu, words);
    // (As the video: its camera, and the part of its picture that this window shows.)
    let [more, up] = [1, 0];
    if (as > 0) {
      const c = filmed(t);
      Object.assign(cam, {eye: lerp3(cam.eye, c.eye, as), look: lerp3(cam.look, c.look, as), fov: mix(cam.fov, c.fov, as), roll: mix(cam.roll, c.roll, as)});
      const {part, top} = seen(aspect);
      [more, up] = [mix(1, MATTE * part, as), ((1 - 2 * top - part) / part) * as];
    }
    const hit = t - HIT;
    // The blow shakes the picture a little.
    if (hit > 0 && hit < 0.7) cam.eye = add(cam.eye, [Math.sin(hit * 71) * 0.22 * (0.7 - hit), Math.sin(hit * 93) * 0.26 * (0.7 - hit), 0]);
    const L = lens(cam, aspect, more, up);
    const light = as > 0 ? lerp3(spark(t, clock), spark(t), as) : spark(t, clock);
    const z = place(t);
    const [aur, first] = [lights(t), dawn(t)];
    const small = Math.min(W, H * 0.75);
    const glowing = t < RISE ? 0.25 + 0.75 * smooth(0.2, RISE, t) : 1;
    const fog = t < ICE ? 0.0048 : t < UP ? 0.0026 : t < CROWN ? 0.0024 : 0.0016;
    const both: Record<string, Uniform> = {
      uVP: L.vp, uEye: cam.eye, uT: clock, uAur: aur, uDawn: first, uSpark: light, uZ: t < GO - 0.2 ? -99 : z, uGlow: glowing * (1 - smooth(HIT, HIT + 0.4, t) * 0.4), uFog: fog,
      uMoon: t < ABOVE ? [-0.128, 0.485, 0.865] : [-0.45, 0.42, 0.788], uR: L.r, uU: L.u, uF: add(L.f, L.u, up * L.tan), uTan: [L.tan * aspect, L.tan], uView: [W / 2, H / 2], uPx: Math.max(0.8, small / 420),
    };

    // The sky.
    gl!.disable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, frame);
    gl!.viewport(0, 0, DW, DH);
    P.dome.use(both);
    gl!.bindVertexArray(quad);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, W, H);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.depthMask(true);
    gl!.clear(gl!.DEPTH_BUFFER_BIT);
    gl!.bindTexture(gl!.TEXTURE_2D, dome);

    // What is solid.
    if (t < 6) {
      P.ger.use({...both, uAt: GER});
      parts.ger();
    }
    P.land.use(both);
    parts.land();
    if (t < 13) {
      P.tree.use(both);
      parts.tree();
    }
    const crowned = smooth(HUSH - 0.5, HUSH - 0.2, t);
    if (t > 10.9) {
      const spin = clock * 0.35 + 6 * smooth(HIT, HIT + 1.4, t) * 0.35;
      P.crown.use({...both, uAt: add(PEAK, [0, 3.4 + 0.25 * Math.sin(clock * 1.6), 0]), uSpin: [Math.cos(spin), Math.sin(spin), 1.25 + 0.35 * smooth(HIT - 0.02, HIT + 0.25, t) - 0.1 * smooth(HIT + 0.25, HIT + 0.8, t), 0], uGlow: smooth(HIT, HIT + 0.3, t) + 0.3 * crowned});
      parts.crown();
    }
    if (t > 4.4 && t < CROWN) {
      P.ice.use({...both, uBox: [-340, 340, LAKE - 14, SHORE + 30], uGrid: Math.max(0, t - ICE) * 110});
      gl!.bindVertexArray(quad);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }
    gl!.depthFunc(gl!.LEQUAL);
    P.back.use(both);
    gl!.bindVertexArray(quad);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);

    // What shines, over all that.
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE);
    gl!.depthMask(false);
    P.star.use(both);
    gl!.bindVertexArray(stars);
    gl!.drawArrays(gl!.POINTS, 0, starCount);
    if (t < CROWN) {
      P.road.use(both);
      gl!.bindVertexArray(road);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, (steps + 1) * 2);
    }

    glowCount = 0;
    const night = 1 - 0.6 * first;
    // The door's light on the snow, and smoke of sparks from the roof.
    if (t < 6) {
      const flick = 0.9 + 0.1 * Math.sin(clock * 11) * Math.sin(clock * 7.3);
      shine(add(GER, [0, 1, -5.2]), 5.4, [1, 0.5, 0.16], 0.34 * flick, 0, 0.9);
      shine(add(GER, [0, 4.8, 0]), 4.4, [1, 0.62, 0.24], 0.5 * flick);
      for (let i = 0; i < 12; i++) {
        const k = (clock * 0.45 + i / 12) % 1;
        shine(add(GER, [Math.sin(i * 5 + k * 6) * (0.3 + k), 4.8 + k * 7, Math.cos(i * 3 + k * 5) * (0.3 + k) - 0.4]), 0.16, [1, 0.6, 0.25], (1 - k) * 0.9);
      }
    }
    // The levels: a ring in the snow, lit as the light goes by, with a beam up.
    LEVEL_Z.forEach((lz, i) => {
      const at = onRoad(lz, 0.35);
      const far = Math.hypot(at[0] - cam.eye[0], at[1] - cam.eye[1], at[2] - cam.eye[2]);
      const since = t - LEVEL_T[i];
      if (lz < cam.eye[2] - 4 || far > 420 || t > HIT) return;
      const near = Math.exp(-far * 0.006);
      const grow = Math.max(1, far / 90);
      if (since < 0) {
        shine(at, 1.5 * grow, [0.35, 0.62, 1], 0.42 * near, 1);
        return;
      }
      const flash = Math.exp(-since * 4);
      const soft = near * Math.min(1, far / 34);
      shine(at, (1.7 + 7 * (1 - flash) * Math.exp(-since * 1.6)) * grow, [1, 0.62, 0.22], (0.12 + 0.7 * flash) * soft, 1);
      shine(at, 1.8 * grow, [1, 0.7, 0.3], 0.75 * near, 1);
      shine(at, (1.5 + 0.9 * flash) * grow, [1, 0.68, 0.28], (0.36 + 0.5 * flash) * soft, 2, 5 + 7 * flash);
      shine(add(at, [0, 0.6, 0]), (2 + 3 * flash) * grow, [1, 0.62, 0.24], (0.28 + 0.45 * flash) * soft);
      for (let j = 0; j < 6 && since < 0.9; j++) {
        const a = j * 1.047 + i;
        shine(add(at, [Math.cos(a) * since * 6, 1 + since * 7 - since * since * 9, Math.sin(a) * since * 6]), 0.3 * grow, [1, 0.85, 0.55], (1 - since / 0.9) * near, 3);
      }
    });
    // The light, with what it leaves behind.
    if (t < HIT + 0.05) {
      const s = 1 + 0.12 * Math.sin(clock * 9);
      const bright = glowing * (t < RISE ? 0.6 : 1);
      const close = Math.hypot(light[0] - cam.eye[0], light[1] - cam.eye[1], light[2] - cam.eye[2]);
      const g = Math.max(1, close / 26) * (0.35 + 0.65 * smooth(RISE - 0.3, RISE + 0.8, t));
      const swell = 1 - 0.45 * smooth(HUSH, HUSH + 0.3, t) + 1.5 * smooth(HIT - 0.12, HIT, t);
      shine(light, 6.4 * g * s * swell, [1, 0.55, 0.17], 0.42 * bright);
      shine(light, 2.5 * g * swell, [1, 0.8, 0.46], 0.85 * bright);
      shine(light, 4.6 * g * swell, [1, 0.92, 0.75], 0.75 * bright, 3);
      if (t > GO - 0.2 && t < HUSH + 0.25 && Math.abs(t - CROWN - 0.27) > 0.27)
        for (let i = 1; i < 16; i++) {
          const b = spark(t - i * 0.034);
          const j = i * 2.4 + Math.floor(t * 20);
          shine(add(b, [Math.sin(j) * 0.09 * i, Math.cos(j * 1.7) * 0.08 * i, 0]), (0.9 - i * 0.045) * g, [1, 0.6, 0.22], 0.34 * (1 - i / 16), i % 3 ? 0 : 3);
        }
    }

    // The animals in the sky.
    const place3 = (x: number, y: number): V3 => add(add(add([0, 0, 0], L.f), L.r, x * L.tan * aspect), L.u, y * L.tan);
    const beast = (name: Animal, x: number, y: number, size: number, done: number, a: number, tint: V3, lean = 0) => {
      if (a <= 0.01 || done <= 0) return;
      const h = herd[name];
      const at = h.move(t);
      const D = 640;
      const mid = add(cam.eye, place3(x, y), D);
      const k = (size * L.tan * Math.min(aspect, 0.9) * 2 * D) / 130;
      const [c, s] = [Math.cos(lean), Math.sin(lean)];
      const [X, Y] = [add(add([0, 0, 0], L.r, c * k), L.u, s * k), add(add([0, 0, 0], L.r, -s * k), L.u, c * k)];
      const u = {...both, uMid: mid, uX: X, uY: Y, uDone: done, uTint: [...tint, a]};
      P.facet.use(u);
      gl!.bindVertexArray(h.faceArray);
      gl!.drawArrays(gl!.TRIANGLES, 0, h.faces);
      const wide = Math.max(2.2, small * 0.0062) * (0.6 + 0.4 * clamp(size * 1.6));
      for (const thin of [false, true]) {
        // (The inner lines thinner, once the outline is there.)
        P.line.use({...u, uWide: thin ? wide * 0.62 : wide, uDone: thin ? done + 4.8 : done, uTint: [...tint, thin ? a * 0.32 : a]});
        gl!.bindVertexArray(h.lineArray);
        gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, h.lines);
      }
      at.forEach(([px, py], i) => {
        const on = clamp((done - h.from(i)) * 6);
        const flash = 1 + 2.2 * Math.exp(-Math.max(0, done - h.from(i)) * 7);
        const p = add(add(mid, X, px), Y, py);
        shine(p, k * (3.1 + (i % 4)) * flash * 0.9, tint, 0.95 * on * a, 3);
      });
    };
    // Each has the middle of the sky for its turn, then goes on to its place among the others.
    const spots: [number, number, number][] = tall > 0.5 ? [[-0.52, 0.02, 0.34], [0.5, 0.05, 0.36], [-0.5, 0.23, 0.38], [0.48, 0.32, 0.42], [-0.04, 0.68, 0.66]] : [[-0.74, 0.12, 0.26], [-0.58, 0.5, 0.3], [0.54, 0.46, 0.28], [0.74, 0.1, 0.32], [0, 0.7, 0.46]];
    if (t > ICE && t < UP)
      ANIMAL_T.forEach(([name, from], i) => {
        const s = t - from;
        if (s < 0) return;
        const go = i === ANIMAL_T.length - 1 ? ease(clamp((s - 0.35) / 0.35)) : ease(clamp((s - 0.62) / 0.42));
        const [x, y, size] = spots[i];
        const tint = ([[0.62, 0.85, 1], [1, 0.8, 0.55], [0.86, 0.7, 1], [0.5, 1, 0.88], [1, 0.86, 0.5]] as V3[])[i];
        beast(name, mix(-0.16 + s * 0.3, x + (s - 1) * 0.05, go), mix(0.62, y, go), mix(0.82, size, go), s * 2.6, 1 - 0.3 * go, tint);
      });
    if (t > LEAP - 0.05 && t < CROWN) {
      // The snow leopard, over the top.
      const s = (t - LEAP) / 1.25;
      beast('leopard', mix(-0.85, 0.75, s), 0.34 + 0.3 * Math.sin(clamp(s, 0, 1.1) * Math.PI) - 0.08 * s, 0.66 + 0.24 * tall, s * 3.4, clamp((1.08 - s) * 6), [1, 0.84, 0.78], mix(0.42, -0.46, s));
    }

    // The end: the light in the crown, rays, a ring of snow driven out.
    if (hit > -0.02) {
      const top = add(PEAK, [0, 5.6, 0]);
      const k = Math.exp(-hit * 2.2);
      shine(add(top, L.f, 9), (26 + 12 * (1 - k)) * (1 + 0.2 * tall), mixed([1, 0.86, 0.62], [1, 0.72, 0.5], 1 - k), 0.20 + 0.9 * k, 4);
      // (In the video it is calmer there, once the name stands.)
      const core = 1 - 0.5 * as;
      shine(add(top, L.f, 7), 13 + 14 * k, [1, 0.62, 0.4], (0.20 + 0.9 * k) * core);
      shine(add(top, L.f, 3), 5 + 12 * k, [1, 0.9, 0.7], (0.30 + 1.2 * k) * core * core);
      shine(add(top, L.f, 3), 9 + 9 * k, [1, 0.95, 0.85], (0.25 + 0.9 * k) * core, 3);
      const ring = 1 - Math.exp(-hit * 1.9);
      shine(add(PEAK, [0, 1.4, 0]), 4 + ring * 60, [0.75, 0.9, 1], 0.85 * Math.exp(-hit * 2.1), 1);
      for (let i = 0; i < 54; i++) {
        const [a, v] = [i * 2.4, 8 + ((i * 0.618) % 1) * 19];
        const fall = 1 - Math.exp(-hit * 1.5);
        shine(add(top, [Math.cos(a) * v * fall, ((i * 0.37) % 1) * 15 * fall - 1.3 * hit * hit * (0.6 + ((i * 0.77) % 1)), Math.sin(a) * v * fall]), 0.24 + 0.34 * ((i * 0.43) % 1), i % 3 ? [0.7, 0.9, 1] : [1, 0.82, 0.5], clamp(1.4 - hit * 0.36) * (0.6 + 0.4 * Math.sin(clock * 8 + i)), 3);
      }
    }

    // The snow in the air, streaked by how fast the camera goes.
    const cut = !before || Math.abs(clock - before.t) > 0.25 || clock <= before.t || CUTS.some((c) => t >= c && t - clock + before!.t < c);
    const pace = cut ? shot(t + 0.02, tall, clock + 0.02, menu, words).eye.map((v, i) => (v - cam.eye[i]) / 0.02) : cam.eye.map((v, i) => (v - before!.eye[i]) / (clock - before!.t));
    before = {t: clock, eye: cam.eye};
    P.snow.use({...both, uGone: pace.map((v) => v * 0.013) as V3, uWind: [clock * 1.6, -clock * 2.6 - (hit > 0 ? hit * 1.5 : 0), clock * 0.7], uThick: (small / 420) * 0.62});
    gl!.bindVertexArray(snow);
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, flakes);

    const hush = smooth(HUSH - 0.05, HUSH + 0.2, t) * 0.62 * (hit > -0.04 ? 0 : 1);
    const wash = (tint: number[], edge: number) => {
      gl!.disable(gl!.DEPTH_TEST);
      gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
      P.wash.use({uTint: tint, uEdge: edge});
      gl!.bindVertexArray(quad);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
      gl!.enable(gl!.DEPTH_TEST);
      gl!.blendFunc(gl!.ONE, gl!.ONE);
    };
    if (hush > 0) wash([0.004, 0.006, 0.03, 1].map((v) => v * hush), 0);
    P.glow.use(both);
    gl!.bindVertexArray(glow);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, glowBuffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, glows, 0, glowCount * 10);
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, glowCount);

    // The levels' numbers over their rings.
    if (pic && t > GO && t < CROWN) {
      let n = 0;
      LEVEL_Z.forEach((lz, i) => {
        const at = onRoad(lz, 0);
        const far = Math.hypot(at[0] - cam.eye[0], at[1] - cam.eye[1], at[2] - cam.eye[2]);
        const since = t - LEVEL_T[i];
        if (since < -0.02 || lz < cam.eye[2] + 3 || far > 170) return;
        const pop = 1 + 0.5 * Math.exp(-since * 9) - 0.9 * Math.exp(-since * 26);
        const size = 1.25 * Math.max(1, far / 38) * pop;
        const a = clamp((far - 5) / 6) * clamp((170 - far) / 60);
        coins.set([at[0], at[1] + 3 + size * 0.9 + 1.2 * (1 - Math.exp(-since * 5)), at[2], size, (i % 5) / 5, Math.floor(i / 5) / 5, 0.2, a], n++ * 8);
      });
      if (n) {
        gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
        gl!.bindTexture(gl!.TEXTURE_2D, pic);
        P.coin.use(both);
        gl!.bindVertexArray(coin);
        gl!.bindBuffer(gl!.ARRAY_BUFFER, coinBuffer);
        gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, coins, 0, n * 8);
        gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, n);
      }
    }

    // Out of the dark at the start; white at the blow; dark at the edges.
    const white = hit > -0.04 ? clamp(1.15 * Math.exp(-Math.max(0, hit) * 3.4)) : 0;
    wash([white, white * 0.985, white * 0.95, white], 0.42 * night + 0.16);
    gl!.bindVertexArray(null);

    if (hit > 0.12) letters(clock, hit, L, cam.eye, aspect, menu, both, as, more, up);

    const d = [light[0] - cam.eye[0], light[1] - cam.eye[1], light[2] - cam.eye[2]];
    const deep = d[0] * L.f[0] + d[1] * L.f[1] + d[2] * L.f[2];
    const on = (v: V3) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
    if (deep < 1 || t >= HIT) return {x: -1, y: -1, size: 0};
    const near = Math.max(1, deep / 26) * (0.55 + 0.45 * smooth(RISE - 0.2, RISE + 0.7, t)) * (1 - 0.35 * smooth(HUSH, HUSH + 0.3, t));
    return {x: 0.5 + on(L.r) / (deep * L.tan * aspect) / 2, y: 0.5 - (on(L.u) / (deep * L.tan) - up) / 2, size: (1.15 * near) / (deep * L.tan)};
  }

  /** The name: its letters fly out of the crown, one after another, and stand over it; a light passes over them. */
  function letters(clock: number, hit: number, L: ReturnType<typeof lens>, eye: V3, aspect: number, menu: number, both: Record<string, Uniform>, as: number, more: number, up: number) {
    const D = 30;
    const [w, h] = [D * L.tan * aspect, D * L.tan];
    const two = aspect < 1.1;
    gl!.clear(gl!.DEPTH_BUFFER_BIT);
    gl!.depthMask(true);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    glowCount = 0;
    const whole = name[0].wide + 46 + name[name.length - 1].wide;
    // (The passing light and the glints go on by the clock; after the video, from where they are in it.)
    if (hit < 0.9 || as === 1) shown = clock + (as === 1 ? 0.1 : 0.9) - hit;
    const since = Math.max(0, clock - shown + 0.9);
    const at = (x: number, y: number, near = 0) => add(add(add(eye, L.f, D - near), L.r, x), L.u, y);
    // Each word: how large, where it begins, the line it stands on. (For the menu the name goes up, a little smaller: between
    // the two round buttons on a narrow phone. In the video both stand in what was composed, over its days.)
    const [rise, less, tall] = [mix(0, two ? 0.07 : 0.1, menu), mix(1, two ? 0.79 : 0.8, menu), h / more];
    const words = [0, 1].map((n) => {
      const wide = n ? name[name.length - 1].wide : name[0].wide;
      const own = (two ? Math.min((1.66 * w) / name[0].wide, (0.2 * h) / 100) * (n ? 1.12 : 1) : Math.min((1.5 * w) / whole, (0.29 * h) / 100)) * less;
      const its = Math.min((1.62 * 0.5625 * tall) / name[0].wide, (0.215 * tall) / 100) * (n ? 1.1 : 1);
      return {
        size: mix(own, its, as),
        left: mix((two ? -wide / 2 : (n ? name[0].wide + 46 : 0) - whole / 2) * own, (-wide / 2) * its, as),
        line: mix(((two ? (n ? mix(0.47, 0.525, menu) : 0.7) : 0.57) + rise + up) * h, (n ? 0.283 : 0.545) * tall, as),
      };
    });
    name.forEach((l, i) => {
      const s = clamp((hit - 0.14 - i * 0.045) / 0.62);
      if (s <= 0) return;
      // (A little past its place, then back.)
      const k = 1 - (1 - s) ** 3;
      const over = 1 + 0.16 * Math.sin(s * Math.PI) * (1 - s);
      const own = words[l.word];
      const x = own.left + (l.x + l.mid[0]) * own.size;
      const y = own.line + l.mid[1] * own.size;
      const float = Math.sin(clock * 1.5 + i * 0.6) * mix(0.012 * h, 0.007 * tall, as) * smooth(0.8, 1.6, hit);
      const from = [0, 0.12 * h];
      const size = own.size * mix(0.15, 1, k) * over;
      const turn = (1 - k) * (i % 2 ? 2.4 : -2.4) + 0.05 * Math.sin(clock * 1.1 + i * 0.5);
      const mid = at(mix(from[0], x, k), mix(from[1], y, k) + float + Math.sin(s * Math.PI) * 0.1 * h * (1 - s));
      P.name.use({...both, uMid: mid, uX: L.r, uY: L.u, uZ_: L.f.map((v) => -v), uFrom: [-(x * k), -y, D], uPivot: l.mid, uTurn: [Math.cos(turn), Math.sin(turn), size, 0], uSweep: mix(-1.6, 3.4, ((clock - shown) / 1.5) % 2.6) - (x / w) * 0.9, uShow: clamp(s * 4)});
      l.draw();
      if (s < 1) shine(mid, 100 * words[0].size * (0.5 + 0.5 * k), [0.55, 0.85, 1], 0.5 * (1 - s));
    });
    // A few glints, each in its turn.
    for (let i = 0; i < 5; i++) {
      const c = (since * 0.55 + i * 0.37) % 2;
      const l = name[(i * 3 + Math.floor((since * 0.55 + i * 0.37) / 2) * 5) % name.length];
      if (hit < 1.1 || c > 0.5) continue;
      const own = words[l.word];
      shine(at(own.left + (l.x + 8) * own.size, own.line + (l.mid[1] * 2 - 6) * own.size, 3), 0.085 * h * Math.sin((c / 0.5) * Math.PI), [1, 1, 1], 0.95, 3);
    }
    gl!.depthMask(false);
    gl!.disable(gl!.DEPTH_TEST);
    gl!.blendFunc(gl!.ONE, gl!.ONE);
    P.glow.use(both);
    gl!.bindVertexArray(glow);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, glowBuffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, glows, 0, glowCount * 10);
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, glowCount);
    gl!.bindVertexArray(null);
  }

  return {
    draw,
    size(w, h) {
      [W, H] = [w, h];
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    },
    async warm() {
      for (const t of WARM) {
        const all = [W, H];
        [W, H] = [36, 64];
        draw(t);
        [W, H] = all;
        await rest();
      }
      [before, shown] = [null, 0];
    },
    cost() {
      const was = before;
      const one = new Uint8Array(4);
      const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
      done();
      const t0 = performance.now();
      for (const t of HEAVY) draw(t);
      done();
      before = was;
      return (performance.now() - t0) / HEAVY.length;
    },
    end() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
const mixed = (a: V3, b: V3, t: number) => lerp3(a, b, t);
