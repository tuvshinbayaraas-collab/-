import {Activity as Pulse, Check, Flame} from 'lucide-react';
import {solvedByDay, shadeOf} from '../lib/activity';
import {dateOf, dayNo} from '../lib/classGoal';
import {Link} from '../lib/router';
import {doneToday, liveStreak, useStats} from '../lib/stats';
import {useProgress} from '../lib/topics';

/** The most weeks drawn; as many of the last ones show as the card is wide. */
const WEEKS = 30;
const DAYS = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];
const SHADES = ['bg-neutral-800', 'bg-blue-500/30', 'bg-blue-500/55', 'bg-blue-500/80', 'bg-blue-500'];
const CELL = 'h-[0.9rem] w-[0.9rem] rounded-[0.2rem]';

/**
 * «Идэвх» on the student's own profile: the streak, its record and the days in all, then a square for every day, a column a
 * week (Monday first), darker or lighter by how much was solved. Today's practice, when it isn't done, is one tap away.
 * Nothing solved yet: one line on what will be here.
 */
export default function Activity({uid}: {uid: string}) {
  const stats = useStats(uid);
  const progress = useProgress(uid);
  if (!stats || !progress) return null;
  const solved = solvedByDay(progress, stats.days);
  const today = dayNo();
  // (1970-01-01 was a Thursday.)
  const monday = today - ((today + 3) % 7);
  const all: [string, number][] = [
    ['Streak', liveStreak(stats)],
    ['Рекорд', stats.best],
    ['Нийт өдөр', solved.size],
  ];
  const numbers = all.filter(([, n]) => n > 0);
  return (
    <section className="card p-5" data-activity={solved.size}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Pulse size={18} className="shrink-0 text-blue-300" aria-hidden /> Идэвх
        </h2>
        {doneToday(stats) ? (
          <span className="flex items-center gap-1.5 text-sm font-medium text-green-400">
            <Check size={16} aria-hidden /> Өнөөдөр хийсэн
          </span>
        ) : (
          <Link href="/daily" className="btn btn-quiet">
            Дасгал хийх
          </Link>
        )}
      </div>
      {!solved.size ? (
        <p className="mt-2 text-sm text-neutral-300">Дасгал хийсэн өдрүүд чинь энд өнгөтэй болно.</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2">
            {numbers.map(([label, n]) => (
              <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
                <dt className="text-xs text-neutral-400">{label}</dt>
                <dd className="flex items-center gap-1 text-2xl font-bold leading-tight tabular-nums">
                  {n}
                  {label === 'Streak' && <Flame size={20} className="shrink-0 text-orange-400" fill="currentColor" aria-hidden />}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex gap-1.5" role="img" aria-label={`Бодлого бодсон өдрүүд, нийт ${solved.size}`}>
            <span className="flex shrink-0 flex-col gap-[0.2rem] pt-[1.2rem] text-[0.65rem] leading-[0.9rem] text-neutral-400">
              {DAYS.map((d, i) => (
                <span key={d} className="h-[0.9rem]">
                  {i % 2 ? '' : d}
                </span>
              ))}
            </span>
            {/* The newest week on the right; the ones that don't fit wrap to a line below, which is cut off: only whole weeks show. */}
            <span className="flex h-[8.7rem] min-w-0 flex-1 flex-row-reverse flex-wrap content-start gap-x-[0.2rem] overflow-hidden">
              {Array.from({length: WEEKS}, (_, w) => {
                const first = monday - w * 7;
                // The month is written over the week its 1st is in.
                const month = Array.from({length: 7}, (_, d) => dateOf(first + d)).find((x) => x.endsWith('-01') && x <= dateOf(today));
                return (
                  <span key={first} className="flex flex-col gap-[0.2rem]">
                    <span className={`relative h-4 ${CELL.split(' ')[1]} text-[0.65rem] leading-4 text-neutral-400`}>
                      {month && <span className={`absolute top-0 whitespace-nowrap ${w < 2 ? 'right-0' : 'left-0'}`}>{Number(month.slice(5, 7))}-р сар</span>}
                    </span>
                    {Array.from({length: 7}, (_, d) => {
                      const day = first + d;
                      const n = solved.get(dateOf(day)) ?? 0;
                      return <span key={day} className={`${CELL} ${day > today ? '' : SHADES[shadeOf(n)]} ${day === today ? 'ring-1 ring-inset ring-neutral-300' : ''}`} title={day > today ? undefined : `${dateOf(day).slice(5).replace('-', '.')}: ${n} бодлого`} />;
                    })}
                  </span>
                );
              })}
            </span>
          </div>
          <p className="mt-2 flex items-center justify-end gap-1 text-xs text-neutral-400" aria-hidden>
            Бага
            {SHADES.map((s) => (
              <span key={s} className={`${CELL} ${s}`} />
            ))}
            Их
          </p>
        </>
      )}
    </section>
  );
}
