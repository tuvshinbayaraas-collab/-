import {Volume2, VolumeX, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject} from 'react';
import {season} from '../lib/ayan';
import {useModal} from '../lib/modal';
import {Link, navigate} from '../lib/router';
import {shownName, type Profile} from '../lib/session';
import {setSoundOn, sfx, soundOn, unlock} from '../lib/sfx';
import {countUse} from '../lib/usage';
import music from '../opening/opening.mp3';
import type {Film} from '../opening/film';
import {filmAt, frameAt, lightAt, makeShow, MENU_AT, plays, SAME, spares, type Show, type Spot} from '../opening/video';
import Avatar from './Avatar';
import {CrownArt, EventArt, useEvents} from './EventMenu';
import './opening.css';

// The film's moments (opening/film has them; here so that they are known before it is in).
const [HIT, END] = [14.5, 18.5];
/** The menu comes out while the name still stands. */
const MENU = 17.25;
/** The light's own picture, before it is made as big as the light is. */
const FACE = 96;
/** The music beside the site's other sounds. */
const LOUD = 0.8;

// How sharp it is drawn: a slow phone goes down a step at a time. (The whole picture is never more than this many points.)
const STEPS = [1, 0.77, 0.62, 0.48, 0.37];
const MOST = 1_600_000;
/** One picture may take this long (ms), so that sixty a second are shown. */
const SOON = 11;
/** A phone of little memory or few cores. (An iPhone tells neither: strong enough.) */
const weak = () => {
  const {deviceMemory: memory, hardwareConcurrency: cores = 8} = navigator as Navigator & {deviceMemory?: number};
  return memory === undefined ? cores <= 2 : memory <= 3 || cores <= 4;
};

/** Tried here twice without getting anywhere (a phone whose graphics give up): no film, only the menu. */
const TRIES = 'batnab.opening.tries';
const tries = (add?: number) => {
  try {
    const n = Number(localStorage.getItem(TRIES)) || 0;
    if (add === 0) localStorage.removeItem(TRIES);
    else if (add) localStorage.setItem(TRIES, String(n + add));
    return n;
  } catch {
    return 0;
  }
};

/** The film's own music: fetched while the student is still at the door. `film`: the moment the film is at; `none`: there is no film (yet). */
function useMusic(film: () => number, none: boolean) {
  const m = useRef<{ctx?: AudioContext; gain?: GainNode; data?: AudioBuffer; node?: AudioBufferSourceNode; from: number; on: boolean}>({from: 0, on: false});
  /** Plays from where the film is (when the music is in, and a tap has let it sound). */
  const play = useCallback(() => {
    const v = m.current;
    if (!v.on || !v.ctx || !v.data) return;
    const t = film();
    v.node?.stop();
    v.node = v.ctx.createBufferSource();
    v.node.buffer = v.data;
    v.node.connect(v.gain!);
    v.from = v.ctx.currentTime + 0.02 - t;
    v.node.start(v.ctx.currentTime + 0.02, t);
  }, [film]);
  useEffect(() => {
    const v = m.current;
    let gone = false;
    if (none || v.data) return;
    void fetch(music)
      .then((r) => r.arrayBuffer())
      .then((b) => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b))
      .then((d) => {
        v.data = d;
        if (!gone) play();
      })
      .catch(() => {
        // Without its music the film goes on by its own clock.
      });
    return () => void (gone = true);
  }, [play, none]);
  useEffect(() => {
    const v = m.current;
    const seen = () => void (document.hidden ? v.ctx?.suspend() : v.ctx?.resume())?.catch(() => {});
    document.addEventListener('visibilitychange', seen);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      const {ctx, gain} = v;
      if (!ctx || !gain) return;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      setTimeout(() => void ctx.close().catch(() => {}), 700);
    };
  }, []);
  /** (A phone's sound comes out a little after it is played.) */
  const late = () => Math.min(0.25, m.current.ctx?.outputLatency || 0);
  /** From a tap: it may sound from now on (browsers let sound begin only so). */
  const wake = useCallback(() => {
    const v = m.current;
    try {
      if (!v.ctx) {
        v.ctx = new AudioContext();
        v.gain = v.ctx.createGain();
        v.gain.connect(v.ctx.destination);
      }
      void v.ctx.resume().catch(() => {});
    } catch {
      // No sound here.
    }
  }, []);
  return useMemo(
    () => ({
      wake,
      start() {
        wake();
        const v = m.current;
        if (!v.gain) return;
        v.gain.gain.value = soundOn() ? LOUD : 0;
        v.on = true;
        play();
      },
      loud(on: boolean) {
        const {ctx, gain} = m.current;
        if (ctx && gain) gain.gain.setTargetAtTime(on ? LOUD : 0, ctx.currentTime, 0.04);
      },
      /** The moment heard now (null: nothing playing). */
      now() {
        const v = m.current;
        return v.ctx && v.node && v.ctx.state === 'running' ? v.ctx.currentTime - v.from - late() : null;
      },
      again: play,
    }),
    [play, wake],
  );
}

