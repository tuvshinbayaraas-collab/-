import {ChevronRight, Snowflake} from 'lucide-react';
import {daysTo, endsAt, nextStep, phase, POINTS, season, startsAt, useAyan} from '../lib/ayan';
import {bannerOf} from '../lib/banners';
import {Link} from '../lib/router';
import {useNow} from '../lib/time';

/** "12.28" of "2026-12-28". */
export const dotted = (day: string) => day.slice(5).replace('-', '.');

/** How far along the steps: a bar for each, filled as its points come. */
export function StepBars({points, className = ''}: {points: number; className?: string}) {
  return (
    <span className={`flex gap-1 ${className}`} aria-hidden>
      {season.steps.map((s, i) => {
        const from = i ? season.steps[i - 1].at : 0;
        const part = Math.max(0, Math.min(1, (points - from) / (s.at - from)));
        return (
          <span key={s.key} className="h-1.5 flex-1 overflow-hidden rounded-full" style={{background: 'rgba(255,255,255,0.22)'}}>
            <span className="block h-full rounded-full" style={{width: `${part * 100}%`, background: '#fbbf24'}} />
          </span>
        );
      })}
    </span>
  );
}

/**
 * The season (lib/ayan) on a student's home page: one low card in its own night, with the points and what comes next.
 * The week before it says when it begins; the week after, what was earned.
 */
export function AyanCard({uid, classId}: {uid: string; classId?: string}) {
  useNow(60_000);
  const p = phase();
  const a = useAyan(p ? uid : undefined, classId);
  if (!p || (p === 'over' && !a?.points)) return null;
  const points = a?.points ?? 0;
  const got = season.steps.filter((s) => points >= s.at).length;
  const next = nextStep(points);
  const wait = daysTo(startsAt);
  const text =
    p === 'soon'
      ? `${wait > 1 ? `${wait} өдрийн дараа` : 'Маргааш'} эхэлнэ. ${season.steps.length} шагналтай.`
      : p === 'over'
        ? `Дууслаа. ${got ? `${got} шагнал авсан.` : `${points} оноо авсан.`}`
        : !points
          ? 'Өдрийн дасгалаа хийвэл эхний шагнал нээгдэнэ.'
          : next
            ? `${points} оноо. Дараагийн шагнал хүртэл ${next.at - points}.`
            : `${points} оноо. ${got} шагналыг бүгдийг авсан.`;
  return (
    <Link
      href="/ayan"
      className="press block overflow-hidden rounded-2xl"
      style={{background: `linear-gradient(90deg, rgba(10,19,48,0.94), rgba(10,19,48,0.78) 62%, rgba(10,19,48,0.3)), ${bannerOf('winter')!.bg}`, color: '#ffffff'}}
      data-ayan={p}
      data-points={a ? points : ''}
    >
      <span className="block px-4 py-3.5">
        <span className="flex items-center gap-3">
          <Snowflake size={22} className="shrink-0" style={{color: '#bae6fd'}} />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold leading-snug">{season.name}</span>
            <span className="block text-sm leading-snug" style={{color: '#dbeafe'}}>
              {a || p === 'soon' ? text : ' '}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0" style={{color: '#dbeafe'}} />
        </span>
        {p === 'on' && <StepBars points={points} className="mt-3" />}
      </span>
    </Link>
  );
}

/** The teacher's line to the season's page, on the dashboard. */
export function AyanLine() {
  const p = phase();
  if (!p) return null;
  return (
    <Link href="/ayan" className="flex min-h-11 items-center gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm hover:bg-neutral-800" data-ayan-line={p}>
      <Snowflake size={18} className="shrink-0 text-sky-300" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{season.name}</span>{' '}
        <span className="text-neutral-400">{p === 'soon' ? `${dotted(season.from)}-нд эхэлнэ` : p === 'on' ? `${daysTo(endsAt)} өдөр үлдсэн` : 'дууссан'}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-neutral-500" />
    </Link>
  );
}

/**
 * What was just finished brought to the season: under a day's practice (`day`), or a homework topic (`href`: only when it
 * counts). A step opened with it is named, and leads to where it is put on.
 */
export function AyanNote({uid, classId, day, href}: {uid: string; classId?: string; day?: boolean; href?: string}) {
  const on = phase() === 'on';
  const a = useAyan(on ? uid : undefined, classId);
  if (!on || !a) return null;
  if (href && !a.tasks.some((t) => t.href === href && t.done)) return null;
  const more = day ? POINTS.day : POINTS.task;
  const opened = season.steps.find((s) => a.points >= s.at && a.points - more < s.at);
  return (
    <Link href="/ayan" className="hit mt-3 flex items-center gap-2 text-sm" data-ayan-note>
      <Snowflake size={18} className="shrink-0 text-sky-300" />
      <span className="min-w-0 flex-1">
        {opened ? <b className="font-semibold">Шагнал нээгдлээ: {opened.name}. </b> : null}
        {season.name} +{more}, нийт {a.points} оноо
      </span>
      <ChevronRight size={16} className="shrink-0 text-neutral-500" />
    </Link>
  );
}
