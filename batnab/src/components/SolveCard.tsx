import {CheckCircle2, XCircle} from 'lucide-react';
import {useEffect, useState} from 'react';
import {boxScore, useBankImage, type BankKind} from '../lib/bank';
import {LETTER_LABELS, lettersOf, verdict, type Letter} from '../lib/topics';
import Boxes, {cellsFull, cellsText, emptyCells} from './Boxes';
import MathText from './MathText';
import {Rich} from './TopicParts';

/**
 * One problem to solve (the problem bank's, a video's): its picture or text, its choices, a box to write in, or a
 * part-2 problem's cells; once answered, right or wrong. `send` keeps the answer and gives the right one; `readKey`
 * gives it once answered. `stat`: how the others did (shown once answered).
 */
export default function SolveCard({
  p,
  num,
  uid,
  answer,
  send: keep,
  readKey,
  stat,
  from,
}: {
  p: {id: string; text: string; img?: string; kind: BankKind; choices?: Partial<Record<Letter, string>>; boxes?: string};
  num: number;
  /** The student (null: the teacher looking, who doesn't answer). */
  uid: string | null;
  answer?: {a: string};
  send: (a: string) => Promise<string | null>;
  readKey: () => Promise<string | null>;
  /** Of those who answered it: how many, how many right. */
  stat?: {n: number; ok: number} | null;
  /** Where it is from (today's problems come from many folders). */
  from?: string;
}) {
  const url = useBankImage(p.img);
  const [pick, setPick] = useState('');
  // A pick made for another kind of answer (the teacher changed it meanwhile) is let go.
  const shape = `${p.kind}|${p.boxes ?? ''}`;
  const [pickFor, setPickFor] = useState(shape);
  if (pickFor !== shape) {
    setPickFor(shape);
    setPick('');
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The right answer: undefined until known, null when the teacher hasn't given one.
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (answer && key === undefined) void readKey().then(setKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, key, p.id]);
  const letters = lettersOf(p);
  // How wide the choices need to be: short ones («5», «−3») side by side, longer ones two to a row, sentences one each.
  const longest = Math.max(0, ...letters.map((l) => (p.choices?.[l] ?? '').replace(/\$|\\[a-z]+|[{}]/gi, '').trim().length));
  const n = letters.length;
  const cols =
    longest <= 4
      ? `${['grid-cols-1', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-3'][n]} ${['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4', 'sm:grid-cols-5'][n]}`
      : longest <= 14
        ? `grid-cols-2 ${['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4', 'sm:grid-cols-5'][n]}`
        : 'grid-cols-1 sm:grid-cols-2';
  const boxes = p.kind === 'boxes';
  const ready = boxes ? cellsFull(pick) : !!pick.trim();
  // Pressed with nothing picked or written: says what's missing instead of being greyed out unexplained.
  const [need, setNeed] = useState(false);
  const send = async () => {
    if (uid && !ready) return setNeed(true);
    if (!uid || !ready) return;
    setBusy(true);
    setError('');
    try {
      setKey(await keep(p.kind === 'answer' ? pick.trim() : pick));
    } catch (e) {
      setError(`Илгээж чадсангүй: ${(e as Error).message}`);
    }
    setBusy(false);
  };
  const mine = answer?.a;
  const ok = mine !== undefined && key !== undefined ? verdict(mine, key) : undefined;
  const shownKey = key ? (p.kind === 'choice' ? (LETTER_LABELS[key as Letter] ?? key) : boxes && p.boxes ? cellsText(p.boxes, key) : key) : null;
  const part = boxes && mine !== undefined && key ? boxScore(mine, key) : null;
  return (
    <li className={`rounded-2xl bg-neutral-900 p-4 sm:p-5 ${ok === true ? 'ring-1 ring-green-500/40' : ok === false ? 'ring-1 ring-red-500/40' : ''}`} data-bank-card={p.id}>
      <p className="flex flex-wrap items-baseline gap-x-2 font-bold">
        {num}-р бодлого
        {from && <span className="min-w-0 text-xs font-normal text-neutral-400 [overflow-wrap:anywhere]">{from}</span>}
      </p>
      {p.img &&
        (url ? (
          <img src={url} alt={`${num}-р бодлогын зураг`} className="mt-3 w-full rounded-lg bg-white object-contain" />
        ) : (
          <div className="mt-3 h-32 animate-pulse rounded-lg bg-neutral-800" />
        ))}
      {p.text && <Rich text={p.text} className="mt-2" />}
      <div className="mt-4">
        {boxes ? (
          !p.boxes ? (
            <p className="rounded-xl bg-neutral-800/60 px-3 py-2 text-sm text-neutral-300">{mine !== undefined ? `Таны хариулт: ${mine}` : 'Багш энэ бодлогын нүднүүдийг оруулаагүй байна.'}</p>
          ) : mine !== undefined ? (
            <Boxes layout={p.boxes} value={mine} keyed={key} num={num} />
          ) : (
            <Boxes key={p.boxes} layout={p.boxes} value={pick || emptyCells(p.boxes)} onChange={uid ? setPick : undefined} num={num} />
          )
        ) : p.kind === 'choice' ? (
          <div className={`grid gap-2 ${cols}`} role="group" aria-label="Хариулт сонгох">
            {letters.map((l) => {
              const text = p.choices?.[l];
              const picked = (mine ?? pick) === l;
              const right = mine !== undefined && key === l;
              // Wrong only when a right answer is known; without one the pick stays plain blue.
              const wrong = mine !== undefined && !!key && picked && !right;
              const tone =
                mine !== undefined
                  ? right
                    ? 'border-green-500 bg-green-500/15'
                    : wrong
                      ? 'border-red-500 bg-red-500/15'
                      : picked
                        ? 'border-blue-500 bg-blue-500/15'
                        : 'border-neutral-800 opacity-60'
                  : picked
                    ? 'border-blue-500 bg-blue-500/15'
                    : 'border-neutral-700 hover:border-neutral-500';
              return (
                <button
                  key={l}
                  type="button"
                  disabled={mine !== undefined || !uid}
                  aria-pressed={picked}
                  onClick={() => setPick(l)}
                  className={`flex min-w-0 items-center gap-1.5 rounded-xl border px-2 py-2 text-left sm:gap-2 sm:px-3 ${tone}`}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${right ? 'bg-green-500 text-black' : wrong ? 'bg-red-500 text-black' : picked ? 'bg-blue-500 text-black' : 'bg-neutral-800'}`}>{LETTER_LABELS[l]}</span>
                  {text && <MathText text={text} className="min-w-0 [overflow-wrap:anywhere]" />}
                </button>
              );
            })}
          </div>
        ) : mine !== undefined ? (
          <p className="rounded-xl bg-neutral-800/60 px-3 py-2 text-sm">
            Таны хариулт: <span className="font-semibold">{mine}</span>
          </p>
        ) : (
          <input
            value={pick}
            onChange={(e) => setPick(e.target.value.slice(0, 300))}
            onKeyDown={(e) => e.key === 'Enter' && void send()}
            disabled={!uid}
            placeholder="Хариултаа бичнэ үү"
            aria-label={`${num}-р бодлогын хариулт`}
            className="min-h-11 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 outline-none focus:border-blue-500"
          />
        )}
      </div>
      {mine === undefined ? (
        uid ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || (boxes && !p.boxes)}
              aria-disabled={!ready || undefined}
              className={`hit rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 ${ready ? 'bg-blue-500 text-black hover:bg-blue-400' : 'bg-neutral-800 text-neutral-500'}`}
            >
              {busy ? 'Шалгаж байна…' : 'Шалгах'}
            </button>
            {need && !ready && (
              <span role="status" className="text-sm text-amber-300">
                {boxes ? 'Нүд бүрийг бөглөөрэй.' : p.kind === 'choice' ? 'Эхлээд хариултаа сонгоорой.' : 'Эхлээд хариултаа бичээрэй.'}
              </span>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-neutral-500">{boxes ? 'Сурагч нүд бүрт цифр эсвэл «−» бичээд «Шалгах» дарна.' : 'Сурагч энд хариултаа сонгоод «Шалгах» дарна.'}</p>
        )
      ) : key === undefined ? (
        <p className="mt-3" role="status">
          <span aria-hidden className="inline-block h-5 w-28 animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none" />
          <span className="sr-only">Шалгаж байна</span>
        </p>
      ) : ok === null ? (
        <p className="mt-3 text-sm text-neutral-300" role="status">
          Хариултаа илгээлээ. Багш энэ бодлогын зөв хариултыг оруулаагүй байна.
        </p>
      ) : (
        <p className={`mt-3 flex items-center gap-1.5 text-sm font-semibold ${ok ? 'text-green-300' : 'text-red-300'}`} role="status">
          {ok ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
          {ok ? 'Зөв!' : part ? `${part.right}/${part.total} хариулт зөв. Зөв нь: ${shownKey}` : `Буруу. Зөв хариулт: ${shownKey}`}
        </p>
      )}
      {mine !== undefined && key !== undefined && stat && stat.n >= 3 && (
        <p className="mt-1 text-xs text-neutral-400" data-solve-stat>
          Бодсон {stat.n} сурагчийн {Math.round((stat.ok / stat.n) * 100)}% нь зөв бодсон.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </li>
  );
}
