import {Volume2, VolumeX, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject} from 'react';
import {season} from '../lib/ayan';
import {useModal} from '../lib/modal';
import {Link, navigate} from '../lib/router';
import {shownName, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {setSoundOn, sfx, soundOn, unlock} from '../lib/sfx';
import music from '../opening/opening.mp3';
import type {Film} from '../opening/film';
import Avatar from './Avatar';
import {CrownArt, EventArt, eventItems} from './EventMenu';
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
const STEPS = [1, 0.8, 0.62, 0.48];
const MOST = 950_000;
const weak = () => ((navigator as {deviceMemory?: number}).deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;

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

/** The film's music: fetched while the student is still at the door. `film`: the moment the film is at. */
function useMusic(film: () => number) {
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
    const seen = () => void (document.hidden ? v.ctx?.suspend() : v.ctx?.resume())?.catch(() => {});
    document.addEventListener('visibilitychange', seen);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', seen);
      const {ctx, gain} = v;
      if (!ctx || !gain) return;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      setTimeout(() => void ctx.close().catch(() => {}), 700);
    };
  }, [play]);
  /** (A phone's sound comes out a little after it is played.) */
  const late = () => Math.min(0.25, m.current.ctx?.outputLatency || 0);
  return useMemo(
    () => ({
      /** From a tap (browsers let sound begin only so). */
      start() {
        const v = m.current;
        try {
          if (!v.ctx) {
            v.ctx = new AudioContext();
            v.gain = v.ctx.createGain();
            v.gain.connect(v.ctx.destination);
          }
          void v.ctx.resume().catch(() => {});
          v.gain!.gain.value = soundOn() ? LOUD : 0;
          v.on = true;
          play();
        } catch {
          // No sound here.
        }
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
    [play],
  );
}

/**
 * Winter Pass opens (lib/ayan): a film drawn on the phone itself (src/opening), in which the student's own picture is the
 * light that runs the season's road up to the crown; then the season's menu, its places coming out one by one. It waits
 * at the door for a tap (so that it has its music); «Алгасах» goes to the menu. `onSeen`: begun or passed over, not to be
 * shown again by itself. Without WebGL 2, or with less motion asked for, there is only the last picture and the menu.
 */
export default function Opening({me, onSeen, onClose}: {me: Profile | null; onSeen?: () => void; onClose: () => void}) {
  const [stage, setStage] = useState<'wait' | 'gate' | 'film' | 'menu'>('wait');
  const [plain, setPlain] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const door = useRef<HTMLDivElement>(null);
  /** Pressed before the film was ready: it begins as soon as it is. */
  const [asked, setAsked] = useState(false);
  const eager = useRef(false);
  /** The story's moment, the clock of what goes on by itself, and how far the menu is out (0–1). */
  const at = useRef({stage: 'wait', t: 0, clock: 0, menu: 0, words: 0});
  const song = useMusic(useCallback(() => at.current.t, []));
  const to = useCallback((s: 'gate' | 'film' | 'menu') => {
    at.current.stage = s;
    setStage(s);
  }, []);

  useEffect(() => {
    const el = place.current!;
    const canvas = document.createElement('canvas');
    canvas.className = 'op-canvas';
    el.append(canvas);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let film: Film | null = null;
    let id = 0;
    let gone = false;
    let step = 0;
    const fit = () => {
      const [w, h] = [el.clientWidth || 1, el.clientHeight || 1];
      const k = Math.min(devicePixelRatio || 1, Math.sqrt(MOST / (w * h))) * STEPS[step];
      film?.size(Math.round(w * k), Math.round(h * k));
      const words = door.current?.querySelector('h1');
      if (words) at.current.words = 1 - (door.current!.offsetTop + words.offsetTop - 16) / h;
    };
    const paint = () => {
      const v = at.current;
      const l = film!.draw(v.t, v.clock, v.menu * v.menu * (3 - 2 * v.menu), v.words);
      const f = face.current;
      if (!f) return;
      const px = l.size * el.clientHeight;
      f.style.opacity = px > 0 ? '1' : '0';
      if (px > 0) f.style.transform = `translate3d(${l.x * el.clientWidth - FACE / 2}px, ${l.y * el.clientHeight - FACE / 2}px, 0) scale(${px / FACE})`;
    };
    // How long a picture takes, on average; after a change it is given a moment.
    let [last, slow, rest] = [0, 0, 0];
    const frame = (now: number) => {
      id = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
      last = now;
      if (dt > 0 && dt < 0.25) {
        slow += (dt - slow) * 0.08;
        if (++rest > 24 && slow > 0.027 && step < STEPS.length - 1) {
          step++;
          rest = 0;
          slow = 0.016;
          fit();
        }
      }
      const v = at.current;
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
      if (v.stage === 'film' && v.t >= MENU) to('menu');
      if (v.stage === 'menu') v.menu = Math.min(1, v.menu + dt / 1.1);
      paint();
    };
    (async () => {
      if (tries() > 1) throw new Error('tried');
      tries(1);
      const m = await import('../opening/film');
      if (gone) return;
      const made = await m.makeFilm(canvas, {lite: weak()});
      if (gone) return made.end();
      film = made;
      fit();
      if (still) {
        Object.assign(at.current, {t: END, clock: 2.6, menu: 1});
        paint();
        to('menu');
      } else {
        paint();
        if (at.current.stage === 'wait') to(eager.current ? 'film' : 'gate');
        id = requestAnimationFrame(frame);
      }
      canvas.classList.add('op-up');
    })().catch(() => {
      if (gone) return;
      canvas.remove();
      setPlain(true);
      to('menu');
    });
    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(id);
      canvas.remove();
      setPlain(true);
      if (!gone) to('menu');
    };
    canvas.addEventListener('webglcontextlost', lost);
    const sized = new ResizeObserver(() => {
      if (!film) return;
      fit();
      paint();
    });
    sized.observe(el);
    return () => {
      gone = true;
      cancelAnimationFrame(id);
      sized.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      film?.end();
      canvas.remove();
    };
  }, [to, song]);

  const noted = useRef(onSeen);
  noted.current = onSeen;
  // Seen once it has begun or been passed over; and it got this far, so the graphics hold.
  useEffect(() => {
    if (stage === 'gate' || stage === 'menu') tries(0);
    if (stage === 'film' || stage === 'menu') noted.current?.();
    if (stage === 'gate' || stage === 'menu') go.current?.focus({preventScroll: true});
  }, [stage]);

  const open = () => {
    unlock();
    song.start();
    if (stage === 'gate') return to('film');
    eager.current = true;
    setAsked(true);
  };
  /** To the crown and the name, and the menu with them. */
  const skip = () => {
    unlock();
    if (!plain) {
      at.current.t = Math.max(at.current.t, HIT);
      song.start();
    }
    to('menu');
  };
  useModal(box, () => (stage === 'menu' ? onClose() : skip()));
  const begin = () => {
    onClose();
    navigate('/ayan');
  };
  const quiet = () => {
    setSoundOn(!sound);
    song.loud(!sound);
    setSound(!sound);
  };
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={`${season.name}-ын нээлт`} tabIndex={-1} className="op pe-night" data-opening={stage} data-plain={plain || undefined}>
      <div ref={place} className="op-place" aria-hidden />
      {!plain && (
        <span ref={face} className="op-face" aria-hidden>
          <Avatar name={me ? shownName(me) : 'Сурагч'} photo={me?.photo} size={FACE} />
        </span>
      )}
      <div className="absolute inset-x-3 top-3 z-10 flex justify-between">
        <button type="button" onClick={quiet} aria-pressed={sound} aria-label="Дуу" title={sound ? 'Дууг хаах' : 'Дууг нээх'} className="go-corner">
          {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        {stage === 'menu' ? (
          <button type="button" onClick={onClose} aria-label="Хаах" className="go-corner">
            <X size={22} />
          </button>
        ) : (
          <button type="button" onClick={skip} className="op-skip press">
            Алгасах
          </button>
        )}
      </div>
      {(stage === 'wait' || stage === 'gate') && (
        <div ref={door} className="op-gate">
          <h1 className="text-balance text-[min(1.875rem,9vw)] font-extrabold leading-tight">{season.name} эхэллээ</h1>
          <button ref={go} type="button" onClick={open} aria-busy={asked || undefined} className="btn btn-main press mt-5 min-h-14 min-w-[min(11rem,80vw)] !rounded-[28px] !text-lg">
            {asked ? 'Ачаалж байна' : 'Нээх'}
          </button>
          <p className="mt-3 text-sm" style={{color: '#c7d7ff'}}>
            18 секунд, дуутай
          </p>
        </div>
      )}
      {stage === 'menu' && <Menu me={me} plain={plain} go={go} onGo={onClose} onBegin={begin} />}
    </div>
  );
}

/** The season's places, coming out of the crown one after another, and the way in. */
function Menu({me, plain, go, onGo, onBegin}: {me: Profile | null; plain: boolean; go: RefObject<HTMLButtonElement | null>; onGo: () => void; onBegin: () => void}) {
  const games = useSettings()?.games !== false;
  const items = eventItems(me?.class ?? undefined, games);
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
            <Link href={it.href} onClick={onGo} className="op-item press" data-event={it.id}>
              <EventArt id={it.id} me={me} size={78} />
              <span className="op-label">{it.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <button ref={go} type="button" onClick={onBegin} className="op-begin btn btn-main press min-h-14 w-full max-w-sm !rounded-[28px] !text-lg">
        Эхлэх
      </button>
    </div>
  );
}
