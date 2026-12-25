import {Check, ChevronLeft, ChevronRight} from 'lucide-react';
import {memo, Suspense, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref} from 'react';
import {isBig, isSurprise, levelOf, PART, season, towardNext, type Feast, type IceStage} from '../lib/ayan';
import {extra} from '../lib/extra';
import {usePics} from '../lib/leaderboard';
import {useNear} from '../lib/near';
import {shownName, type Profile} from '../lib/session';
import {FAR, FRONT, front, ground, lantern, MID, mid, NODES, placeOf, roadTo} from '../lib/winterScene';
import {aurora, far, H, moon, stars, W} from '../lib/winterSky';
import Avatar from './Avatar';
import {GiftBox, RewardMini, Secret} from './Gift';
import {ProfileEffect} from './ProfileCard';
import './winter.css';

const IceFeast = extra(() => import('./IceFeast'));
const Beams = extra(() => import('./IceFeast').then((m) => ({default: m.Beams})));

// The browser moves the layers by itself (winter.css), or this does.
const AUTO = typeof CSS !== 'undefined' && !!CSS.supports?.('timeline-scope', '--a') && CSS.supports('animation-timeline', '--a');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LENGTHS = [FAR, MID, FRONT];
const ramp = (p: number, a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));

/** A layer's drawing, made once. (`still`: with less motion asked for, stretched to the road's length and moving with it.) */
const Drawing = memo(function Drawing({of, len, still}: {of: () => string; len: number; still?: boolean}) {
  const html = useMemo(of, [of]);
  return <svg viewBox={`0 0 ${len} ${H}`} width={still ? W : len} height={H} preserveAspectRatio="none" aria-hidden dangerouslySetInnerHTML={{__html: html}} />;
});
const Sky = memo(function Sky() {
  const html = useMemo(stars, []);
  return <svg viewBox="0 0 1200 260" className="h-[260px] w-full min-w-[700px]" preserveAspectRatio="xMidYMin slice" aria-hidden dangerouslySetInnerHTML={{__html: html}} />;
});
const Moon = memo(function Moon() {
  const html = useMemo(moon, []);
  return <svg viewBox="0 0 148 148" width="148" height="148" aria-hidden dangerouslySetInnerHTML={{__html: html}} />;
});
const Aurora = memo(function Aurora() {
  const both = useMemo(() => [aurora(0), aurora(1)], []);
  return (
    <div className="wr-lights">
      {both.map((html, k) => (
        <svg key={k} viewBox="0 0 720 230" className={`wr-aurora wr-aurora-${k}`} aria-hidden dangerouslySetInnerHTML={{__html: html}} />
      ))}
    </div>
  );
});
const Lanterns = memo(function Lanterns({lit}: {lit: number}) {
  return <g dangerouslySetInnerHTML={{__html: NODES.map((_, i) => lantern(i, i < lit)).join('')}} />;
});
const WHOLE = roadTo(NODES.length);

/** One of the class on the road. */
export interface Mate {
  uid: string;
  name: string;
  /** Only where it is known already (the teacher's list); a classmate's is read where their face shows. */
  photo?: string | null;
  /** The friend the student picked (lib/ayan «Найзтайгаа»). */
  pal?: boolean;
}
/** The pictures of the classmates whose faces show (a whole class's are the heaviest thing this page could bring). */
export const useMatePics = (shown: Mate[]) => {
  const pics = usePics(shown.filter((m) => m.photo === undefined).map((m) => m.uid));
  return (m: Mate) => m.photo ?? pics[m.uid]?.photo;
};
/** Up to two faces stand on a level, and how many more there are. (`side`: moved over for the student's own picture.) */
function Mates({all, side}: {all: Mate[]; side: number}) {
  const box = useRef<HTMLSpanElement>(null);
  const two = all.slice(0, 2);
  const photo = useMatePics(useNear(box) ? two : []);
  return (
    <span ref={box} className="wr-mates" style={{'--side': `${side}px`} as CSSProperties} aria-hidden>
      {two.map((m) => (
        <span key={m.uid} className={`wr-mate ${m.pal ? 'wr-pal' : ''}`}>
          <Avatar name={m.name} photo={photo(m)} size={m.pal ? 32 : 26} />
        </span>
      ))}
      {all.length > 2 && <span className="wr-mate wr-more">+{all.length - 2}</span>}
    </span>
  );
}

