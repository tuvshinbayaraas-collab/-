import {Volume2, VolumeX, X} from 'lucide-react';
import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {GIFTS, isBig, LEVELS, PART, STONES} from '../lib/ayan';
import {shownName, type Profile} from '../lib/session';
import {setSoundOn, sfx, soundOn, unlock} from '../lib/sfx';
import Avatar from './Avatar';
import {placesOf, Treasure} from './FrameOrnament';
import {GiftBox, LookCard} from './Gift';
import {celebrate} from './Perfect';
import WearButton from './WearButton';
import './winter.css';

// The light behind what came out, of the part of the road it is from; then of each of the crown's treasures.
const LIGHT = ['#fde68a', '#67e8f9', '#fdba74', '#5eead4', '#fda4af', '#93c5fd', '#f1f5f9', '#fde047'];
const SKY = ['#1b3a63', '#0e4a68', '#5a3a86', '#27346f'];
/** The crown's picture, and the treasure as it comes out, in px. */
const [CROWN, STONE] = [176, 104];
/**
 * A treasure put into the crown on the student's own picture: it comes out big, then goes to its place (winter.css
 * .go-gem), where the crown has it from then on. `set`: it is there.
 */
function Setting({n, set, me}: {n: number; set: boolean; me?: Profile | null}) {
  return (
    <span className="go-crown" style={{width: CROWN, height: CROWN}} aria-hidden>
      <Avatar name={me ? shownName(me) : 'Сурагч'} photo={me?.photo} frame={set ? `frost${n}` : n > 1 ? `frost${n - 1}` : 'frost'} size={CROWN} />
      {placesOf(n).map(([x, y, w], i, all) => {
        // (The two pearls come out side by side, each a little smaller.)
        const big = all.length > 1 ? 0.7 : 1;
        const to = {'--x': `${x * CROWN}px`, '--y': `${y * CROWN}px`, '--s': (w * CROWN) / STONE, '--big': big, '--from': `${(i - (all.length - 1) / 2) * STONE * big}px`} as CSSProperties;
        return set ? (
          <i key={i} className="go-ping" style={to} />
        ) : (
          <span key={i} className="go-gem" style={to}>
            <Treasure n={n} size={STONE} />
          </span>
        );
      })}
    </span>
  );
}

/** Snow and sparks thrown out as the lid goes: each to its own place (the same every time). */
const BITS = Array.from({length: 26}, (_, i) => {
  const [a, r] = [(i / 26) * Math.PI * 2 + (i % 3) * 0.16, 118 + ((i * 53) % 92)];
  return {x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r * 0.9 - 34), s: 5 + ((i * 7) % 8), d: (i * 37) % 130, c: i % 3};
});

/**
 * A gift opened (lib/ayan): the box drops in, shakes, the lid flies off, and what was in it comes out on the student's own
 * card. A tap on the way goes straight to the end; with less motion asked for, it only appears. Several waiting: one after
 * the other. `onOpen` notes it (nothing for the teacher's try-out).
 */
