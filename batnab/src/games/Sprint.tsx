import {Delete} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import Fit from '../components/Fit';
import {climb, ladder} from './adapt';
import type {Play} from './Shell';
import {levelAfter, nextSum, type Sum} from './sprint';

/**
 * «Хурдан тооцоо»: a sum, typed on the keypad (or the keyboard). The right answer goes on its own as soon as it is typed;
 * another one is sent with OK. Right: its level in points; wrong: 3 seconds off and the right answer shown a moment.
 * The level climbs and falls with the answers (games/adapt); in the day's challenge it goes by count, the same for all.
 */
export default function Sprint({play}: {play: Play}) {
  const daily = !!play.rngAt;
  const [i, setI] = useState(0);
  const [lad, setLad] = useState(() => ladder(play.start));
  const [sum, setSum] = useState<Sum>(() => (play.queue?.[0] as Sum | undefined) ?? nextSum(daily ? levelAfter(0) : play.start, undefined, play.rngAt?.(0)));
  const [typed, setTyped] = useState('');
  const [shown, setShown] = useState<{answer: number; good: boolean} | null>(null);
  const busy = useRef(false);
  // OK pressed with nothing written: it says so.
  const [ask, setAsk] = useState(false);

  const send = (value: string) => {
    if (busy.current) return;
    if (value === '' || value === '-') return setAsk(true);
    const good = Number(value) === sum.answer;
    busy.current = true;
    setShown({answer: sum.answer, good});
    if (good) play.add(sum.level);
    else {
      play.penalty(3);
      play.miss({q: sum.text, your: value.replace('-', '−'), right: String(sum.answer).replace('-', '−'), why: sum.why, item: sum});
    }
    const next = climb(lad, good);
    play.reached(next.top);
    const n = i + 1;
    play.then(good, good ? 250 : 900, () => {
      setI(n);
      setLad(next);
      setSum((s) => (play.queue?.[n] as Sum | undefined) ?? nextSum(daily ? levelAfter(n) : next.level, s.text, play.rngAt?.(n)));
      setTyped('');
      setShown(null);
      busy.current = false;
    });
  };
  // The right answer needs no OK.
  useEffect(() => {
    if (typed !== '' && typed !== '-' && Number(typed) === sum.answer) send(typed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);
  const key = (k: string) => {
    if (busy.current) return;
    setAsk(false);
    if (k === '⌫') return setTyped((t) => t.slice(0, -1));
    if (k === '−') return setTyped((t) => (t.startsWith('-') ? t.slice(1) : `-${t}`));
    setTyped((t) => (t.replace('-', '').length >= 6 ? t : t + k));
  };
  // The keyboard too, on a computer.
  const sendRef = useRef(send);
  sendRef.current = send;
  const typedRef = useRef(typed);
  typedRef.current = typed;
  const keyRef = useRef(key);
  keyRef.current = key;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // (A slip being read in practice: Enter is its own button's.)
      if (busy.current) return;
      if (/^\d$/.test(e.key)) keyRef.current(e.key);
      else if (e.key === '-' || e.key === '−') keyRef.current('−');
      else if (e.key === 'Backspace') keyRef.current('⌫');
      else if (e.key === 'Enter') sendRef.current(typedRef.current);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl p-5 text-center transition-colors ${shown ? (shown.good ? 'bg-green-500/15' : 'bg-red-500/15') : 'bg-neutral-900'}`}
        aria-live="polite"
      >
        <p className="text-xs font-semibold text-neutral-400">{sum.level}-р түвшин</p>
        {/* A fixed box: a long sum gets smaller, the keypad stays where it is. */}
        <div key={i} className="mt-1 animate-[q-in_.18s_var(--ease-out)]">
          <Fit nowrap className="h-10 text-3xl font-bold sm:h-12 sm:text-4xl" data-sum>
            {sum.text}
          </Fit>
        </div>
        <Fit nowrap className={`mt-3 h-12 text-4xl font-extrabold tabular-nums ${shown && !shown.good ? 'text-red-300' : ''}`} data-typed>
          {shown && !shown.good ? (
            <>
              <span className="line-through opacity-60">{typed.replace('-', '−')}</span> <span className="text-green-300">{String(shown.answer).replace('-', '−')}</span>
            </>
          ) : (
            typed.replace('-', '−') || <span className={ask ? 'text-xl text-amber-300' : 'text-neutral-600'}>{ask ? 'Хариугаа бичнэ үү' : '?'}</span>
          )}
        </Fit>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Тоо бичих">
        {['7', '8', '9', '4', '5', '6', '1', '2', '3', '−', '0', '⌫'].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => key(k)}
            aria-label={k === '⌫' ? 'Арилгах' : k === '−' ? 'Хасах тэмдэг' : k}
            className="press flex h-14 items-center justify-center rounded-xl bg-neutral-800 text-2xl font-semibold hover:bg-neutral-700"
          >
            {k === '⌫' ? <Delete size={22} /> : k}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => send(typed)}
        className={`press h-14 w-full rounded-xl text-lg font-bold ${typed === '' || typed === '-' ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700' : 'bg-blue-500 text-black hover:bg-blue-400'}`}
      >
        OK
      </button>
    </div>
  );
}
