// The opening's music (./film): throat singing over a drone and the wind at the ger, a gallop of drums through the forest,
// a horse-head fiddle over the lake, the climb, a held breath, and the blow. All of it in C D E G A, the scale of Mongolian
// long song; a plucked string answers each level, higher every time. Not a part of the site: scripts/opening-music.cjs
// plays it into opening.mp3, which is.
import {ANIMAL_T, GO, HIT, HUSH, LEAP, LEVEL_T, RISE} from './film';

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** The scale from C4 (60) up: 0 C, 1 D, 2 E, 3 G, 4 A, 5 C … */
const step = (i: number) => 60 + Math.floor(i / 5) * 12 + [0, 2, 4, 7, 9][((i % 5) + 5) % 5];

/** The sounds, played into `out` (and a hall behind them). */
export function orchestra(ctx: BaseAudioContext, out: AudioNode) {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.ratio.value = 5;
  master.attack.value = 0.004;
  master.release.value = 0.18;
  const level = ctx.createGain();
  level.gain.value = 0.8;
  master.connect(level).connect(out);

  // White noise, and the hall: noise dying away, different in each ear.
  const rate = ctx.sampleRate;
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = ctx.createBuffer(1, rate * 2, rate);
  const hall = ctx.createBuffer(2, Math.floor(rate * 2.6), rate);
  const n0 = noise.getChannelData(0);
  for (let i = 0; i < n0.length; i++) n0[i] = rand() * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = hall.getChannelData(c);
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      low += (rand() * 2 - 1 - low) * (0.75 - 0.6 * t);
      d[i] = low * (1 - t) ** 3.2 * Math.min(1, i / 300);
    }
  }
  const room = ctx.createConvolver();
  room.buffer = hall;
  const roomLevel = ctx.createGain();
  roomLevel.gain.value = 0.5;
  room.connect(roomLevel).connect(master);

  /** A place for one sound: how loud, how far back in the hall, how far to the side. */
  const spot = (gain: number, wet: number, pan = 0) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(master);
    if (wet > 0) {
      const w = ctx.createGain();
      w.gain.value = wet;
      p.connect(w).connect(room);
    }
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const osc = (type: OscillatorType, f: number, t: number, dur: number, tune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = tune;
    o.start(t);
    o.stop(t + dur);
    return o;
  };
  const hiss = (t: number, dur: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.start(t, (t * 0.37) % 1.5);
    s.stop(t + dur);
    return s;
  };
  /** Loudness over time: [seconds from t, how loud] … */
  const shape = (p: AudioParam, t: number, points: [number, number][]) => {
    p.setValueAtTime(points[0][1], t + points[0][0]);
    for (const [at, v] of points.slice(1)) p.linearRampToValueAtTime(v, t + at);
  };
  const fall = (p: AudioParam, t: number, from: number, dur: number) => {
    p.setValueAtTime(0.0001, t);
    p.exponentialRampToValueAtTime(from, t + 0.004);
    p.exponentialRampToValueAtTime(0.0001, t + dur);
  };

  /** Plays what `make` says, sample by sample. */
  const played = (t: number, dur: number, to: AudioNode, make: (out: Float32Array) => void) => {
    const b = ctx.createBuffer(1, Math.ceil(dur * rate), rate);
    make(b.getChannelData(0));
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(to);
    s.start(t);
  };
  /** A skin's tones above its own, how loud each, how long. */
  const SKIN = [[1, 1, 1], [1.59, 0.62, 0.62], [2.14, 0.42, 0.46], [2.3, 0.3, 0.42], [2.65, 0.26, 0.34], [2.92, 0.2, 0.3], [3.6, 0.13, 0.22]] as const;

  return {
    /** A big skin drum: its tones, dropping a little as it is struck, and the slap of the stick. */
    drum(t: number, gain: number, low = 52, dur = 0.55, pan = 0, wet = 0.35) {
      const g = spot(gain, wet, pan);
      const turn = SKIN.map(() => rand() * 6.28);
      played(t, dur * 1.6, g, (d) => {
        const at = SKIN.map(() => 0);
        let [dull, thin] = [0, 0];
        for (let i = 0; i < d.length; i++) {
          const s = i / rate;
          const drop = 1 + 0.85 * Math.exp(-s / 0.018) + 0.12 * Math.exp(-s / 0.11);
          let v = 0;
          for (let k = 0; k < SKIN.length; k++) {
            const [f, loud, long] = SKIN[k];
            at[k] += (2 * Math.PI * low * f * drop) / rate;
            v += loud * Math.exp((-s * 5.2) / (dur * long)) * Math.sin(at[k] + (k ? turn[k] : 0));
          }
          // (The slap: noise with neither its bottom nor its top.)
          const w = rand() * 2 - 1;
          dull += (w - dull) * 0.32;
          thin += (dull - thin) * 0.045;
          v = v * 0.62 + (dull - thin) * (1.5 * Math.exp(-s / 0.007) + 0.5 * Math.exp(-s / 0.03));
          d[i] = Math.tanh(v * 1.25) * Math.min(1, i / 24) * Math.min(1, (d.length - i) / 400);
        }
      });
    },
    /** A rustle of hooves and harness. */
    tick(t: number, gain: number, pan = 0) {
      const a = ctx.createGain();
      fall(a.gain, t, gain, 0.05);
      hiss(t, 0.06).connect(filter('highpass', 5200)).connect(a).connect(spot(1, 0.12, pan));
    },
    /** A plucked string, a yatga's: a burst of noise going round, losing its top on the way (Karplus and Strong's string). */
    pluck(t: number, note: number, gain: number, pan = 0, dur = 1.9) {
      const g = spot(gain * 2.1, 0.5, pan);
      // (Its box.)
      const box = filter('peaking', 330, 1.1);
      box.gain.value = 5;
      const air = filter('peaking', 2600, 0.9);
      air.gain.value = 4;
      box.connect(air).connect(g);
      played(t, dur, box, (d) => {
        const [keep, long] = [0.62, rate / hz(note)];
        const back = long - (1 - keep) / keep;
        const loss = 10 ** ((-3 * long) / rate / dur);
        const far = Math.max(2, Math.floor(back));
        const part = back - far;
        const burst = Array.from({length: Math.floor(long)}, () => rand() * 2 - 1);
        const mean = burst.reduce((n, v) => n + v, 0) / burst.length;
        const pick = Math.max(1, Math.round(long * 0.17));
        let last = 0;
        for (let i = 0; i < d.length; i++) {
          // (Struck near its end: every sixth tone is missing.)
          const x = i < burst.length ? burst[i] - mean - (i >= pick ? 0.9 * (burst[i - pick] - mean) : 0) : 0;
          const was = (i >= far ? d[i - far] * (1 - part) : 0) + (i > far ? d[i - far - 1] * part : 0);
          last = keep * was + (1 - keep) * last;
          d[i] = x * 0.42 + loss * last;
        }
        for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / 2000);
      });
    },
    bell(t: number, note: number, gain: number, pan = 0, dur = 2.4) {
      const g = spot(1, 0.8, pan);
      for (const [k, v, d] of [[1, 1, 1], [2.76, 0.4, 0.55], [5.4, 0.2, 0.3]] as const) {
        const a = ctx.createGain();
        fall(a.gain, t, gain * v, dur * d);
        osc('sine', hz(note) * k, t, dur * d + 0.05).connect(a).connect(g);
      }
    },
    /** The horse-head fiddle: two strings bowed together, coming up into the note, trembling as it is held. */
    fiddle(t: number, dur: number, note: number, gain: number, from = note - 2, pan = -0.12) {
      const body = spot(1, 0.55, pan);
      const a = ctx.createGain();
      shape(a.gain, t, [[0, 0], [0.07, gain * 0.8], [Math.min(0.3, dur * 0.6), gain], [Math.max(0.31, dur - 0.08), gain * 0.86], [dur + 0.16, 0]]);
      // (The box of the fiddle: it sings at a few heights of its own.)
      const dull = filter('lowpass', 3100, 0.5);
      for (const [f, q, v] of [[420, 1.6, 1], [980, 2.4, 0.85], [2300, 3, 0.5]] as const) {
        const w = ctx.createGain();
        w.gain.value = v;
        dull.connect(filter('bandpass', f, q)).connect(w).connect(a);
      }
      const plain = ctx.createGain();
      plain.gain.value = 0.22;
      dull.connect(plain).connect(a);
      a.connect(body);
      const shake = osc('sine', 5.6, t, dur + 0.2);
      const deep = ctx.createGain();
      shape(deep.gain, t, [[0, 0], [0.16, 2], [0.45, 17]]);
      shake.connect(deep);
      for (const tune of [-7, 6]) {
        const o = osc('sawtooth', hz(from), t, dur + 0.2, tune);
        o.frequency.exponentialRampToValueAtTime(hz(note), t + 0.085);
        deep.connect(o.detune);
        o.connect(dull);
      }
      // (The hair of the bow on the strings.)
      const hair = ctx.createGain();
      shape(hair.gain, t, [[0, 0], [0.03, gain * 0.5], [0.14, gain * 0.16], [Math.max(0.15, dur - 0.05), gain * 0.12], [dur + 0.1, 0]]);
      hiss(t, dur + 0.2).connect(filter('bandpass', 3400, 1.1)).connect(hair).connect(body);
    },
    /** Many bowed strings held together, opening up from `dark` to `open` (Hz). */
    strings(t: number, dur: number, notes: number[], gain: number, dark: number, open: number, rise = 0.25) {
      const g = spot(1, 0.6, -0.75);
      const a = ctx.createGain();
      shape(a.gain, t, [[0, 0], [rise, gain], [Math.max(rise + 0.01, dur - 0.1), gain * 0.9], [dur + 0.35, 0]]);
      const f = filter('lowpass', dark, 0.8);
      f.frequency.setValueAtTime(dark, t);
      f.frequency.exponentialRampToValueAtTime(open, t + dur * 0.85);
      f.connect(a).connect(g);
      const right = filter('lowpass', dark, 0.8);
      right.frequency.setValueAtTime(dark, t);
      right.frequency.exponentialRampToValueAtTime(open, t + dur * 0.85);
      const b = ctx.createGain();
      shape(b.gain, t + 0.012, [[0, 0], [rise, gain], [Math.max(rise + 0.01, dur - 0.1), gain * 0.9], [dur + 0.35, 0]]);
      right.connect(b).connect(spot(1, 0.6, 0.75));
      for (const n of notes) {
        for (const tune of [-11, 4]) osc('sawtooth', hz(n), t + rand() * 0.008, dur + 0.4, tune + rand() * 3).connect(f);
        for (const tune of [-5, 12]) osc('sawtooth', hz(n), t + rand() * 0.008, dur + 0.42, tune - rand() * 3).connect(right);
      }
    },
    /** People singing one vowel together («аа»; `dark`: «оо»), each a little off the others. */
    choir(t: number, dur: number, notes: number[], gain: number, rise = 0.5, dark = false) {
      const a = ctx.createGain();
      shape(a.gain, t, [[0, 0], [rise, gain], [Math.max(rise + 0.01, dur - 0.5), gain * 0.92], [dur + 0.5, 0]]);
      a.connect(spot(1, 0.95));
      const vowel = dark ? ([[340, 7, 1], [780, 9, 0.34], [2500, 10, 0.05]] as const) : ([[760, 6, 1], [1180, 8, 0.62], [2850, 9, 0.24], [3500, 10, 0.12]] as const);
      const mouth = ctx.createGain();
      for (const [f, q, v] of vowel) {
        const w = ctx.createGain();
        w.gain.value = v * 1.9;
        mouth.connect(filter('bandpass', f, q)).connect(w).connect(a);
      }
      for (const n of notes)
        for (let k = 0; k < 4; k++) {
          const o = osc('sawtooth', hz(n), t + rand() * 0.04, dur + 0.6, (k - 1.5) * 9 + rand() * 6);
          const shake = osc('sine', 4.6 + rand() * 1.3, t, dur + 0.7);
          const deep = ctx.createGain();
          deep.gain.value = 9 + rand() * 7;
          shake.connect(deep).connect(o.detune);
          const v = ctx.createGain();
          v.gain.value = 0.5;
          o.connect(v).connect(mouth);
        }
    },
    /** Throat singing: one low voice, and above it the whistle of one of its own overtones after another. */
    throat(t: number, dur: number, note: number, over: [number, number][], gain: number) {
      const g = spot(1, 0.5, 0.1);
      const a = ctx.createGain();
      shape(a.gain, t, [[0, 0], [0.35, gain], [dur - 0.3, gain], [dur, 0]]);
      const f0 = hz(note);
      const voice = [osc('sawtooth', f0, t, dur, -4), osc('sawtooth', f0, t, dur, 5)];
      const chest = filter('lowpass', 420, 1.2);
      const chestLevel = ctx.createGain();
      chestLevel.gain.value = 0.55;
      const whistle = filter('bandpass', f0 * over[0][1], 26);
      const more = filter('bandpass', f0 * over[0][1], 12);
      const loud = ctx.createGain();
      loud.gain.value = 5.5;
      for (const [at, k] of over)
        for (const b of [whistle, more]) b.frequency.setTargetAtTime(f0 * k, t + at, 0.03);
      for (const o of voice) {
        o.connect(chest);
        o.connect(whistle);
      }
      chest.connect(chestLevel).connect(a);
      whistle.connect(more).connect(loud).connect(a);
      a.connect(g);
    },
    /** Wind, or something rushing by: noise whose colour moves [seconds, Hz] and swells [seconds, how loud]. */
    air(t: number, dur: number, colour: [number, number][], loud: [number, number][], q = 1.1, pan: [number, number] = [0, 0]) {
      const g = spot(1, 0.3, pan[0]);
      const a = ctx.createGain();
      shape(a.gain, t, loud);
      const f = filter('bandpass', colour[0][1], q);
      f.frequency.setValueAtTime(colour[0][1], t);
      for (const [at, v] of colour.slice(1)) f.frequency.exponentialRampToValueAtTime(v, t + at);
      hiss(t, dur).connect(f).connect(a).connect(g);
    },
    /** A tone going up, for what is about to come. */
    climb(t: number, dur: number, low: number, high: number, gain: number) {
      const a = ctx.createGain();
      shape(a.gain, t, [[0, 0], [dur * 0.7, gain * 0.5], [dur - 0.02, gain], [dur, 0]]);
      const f = filter('lowpass', 500, 2);
      f.frequency.setValueAtTime(500, t);
      f.frequency.exponentialRampToValueAtTime(5200, t + dur);
      for (const tune of [-12, 0, 12]) {
        const o = osc('sawtooth', hz(low), t, dur, tune);
        o.frequency.exponentialRampToValueAtTime(hz(high), t + dur);
        o.connect(f);
      }
      f.connect(a).connect(spot(1, 0.5));
    },
    /** The bottom of a blow: felt more than heard. */
    under(t: number, gain: number, dur = 1.6) {
      const a = ctx.createGain();
      fall(a.gain, t, gain, dur);
      const o = osc('sine', 98, t, dur + 0.05);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
      o.connect(a).connect(spot(1, 0.1));
      // (A phone's small speaker has no bottom: the same an octave or two up, quietly.)
      const b = ctx.createGain();
      fall(b.gain, t, gain * 0.35, dur * 0.5);
      const p = osc('triangle', 196, t, dur * 0.5 + 0.05);
      p.frequency.exponentialRampToValueAtTime(76, t + 0.4);
      p.connect(b).connect(spot(1, 0.2));
    },
    crash(t: number, gain: number, dur = 2.4) {
      const a = ctx.createGain();
      fall(a.gain, t, gain, dur);
      hiss(t, dur).connect(filter('highpass', 3600)).connect(a).connect(spot(1, 0.5));
    },
  };
}
export type Orchestra = ReturnType<typeof orchestra>;

