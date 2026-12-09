import {BookPlus, Check, Sparkles} from 'lucide-react';
import {useEffect, useState} from 'react';
import {giveWords} from '../lib/english';
import {askReview, untilAsk, useReview, type Review} from '../lib/englishReview';
import {serverNow} from '../lib/time';

const DAY = 86_400_000;
const month = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const date = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * «Ахиц» tab: once a month Claude (the agent) looks over every word one studies (lib/englishReview): the level, what
 * to do, words written wrong, tips for the hard ones, and 20 words to learn next, added to one's notes with a tap.
 */
export default function WordReview({uid}: {uid: string}) {
  const review = useReview(uid);
  const [now, setNow] = useState(serverNow);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (review === null) return null;
  // Never before the last ask (the clock here is read once a minute).
  const wait = untilAsk(review, Math.max(now, review?.at ?? 0));
  const reading = review?.status === 'sent' && wait > 0;
  const ask = async () => {
    setBusy(true);
    setErr('');
    try {
      await askReview(uid);
    } catch {
      setErr('Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 rounded-2xl bg-neutral-900 p-4" aria-label="Claude-ийн үнэлгээ" data-review>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
          <Sparkles size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Claude-ийн үнэлгээ</h2>
          <p className="text-sm text-neutral-400">Сард нэг удаа Claude бүх үгийг чинь уншаад түвшин, алдаатай үг, дараа сурах үгсийг хэлнэ.</p>
        </div>
      </div>
      {reading ? (
        <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-sky-100" role="status" data-review-status="sent">
          Claude уншиж байна. Ихэвчлэн нэг өдрийн дотор хариу ирнэ.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={ask}
            disabled={busy || wait > 0}
            className="flex items-center gap-2 rounded-full bg-violet-500 px-4 py-2 text-sm font-semibold text-black hover:bg-violet-400 disabled:opacity-40"
            data-review-ask
          >
            <Sparkles size={16} /> Үгсийн сангаа шалгуулах
          </button>
          {wait > 0 && <span className="text-xs text-neutral-400">{Math.ceil(wait / DAY)} хоногийн дараа дахин</span>}
          {review?.status === 'failed' && (
            <span className="text-xs text-amber-300" data-review-status="failed">
              Өмнөх удаа Claude уншиж чадсангүй. Дахин шалгуулна уу.
            </span>
          )}
        </div>
      )}
      {err && <p className="text-sm text-red-400">{err}</p>}
      {review?.status === 'done' && <Result uid={uid} review={review} />}
    </section>
  );
}

function Result({uid, review}: {uid: string; review: Review}) {
  const [added, setAdded] = useState<'' | 'busy' | 'done' | 'there' | 'error'>('');
  const add = async () => {
    setAdded('busy');
    try {
      const n = await giveWords(uid, [{title: `Claude-ийн санал · ${month(review.doneAt || review.at)}`, words: review.next}]);
      setAdded(n ? 'done' : 'there');
    } catch {
      setAdded('error');
    }
  };
  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3" data-review-result>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 font-semibold text-violet-200" data-review-level>
          {review.level}
        </span>
        <span className="text-neutral-400">{date(review.doneAt || review.at)}</span>
      </p>
      <p className="whitespace-pre-wrap text-sm text-neutral-200">{review.summary}</p>
      {review.fixes.length > 0 && (
        <div className="space-y-1.5" data-review-fixes>
          <h3 className="text-sm font-semibold">Засах үгс</h3>
          <ul className="space-y-1.5">
            {review.fixes.map((f, i) => (
              <li key={i} className="rounded-xl bg-neutral-950 px-3 py-2 text-sm">
                <span lang="en" className="font-semibold">
                  {f.en}
                </span>{' '}
                · {f.mn}
                <span className="block text-xs text-amber-200">{f.fix}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.hard.length > 0 && (
        <div className="space-y-1.5" data-review-hard>
          <h3 className="text-sm font-semibold">Хэцүү үгс</h3>
          <ul className="space-y-1.5">
            {review.hard.map((h, i) => (
              <li key={i} className="rounded-xl bg-neutral-950 px-3 py-2 text-sm">
                <span lang="en" className="font-semibold">
                  {h.en}
                </span>
                <span className="block text-xs text-neutral-300">{h.tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.next.length > 0 && (
        <div className="space-y-2" data-review-next>
          <h3 className="text-sm font-semibold">Дараа сурах үгс</h3>
          <ul className="flex flex-wrap gap-1.5">
            {review.next.map((w, i) => (
              <li key={i} className="rounded-full border border-neutral-700 px-2.5 py-1 text-sm">
                <span lang="en">{w.en}</span> <span className="text-neutral-400">· {w.mn}</span>
              </li>
            ))}
          </ul>
          {added === 'done' || added === 'there' ? (
            <p className="flex items-center gap-1.5 text-sm text-emerald-300" data-review-added>
              <Check size={16} /> {added === 'done' ? 'Тэмдэглэлд нэмлээ' : 'Аль хэдийн нэмсэн'}
            </p>
          ) : (
            <button
              type="button"
              onClick={add}
              disabled={added === 'busy'}
              className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
              data-review-add
            >
              <BookPlus size={16} /> Тэмдэглэлд нэмэх ({review.next.length})
            </button>
          )}
          {added === 'error' && <p className="text-sm text-red-400">Нэмж чадсангүй. Дахин оролдоно уу.</p>}
        </div>
      )}
    </div>
  );
}
