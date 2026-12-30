import {Plus, Volume2, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {FROM_BOOKS, useKeepWord, type TappedWord} from '../lib/bookWords';
import {canSpeak, speak} from '../lib/speech';
import {translate, type Translation} from '../lib/translate';

/**
 * What a tapped English word means (lib/translate), over the page it is on: said aloud, its whole sentence translated, and
 * put into the student's English notes. It stands away from the word, at the other end of the page.
 */
export default function WordBar({word, uid, canKeep, onClose}: {word: TappedWord; uid: string; canKeep: boolean; onClose: () => void}) {
  const [got, setGot] = useState<{of: TappedWord; t: Translation | null} | null>(null);
  const [whole, setWhole] = useState<{of: TappedWord; t?: Translation | null} | null>(null);
  const {ready, keep, how} = useKeepWord(uid, canKeep);
  useEffect(() => {
    let live = true;
    void translate(word.text, 'en').then((t) => live && setGot({of: word, t}));
    return () => {
      live = false;
    };
  }, [word]);
  const t = got?.of === word ? got.t : undefined;
  const all = whole?.of === word ? whole : null;
  const askAll = () => {
    setWhole({of: word});
    void translate(word.sentence!, 'en').then((x) => setWhole((w) => (w?.of === word ? {of: word, t: x} : w)));
  };
  const kept = how(word.text);
  return (
    <div className={`pointer-events-none absolute inset-x-0 z-10 flex max-h-[70%] p-2 ${word.low ? 'top-0' : 'bottom-0'}`}>
      <section aria-label="Үгийн утга" className="pointer-events-auto mx-auto w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-neutral-700 bg-neutral-800 p-3" data-word-bar={word.low ? 'top' : 'bottom'}>
        {/* (With letters made big the buttons go under the word.) */}
        <div className="flex flex-wrap items-start gap-x-1">
          <div role="status" className="min-w-0 flex-[1_1_min-content]">
            <p lang="en" className="text-sm text-neutral-300" data-word-of>
              {word.text}
            </p>
            {t === undefined ? (
              <p className="text-sm leading-7 text-neutral-300">Орчуулж байна…</p>
            ) : t ? (
              <>
                <p className="text-lg font-semibold leading-snug" data-word-meaning>
                  {t.text}
                </p>
                {t.alts.length > 0 && <p className="text-sm text-neutral-300">{t.alts.slice(0, 4).join(', ')}</p>}
              </>
            ) : (
              <p className="text-sm text-neutral-200" data-word-failed>
                Орчуулж чадсангүй. Интернэтээ шалгаад үг дээрээ дахин дараарай.
              </p>
            )}
          </div>
          <div className="ml-auto flex">
            {canSpeak() && (
              <button type="button" onClick={() => speak(word.text)} aria-label="Сонсох" className={icon} data-word-speak>
                <Volume2 size={20} />
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Хаах" className={icon} data-word-close>
              <X size={20} />
            </button>
          </div>
        </div>
        <div role="status">
          {all && (
            <p className="mt-2 border-t border-neutral-700 pt-2 text-sm text-neutral-200" data-word-sentence>
              {all.t === undefined ? 'Өгүүлбэрийг орчуулж байна…' : (all.t?.text ?? 'Өгүүлбэрийг орчуулж чадсангүй.')}
            </p>
          )}
        </div>
        {t && ((word.sentence && !all) || (ready && kept !== 'done')) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {word.sentence && !all && (
              <button type="button" onClick={askAll} className="btn btn-sm btn-quiet press" data-word-all>
                Бүтэн өгүүлбэр
              </button>
            )}
            {ready && kept !== 'done' && (
              <button type="button" onClick={() => void keep(word.text, t.text, word.around)} disabled={kept === 'saving'} className="btn btn-sm btn-quiet press" data-word-keep>
                <Plus size={15} aria-hidden /> Англи үгэнд нэмэх
              </button>
            )}
          </div>
        )}
        {(kept === 'done' || kept === 'failed') && (
          <p className={`mt-2 text-sm ${kept === 'done' ? 'text-green-300' : 'text-red-300'}`} role="status" data-word-kept={kept}>
            {kept === 'done' ? `«Англи хэл»-ний «${FROM_BOOKS}» тэмдэглэлд орлоо.` : 'Нэмж чадсангүй. Интернэтээ шалгаарай.'}
          </p>
        )}
      </section>
    </div>
  );
}
const icon = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-700 hover:text-neutral-100';

/** That a word can be tapped, said once at the bottom of an English book's page. */
export function WordTip({onClose}: {onClose: () => void}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-2">
      <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-1 rounded-2xl border border-neutral-700 bg-neutral-800 py-1 pl-4 pr-1" data-word-tip>
        <p className="min-w-0 flex-1 text-sm text-neutral-200">Мэдэхгүй үгэн дээрээ дарвал монгол утга нь гарна.</p>
        <button type="button" onClick={onClose} aria-label="Хаах" className={icon} data-word-tip-close>
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
