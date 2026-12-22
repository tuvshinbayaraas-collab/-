import {ChevronDown, Lightbulb, NotebookPen} from 'lucide-react';
import {Link} from '../lib/router';
import {toReview, verdict, type SkillStat} from '../lib/skills';
import type {Skill} from '../tests/skills';

/**
 * Under a score: what it means and what to go over, then the topics weakest first with how many were right. A topic
 * with mistakes can be picked (`onPick`) to see just those questions; `notebook`: the wrong ones are in the notebook.
 * `fold`: the topics in a closed fold under the verdict (the notebook button stays out of it), rows a finger can hit.
 */
export default function SkillBreakdown({
  stats,
  percent,
  picked,
  onPick,
  notebook,
  fold,
}: {
  stats: SkillStat[];
  percent: number;
  picked?: Skill | null;
  onPick?: (s: Skill | null) => void;
  notebook?: boolean;
  fold?: boolean;
}) {
  if (!stats.length) return null;
  const review = toReview(stats);
  const topics = (
    <>
      <ul className={`${fold ? '' : 'mt-2 '}grid gap-x-6 gap-y-2.5 sm:grid-cols-2`}>
        {stats.map((s) => {
          const share = Math.round((s.right / s.total) * 100);
          const tone = share >= 80 ? 'bg-green-500' : share >= 50 ? 'bg-amber-500' : 'bg-red-500';
          const on = picked === s.skill;
          const body = (
            <>
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className={`min-w-0 font-medium [overflow-wrap:anywhere] ${on ? 'text-blue-200' : ''}`}>{s.name}</span>
                <span className="shrink-0 tabular-nums text-neutral-400">
                  <b className="text-neutral-100">{s.right}</b>/{s.total} зөв
                </span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-neutral-800">
                <span className={`bar block h-full rounded-full ${tone}`} style={{transform: `translateX(${share - 100}%)`}} />
              </span>
            </>
          );
          return (
            <li key={s.skill} className="min-w-0">
              {onPick && s.wrong.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onPick(on ? null : s.skill)}
                  aria-pressed={on}
                  title={on ? 'Бүх бодлогыг харах' : `${s.name}: алдсан ${s.wrong.length} бодлогыг харах`}
                  className={`-mx-2 ${fold ? 'flex min-h-[44px] flex-col justify-center' : 'block'} w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left ${on ? 'bg-blue-500/15 ring-1 ring-blue-500/50' : 'hover:bg-neutral-800'}`}
                >
                  {body}
                </button>
              ) : (
                <div className="px-0 py-1.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {onPick && <p className="mt-2 text-xs text-neutral-500">Сэдэв дээр дарж тэр сэдэвт алдсан бодлогуудаа харна.</p>}
    </>
  );
  return (
    <section className={fold ? 'mt-2 border-t border-neutral-800 pt-2' : 'mt-4 border-t border-neutral-800 pt-4'} aria-label="Сэдвээр">
      <p className="flex gap-2 text-sm text-neutral-200">
        <Lightbulb size={18} className="mt-0.5 shrink-0 text-amber-300" />
        <span>{verdict(percent, review)}</span>
      </p>
      {fold ? (
        <details className="group">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-neutral-300 [&::-webkit-details-marker]:hidden">
            Сэдвээр
            <ChevronDown size={18} aria-hidden className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
          {topics}
        </details>
      ) : (
        <>
          <h2 className="mt-4 text-xs font-semibold text-neutral-300">Сэдвээр</h2>
          {topics}
        </>
      )}
      {notebook && review.length > 0 && (
        <Link
          href="/mistakes"
          className={`mt-3 inline-flex max-w-full items-center gap-2 rounded-full bg-neutral-800 px-3.5 py-1.5 text-sm font-medium hover:bg-neutral-700${fold ? ' min-h-[44px]' : ''}`}
        >
          <NotebookPen size={16} className="text-rose-300" /> {fold ? 'Алдааны дэвтрээ давтах' : 'Алдааны дэвтэрт орсон бодлогуудаа давтах'}
        </Link>
      )}
    </section>
  );
}
