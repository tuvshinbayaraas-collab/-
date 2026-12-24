import {ArrowDown, ArrowUp, ArrowUpDown, BookOpen, Check, ChevronRight, ClipboardCheck, Plus, Zap} from 'lucide-react';
import {useState} from 'react';
import {useClasses} from '../../lib/classes';
import {Link, navigate} from '../../lib/router';
import {createTopic, setTopicOrder, useAllMarks, useAllProgress, useLiveTopics} from '../../lib/topics';
import type {AdminData} from './data';
import {waitingIn} from './waiting';
import {useAllTopicKeys} from './WeakTopics';
import Loading from '../../components/Loading';

const ARROW = 'press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-800 disabled:text-neutral-700';

/** The teacher's topics: each with its lesson and problems; drafts stay hidden from students. */
export default function TopicsTab({data}: {data: AdminData}) {
  const topics = useLiveTopics();
  const classes = useClasses() ?? [];
  const progress = useAllProgress();
  const marks = useAllMarks();
  const keys = useAllTopicKeys();
  const [busy, setBusy] = useState(false);
  // Putting the topics in another order: each with its two arrows, nothing else to press.
  const [sorting, setSorting] = useState(false);
  if (!topics) return <Loading small />;

  const add = async () => {
    setBusy(true);
    try {
      navigate(`/admin/topic/${await createTopic(Math.max(Date.now(), ...topics.map((t) => t.order + 1)))}`);
    } catch (e) {
      alert(`Алдаа: ${(e as Error).message}`);
      setBusy(false);
    }
  };
  const move = (i: number, d: -1 | 1) => setTopicOrder(topics[i], topics[i + d]).catch((e) => alert(`Алдаа: ${(e as Error).message}`));
  const classNames = (ids: string[]) => ids.map((id) => classes.find((c) => c.id === id)?.name).filter(Boolean).join(', ');
  // Students' answers to problems without a key, waiting for the teacher to check them.
  const waiting = new Map(topics.map((t) => [t.id, progress && marks && keys ? waitingIn(t, data.students, progress, marks, keys[t.id] ?? {}) : 0]));
  const allWaiting = [...waiting.values()].reduce((a, n) => a + n, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="type-section w-full sm:mr-auto sm:w-auto">Сэдвүүд ({topics.length})</h2>
        <Link href="/live" className="btn btn-quiet press">
          <Zap size={16} /> Live тэмцээн
        </Link>
        <button onClick={add} disabled={busy} className="btn btn-main press">
          <Plus size={18} /> Шинэ сэдэв
        </button>
      </div>

      {allWaiting > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-violet-500/10 px-4 py-3 text-sm text-violet-100">
          <ClipboardCheck size={16} className="shrink-0" /> Сурагчдын {allWaiting} хариулт шалгахыг хүлээж байна. Сэдвийнх нь «шалгах» дээр дарна.
        </p>
      )}

      {!topics.length ? (
        <div className="rounded-2xl border border-dashed border-neutral-700 p-8 text-center">
          <BookOpen size={28} className="mx-auto text-violet-300" />
          <p className="mt-3 font-medium">Одоогоор сэдэв алга</p>
          <p className="mt-1 text-sm text-neutral-400">«Шинэ сэдэв» дарж эхний сэдвээ үүсгэнэ.</p>
        </div>
      ) : (
        <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900" data-topic-rows={sorting ? 'sorting' : ''}>
          {topics.map((t, i) => {
            const solved = data.students.filter((s) => Object.keys(progress?.[s.uid]?.[t.id] ?? {}).length > 0).length;
            const ids = Object.keys(t.classes ?? {});
            if (sorting)
              return (
                <li key={t.id} className="flex min-h-14 items-center gap-1 py-1 pl-4 pr-1">
                  <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{t.title}</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${t.title}: дээш`} className={ARROW}>
                    <ArrowUp size={20} />
                  </button>
                  <button onClick={() => move(i, 1)} disabled={i === topics.length - 1} aria-label={`${t.title}: доош`} className={ARROW}>
                    <ArrowDown size={20} />
                  </button>
                </li>
              );
            return (
              <li key={t.id} className="flex items-center gap-2 pr-2">
                <Link href={`/admin/topic/${t.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-neutral-800/50">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {t.title}
                      {!t.published && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">Ноорог</span>}
                    </span>
                    <span className="mt-0.5 block text-sm text-neutral-400">
                      {t.lesson.length ? 'Хичээлтэй' : 'Хичээлгүй'} · {t.problems.length} бодлого · {ids.length ? classNames(ids) || 'устгасан ангид (хэнд ч харагдахгүй)' : 'Бүх анги'}
                    </span>
                  </span>
                  <span className="w-16 shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums">
                      {solved}/{data.students.length}
                    </span>
                    <span className="block text-[11px] text-neutral-500">бодсон</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                </Link>
                {(waiting.get(t.id) ?? 0) > 0 && (
                  <Link href={`/admin/topic/${t.id}?check`} className="flex shrink-0 items-center gap-1 rounded-full bg-violet-500 px-2.5 py-1 text-xs font-semibold text-black hover:bg-violet-400" title="Сурагчдын хариултыг шалгах">
                    <ClipboardCheck size={13} /> {waiting.get(t.id)} шалгах
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {topics.length > 1 && (
        <button type="button" onClick={() => setSorting((s) => !s)} aria-pressed={sorting} className={`btn press ${sorting ? 'btn-main' : 'btn-quiet'}`}>
          {sorting ? (
            <>
              <Check size={18} /> Болсон
            </>
          ) : (
            <>
              <ArrowUpDown size={16} /> Дараалал солих
            </>
          )}
        </button>
      )}
    </div>
  );
}
