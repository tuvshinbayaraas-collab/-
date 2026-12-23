import {useEffect, useRef, useState} from 'react';
import {climb, ladder} from './adapt';
import AngleFigure from './AngleFigure';
import {levelOfPuzzle, puzzleAt, type Puzzle} from './angles';
import type {Play} from './Shell';

/**
 * «Өнцөг ол»: a picture, x in it, four answers (or the keys 1–4). The right one scores the picture's level; another takes
 * 5 seconds off and shows which it was, with the rule. The level climbs and falls with the answers.
 */
export default function AngleFind({play}: {play: Play}) {
  const daily = !!play.rngAt;
  const [n, setN] = useState(0);
  const [lad, setLad] = useState(() => ladder(play.start));
  const [it, setIt] = useState<Puzzle>(() => (play.queue?.[0] as Puzzle | undefined) ?? puzzleAt(daily ? levelOfPuzzle(0) : play.start, undefined, play.rngAt?.(0)));
  const [picked, setPicked] = useState<number | null>(null);
  const busy = useRef(false);

  const choose = (c: number | undefined) => {
    if (busy.current || c === undefined) return;
    busy.current = true;
    setPicked(c);
    const good = c === it.answer;
    if (good) play.add(it.level);
    else {
      play.penalty(5);
      play.miss({q: 'x өнцөг хэдэн градус вэ?', your: `${c}°`, right: `${it.answer}°`, why: it.why, fig: <AngleFigure fig={it.fig} note={it.note} small />, item: it});
    }
    const next = climb(lad, good);
    play.reached(next.top);
    const k = n + 1;
    play.then(good, good ? 450 : 1800, () => {
      setN(k);
      setLad(next);
      setIt((x) => (play.queue?.[k] as Puzzle | undefined) ?? puzzleAt(daily ? levelOfPuzzle(k) : next.level, x, play.rngAt?.(k)));
      setPicked(null);
      busy.current = false;
    });
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const now = useRef(it);
  now.current = it;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const i = '1234'.indexOf(e.key);
      if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      chooseRef.current(now.current.choices[i]);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const wrong = picked !== null && picked !== it.answer;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-neutral-900 p-3 text-center">
        <p className="text-xs font-semibold text-neutral-400">{it.level}-р түвшин</p>
        <div key={n} className="mt-1 flex h-52 animate-[q-in_.18s_var(--ease-out)] items-center justify-center">
          <AngleFigure fig={it.fig} note={it.note} />
        </div>
        {/* (One line, whether there is something to say or not: the answers under it stay put.) */}
        <p className="mt-1 min-h-5 text-sm text-neutral-300">{it.note ?? 'x өнцөг хэдэн градус вэ?'}</p>
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Хариултууд">
        {it.choices.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => choose(c)}
            className={`press flex h-16 items-center justify-center rounded-xl text-2xl font-bold tabular-nums ${
              picked !== null && c === it.answer ? 'bg-green-500/25 ring-2 ring-green-400' : picked === c ? 'bg-red-500/25 ring-2 ring-red-400' : 'bg-neutral-800 hover:bg-neutral-700'
            }`}
            data-angle-choice
          >
            {c}°
          </button>
        ))}
      </div>
      {wrong && !play.free && (
        <p className="rounded-xl bg-neutral-800/60 px-3 py-2 text-sm text-neutral-200" role="status">
          {it.why}
        </p>
      )}
      <p className="hidden text-center text-xs text-neutral-500 sm:block">Гараар: 1, 2, 3, 4</p>
    </div>
  );
}
