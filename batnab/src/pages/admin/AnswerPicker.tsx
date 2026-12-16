import {Check} from 'lucide-react';
import {useEffect, useState} from 'react';
import {cellsText} from '../../components/Boxes';
import {boxLayout, cleanBoxes, type BankKind} from '../../lib/bank';
import {LETTER_LABELS, lettersOf, normalize, type Letter} from '../../lib/topics';
import {field} from './MathField';

/**
 * The right answer: the А–Д letters (a second tap clears it), the written answer, or (the bank's, `boxes`) a part-2
 * problem's digits; and which of these it is.
 */
export default function AnswerPicker<K extends BankKind>({
  p,
  answer,
  onAnswer,
  onKind,
  boxes,
}: {
  p: {id?: string; text?: string; kind: K; choices?: Partial<Record<Letter, string>>};
  answer: string;
  onAnswer: (a: string) => void;
  onKind: (k: K) => void;
  /** Offer part-2 cells (a, b, c…) as a third kind. */
  boxes?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {p.kind === 'choice' ? (
        <div className="flex gap-1.5" role="group" aria-label="Зөв хариулт">
          {lettersOf(p).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onAnswer(answer === l ? '' : l)}
              aria-pressed={answer === l}
              aria-label={`${LETTER_LABELS[l]} зөв хариулт`}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${answer === l ? 'bg-green-500 text-black' : 'bg-neutral-800 hover:bg-neutral-700'}`}
            >
              {answer === l ? <Check size={17} /> : LETTER_LABELS[l]}
            </button>
          ))}
        </div>
      ) : p.kind === 'boxes' ? (
        <BoxesKey answer={answer} onAnswer={onAnswer} />
      ) : (
        <input value={answer} maxLength={40} onChange={(e) => onAnswer(normalize(e.target.value))} placeholder="Зөв хариулт: 12, -3.5, 2/3" aria-label="Зөв хариулт" className={`${field} w-48 py-2 text-sm`} />
      )}
      <div className="flex rounded-full bg-neutral-800 p-0.5 text-xs" role="radiogroup" aria-label="Хариултын төрөл">
        {(
          [
            ['choice', 'А–Д сонголт'],
            ['answer', 'Хариулт бичих'],
            ...(boxes ? ([['boxes', 'a, b, c нүд']] as const) : []),
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={p.kind === k} onClick={() => onKind(k as K)} className={`rounded-full px-2.5 py-1 font-medium ${p.kind === k ? 'bg-neutral-600 text-neutral-50' : 'text-neutral-400'}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * A part-2 problem's right answer, typed as its numbers with a space between («2 31 -5»: a=2, bc=31, de=−5), and
 * saved when the box is left or Enter is pressed (spaces are part of it, so not saved at each key).
 */
function BoxesKey({answer, onAnswer}: {answer: string; onAnswer: (a: string) => void}) {
  const [text, setText] = useState(answer);
  useEffect(() => setText(answer), [answer]);
  const clean = cleanBoxes(text);
  const save = () => clean !== answer && onAnswer(clean);
  // Letters typed («a=-1, bc=24») that the cells don't come out as (a minus sign has a cell of its own): said.
  const typed = [...text.matchAll(/([a-z]+)\s*=/gi)].map((m) => m[1].toLowerCase()).join(' ');
  const layout = clean ? boxLayout(clean) : '';
  const differs = !!typed && !!layout && typed !== layout;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <input
        value={text}
        maxLength={60}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        placeholder="Жишээ: 2 31 -5"
        aria-label="Зөв хариулт: тоонуудыг зайгаар тусгаарлана"
        className={`${field} w-48 py-2 text-sm`}
        data-boxes-key
      />
      <span className="text-xs text-neutral-400" data-boxes-preview>
        {clean ? cellsText(boxLayout(clean), clean) : 'Тоо бүрийн хооронд зай авна: 2 31 -5 → a=2, bc=31, de=−5'}
        {clean && clean !== answer && <span className="text-amber-300"> · Enter дарж хадгална</span>}
      </span>
      {differs && (
        <span className="max-w-xs text-xs text-amber-300" data-boxes-differs>
          Нүд бүрт нэг цифр эсвэл хасах тэмдэг багтана, тиймээс нүднүүд {layout} болж байна. Номынх өөр бол хариултаа засна уу.
        </span>
      )}
    </div>
  );
}