/** (`shut`: before the season, its box closed.) */
export type NodeState = 'shut' | 'locked' | 'next' | 'gift' | 'open';
const SAYS: Record<NodeState, string> = {shut: 'битүү', locked: 'хүрээгүй', next: 'дараагийн бэлэг', gift: 'нээгээгүй бэлэг', open: 'нээсэн'};

const Node = memo(function Node({i, state, secret, on, tab, pop, me, mates, side, onPick}: {i: number; state: NodeState; secret: boolean; on: boolean; tab: boolean; pop: boolean; me?: Profile | null; mates?: Mate[]; side: number; onPick: (i: number) => void}) {
  const [x, y] = NODES[i];
  const big = isBig(i);
  const s = big ? 78 : 60;
  const step = season.steps[i];
  return (
    <button
      type="button"
      className="wr-node"
      style={{left: x, top: y, '--s': `${s}px`} as CSSProperties}
      data-state={state}
      data-step={i + 1}
      data-pop={pop || undefined}
      aria-current={on || undefined}
      aria-label={`Level ${i + 1}: ${state === 'shut' ? 'бэлэг' : secret ? 'гэнэтийн бэлэг' : step.name}, ${SAYS[state]}${mates ? `. Энд ${mates.length} сурагч яваа${mates[0].pal ? ', найз чинь ч энд' : ''}` : ''}`}
      tabIndex={tab ? 0 : -1}
      onClick={() => onPick(i)}
    >
      <span className="wr-disc">
        {state === 'gift' || state === 'shut' ? <GiftBox level={i} size={s * 0.86} live={state === 'gift'} /> : secret ? <Secret size={s} /> : <RewardMini gives={step.gives} me={me} size={s} />}
      </span>
      {state === 'shut' && on && (
        <span className="wr-ask" aria-hidden>
          ?
        </span>
      )}
      {state === 'open' && (
        <span className="absolute -right-[6px] -top-[6px] flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-white" style={{background: '#16a34a', color: '#ffffff'}} aria-hidden>
          <Check size={14} strokeWidth={3.5} />
        </span>
      )}
      <span className="wr-no" aria-hidden>
        {i + 1}
      </span>
      {mates && <Mates all={mates} side={side} />}
    </button>
  );
});

/** The way come so far, in gold, and the student at its end. */
function Trail({points, me}: {points: number; me?: Profile | null}) {
  const k = levelOf(points);
  const t = k >= NODES.length ? 0 : towardNext(points);
  const [x, y] = placeOf(k, t);
  // (On a level, the pole stands higher, so the picture doesn't cover what is there.)
  const near = Math.min(...NODES.map(([a, b]) => Math.hypot(a - x, b - y)));
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="pointer-events-none absolute left-0 top-0" aria-hidden>
        {points > 0 && (
          <g fill="none" strokeLinecap="round">
            <path d={roadTo(k, t)} stroke="#b86e06" strokeWidth="9" opacity=".55" />
            <path d={roadTo(k, t)} stroke="#ffc53d" strokeWidth="6" />
            <path d={roadTo(k, t)} stroke="#fff3c9" strokeWidth="1.6" />
          </g>
        )}
        {me && <ellipse cx={x} cy={y} rx="9" ry="4" fill="#0b1437" opacity=".35" />}
      </svg>
      {me && (
        <div className="wr-me" style={{transform: `translate3d(${x}px, ${y}px, 0)`, '--pole': `${near < 42 ? 46 - near / 3 : 18}px`} as CSSProperties} data-me>
          <div className="wr-me-pin">
            <span className="wr-me-pic">
              <Avatar name={shownName(me)} photo={me.photo} size={42} />
            </span>
            <i className="wr-me-pole" />
          </div>
        </div>
      )}
    </>
  );
}

export interface RoadHandle {
  /** Goes to a level's place. */
  go: (i: number) => void;
}

/**
 * The season's road (lib/winterScene) as a journey to pull along: the taiga at dusk, the lake by night under the northern
 * lights, the mountain at sunrise, a medal on it for each level with what it gives. `points`: where the student is (new
 * ones since the last visit are walked); `tour`: seen for the first time, it is shown from the top back to the start.
 * Both wait while something lies over it (`hold`: a gift being opened), and the tour gives way to a hand on it.
 */
