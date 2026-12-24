import {Lightbulb, ListOrdered, RotateCcw} from 'lucide-react';
import type {ReactNode} from 'react';
import MathText from './MathText';

function HintText({hint}: {hint: string}) {
  return (
    <p className="flex gap-2 text-sm text-amber-100">
      <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-300" />
      <MathText text={hint} className="min-w-0 [overflow-wrap:anywhere]" />
    </p>
  );
}

/** The hint offered before answering (the notebook): whether it was opened, whether the answer can still be counted. */
export type EarlyHint = {opened: boolean; counts: boolean; onOpen: () => void};

/** Beside «Шалгах»: the «Сануулга» button, then the hint in its own line. */
export function HintBefore({hint, open, counts, onOpen}: {hint: string; open: boolean; counts: boolean; onOpen: () => void}) {
  if (!open)
    return (
      <button type="button" onClick={onOpen} className="btn btn-sm btn-quiet press">
        <Lightbulb size={15} className="text-amber-300" /> Сануулга
      </button>
    );
  return (
    <div className="order-last w-full space-y-1">
      <HintText hint={hint} />
      {counts && <p className="text-xs text-neutral-500">Сануулгатай зөв бодвол шат ахихгүй.</p>}
    </div>
  );
}

/** Help after a wrong answer, a step at a time: a hint, then the steps, and a try again. */
export default function HelpLadder({hint, steps, help, setHelp, onRetry, last}: {hint?: string; steps?: string[]; help: number; setHelp: (n: number) => void; onRetry: () => void; last?: ReactNode}) {
  return (
    <div className="space-y-2 rounded-xl bg-neutral-800/50 p-3" aria-label="Тусламж">
      {help >= 1 && hint && <HintText hint={hint} />}
      {help >= 2 && steps && (
        <ol className="list-decimal space-y-1 pl-9 text-sm text-neutral-200 marker:text-neutral-500">
          {steps.map((s, i) => (
            <li key={i}>
              <MathText text={s} />
            </li>
          ))}
        </ol>
      )}
      {help >= 2 && last}
      <div className="flex flex-wrap gap-2">
        {help === 0 && hint && (
          <button type="button" onClick={() => setHelp(1)} className="btn btn-sm btn-quiet press">
            <Lightbulb size={15} className="text-amber-300" /> Сануулга
          </button>
        )}
        {help < 2 && (steps?.length || last) && (help >= 1 || !hint) && (
          <button type="button" onClick={() => setHelp(2)} className="btn btn-sm btn-quiet press">
            <ListOrdered size={15} /> Бодолтын алхам
          </button>
        )}
        <button type="button" onClick={onRetry} className="btn btn-sm btn-quiet press">
          <RotateCcw size={15} /> Дахин оролдох
        </button>
      </div>
      {help === 0 && <p className="text-xs text-neutral-500">Сануулгыг хараад дахин оролдоорой. Дүнд орохгүй.</p>}
    </div>
  );
}
