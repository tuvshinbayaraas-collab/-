// «Бодоо» on a topic's page: it sits in a corner (above the phone's bottom bar) while the student solves, and says its
// line in a bubble beside it for a few seconds. A long press picks it up (with a mouse, a drag does too) and it goes
// where it is carried; where it is put down is kept on this device (localStorage), as a share of the screen, so it
// stays on screen when the phone turns. With the keyboard the arrows move it. Shaken while carried it gets dizzy; left
// alone a while (no touch, key or scroll) it dozes off, and the next touch wakes it. On a computer its eyes follow the
// mouse. What it says and how it feels: lib/buddy (Brain with `topic`).
import {useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject} from 'react';
import Buddy from './Buddy';
import {Brain, groupOf, nameOf, type Mood, type Talk, type Wear} from '../lib/buddy';
import {bump, loadStats, peekStats, rememberer, useBuddyMine} from '../lib/buddyStats';
import {useMyLessons} from '../lib/lessons';
import {useSession} from '../lib/session';

const PLACE = 'batnab.buddy.at';
/** Set once Бодоо has said on a topic's page that it can be moved (on this device). */
const MET = 'batnab.buddy.met';
/** The size of Бодоо (smaller on a phone), the margin it keeps from the screen's edges and the top (under the header). */
const sizeOf = () => (window.innerWidth < 640 ? 56 : 64);
const EDGE = 8;
const TOP = 64;
/** How long a press is to pick it up; how far a finger may slide meanwhile; how far a mouse drags before it is picked up. */
const HOLD = 350;
const SLIP = 10;
const DRAG = 6;
/** Left alone this long, it dozes off. */
export const DOZE = 120_000;
/** A shake: this many turns back and forth, each of this many px at least, within this long. */
const TURNS = 4;
const SWING = 24;
const SHAKE_IN = 1200;

type At = {x: number; y: number};

const readAt = (): At | null => {
  try {
    const v = JSON.parse(localStorage.getItem(PLACE) ?? 'null') as At | null;
    return v && typeof v.x === 'number' && typeof v.y === 'number' ? {x: Math.min(1, Math.max(0, v.x)), y: Math.min(1, Math.max(0, v.y))} : null;
  } catch {
    return null;
  }
};
const keepAt = (a: At) => {
  try {
    localStorage.setItem(PLACE, JSON.stringify({x: +a.x.toFixed(4), y: +a.y.toFixed(4)}));
  } catch {
    // no storage: it is back in the corner after a reload
  }
};

/** The room it can be in: the screen less the header above and the bottom bar below. */
function room() {
  const bar = document.querySelector('[data-bottom-bar]')?.getBoundingClientRect().height ?? 0;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const size = sizeOf();
  return {x0: EDGE, y0: TOP, x1: Math.max(EDGE, w - size - EDGE), y1: Math.max(TOP, h - bar - size - EDGE)};
}
const toPx = (a: At | null) => {
  const r = room();
  return a ? {left: r.x0 + a.x * (r.x1 - r.x0), top: r.y0 + a.y * (r.y1 - r.y0)} : {left: r.x1, top: r.y1};
};
const toAt = (left: number, top: number): At => {
  const r = room();
  return {x: r.x1 > r.x0 ? (left - r.x0) / (r.x1 - r.x0) : 1, y: r.y1 > r.y0 ? (top - r.y0) / (r.y1 - r.y0) : 1};
};
const clamp = (left: number, top: number) => {
  const r = room();
  return {left: Math.min(r.x1, Math.max(r.x0, left)), top: Math.min(r.y1, Math.max(r.y0, top))};
};

