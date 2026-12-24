import {Download, Loader2, Send} from 'lucide-react';
import {useEffect, useState} from 'react';
import {levelOf, type Fact} from '../lib/ayan';
import {roadPicture, yearOf} from '../lib/roadPicture';
import Sheet from './Sheet';

/** «Миний зам»: the student's place on the season's road as a picture (lib/roadPicture), to send to a friend or to keep. */
export default function RoadPicture({name, points, facts, onClose}: {name: string; points: number; facts: Fact[]; onClose: () => void}) {
  const [made, setMade] = useState<{file: File; url: string} | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let [on, url] = [true, ''];
    // (Their own picture as it stands on the road behind this.)
    roadPicture({name, when: yearOf(), points, facts: facts.slice(0, 4), pic: document.querySelector('[data-me] .wr-me-pic')}).then(
      (blob) => on && setMade({file: new File([blob], 'winter-pass.jpg', {type: 'image/jpeg'}), url: (url = URL.createObjectURL(blob))}),
      (e: Error) => on && setError(e.message),
    );
    return () => {
      on = false;
      if (url) URL.revokeObjectURL(url);
    };
    // (Made once, as it opens.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const send = !!made && !!navigator.canShare?.({files: [made.file]});
  return (
    <Sheet title="Миний зам" onClose={onClose}>
      <div className="mx-auto flex aspect-[4/5] max-h-[62dvh] max-w-full items-center justify-center overflow-hidden rounded-2xl bg-neutral-800" data-road-picture={made ? 'made' : ''}>
        {made ? <img src={made.url} alt={[`Winter Pass, level ${levelOf(points)}`, ...facts.slice(0, 4).map((f) => `${f.n} ${f.of}`)].join(', ')} className="h-full w-full object-contain" /> : error ? <p className="p-4 text-center text-sm">{error}</p> : <Loader2 className="animate-spin text-neutral-400" aria-label="Зураг бэлдэж байна" />}
      </div>
      {made && (
        <div className="mt-4 flex flex-wrap gap-2">
          {send && (
            // (Given up on the way is no error.)
            <button type="button" onClick={() => navigator.share({files: [made.file]}).catch(() => {})} className="btn btn-main press flex-1">
              <Send size={18} /> Илгээх
            </button>
          )}
          <a href={made.url} download={made.file.name} className={`btn press flex-1 ${send ? 'btn-quiet' : 'btn-main'}`}>
            <Download size={18} /> Хадгалах
          </a>
        </div>
      )}
    </Sheet>
  );
}