/** Plays the whole of it, its first moment at `t0` (seconds of the context's clock), from the film's moment `from` on. */
export function score(o: Orchestra, t0: number, from = 0) {
  const at = (t: number, f: (t: number) => void) => {
    if (t >= from - 0.01) f(t0 + t - from);
  };
  // The ger: the wind, a low voice with its whistle, a bell for the light waking.
  at(0, (t) => {
    o.air(t, 7.2, [[0, 380], [1.6, 620], [3, 420], [5, 760], [7, 500]], [[0, 0], [0.8, 0.05], [2.4, 0.075], [4, 0.04], [7.1, 0]], 0.8);
    o.throat(t, 3, 48, [[0, 6], [0.55, 8], [1.05, 9], [1.55, 10], [2.05, 12]], 0.13);
    o.strings(t, 2.6, [36, 43], 0.05, 160, 520, 1.2);
    o.under(t + 0.04, 0.3, 1.2);
  });
  at(RISE, (t) => [79, 84, 86, 88, 91, 96].forEach((n, i) => o.bell(t + i * 0.07, n, 0.05 + 0.008 * i, i % 2 ? 0.4 : -0.4, 1.6)));
  at(GO - 0.75, (t) => o.air(t, 1.2, [[0, 300], [0.75, 4200], [1.2, 900]], [[0, 0], [0.72, 0.3], [0.85, 0.16], [1.2, 0]], 1.3));

  // The gallop: long, short-short, long, short-short; twice as thick up the mountain.
  at(GO, (t) => (o.under(t, 0.55, 1.1), o.crash(t, 0.1, 1.4)));
  for (let b = 0; b < 18; b++) {
    const t = GO + b * 0.5;
    if (t > 6.9) break;
    at(t, (s) => {
      o.drum(s, b % 2 ? 0.42 : 0.72, b % 2 ? 62 : 48, 0.5);
      o.drum(s + 0.25, 0.26, 92, 0.2, 0.35);
      o.drum(s + 0.375, 0.32, 104, 0.18, -0.35);
      o.tick(s, 0.05, 0.3);
      o.tick(s + 0.25, 0.08, -0.3);
      o.tick(s + 0.375, 0.06, 0.4);
    });
  }
  const chords: [number, number, number[], number][] = [
    [GO, 1.5, [33, 45, 52, 57], 0.055],
    [4, 1, [41, 48, 53, 57], 0.06],
    [5, 1, [36, 43, 52, 60], 0.065],
    [6, 1, [43, 50, 55, 59], 0.075],
    [7, 1.25, [41, 53, 57, 60, 65], 0.075],
    [8.25, 1.5, [36, 55, 60, 64], 0.075],
    [9.75, 0.75, [45, 57, 60, 64, 69], 0.08],
    [10.5, 1, [43, 55, 62, 67], 0.085],
    [11.5, 1, [45, 57, 60, 64], 0.075],
    [12.5, 0.75, [41, 53, 60, 65, 69], 0.085],
    [13.25, 0.75, [43, 55, 62, 67, 71], 0.095],
  ];
  for (const [t, d, notes, g] of chords) at(t, (s) => o.strings(s, d, notes, g, t < 7 ? 420 : 620, t < 7 ? 1300 : 2100, t === 7 ? 0.12 : 0.06));
  // Each level: a string plucked, a step higher.
  LEVEL_T.forEach((t, i) => {
    const n = i < 8 ? [0, 1, 2, 3, 4, 5, 6, 7][i] : i < 16 ? [3, 4, 5, 7, 5, 7, 8, 9][i - 8] : 5 + i - 16;
    at(t, (s) => {
      o.pluck(s, step(n), i < 16 ? 0.17 : 0.13 + 0.008 * (i - 16), i % 2 ? 0.25 : -0.25);
      o.bell(s, step(n) + 12, 0.035, i % 2 ? -0.4 : 0.4, 1.2);
    });
  });
  // The fiddle calls in the forest, sings over the lake, climbs.
  const tune: [number, number, number, number?][] = [
    [4.5, 0.45, 69], [5, 0.7, 72, 69], [5.75, 0.22, 74], [6, 0.85, 67, 74],
    [7.5, 0.72, 67, 62], [8.25, 0.72, 69], [9, 0.48, 72, 69], [9.5, 0.24, 74], [9.75, 0.72, 76, 72], [10.5, 0.24, 74], [10.75, 0.7, 79, 74],
    [11.5, 0.24, 69], [11.75, 0.24, 72], [12, 0.24, 74], [12.25, 0.48, 76], [12.75, 0.24, 79], [13, 0.98, 81, 79],
  ];
  for (const [t, d, n, f] of tune) at(t, (s) => o.fiddle(s, d, n, t < 7 ? 0.17 : 0.24, f));
  // Out over the ice: wide open. Each animal has a run of bells and a drum.
  at(6.45, (t) => o.air(t, 1.3, [[0, 400], [0.55, 5200], [1.3, 700]], [[0, 0], [0.54, 0.32], [0.7, 0.14], [1.3, 0]], 1.2));
  at(7, (t) => {
    o.under(t, 0.75, 1.8);
    o.drum(t, 0.8, 44, 0.9);
    o.crash(t, 0.13, 2.2);
    o.throat(t, 4.4, 48, [[0, 8], [0.75, 9], [1.25, 10], [2, 12], [2.75, 10], [3.5, 9], [3.9, 12]], 0.09);
  });
  at(7.1, (t) => o.choir(t, 4.2, [53, 60, 65], 0.05, 1.2, true));
  at(12.5, (t) => o.choir(t, HUSH - 12.55, [53, 60, 65, 69], 0.05, 1.1));
  ANIMAL_T.forEach(([, t], i) =>
    at(t, (s) => {
      o.drum(s, 0.7, 46, 0.7);
      o.drum(s + 0.375, 0.4, 70, 0.35, 0.2);
      o.drum(s + 0.5, 0.45, 62, 0.4, -0.2);
      for (let k = 0; k < 7; k++) o.bell(s + k * 0.045, step(7 + i + k), 0.03, -0.6 + k * 0.2, 1.1);
    }),
  );
  // The climb.
  at(11.5, (t) => {
    o.air(t - 0.25, 0.8, [[0, 500], [0.25, 3600], [0.8, 600]], [[0, 0], [0.24, 0.22], [0.8, 0]], 1.2);
    for (let i = 0; i < 20; i++) {
      const k = i / 19;
      o.drum(t + i * 0.125, 0.22 + 0.42 * k * (i % 4 === 0 ? 1.3 : i % 2 ? 0.75 : 1), 58 + 34 * ((i % 4) / 3), 0.24, i % 2 ? 0.3 : -0.3);
      o.tick(t + i * 0.125, 0.04 + 0.05 * k, i % 2 ? -0.4 : 0.4);
    }
    o.climb(t + 0.25, HUSH - 11.75, 48, 72, 0.085);
    o.air(t + 0.25, HUSH - 11.75, [[0, 500], [2.25, 7800]], [[0, 0], [1.4, 0.07], [2.22, 0.24], [2.25, 0]], 1.4);
  });
  at(LEAP, (t) => (o.under(t, 0.45, 0.9), o.air(t, 1.3, [[0, 700], [0.5, 2600], [1.3, 500]], [[0, 0], [0.4, 0.17], [1.3, 0]], 1.6)));
  // A held breath: only a high bell, and the wind drawn in.
  at(HUSH, (t) => (o.bell(t + 0.02, 100, 0.03, 0, 1.2), o.air(t + 0.1, 0.4, [[0, 900], [0.38, 5200]], [[0, 0], [0.36, 0.13], [0.39, 0]], 1.6)));
  // The blow, and the name.
  at(HIT, (t) => {
    o.under(t, 1, 2.6);
    o.drum(t, 1, 40, 1.4, 0, 0.6);
    o.crash(t, 0.26, 3.4);
    o.strings(t, 3.2, [36, 48, 55, 60, 64, 67, 72], 0.1, 2600, 1300, 0.03);
    o.choir(t + 0.02, 3.6, [60, 64, 67, 72, 76], 0.085, 0.12);
    o.fiddle(t, 0.5, 72, 0.2, 67);
    o.fiddle(t + 0.5, 0.24, 74, 0.2);
    o.fiddle(t + 0.75, 0.24, 76, 0.21);
    o.fiddle(t + 1, 2.3, 79, 0.25, 76);
    o.fiddle(t + 1, 2.3, 72, 0.13, 71, 0.3);
    o.throat(t + 0.2, 3.7, 48, [[0, 8], [0.8, 12], [1.8, 10], [2.6, 8]], 0.1);
    [0, 0.5, 1, 1.5, 2].forEach((s, i) => o.drum(t + s, 0.6 - i * 0.09, 46, 0.8, 0, 0.5));
    [84, 88, 91, 96, 100, 103].forEach((n, i) => o.bell(t + 0.06 + i * 0.09, n, 0.05, i % 2 ? 0.5 : -0.5, 2.4));
    [91, 96, 100, 96, 103].forEach((n, i) => o.bell(t + 2 + i * 0.25, n, 0.03, i % 2 ? -0.5 : 0.5, 2.2));
  });
}
