import {ArrowLeft, ChevronRight} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {isFinished, listBooks, useSharedBooks, type BookEntry, type SharedBook} from '../lib/books';
import {useCover} from '../lib/covers';
import {SINCE, spent, sumOf, timeOf, useCatchUp, useReading} from '../lib/reading';
import {Link} from '../lib/router';
import {dayKey} from '../lib/stats';
import BookCover from './BookCover';
import Loading from './Loading';
import PageHeader from './PageHeader';

/** Books being read shown at once. */
const FEW = 3;
const on = (at: number) => {
  const day = dayKey(at);
  return (day.slice(0, 4) === dayKey().slice(0, 4) ? day.slice(5) : day).replaceAll('-', '.');
};

/**
 * /books?tab=mine «Миний уншсан»: the reader's own page: how many books they have finished and how long they have read
 * (lib/reading), the ones they are in the middle of, and those finished, the last first. Nobody else sees it.
 */
export default function MyReading({uid, admin = false, offline = false}: {uid: string; admin?: boolean; offline?: boolean}) {
  const shared = useSharedBooks();
  const {all: read, sure} = useReading(uid);
  const [mine, setMine] = useState<BookEntry[] | null>(null);
  const [every, setEvery] = useState(false);
  useEffect(() => {
    void listBooks(uid).then(setMine, () => setMine([]));
  }, [uid]);
  useCatchUp(uid, offline ? null : shared, mine, sure ? read : null);

  const ready = mine !== null && (read !== null || sure || offline);
  const all = read ?? {};
  const sum = sumOf(all);
  const month = sumOf(all, dayKey().slice(0, 7));
  const time = spent(sum.time);
  const now = [month.books > 0 && `${month.books} ном`, spent(month.time)].filter(Boolean).join(', ');
  // (Not one taken off the shelf since, nor one finished later on another device.)
  const going = (mine ?? []).filter((e) => e.opened && !isFinished(e) && (!e.bid || ((!shared || shared.some((b) => b.id === e.bid)) && (all[e.bid]?.done ?? 0) < e.opened)));
  const done = Object.entries(all)
    .flatMap(([bid, r]) => (r.done ? [{bid, at: r.done, time: timeOf(r)}] : []))
    .sort((a, b) => b.at - a.at);
  // Read before the time was counted.
  const before = done.some((x) => dayKey(x.at) < SINCE);
  const choose = !going.length && (
    <Link href="/books?tab=pick" className="btn btn-main press" data-reading-choose>
      Ном сонгох
    </Link>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4 sm:py-6" data-my-reading>
      <div>
        <Link href="/books" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
          <ArrowLeft size={16} aria-hidden /> Ном
        </Link>
        <PageHeader title="Миний уншсан" sub={admin ? 'Зөвхөн танд харагдана.' : 'Зөвхөн чамд харагдана.'} />
      </div>
      {!ready ? (
        <Loading />
      ) : (
        <>
          {(sum.books > 0 || time) && (
            <section className="rounded-2xl bg-neutral-900 p-4" aria-label="Нийт" data-reading-sum>
              <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
                {sum.books > 0 && <Figure n={String(sum.books)} name="ном дуусгасан" className="text-4xl" />}
                {time && <Figure n={time} name="орчим уншсан" className="text-2xl" />}
              </dl>
              {now && (month.books < sum.books || month.time < sum.time) && <p className="mt-3 text-sm text-neutral-200">Энэ сард {now}.</p>}
              {before && <p className="type-sub mt-3">Хугацааг {SINCE.replaceAll('-', '.')}-наас тоолж байна.</p>}
            </section>
          )}
          {going.length > 0 && (
            <section className="space-y-2" data-reading-now>
              <h2 className="font-semibold">Уншиж байгаа</h2>
              <ul className="space-y-2">
                {going.slice(0, every ? undefined : FEW).map((e) => (
                  <Going key={e.id} e={e} time={spent(timeOf(e.bid ? all[e.bid] : undefined))} b={shared?.find((x) => x.id === e.bid)} />
                ))}
              </ul>
              {going.length > FEW && !every && (
                <button type="button" onClick={() => setEvery(true)} className="btn btn-text press -ml-4">
                  Бүгдийг харах ({going.length})
                </button>
              )}
            </section>
          )}
          {done.length > 0 && choose}
          <section className="space-y-2" data-reading-done>
            <h2 className="font-semibold">Дуусгасан</h2>
            {done.length ? (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(6rem,100%),1fr))] gap-3">
                {done.map((x) => (
                  <Done key={x.bid} {...x} b={shared?.find((y) => y.id === x.bid)} e={mine?.find((y) => y.bid === x.bid)} />
                ))}
              </ul>
            ) : (
              <p className="type-sub">Дуусгасан ном {admin ? 'тань' : 'чинь'} энд цугларна.</p>
            )}
          </section>
          {!done.length && choose}
        </>
      )}
    </div>
  );
}

function Figure({n, name, className}: {n: string; name: string; className: string}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="type-sub">{name}</dt>
      <dd className={`font-bold leading-tight tabular-nums ${className}`}>{n}</dd>
    </div>
  );
}

const hrefOf = (id: string) => `/books?read=${encodeURIComponent(id)}`;

/** One being read: how far, and how long so far. The whole of it opens the book where it was left. */
function Going({e, b, time}: {e: BookEntry; b?: SharedBook; time: string}) {
  const at = useRef<HTMLLIElement>(null);
  const cover = useCover(b ?? {id: e.bid ?? e.id}, at, e.coverUrl);
  const pct = Math.round(e.pct * 100);
  return (
    <li ref={at}>
      <Link href={hrefOf(e.bid ?? e.id)} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3 hover:bg-neutral-800" data-reading-book={e.bid ?? e.id}>
        <BookCover title={e.title} format={e.format} blob={e.cover} url={cover} className="h-16 w-12 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{e.title}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
              <span className="block h-full rounded-full bg-amber-400" style={{width: `${pct}%`}} />
            </span>
            <span className="text-xs tabular-nums text-neutral-400">{pct}%</span>
          </span>
          {time && <span className="mt-1 block text-xs text-neutral-400">{time} уншсан</span>}
        </span>
        <ChevronRight size={18} className="shrink-0 text-neutral-400" aria-hidden />
      </Link>
    </li>
  );
}

/** One finished: its cover, when, and how long it took. */
function Done({bid, at, time, b, e}: {bid: string; at: number; time: number; b?: SharedBook; e?: BookEntry}) {
  const el = useRef<HTMLLIElement>(null);
  const cover = useCover(b ?? {id: bid}, el, e?.coverUrl);
  const title = b?.title ?? e?.title ?? 'Хасагдсан ном';
  const body = (
    <>
      <BookCover title={title} format={b?.format ?? e?.format ?? ''} url={cover} className="aspect-[3/4] rounded-lg" />
      <span className="mt-1.5 block text-xs font-medium leading-snug [overflow-wrap:anywhere]">{title}</span>
      {spent(time) && <span className="mt-0.5 block text-xs tabular-nums text-neutral-300">{spent(time)}</span>}
      <span className="mt-0.5 block text-xs tabular-nums text-neutral-400">{on(at)}</span>
    </>
  );
  return (
    <li ref={el} className="min-w-0" data-reading-done-book={bid}>
      {/* (One taken off the shelf since can't be opened.) */}
      {b ? (
        <Link href={hrefOf(bid)} className="block rounded-xl hover:opacity-80">
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}