/** `said`: the last thing said (TopicView's answers, or here); `onSay`: something said here. */
export default function FloatBuddy({brain, said, onSay, wear}: {brain: Brain; said: Talk | null; onSay: (t: Talk) => void; wear: Wear | null}) {
  const [at, setAt] = useState<At | null>(readAt);
  // While carried: where it is (px). Picked up: it looks down.
  const [drag, setDrag] = useState<{left: number; top: number} | null>(null);
  const [up, setUp] = useState(false);
  const [, setSize] = useState(0);
  const [shown, setShown] = useState<Talk | null>(said);
  const [asleep, setAsleep] = useState(false);
  // What was said by touching it here (read out; the answers' lines are not, the problem says how it went).
  const [own, setOwn] = useState<number | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const press = useRef<{id: number; x: number; y: number; dx: number; dy: number; mouse: boolean; timer: number; turns: number[]; dir: number; ext: number; shook: boolean; at: {left: number; top: number} | null} | null>(null);
  // Carried now; when it was last put down or woken (the click that comes after is not a poke).
  const lifted = useRef(false);
  const putAt = useRef(0);
  const woke = useRef(0);
  const help = useId();

  const say = (t: Talk) => {
    setOwn(t.n);
    onSay(t);
  };

  // Each new line shows a while, then the face goes back to rest.
  useEffect(() => {
    setShown(said);
    if (!said) return;
    const t = window.setTimeout(() => setShown(null), Math.min(7000, 2600 + said.text.length * 55));
    return () => window.clearTimeout(t);
  }, [said]);

  // Kept on screen when the window changes (a phone turned, the keyboard open).
  useEffect(() => {
    const on = () => setSize((n) => n + 1);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  // Dozes off when left alone; the next touch, key or scroll wakes it.
  const brainRef = useRef(brain);
  brainRef.current = brain;
  const sleepy = useRef(asleep);
  sleepy.current = asleep;
  const sayRef = useRef(say);
  sayRef.current = say;
  useEffect(() => {
    let timer = 0;
    const doze = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => !lifted.current && setAsleep(true), DOZE);
    };
    const stir = () => {
      if (sleepy.current) {
        sleepy.current = false;
        setAsleep(false);
        woke.current = Date.now();
        sayRef.current(brainRef.current.wake());
      }
      doze();
    };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    for (const e of evs) window.addEventListener(e, stir, {passive: true, capture: true});
    doze();
    return () => {
      window.clearTimeout(timer);
      for (const e of evs) window.removeEventListener(e, stir, {capture: true});
    };
  }, []);

  // On a computer its eyes follow the mouse (resting faces only; not with reduced motion).
  useEffect(() => {
    if (typeof matchMedia !== 'function' || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const look = () => {
      frame = 0;
      const b = btn.current;
      const eyes = b?.querySelector<SVGGElement>('.bd-look');
      if (!b || !eyes) return;
      const mood = b.querySelector('svg')?.getAttribute('data-mood');
      if (mood !== 'idle' && mood !== 'wave' && mood !== 'wow') {
        eyes.style.transform = '';
        return;
      }
      const r = b.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height * 0.47);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 160) * 2.6;
      eyes.style.transform = `translate(${((dx / d) * k).toFixed(2)}px, ${((dy / d) * k).toFixed(2)}px)`;
    };
    const move = (e: globalThis.PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(look);
    };
    window.addEventListener('pointermove', move, {passive: true});
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const home = toPx(at);
  const pos = drag ?? clamp(home.left, home.top);

  const lift = (p: NonNullable<typeof press.current>) => {
    window.clearTimeout(p.timer);
    lifted.current = true;
    setUp(true);
    setAsleep(false);
    say(brain.lift());
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || press.current) return;
    lifted.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    const p = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, mouse: e.pointerType === 'mouse', timer: 0, turns: [] as number[], dir: 0, ext: e.clientX, shook: false, at: null as {left: number; top: number} | null};
    p.timer = window.setTimeout(() => {
      lift(p);
      p.at = {left: r.left, top: r.top};
      setDrag(p.at);
    }, HOLD);
    press.current = p;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const far = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (!lifted.current) {
      // A mouse drags it at once; a finger that slides before the long press lets go of it.
      if (p.mouse && far > DRAG) lift(p);
      else {
        if (!p.mouse && far > SLIP) {
          window.clearTimeout(p.timer);
          press.current = null;
        }
        return;
      }
    }
    p.at = clamp(e.clientX - p.dx, e.clientY - p.dy);
    setDrag(p.at);
    // Back and forth fast: a shake (once for each time it is carried). `ext`: the farthest it went this way.
    const x = e.clientX;
    const dir = Math.sign(x - p.ext);
    if (!dir) return;
    if (dir === p.dir) p.ext = x;
    else if (Math.abs(x - p.ext) >= SWING) {
      if (p.dir) {
        const t = performance.now();
        p.turns = [...p.turns.filter((k) => t - k < SHAKE_IN), t];
        if (!p.shook && p.turns.length >= TURNS) {
          p.shook = true;
          say(brain.shake());
        }
      }
      p.dir = dir;
      p.ext = x;
    }
  };
  const up_ = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    window.clearTimeout(p.timer);
    press.current = null;
    if (!lifted.current) return;
    lifted.current = false;
    putAt.current = Date.now();
    setUp(false);
    // Where the last move put it (that move may not be drawn yet).
    const r = p.at ?? pos;
    const a = toAt(r.left, r.top);
    keepAt(a);
    setAt(a);
    setDrag(null);
    // Dizzy, it says nothing more when put down.
    if (!p.shook) say(brain.drop());
  };
  const cancel = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    window.clearTimeout(p.timer);
    press.current = null;
    if (lifted.current) {
      lifted.current = false;
      putAt.current = Date.now();
      setUp(false);
      setDrag(null);
    }
  };
  const poke = () => {
    // The click after it was carried, or the tap that woke it: not a poke.
    if (lifted.current || Date.now() - Math.max(putAt.current, woke.current) < 600) return;
    say(brain.poke());
  };
  const key = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 64 : 16;
    const d = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]}[e.key];
    if (!d) return;
    e.preventDefault();
    const c = clamp(pos.left + d[0], pos.top + d[1]);
    const a = toAt(c.left, c.top);
    keepAt(a);
    setAt(a);
  };

  const SIZE = sizeOf();
  const rest: Mood = brain.sulking ? 'sulk' : 'idle';
  const mood: Mood = asleep ? 'sleep' : (shown?.mood ?? rest);
  // The bubble: above Бодоо if there is room, else below; toward the middle of the screen.
  const right = pos.left + SIZE / 2 > window.innerWidth / 2;
  const above = pos.top > TOP + 96;
  const text = shown && !asleep ? shown.text : '';
  const heard = said && said.n === own ? [said.text !== '…' ? said.text : '', said.act ?? ''].filter(Boolean).join(' ') : '';

  return (
    <div className="print:hidden" data-buddy-float>
      <button
        ref={btn}
        type="button"
        aria-label="Бодоог хөндөх"
        aria-describedby={help}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up_}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onClick={poke}
        onKeyDown={key}
        onContextMenu={(e) => e.preventDefault()}
        className={`bd-float fixed z-[35] touch-none select-none rounded-full outline-offset-2 [-webkit-touch-callout:none] ${up ? 'cursor-grabbing' : 'cursor-pointer'}`}
        style={{left: pos.left, top: pos.top, width: SIZE, height: SIZE}}
        data-poke
        data-up={up || undefined}
        data-asleep={asleep || undefined}
      >
        <Buddy mood={mood} size={SIZE} play={asleep ? -1 : shown?.n} wear={wear} />
      </button>
      <span id={help} className="sr-only">
        Удаан дараад зөөнө. Гарын сумаар ч зөөж болно.
      </span>
      {text && (
        <p
          key={shown!.n}
          aria-hidden="true"
          className="pointer-events-none fixed z-[35] w-max max-w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm font-medium text-neutral-100 shadow-lg animate-[q-in_.2s_var(--ease-out)]"
          style={{
            ...(right ? {right: Math.max(12, window.innerWidth - pos.left - SIZE)} : {left: Math.max(12, pos.left)}),
            ...(above ? {bottom: window.innerHeight - pos.top + 6} : {top: pos.top + SIZE + 6}),
          }}
          data-bubble
        >
          {text}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {heard}
      </p>
    </div>
  );
}

