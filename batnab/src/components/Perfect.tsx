// A perfect score (every question right, with the whole key in): a rainbow card and confetti after a test, gold after
// an exam. The confetti plays once per result on a device; the colours stay whenever the result is opened.
import {Crown, Sparkles} from 'lucide-react';
import {useEffect, type ReactNode} from 'react';
import type {Grade} from '../lib/keys';

export type PerfectKind = 'test' | 'exam';

export const isPerfect = (g: Grade | null | undefined) => !!g && g.total === g.count && g.score === g.total;

const RAINBOW = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#c084fc', '#f472b6'];
const GOLD = ['#fde68a', '#fcd34d', '#fbbf24', '#f59e0b', '#d97706', '#fff7d6'];

const LOOK = {
  test: {
    border: 'bg-[linear-gradient(90deg,#f87171,#fb923c,#facc15,#4ade80,#38bdf8,#818cf8,#c084fc,#f472b6,#f87171)]',
    glow: 'shadow-[0_0_48px_-12px_rgba(192,132,252,0.75)]',
    text: 'bg-[linear-gradient(90deg,#f87171,#fb923c,#facc15,#4ade80,#38bdf8,#818cf8,#c084fc,#f472b6,#f87171)]',
    chip: 'bg-[linear-gradient(90deg,#f87171,#facc15,#4ade80,#38bdf8,#c084fc)] text-black',
    colors: RAINBOW,
  },
  exam: {
    border: 'bg-[linear-gradient(90deg,#b45309,#f59e0b,#fde68a,#fbbf24,#b45309)]',
    glow: 'shadow-[0_0_48px_-12px_rgba(251,191,36,0.8)]',
    text: 'perfect-gold bg-[linear-gradient(90deg,#f59e0b,#fde68a,#fbbf24,#fff7d6,#f59e0b)]',
    chip: 'bg-[linear-gradient(90deg,#f59e0b,#fde68a,#fbbf24)] text-black',
    colors: GOLD,
  },
};

/** Classes for the score digits: a moving rainbow (or gold) fill. */
export const perfectText = (kind: PerfectKind) =>
  `${LOOK[kind].text} bg-[length:200%_auto] bg-clip-text text-transparent animate-[shimmer_3s_linear_infinite] motion-reduce:animate-none`;

/**
 * The card a result is shown in. For a perfect score: a moving coloured frame and a glow, and confetti the first time
 * this result is seen on this device.
 */
export function ResultCard({perfect, id, className = '', children}: {perfect: PerfectKind | null; id: string; className?: string; children: ReactNode}) {
  useEffect(() => {
    if (perfect && firstTime(id)) celebrate(LOOK[perfect].colors);
  }, [perfect, id]);
  if (!perfect) return <div className={`animate-[rise-in_.4s_var(--ease-out)] rounded-2xl bg-neutral-900 p-5 ${className}`}>{children}</div>;
  // The frame's colours are a layer four times the card's width (the gradient twice over), slid by transform: the GPU
  // moves it and nothing is repainted.
  return (
    <div className={`relative animate-[rise-in_.4s_var(--ease-out)] overflow-hidden rounded-2xl p-[2px] ${LOOK[perfect].glow} ${className}`}>
      <div aria-hidden className={`absolute inset-y-0 left-0 w-[400%] ${LOOK[perfect].border} bg-[length:50%_100%] motion-safe:animate-[slide-half_4s_linear_infinite]`} />
      <div className="relative rounded-[14px] bg-neutral-900 p-5">{children}</div>
    </div>
  );
}

/** The line above the score. */
export function PerfectTitle({kind}: {kind: PerfectKind}) {
  return (
    <p className="flex animate-[pop-in_.5s_var(--ease-out)] items-center gap-2 text-lg font-bold motion-reduce:animate-none">
      {kind === 'exam' ? <Crown size={22} className="text-amber-300" /> : <Sparkles size={22} className="text-fuchsia-300" />}
      <span className={perfectText(kind)}>{kind === 'exam' ? 'Шалгалтад төгс оноо!' : 'Төгс оноо!'}</span>
      <span aria-hidden>{kind === 'exam' ? '🏆' : '🎉'}</span>
    </p>
  );
}

/** A small "Төгс" chip for lists of results. */
export function PerfectBadge({kind}: {kind: PerfectKind}) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${LOOK[kind].chip}`}>
      {kind === 'exam' ? <Crown size={12} /> : <Sparkles size={12} />} Төгс
    </span>
  );
}

function firstTime(id: string) {
  const key = `batnab.perfect.${id}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, '1');
  } catch {
    // storage blocked: celebrate anyway
  }
  return true;
}

let falling: Promise<unknown> = Promise.resolve();
/** When the confetti last started has come down (at once when there is none). */
export const celebrated = () => falling;

/**
 * Confetti over the whole screen for about three seconds: two bursts from the lower corners, then one from the middle.
 * canvas-confetti (github.com/catdad/canvas-confetti, ISC) draws it in a worker, off the page's own thread, so the page
 * stays smooth on a slow phone. It is fetched only when there is something to celebrate. None with reduced motion.
 */
export function celebrate(colors: string[]) {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  falling = import('canvas-confetti')
    .then(({default: confetti}) => {
      const base = {colors, disableForReducedMotion: true, zIndex: 60, ticks: 260, shapes: ['square', 'circle'] as confetti.Shape[]};
      return Promise.all([
        confetti({...base, particleCount: 70, angle: 60, spread: 60, startVelocity: 55, origin: {x: 0, y: 0.8}}),
        confetti({...base, particleCount: 70, angle: 120, spread: 60, startVelocity: 55, origin: {x: 1, y: 0.8}}),
        new Promise((r) => setTimeout(() => r(confetti({...base, particleCount: 60, spread: 100, startVelocity: 35, origin: {x: 0.5, y: 0.35}})), 250)),
      ]);
    })
    .catch(() => {
      // Offline and not cached: no confetti, the card still shines.
    });
}
