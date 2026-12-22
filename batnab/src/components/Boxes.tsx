import {Delete} from 'lucide-react';
import {useState, type KeyboardEvent} from 'react';

/** What a cell can hold, as the ЭЕШ answer sheet has it: a minus sign or one digit. */
const KEYS = ['-', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const shown = (c: string | undefined) => (c === '-' ? '−' : !c || c === '_' ? '' : c);

/** A part-2 answer with nothing in it yet: «a bc» → «_ __». */
export const emptyCells = (layout: string) => layout.replace(/[a-z]/g, '_');
/** Every cell filled. */
export const cellsFull = (v: string) => !!v && !v.includes('_');
/** A part-2 answer as words: «a=2, bc=31, de=−5». */
export const cellsText = (layout: string, v: string) =>
  layout
    .split(' ')
    .map((g, i) => `${g}=${[...(v.split(' ')[i] ?? '')].map(shown).join('') || '…'}`)
    .join(', ');

/** The cells (one string, a space between the numbers) back from one character per cell. */
const join = (layout: string, flat: string) => {
  let i = 0;
  return layout
    .split(' ')
    .map((g) => flat.slice(i, (i += g.length)).padEnd(g.length, '_'))
    .join(' ');
};

/**
 * A part-2 problem's cells a, b, c… (the numbers they make side by side, «a bc de»): tap a cell, then a digit or «−»
 * below (a computer's keys work too). With `keyed` (the right answer, once answered) each number is green or red, the
 * right one under a wrong one.
 */
export default function Boxes({layout, value, onChange, keyed, num}: {layout: string; value: string; onChange?: (v: string) => void; keyed?: string | null; num: number}) {
  const groups = layout.split(' ');
  const mine = value.split(' ');
  const want = keyed?.split(' ');
  const flat = value.replace(/ /g, '');
  const count = layout.replace(/ /g, '').length;
  const [at, setAt] = useState(() => Math.max(0, flat.indexOf('_')));
  const edit = !!onChange;
  const put = (c: string) => {
    if (!onChange) return;
    const cells = [...flat.padEnd(count, '_')];
    cells[at] = c;
    onChange(join(layout, cells.join('')));
    setAt(Math.min(count - 1, at + 1));
  };
  const erase = () => {
    if (!onChange) return;
    const cells = [...flat.padEnd(count, '_')];
    // An empty cell: the one before it is the one cleared (as a phone's ⌫ does).
    const i = cells[at] !== '_' || at === 0 ? at : at - 1;
    cells[i] = '_';
    onChange(join(layout, cells.join('')));
    setAt(i);
  };
  const keys = (e: KeyboardEvent) => {
    if (!edit) return;
    if (KEYS.includes(e.key) || e.key === '−') put(e.key === '−' ? '-' : e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete') erase();
    else if (e.key === 'ArrowLeft') setAt(Math.max(0, at - 1));
    else if (e.key === 'ArrowRight') setAt(Math.min(count - 1, at + 1));
    else return;
    e.preventDefault();
  };
  let i = 0;
  return (
    <div className="space-y-3" onKeyDown={keys} data-boxes={layout}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3" role="group" aria-label={`${num}-р бодлогын нүднүүд`}>
        {groups.map((g, gi) => {
          const state = want ? (mine[gi] === want[gi] ? 'right' : 'wrong') : null;
          return (
            <div key={gi} className="flex flex-col items-center gap-1" data-box-group={state ?? undefined}>
              <div className={`flex gap-1 rounded-xl p-1 ${state === 'right' ? 'bg-green-500/15 ring-1 ring-green-500/60' : state === 'wrong' ? 'bg-red-500/15 ring-1 ring-red-500/60' : 'bg-neutral-800/70'}`}>
                {[...g].map((letter) => {
                  const idx = i++;
                  const c = flat[idx];
                  const on = edit && idx === at;
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={!edit}
                      onClick={() => setAt(idx)}
                      aria-pressed={edit ? on : undefined}
                      aria-label={`${letter} нүд: ${shown(c) || 'хоосон'}`}
                      className={`hit relative flex h-12 w-10 items-center justify-center rounded-lg border bg-neutral-950 text-xl font-bold tabular-nums disabled:cursor-default ${on ? 'border-blue-500 ring-2 ring-blue-500/50' : 'border-neutral-700'}`}
                      data-cell={letter}
                    >
                      <span className="absolute left-1 top-0.5 text-[11px] font-medium leading-none text-neutral-400">{letter}</span>
                      {shown(c)}
                    </button>
                  );
                })}
              </div>
              {state === 'wrong' && want && <span className="text-xs font-semibold text-green-300">зөв: {[...want[gi]].map(shown).join('')}</span>}
            </div>
          );
        })}
      </div>
      {edit && (
        <div className="grid max-w-xl grid-cols-6 gap-1.5 sm:grid-cols-12" role="group" aria-label="Нүдэнд бичих">
          {KEYS.map((k) => (
            <button key={k} type="button" onClick={() => put(k)} aria-label={k === '-' ? 'Хасах тэмдэг' : k} className="h-11 rounded-lg bg-neutral-800 text-lg font-semibold tabular-nums hover:bg-neutral-700 active:bg-neutral-600">
              {shown(k)}
            </button>
          ))}
          <button type="button" onClick={erase} aria-label="Арилгах" className="flex h-11 items-center justify-center rounded-lg bg-neutral-800 text-neutral-300 hover:bg-neutral-700 active:bg-neutral-600">
            <Delete size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