/** What TopicView tells Бодоо: an answer put in on problem `pid` (right by the key or not, null: no key), practice or
 * the one that counts; `end`: it was the last problem (all right, any waiting for the teacher); `round`: a time
 * after the first (no-key answers aren't checked then). */
export interface TopicTalk {
  tried(pid: string, ok: boolean | null, practice: boolean, end: {all: boolean; wait: boolean} | null, round: boolean): void;
}

/**
 * Бодоо on a topic's page for a student: its brain (their group from their lessons, what it remembers of them, the
 * lines that went well), its hello (`left` of `total` problems not answered this time), and what it says to each
 * answer TopicView passes through `api`.
 */
export function TopicBuddy({uid, left, total, api}: {uid: string; left: number; total: number; api: RefObject<TopicTalk | null>}) {
  const mine = useMyLessons(uid);
  const mem = useBuddyMine(uid);
  const nickname = useSession().profile?.nickname;
  const [brain, setBrain] = useState<Brain | null>(null);
  const [said, setSaid] = useState<Talk | null>(null);
  const tries = useRef<Record<string, number>>({});
  const streak = useRef(0);
  const start = useRef({left, total});
  start.current = {left, total};

  useEffect(() => {
    if (brain || !mine || !mem) return;
    const group = groupOf(mine);
    const b = new Brain({group, name: nameOf(nickname), stats: peekStats(group), write: (kind, id, add) => bump(group, kind, id, add), mem, remember: rememberer(uid), topic: true});
    let met = true;
    try {
      met = !!localStorage.getItem(MET);
    } catch {
      // no storage: it doesn't say how to move it
    }
    const hi = b.topicStart({...start.current, first: !met});
    if (hi.kind === 'topicIntro')
      try {
        localStorage.setItem(MET, '1');
      } catch {
        // said again next time
      }
    b.step();
    setBrain(b);
    setSaid(hi);
    void loadStats(group).then((st) => (b.stats = st));
  }, [brain, mine, mem, nickname, uid]);

  useEffect(() => {
    if (!brain) return;
    api.current = {
      tried(pid, ok, practice, end, round) {
        if (practice) {
          if (ok === null) return;
          const n = (tries.current[pid] = (tries.current[pid] ?? 0) + 1);
          setSaid(brain.answer(ok, n, streak.current, false));
          return;
        }
        tries.current[pid] = 0;
        let t: Talk | null = null;
        if (ok === null) t = round ? null : brain.sent();
        else {
          t = brain.answer(ok, 0, streak.current, false);
          streak.current = ok ? streak.current + 1 : 0;
        }
        if (end) t = brain.topicEnd(end.all, end.wait);
        brain.step();
        if (t) setSaid(t);
      },
    };
    return () => {
      api.current = null;
    };
  }, [brain, api]);

  if (!brain) return null;
  return <FloatBuddy brain={brain} said={said} onSay={setSaid} wear={mem?.wear ?? null} />;
}