const ease = (x: number) => x * x * (3 - 2 * x);

/**
 * Winter Pass opens (lib/ayan): a video (src/opening/video) in which the student's own picture is the light that runs the
 * season's road up to the crown; then the season's menu, its places coming out one by one. The door before it and the menu
 * after it are drawn on the phone itself (src/opening/film), as a shorter film is, whole, where the video can't be had. It
 * waits at the door for a tap (so that it has its sound); «Алгасах» goes to the menu. `onSeen`: begun or passed over, not to
 * be shown again by itself (without it, the teacher's try-out: whatever is pressed in the menu only closes it); `onGo`: a
 * page is about to open under it; `onLeave`: it begins to clear away over the page. Without WebGL 2 there is the video alone;
 * on a phone set to less motion only the last picture and the menu, unless a press asked for it (`pressed`).
 */
export default function Opening({me, pressed, onSeen, onGo, onLeave, onClose}: {me: Profile | null; pressed?: boolean; onSeen?: () => void; onGo?: () => void; onLeave?: () => void; onClose: () => void}) {
  const trial = !onSeen;
  const [stage, setStage] = useState<'wait' | 'gate' | 'film' | 'menu'>('wait');
  const [plain, setPlain] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const door = useRef<HTMLDivElement>(null);
  /** Pressed before the film was ready: it begins as soon as it is. */
  const [asked, setAsked] = useState(false);
  const eager = useRef(false);
  /** The story's moment, the clock of what goes on by itself, and how far the menu is out (0–1). */
  /** (`as`: how far its picture is the video's, 0–1.) */
  const at = useRef({stage: 'wait', t: 0, clock: 0, menu: 0, words: 0, as: 0});
  /** The phone is set to less motion: only the last picture, so no music either. */
  const [still] = useState(() => !trial && !pressed && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /** The video: whether this phone can play it, whether «Нээх» opens it, and how much of it is in (%). */
  const [can] = useState(() => !still && plays());
  const [video, setVideo] = useState(() => can && !spares());
  const [part, setPart] = useState(0);
  const first = useRef(video);
  /** Pressed before it was in: it begins as soon as it is; `long`: that takes a while. */
  const wanted = useRef(false);
  const [long, setLong] = useState(false);
  const bring = useRef(() => {});
  const show = useRef<Show | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const mine = useRef<HTMLSpanElement>(null);
  const song = useMusic(useCallback(() => at.current.t, []), still || (video && part < 100));
  /** The film's part of the site couldn't be fetched: it comes again another time. */
  const missed = useRef(false);
  const to = useCallback((s: 'wait' | 'gate' | 'film' | 'menu') => {
    at.current.stage = s;
    setStage(s);
  }, []);
  /** The film begins, as soon as it is made. */
  const roll = useCallback(() => {
    if (at.current.stage === 'gate') {
      song.start();
      return to('film');
    }
    eager.current = true;
    setAsked(true);
  }, [song, to]);

  useEffect(() => {
    const el = place.current!;
    const canvas = document.createElement('canvas');
    canvas.className = 'op-canvas';
    el.append(canvas);
    let film: Film | null = null;
    let id = 0;
    let gone = false;
    /** There will be no film. */
    let failed = false;
    const lite = weak();
    let step = lite ? 1 : 0;
    let [wide, high] = [1, 1];
    const fit = () => {
      [wide, high] = [el.clientWidth || 1, el.clientHeight || 1];
      const k = Math.min(devicePixelRatio || 1, Math.sqrt(MOST / (wide * high))) * STEPS[step];
      film?.size(Math.round(wide * k), Math.round(high * k));
      const words = door.current?.querySelector('h1');
      if (words) at.current.words = 1 - (door.current!.offsetTop + words.offsetTop - 16) / high;
    };
    /** The student's picture on the light, or in the last gift's frame (null: nowhere). */
    const ride = (l: Spot | null, f = face.current) => {
      if (!f) return;
      f.style.opacity = l ? String(l.clear) : '0';
      if (l) f.style.transform = `translate3d(${l.x - FACE / 2}px, ${l.y - FACE / 2}px, 0) scale(${l.wide / FACE})`;
    };
    const paint = () => {
      const v = at.current;
      const l = film!.draw(v.t, v.clock, ease(v.menu), v.words, ease(v.as));
      ride(l.size > 0 ? {x: l.x * wide, y: l.y * high, wide: l.size * high, clear: 1} : null);
    };
    // How long a picture takes, on average (after a change it is given a moment), and how many in a row took a quarter of a second.
    let [last, slow, rest, stuck] = [0, 0, 0, 0];
    /** The film keeps the video's picture for so long yet (seconds), while the video fades away over it. */
    let hold = 0;
    const frame = (now: number) => {
      id = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
      last = now;
      if (show.current?.on) watch(show.current, now, dt);
      else if (film)
        try {
          turn(dt);
        } catch (e) {
          fail();
          throw e;
        }
    };
    /** It can't be drawn (any more): the video by itself, where there is one, else the menu alone. */
    const fail = () => {
      failed = true;
      film?.end();
      film = null;
      canvas.remove();
      setPlain(true);
      if (gone || show.current?.on) return;
      // (Its own file couldn't be had: the video's far larger one won't be waited for.)
      if (missed.current) {
        show.current?.end();
        show.current = null;
      }
      to(show.current && at.current.stage !== 'menu' ? 'gate' : 'menu');
    };
    /** The video has the screen. The film is drawn only where one turns into the other: after the tap, and as the menu comes. */
    const watch = (s: Show, now: number, dt: number) => {
      const v = at.current;
      const T = s.time();
      if (s.lost(now)) {
        // On with the film: from the same picture near its start, else from the blow.
        s.cut();
        show.current = null;
        setVideo(false);
        if (T >= SAME) Object.assign(v, {t: HIT, as: 0});
        else if (T >= 2) Object.assign(v, {t: filmAt(T), clock: T + 0.5});
        if (film) return song.start();
        if (failed) return to('menu');
        // (Not made yet: the door again, till it is.)
        eager.current = true;
        setAsked(true);
        return to('wait');
      }
      const near = MENU_AT - T < 0.3;
      v.clock += dt;
      v.as = T < 2 ? Math.min(1, v.as + dt / 0.6) : 1;
      if (T < 2) v.t = filmAt(T) - 0.5 + 0.5 * ease(v.as);
      else if (near) Object.assign(v, {t: filmAt(T), clock: T + 0.5});
      if (v.as === 1 && T > 0) s.up(true);
      if (film && (near || !s.covers(now))) paint();
      else ride(lightAt(T, wide, high));
      ride(frameAt(T, wide, high), mine.current);
      s.colour(now);
      if (T < MENU_AT) return;
      s.leave();
      [slow, rest, stuck, hold] = [0.016, 0, 0, 0.26];
      to('menu');
    };
    const turn = (dt: number) => {
      const v = at.current;
      stuck = dt < 0.25 ? 0 : stuck + 1;
      if (dt > 0 && dt < 0.25) slow += (dt - slow) * 0.08;
      if (dt > 0 && (stuck > 2 || (++rest > 24 && slow > 0.024)) && step < STEPS.length - 1) {
        // (Or is it not the drawing that is slow? A phone saving its battery shows thirty a second: it stays as sharp.)
        const heavy = stuck > 2 || film!.cost() > SOON;
        if (heavy) {
          step++;
          fit();
        }
        [rest, stuck, slow] = [heavy ? 0 : -150, 0, 0.016];
      } else if (stuck > 7 && v.stage !== 'gate') {
        // (Too much for this phone at its smallest too: its last picture, standing still.)
        cancelAnimationFrame(id);
        v.t = Math.max(v.t, HIT);
        song.again();
        Object.assign(v, {t: END, menu: 1, as: 0});
        paint();
        return to('menu');
      }
      v.clock += dt;
      if (v.stage === 'film' || (v.stage === 'menu' && v.t < END)) {
        v.t = Math.min(END, v.t + dt);
        // With the music: a little faster or slower until the two are together; far behind it (a slow phone) straight there;
        // far ahead (the music was cut short), the music comes along.
        const heard = song.now();
        const off = heard === null ? 0 : heard - v.t;
        if (off < -0.5 && v.t < END) song.again();
        else if (v.t < END) v.t = Math.min(END, v.t + (off > 0.4 ? off : off * 0.08));
      }
      // (After the video: from its picture to this window's own.)
      if (v.as > 0) {
        if (hold <= 0) v.as = Math.max(0, v.as - dt / 1.2);
        if (v.t >= END) v.t += dt;
      }
      if (v.stage === 'film' && v.t >= MENU) to('menu');
      if (v.stage === 'menu' && hold <= 0) v.menu = Math.min(1, v.menu + dt / 1.1);
      hold -= dt;
      paint();
    };
    bring.current = () => {
      setPart(0);
      show.current = makeShow(screen.current!, (n) => {
        if (n !== null) {
          setPart(Math.floor(n * 100));
          if (n < 1 || !wanted.current) return;
          show.current!.start(soundOn());
          return to('film');
        }
        // (Not to be had: the film, at once where «Нээх» is pressed already.)
        show.current?.end();
        show.current = null;
        setVideo(false);
        if (failed) to('menu');
        else if (wanted.current) roll();
      });
    };
    if (first.current) bring.current();
    if (!still) id = requestAnimationFrame(frame);
    (async () => {
      const m = await import('../opening/film').catch((e) => {
        missed.current = true;
        throw e;
      });
      if (gone) return;
      if (tries() > 1) throw new Error('tried');
      tries(1);
      const made = await m.makeFilm(canvas, {lite});
      if (gone) return made.end();
      if (still) {
        film = made;
        fit();
        Object.assign(at.current, {t: END, clock: 2.6, menu: 1});
        paint();
        to('menu');
      } else {
        await made.warm();
        if (gone) return made.end();
        film = made;
        fit();
        // As sharp as this phone can draw in time. (Twice: the first finds it half asleep.)
        const once = film.cost();
        const takes = once > SOON && once < 60 ? Math.min(once, film.cost()) : once;
        const from = STEPS[step];
        while (step < STEPS.length - 1 && takes * (STEPS[step] / from) ** 2 > SOON) step++;
        fit();
        paint();
        if (at.current.stage === 'wait') {
          if (eager.current) song.start();
          to(eager.current ? 'film' : 'gate');
        }
      }
      canvas.classList.add('op-up');
    })().catch(() => gone || fail());
    const lost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    canvas.addEventListener('webglcontextlost', lost);
    const sized = new ResizeObserver(() => {
      fit();
      if (film) paint();
    });
    sized.observe(el);
    return () => {
      gone = true;
      cancelAnimationFrame(id);
      sized.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      film?.end();
      canvas.remove();
      show.current?.end();
      show.current = null;
    };
  }, [to, roll, song, still]);

  const noted = useRef(onSeen);
  noted.current = onSeen;
  const counted = useRef(false);
  // Seen once it has begun or been passed over; and it got this far, so the graphics hold.
  useEffect(() => {
    if (stage === 'gate' || stage === 'menu') tries(0);
    if (stage === 'film' || (stage === 'menu' && !missed.current)) noted.current?.();
    if (stage === 'gate' || stage === 'menu') go.current?.focus({preventScroll: true});
    if (stage === 'film' && noted.current && !counted.current) {
      counted.current = true;
      countUse('opening');
    }
    // (The season's page, ready behind it by the time it is wanted.)
    if (stage === 'gate' || stage === 'menu') void import('../pages/Ayan').catch(() => {});
  }, [stage]);

  const open = () => {
    unlock();
    song.wake();
    const s = show.current;
    if (!s) return roll();
    if (s.ready()) {
      s.start(sound);
      return to('film');
    }
    wanted.current = true;
    s.ask();
    setAsked(true);
  };
  /** The other of the two: the film, without waiting for the video; or the video, though the internet is to be spared. */
  const other = () => {
    if (video) {
      wanted.current = false;
      show.current?.end();
      show.current = null;
      setVideo(false);
    } else {
      setVideo(true);
      bring.current();
    }
    open();
  };
  const waits = asked && video;
  useEffect(() => {
    if (!waits) return;
    const id = setTimeout(() => setLong(true), 3000);
    return () => (clearTimeout(id), setLong(false));
  }, [waits]);
  /** To the crown and the name, and the menu with them. */
  const skip = () => {
    if (onSeen) countUse('opening-skip');
    unlock();
    show.current?.cut();
    show.current = null;
    setVideo(false);
    if (!plain) {
      Object.assign(at.current, {t: Math.max(at.current.t, HIT), as: 0});
      song.start();
    }
    to('menu');
  };
  /** Goes to `href` (or stays), and clears away once that page's road is up under it. */
  const leave = (href?: string) => {
    if (leaving) return;
    setLeaving(true);
    show.current?.fade();
    const from = performance.now();
    // (The season's road, or the slope of «Чарга».)
    const there = !href || trial ? null : href.startsWith('/ayan') ? '[data-road]' : '[data-scene]';
    const clear = () => {
      if (there && !document.querySelector(there) && performance.now() - from < 2500) return void setTimeout(clear, 50);
      onLeave?.();
      if (!box.current) return;
      box.current.dataset.gone = '';
      setTimeout(onClose, still ? 0 : 420);
    };
    if (href && !trial) {
      onGo?.();
      navigate(href);
    }
    clear();
  };
  useModal(box, () => (stage === 'menu' ? leave() : skip()));
  const quiet = () => {
    setSoundOn(!sound);
    song.loud(!sound);
    show.current?.quiet(sound);
    setSound(!sound);
  };
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={`${season.name}-ын нээлт`} tabIndex={-1} className="op pe-night" data-opening={stage} data-plain={plain || undefined}>
      <div ref={place} className="op-place" aria-hidden />
      {can && (
        <div ref={screen} className="op-show" aria-hidden>
          <span ref={mine} className="op-mine">
            <Avatar name={me ? shownName(me) : 'Сурагч'} photo={me?.photo} size={FACE} />
          </span>
        </div>
      )}
      <span ref={face} className="op-face" aria-hidden>
        <Avatar name={me ? shownName(me) : 'Сурагч'} photo={me?.photo} size={FACE} />
      </span>
      <div className="absolute inset-x-3 top-3 z-10 flex justify-between">
        {!still && (!plain || (video && stage !== 'menu')) && (
          <button type="button" onClick={quiet} aria-pressed={sound} aria-label="Дуу" title={sound ? 'Дууг хаах' : 'Дууг нээх'} className="op-corner">
            {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        )}
        {stage === 'menu' ? (
          <button type="button" onClick={() => leave()} aria-label="Хаах" className="op-corner ml-auto">
            <X size={22} />
          </button>
        ) : (
          <button type="button" onClick={skip} className="op-skip press ml-auto">
            Алгасах
          </button>
        )}
      </div>
      {(stage === 'wait' || stage === 'gate') && (
        <div ref={door} className="op-gate">
          {plain && <CrownArt className="op-crown" />}
          <h1 className="text-balance text-[min(1.875rem,9vw)] font-extrabold leading-tight">{season.name} эхэллээ</h1>
          <button ref={go} type="button" onClick={open} aria-busy={asked || undefined} className="btn btn-main press mt-5 min-h-14 min-w-[min(11rem,80vw)] !rounded-[28px] !text-lg tabular-nums">
            {!asked ? 'Нээх' : video ? `Ачаалж байна ${part}%` : 'Ачаалж байна'}
          </button>
          <div className="mt-1 flex min-h-11 flex-col items-center justify-center text-sm" style={{color: '#c7d7ff'}}>
            {!long && (
              <p className="py-2">
                {video ? '40 секунд, дуутай, 8 MB' : '18 секунд, дуутай'}
              </p>
            )}
            {can && !plain && (video ? long : !asked) && (
              <button type="button" onClick={other} className="op-skip press">
                {video ? 'Богинохныг нь үзэх' : 'Бүтнээр нь үзэх, 8 MB'}
              </button>
            )}
          </div>
        </div>
      )}
      {stage === 'menu' && <Menu me={me} plain={plain} trial={trial} go={go} onGo={leave} />}
    </div>
  );
}

/** The season's places, coming out of the crown one after another, and the way in. */
function Menu({me, plain, trial, go, onGo}: {me: Profile | null; plain: boolean; trial: boolean; go: RefObject<HTMLButtonElement | null>; onGo: (href: string) => void}) {
  const items = useEvents(me, trial);
  const list = useRef<HTMLUListElement>(null);
  // Each comes from where the crown is, with a note of its own.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const all = [...list.current!.children] as HTMLElement[];
    const wait = all.map((_, i) => setTimeout(() => sfx.out(i), 420 + i * 230));
    return () => wait.forEach(clearTimeout);
  }, []);
  return (
    <div className="op-menu">
      {plain && <CrownArt className="op-crown" />}
      <h1 className={plain ? 'op-name' : 'sr-only'}>{season.name}</h1>
      <ul ref={list} className="op-items" data-n={items.length}>
        {items.map((it, i) => (
          <li key={it.id} style={{'--i': i, '--side': (i % 3) - 1} as CSSProperties}>
            <Link href={it.href} onClick={(e) => (e.preventDefault(), onGo(it.href))} className="op-item press" data-event={it.id}>
              <EventArt id={it.id} me={me} size={78} />
              <span className="op-label">{it.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <button ref={go} type="button" onClick={() => onGo('/ayan')} className="op-begin btn btn-main press min-h-14 w-full max-w-sm !rounded-[28px] !text-lg">
        Эхлэх
      </button>
    </div>
  );
}