export default function WinterRoad({
  points,
  open,
  shut,
  known,
  me,
  pick,
  onPick,
  onChapter,
  tour,
  onToured,
  hold,
  from,
  quick,
  mates,
  feast,
  ice,
  children,
  ref,
}: {
  points: number;
  /** The gifts opened, a bit each. */
  open: number;
  /** Before the season: nothing of what is in them. */
  shut?: boolean;
  /** The surprises too are shown (the teacher's). */
  known?: boolean;
  me?: Profile | null;
  pick: number;
  onPick: (i: number) => void;
  onChapter?: (c: number) => void;
  tour?: boolean;
  onToured?: () => void;
  hold?: boolean;
  /** The points at the last visit. */
  from?: number;
  /** The points are only tried (the teacher's slider): no walk to look at, straight there. */
  quick?: boolean;
  /** The class on the road, by the level they are at (0: the first). */
  mates?: Record<number, Mate[]>;
  /** The feast that is on: fireworks in the sky over New Year, beams of light over the ice feast. */
  feast?: Feast['id'];
  /** What there is of the ice feast by the road. */
  ice?: IceStage;
  children?: ReactNode;
  ref?: Ref<RoadHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [still] = useState(calm);
  // What is shown walks up to what is true.
  const [at, setAt] = useState(() => (from !== undefined && from < points && !still ? from : points));
  const level = levelOf(at);
  // (Classmates on a level the student stands by make room for them.)
  const [mine] = placeOf(level, towardNext(at));
  const side = (i: number, n: number) => {
    const [d, room] = [mine - NODES[i][0], [40, 50, 58][Math.min(3, n) - 1]];
    return !me ? 0 : Math.round(d >= 0 ? Math.min(0, d - room) : Math.max(0, d + room));
  };
  const state = (i: number): NodeState => (shut ? 'shut' : i < level ? (open & (1 << i) ? 'open' : 'gift') : i === level ? 'next' : 'locked');

  // ---- moving along ----
  const ride = useRef(0);
  const stop = useCallback(() => {
    cancelAnimationFrame(ride.current);
    ride.current = 0;
  }, []);
  // (On a narrow screen the top levels stand to the right of the title, not under it.)
  const leftOf = ([x, y]: readonly [number, number]) => {
    const w = scroller.current!.clientWidth;
    return Math.max(0, Math.min(W - w, x - w / 2 - Math.max(0, Math.min(217, w * 0.64) - w / 2) * ramp(-y, -200, -148)));
  };
  // (The first time's tour, once begun or given up for the student's own way, isn't shown again.)
  const toured = useRef(!tour);
  const told = useRef(onToured);
  told.current = onToured;
  const noTour = useCallback(() => {
    if (toured.current) return;
    toured.current = true;
    told.current?.();
  }, []);
  const rideTo = useCallback(
    (to: number, ms: number) => {
      const el = scroller.current;
      if (!el) return;
      stop();
      noTour();
      if (still) return void (el.scrollLeft = to);
      const [start, t0] = [el.scrollLeft, performance.now()];
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / ms);
        el.scrollLeft = start + (to - start) * (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
        ride.current = p < 1 ? requestAnimationFrame(step) : 0;
      };
      ride.current = requestAnimationFrame(step);
    },
    [still, stop, noTour],
  );
  useEffect(() => stop, [stop]);
  const go = useCallback((i: number) => rideTo(leftOf(NODES[i]), 520), [rideTo]);
  useImperativeHandle(ref, () => ({go}), [go]);

  // (Out of sight, nothing on it moves; the tour and the walk wait until it is seen.)
  const [away, setAway] = useState(false);
  // It opens where the student is; the first time, from the top back to the start.
  const shown = useRef(at);
  shown.current = at;
  const here = () => leftOf(placeOf(levelOf(shown.current), towardNext(shown.current)));
  useLayoutEffect(() => {
    if (still) noTour();
    scroller.current!.scrollLeft = toured.current ? here() : W;
    // (Once, as it opens.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (toured.current || hold || away) return;
    const t = setTimeout(() => !toured.current && rideTo(here(), 4200), 700);
    return () => clearTimeout(t);
  }, [hold, away, rideTo]);

  // New points: the student walks on, the road going with them. (As the teacher tries the levels: there at once, back too.)
  useEffect(() => {
    if (points === shown.current) return;
    const [a, el] = [shown.current, scroller.current!];
    if (still || (!quick && (!toured.current || points < a))) {
      setAt(points);
      if (still) el.scrollLeft = leftOf(placeOf(levelOf(points), towardNext(points)));
      return;
    }
    if (hold || away) return;
    stop();
    noTour();
    let raf = 0;
    const ms = quick ? 480 : Math.min(3200, 900 + (points - a) * 28);
    const wait = setTimeout(() => {
      const t0 = performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / ms);
        const v = a + (points - a) * (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
        setAt(p < 1 ? v : points);
        el.scrollLeft = leftOf(placeOf(levelOf(v), towardNext(v)));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, quick ? 0 : 500);
    return () => {
      clearTimeout(wait);
      cancelAnimationFrame(raf);
    };
  }, [points, quick, still, hold, away, stop, noTour]);

  // ---- the layers, and which part of the road is in sight ----
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const skies = useRef<(HTMLDivElement | null)[]>([]);
  const chapter = useRef(-1);
  const tell = useRef(onChapter);
  tell.current = onChapter;
  const moved = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const w = el.clientWidth;
    const c = Math.min(2, Math.floor(NODES.findIndex(([x]) => x > el.scrollLeft + w / 2 - 56) / PART + 0.001));
    const now = el.scrollLeft + w >= W - 4 || c < 0 ? 2 : c;
    if (now !== chapter.current) tell.current?.((chapter.current = now));
    if (AUTO && !still) return;
    const p = el.scrollLeft / Math.max(1, W - w);
    if (!still) layers.current.forEach((l, i) => l && (l.style.transform = `translate3d(${(w - LENGTHS[i]) * p}px,0,0)`));
    const [starry, night, dawn, lune] = skies.current;
    if (starry) starry.style.opacity = `${1 - 0.82 * ramp(p, 0.66, 0.86)}`;
    if (night) night.style.opacity = `${ramp(p, 0.2, 0.38) * (1 - ramp(p, 0.62, 0.8))}`;
    if (dawn) dawn.style.opacity = `${ramp(p, 0.6, 0.85)}`;
    if (lune) lune.style.opacity = `${1 - ramp(p, 0.52, 0.72)}`;
  }, [still]);
  useEffect(() => {
    const el = scroller.current!;
    let raf = 0;
    const soon = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        moved();
      });
    };
    moved();
    el.addEventListener('scroll', soon, {passive: true});
    const size = new ResizeObserver(soon);
    size.observe(el);
    const seen = new IntersectionObserver(([e]) => {
      box.current?.toggleAttribute('data-away', !e.isIntersecting);
      setAway(!e.isIntersecting);
    });
    seen.observe(box.current!);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', soon);
      size.disconnect();
      seen.disconnect();
    };
  }, [moved]);

  // ---- by hand ----
  // A finger scrolls it; a mouse pulls it along (a click on a medal stays a click).
  const drag = useRef<{x: number; left: number; far: boolean} | null>(null);
  const grab = () => {
    stop();
    noTour();
  };
  const down = (e: PointerEvent) => {
    grab();
    if (e.pointerType === 'mouse' && e.button === 0) drag.current = {x: e.clientX, left: scroller.current!.scrollLeft, far: false};
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.far && Math.abs(e.clientX - d.x) > 5) {
      d.far = true;
      scroller.current!.setPointerCapture(e.pointerId);
      scroller.current!.setAttribute('data-drag', '');
    }
    if (d.far) scroller.current!.scrollLeft = d.left - (e.clientX - d.x);
  };
  const up = () => {
    scroller.current!.removeAttribute('data-drag');
    // (Told after the click that follows it.)
    setTimeout(() => (drag.current = null));
  };
  const picked = useCallback((i: number) => !drag.current?.far && onPick(i), [onPick]);
  const list = useRef<HTMLDivElement>(null);
  const keys = (e: KeyboardEvent) => {
    const i = Number((e.target as HTMLElement).dataset.step) - 1;
    const to = {ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: NODES.length - 1}[e.key];
    if (to === undefined || to < 0 || to >= NODES.length) return;
    e.preventDefault();
    onPick(to);
    go(to);
    list.current?.querySelector<HTMLElement>(`[data-step="${to + 1}"]`)?.focus({preventScroll: true});
  };
  const page = (way: number) => rideTo(Math.max(0, Math.min(W, scroller.current!.scrollLeft + way * scroller.current!.clientWidth * 0.7)), 600);

  const layer = (i: number, name: string, of: () => string, inside?: ReactNode) =>
    still ? (
      <div key={name} className="pointer-events-none absolute left-0 top-0">
        <Drawing of={of} len={LENGTHS[i]} still />
      </div>
    ) : (
      <div key={name} ref={(el) => void (layers.current[i] = el)} className={`wr-layer wr-${name}`} style={{width: LENGTHS[i]}}>
        {inside}
        <Drawing of={of} len={LENGTHS[i]} />
      </div>
    );
  return (
    <div ref={box} className={`wr pe-night ${AUTO && !still ? 'wr-auto' : ''}`} data-road={level} data-points={at === points ? points : ''}>
      <div className="wr-sky wr-dusk" />
      <div ref={(el) => void (skies.current[1] = el)} className="wr-sky wr-night" />
      <div ref={(el) => void (skies.current[2] = el)} className="wr-sky wr-dawn" />
      <div ref={(el) => void (skies.current[0] = el)} className="wr-sky wr-stars">
        <Sky />
      </div>
      <div ref={(el) => void (skies.current[3] = el)} className="wr-moon">
        <Moon />
      </div>
      {/* (The sky a little darker behind the title.) */}
      <div className="wr-sky bg-gradient-to-b from-[#050a1f]/60 to-transparent to-35%" />
      {feast && (
        <div className="wr-party" data-feast={feast}>
          {feast === 'year' ? (
            <ProfileEffect id="fireworks" count={12} />
          ) : (
            <Suspense fallback={null}>
              <Beams />
            </Suspense>
          )}
        </div>
      )}
      {!still && layer(0, 'far', far, <Aurora />)}
      {!still && layer(1, 'mid', mid)}
      <div ref={scroller} className="wr-scroll" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={grab} data-road-scroll>
        <div className="wr-road">
          {still && layer(0, 'far', far)}
          {still && layer(1, 'mid', mid)}
          <div className="absolute left-0 top-0">
            <Drawing of={ground} len={W} />
          </div>
          <i className="wr-shade" aria-hidden />
          {ice && (
            <Suspense fallback={null}>
              <IceFeast stage={ice} />
            </Suspense>
          )}
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="pointer-events-none absolute left-0 top-0" aria-hidden>
            <g fill="none" strokeLinecap="round">
              <path d={WHOLE} stroke="#5d79c4" strokeWidth="15" opacity=".3" />
              <path d={WHOLE} stroke="#ffffff" strokeWidth="11" opacity=".8" />
              <path d={WHOLE} stroke="#7f98d6" strokeWidth="2.4" strokeDasharray=".1 9" />
            </g>
            <Lanterns lit={level} />
          </svg>
          <Trail points={at} me={me} />
          <div ref={list} role="group" aria-label="Level-үүд" onKeyDown={keys}>
            {season.steps.map((s, i) => (
              <Node key={s.key} i={i} state={state(i)} secret={!known && isSurprise(i, open)} on={pick === i} tab={i === (pick < 0 ? Math.min(level, NODES.length - 1) : pick)} pop={i < level && i >= levelOf(from ?? points)} me={me} mates={mates?.[i]} side={mates?.[i] ? side(i, mates[i].length) : 0} onPick={picked} />
            ))}
          </div>
          {still && layer(2, 'front', front)}
        </div>
      </div>
      {!still && layer(2, 'front', front)}
      <ProfileEffect id="snow" count={9} />
      <div className="pointer-events-none absolute inset-x-0 top-0">{children}</div>
      {/* (A mouse has no swipe.) */}
      <div className="hidden [@media(hover:hover)_and_(pointer:fine)]:block">
        {([[-1, 'Буцах', ChevronLeft], [1, 'Цааш', ChevronRight]] as const).map(([way, say, Icon]) => (
          <button key={say} type="button" onClick={() => page(way)} aria-label={say} className={`press absolute top-[42%] flex h-[44px] w-[44px] items-center justify-center rounded-full ${way < 0 ? 'left-3' : 'right-3'}`} style={{background: 'rgba(11,20,55,0.6)', color: '#ffffff'}}>
            <Icon size={22} />
          </button>
        ))}
      </div>
    </div>
  );
}