export default function GiftOpen({levels, me, live, onOpen, onClose}: {levels: number[]; me?: Profile | null; live: boolean; onOpen?: (level: number) => void; onClose: () => void}) {
  // (What was waiting as it began: a gift opened leaves the list outside.)
  const [queue] = useState(levels);
  const [k, setK] = useState(0);
  const [phase, setPhase] = useState<'box' | 'out' | 'set' | 'done'>(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'box'));
  const level = queue[k];
  const step = GIFTS[level];
  const big = isBig(level);
  /** Which of the crown's treasures it is (1: the first; not one: 0 or less). */
  const stone = level - LEVELS + 1;
  const light = LIGHT[stone > 0 ? stone + 2 : Math.floor(level / PART)];
  const next = queue[k + 1];
  const box = useRef<HTMLDivElement>(null);
  const noted = useRef(onOpen);
  noted.current = onOpen;

  useEffect(() => noted.current?.(level), [level]);
  // Its sound, as what was in it comes out (the games' switch turns it off too).
  const [sound, setSound] = useState(soundOn);
  useEffect(unlock, []);
  useEffect(() => {
    if (phase !== 'box') sfx.gift(big);
    // (Once for each gift.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'box', level]);
  useEffect(() => {
    if (phase !== 'box') return;
    const t = setTimeout(() => {
      setPhase('out');
      try {
        if (soundOn()) navigator.vibrate?.(big ? [20, 40, 40] : 25);
      } catch {
        // (Not allowed here.)
      }
      if (big) celebrate([light, '#ffffff', '#fbbf24', '#a5b4fc']);
    }, big ? 1500 : 1050);
    return () => clearTimeout(t);
  }, [phase, big, light, k]);
  // (A treasure of the crown first goes to its place.)
  useEffect(() => {
    if (phase !== 'out' && phase !== 'set') return;
    const flies = phase === 'out' && stone > 0;
    const t = setTimeout(
      () => {
        if (flies) sfx.flag(2);
        setPhase(flies ? 'set' : 'done');
      },
      flies ? 1150 : 900,
    );
    return () => clearTimeout(t);
  }, [phase, stone]);

  // The page behind stays where it is, and the keys stay in here.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const leave = useRef(onClose);
  leave.current = onClose;
  useEffect(() => {
    const el = box.current!;
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    el.focus({preventScroll: true});
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return leave.current();
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
      const at = all.indexOf(document.activeElement as HTMLElement);
      if (!all.length || (e.shiftKey ? at > 0 : at >= 0 && at < all.length - 1)) return;
      e.preventDefault();
      all[e.shiftKey ? all.length - 1 : 0].focus();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.documentElement.style.overflow = was;
      if (opener?.isConnected) opener.focus({preventScroll: true});
    };
  }, [opener]);
  const skip = useCallback(() => setPhase((p) => (p === 'done' ? p : 'done')), []);
  const go = () => {
    setK(k + 1);
    setPhase(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'box');
    box.current?.focus({preventScroll: true});
  };
  const out = phase !== 'box';
  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={stone > 0 ? 'Титмийн эрдэнэ' : `Level ${level + 1}-ийн бэлэг`}
      tabIndex={-1}
      onClick={skip}
      className="go pe-night"
      style={{'--light': light, '--sky': SKY[Math.min(3, Math.floor(level / PART))]} as CSSProperties}
      data-gift-open={level + 1}
      data-phase={phase}
      data-big={big || undefined}
    >
      <div className="absolute inset-x-3 top-3 z-10 flex justify-between" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => (setSoundOn(!sound), setSound(!sound))} aria-pressed={sound} aria-label="Дуу, чичиргээ" title={sound ? 'Дуу, чичиргээг унтраах' : 'Дуу, чичиргээг асаах'} className="go-corner">
          {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        <button type="button" onClick={onClose} aria-label="Хаах" className="go-corner">
          <X size={22} />
        </button>
      </div>
      <div key={level} className="go-in">
        <p className="go-level">{stone > 0 ? `Титэм ${stone}/${STONES.length}` : `Level ${level + 1}`}</p>
        <div className="go-stage">
          <i className="go-rays" aria-hidden />
          <i className="go-glow" aria-hidden />
          {(phase === 'box' || phase === 'out') && (
            <span className="go-box" aria-hidden>
              <GiftBox level={level} size={big ? 230 : 196} />
            </span>
          )}
          {phase === 'out' && (
            <span className="go-bits" aria-hidden>
              {BITS.map((b, i) => (
                <i key={i} style={{'--x': `${b.x}px`, '--y': `${b.y}px`, width: b.s, height: b.s, animationDelay: `${b.d}ms`, background: b.c === 0 ? '#ffffff' : b.c === 1 ? light : '#c7dcff'} as CSSProperties} />
              ))}
            </span>
          )}
          {out && (
            <div className={stone > 0 ? 'go-card go-bare' : 'go-card'}>{stone > 0 ? <Setting n={stone} set={phase !== 'out'} me={me} /> : <LookCard gives={step.gives} me={me} count={12} />}</div>
          )}
        </div>
        <div className="go-words" aria-live="polite">
          {out && (
            <>
              <h2 className="flex items-center justify-center gap-2.5 text-[min(1.5rem,11vw)] font-extrabold leading-tight [overflow-wrap:anywhere]">
                {stone > 0 && <Treasure n={stone} size={40} />}
                {step.name}
              </h2>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
                {/* (A crown that is worn gets its new treasure at once.) */}
                {me && onOpen && <WearButton key={level} gives={step.gives} me={me} live={live} auto={stone > 0 && /^frost/.test(me.frame ?? '')} />}
                {next !== undefined ? (
                  <button type="button" onClick={go} className="btn go-quiet press">
                    Дараагийн бэлэг ({queue.length - k - 1})
                  </button>
                ) : (
                  <button type="button" onClick={onClose} className="btn go-quiet press">
                    Болсон
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
