// «Ангийн зорилго» on a student's home page (and a line on «Өдрийн дасгал»): how many days of practice the class has
// put together this week, its bronze, silver and gold, who has done today's, and «Хэн нэмсэн» with the whole week and
// the weeks before (lib/classGoal).
import {Users} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useClasses} from '../lib/classes';
import {classSize, dayNo, goals, standing, stepOf, useAddMissing, useClassDays, weekFirst, weekIn, weekLabel, WEEKS} from '../lib/classGoal';
import {useRoster} from '../lib/lead';
import {useSettings} from '../lib/settings';
import {doneToday, useStats} from '../lib/stats';
import {useNow} from '../lib/time';
import {untilReset} from '../lib/week';
import {METAL} from './MedalBadge';
import {celebrate} from './Perfect';
import Sheet from './Sheet';
import Track from './Track';

/** The class's week as the page shows it (null while loading, or when there's none: no class, or turned off). */
function useClassGoal(uid: string, cls: string | undefined) {
  useNow(60_000);
  const settings = useSettings();
  const on = !!cls && !!settings && settings.classGoal;
  const days = useClassDays(cls, on);
  const roster = useRoster(cls, on);
  const stats = useStats(on ? uid : undefined);
  useAddMissing(on ? uid : undefined, stats, days);
  if (!on || !days || !roster || !stats) return null;
  const first = weekFirst();
  const n = classSize(roster, days);
  const week = weekIn(days, first);
  const today = Object.entries(days[dayNo()] ?? {})
    .sort((a, b) => a[1] - b[1])
    .map(([who]) => who);
  const past = Array.from({length: WEEKS - 1}, (_, i) => weekIn(days, first - 7 * (i + 1)));
  return {n, first, week, steps: goals(n), step: stepOf(week.count, n), today, past, roster, mine: doneToday(stats)};
}
type Goal = NonNullable<ReturnType<typeof useClassGoal>>;

/** A step's coin: its metal once reached, an empty ring before. */
export function Coin({place, got, size = 14}: {place: 1 | 2 | 3; got: boolean; size?: number}) {
  const m = METAL[place];
  return got ? (
    <span aria-hidden className="inline-block shrink-0 rounded-full" style={{width: size, height: size, background: `radial-gradient(circle at 35% 30%, ${m.edge}, ${m.hi} 45%, ${m.lo})`, boxShadow: `inset 0 0 0 1px ${m.rim}`}} />
  ) : (
    <span aria-hidden className="inline-block shrink-0 rounded-full border-2 border-neutral-600 bg-neutral-900" style={{width: size, height: size}} />
  );
}

/**
 * The week as one number line from 0 to gold: `count` days so far for a class of `n`, a coin standing where each step is
 * (they are a third of the line apart), its name and number under it.
 */
export function Steps({count, n}: {count: number; n: number}) {
  const steps = goals(n);
  const reached = steps.filter((s) => count >= s.goal).at(-1);
  return (
    <div className="@container mt-3">
      <Track value={count} total={steps[steps.length - 1].goal} tone={METAL[(reached ?? steps[0]).place].lo} ticks={30} />
      {/* Pulled up over the line by its height (0.75rem), so the coins sit on it. */}
      <ol className="relative -mt-3 grid grid-cols-3">
        {steps.map((s, i) => {
          const got = count >= s.goal;
          return (
            <li key={s.id} className="min-w-0 text-right">
              <span className="flex h-3 items-center justify-end">
                <span className={`flex ${i < steps.length - 1 ? 'translate-x-1/2' : ''}`}>
                  <Coin place={s.place} got={got} size={18} />
                </span>
              </span>
              {/* Centred under its coin where the names have room; with big text they stay in their column. */}
              <p className={`mt-2 inline-block max-w-full text-xs ${i < steps.length - 1 ? '@[14rem]:translate-x-1/2' : ''}`}>
                <span className={got ? 'font-semibold text-neutral-100' : 'text-neutral-400'}>{s.name}</span>{' '}
                <span className="tabular-nums text-neutral-400">{s.goal}</span>
                {got && <span className="sr-only">, хүрсэн</span>}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Today's names: "чи, Бат, Сараа болон 3 хүн". */
function todayNames(g: Goal, uid: string) {
  const names = [...g.today].sort((a, b) => Number(b === uid) - Number(a === uid)).map((who) => (who === uid ? 'чи' : (g.roster[who] ?? 'ангийн сурагч')));
  const shown = names.slice(0, 3).join(', ');
  return names.length > 3 ? `${shown} болон ${names.length - 3} хүн` : shown;
}

// Confetti the first time this device sees the class reach a step this week.
function useCheer(g: Goal | null, cls: string | undefined) {
  const place = g?.step?.place;
  const first = g?.first;
  useEffect(() => {
    if (!place || !cls || !first) return;
    const key = `batnab.classGoal.${cls}.${first}`;
    try {
      const seen = Number(localStorage.getItem(key)) || 4;
      if (place >= seen) return;
      localStorage.setItem(key, String(place));
    } catch {
      return;
    }
    const m = METAL[place];
    celebrate([m.edge, m.hi, m.lo, m.rim]);
  }, [place, cls, first]);
}

/** The class's week, inside the «Өдрийн дасгал» card on the home page (Today). */
export default function ClassGoal({uid, cls}: {uid: string; cls?: string}) {
  const g = useClassGoal(uid, cls);
  const classes = useClasses();
  const [open, setOpen] = useState(false);
  useCheer(g, cls);
  if (!g) return null;
  const name = classes?.find((c) => c.id === cls)?.name;
  return (
    <div className="mt-4 border-t border-neutral-800 pt-3" data-class-goal>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Users size={16} className="shrink-0 text-neutral-400" /> Ангийн зорилго
        </h3>
        <button onClick={() => setOpen(true)} className="hit text-sm font-medium text-blue-400 hover:underline">
          Хэн нэмсэн
        </button>
      </div>
      <Steps count={g.week.count} n={g.n} />
      <p className="mt-2 text-sm text-neutral-300">
        {g.week.count} өдөр · {standing(g.week.count, g.n)}.
      </p>
      {open && <Details g={g} uid={uid} name={name} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** «Хэн нэмсэн»: how it works, this week by student, the weeks before. */
function Details({g, uid, name, onClose}: {g: Goal; uid: string; name?: string; onClose: () => void}) {
  const by = Object.entries(g.week.by).sort((a, b) => b[1] - a[1] || Number(b[0] === uid) - Number(a[0] === uid) || (g.roster[a[0]] ?? '').localeCompare(g.roster[b[0]] ?? '', 'mn'));
  const missing = Object.keys(g.roster).filter((who) => !g.week.by[who]).length;
  const past = g.past.some((w) => w.count > 0) ? g.past : [];
  const [b, s, au] = g.steps.map((x) => x.goal);
  return (
    <Sheet title="Ангийн зорилго" sub={`${name ? `${name} · ` : ''}${weekLabel(g.first)} · ${untilReset()} үлдсэн`} onClose={onClose}>
      <p className="text-sm text-neutral-300">
        Өдрийн дасгалаа дуусгасан өдөр бүр ангидаа 1 өдөр нэмнэ. Анги {g.n} сурагчтай тул хүрэл {b}, мөнгө {s}, алт {au} өдөр. Долоо хоног Баасан гарагийн 24:00-д дуусна.
      </p>
      <p className="mt-2 text-sm text-neutral-400">{g.today.length ? `Өнөөдөр хийсэн: ${todayNames(g, uid)}.` : 'Өнөөдөр хараахан хэн ч хийгээгүй.'}</p>
      <h3 className="mt-5 text-sm font-semibold">Энэ долоо хоногт нэмсэн</h3>
      {by.length ? (
        <ul className="mt-1 divide-y divide-neutral-800" data-class-goal-list>
          {by.map(([who, n]) => (
            <li key={who} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
              <span className={`flex-1 ${who === uid ? 'font-semibold text-blue-300' : ''}`}>{who === uid ? 'Чи' : (g.roster[who] ?? 'Ангийн сурагч')}</span>
              <span className="shrink-0 text-sm tabular-nums text-neutral-400">{n} өдөр</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-neutral-400">Хараахан хэн ч нэмээгүй.</p>
      )}
      {missing > 0 && by.length > 0 && <p className="mt-2 text-sm text-neutral-400">{missing} хүн хараахан нэмээгүй.</p>}
      {past.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Өмнөх долоо хоногууд</h3>
          <ul className="mt-1 divide-y divide-neutral-800">
            {past.map((w) => {
              const step = stepOf(w.count, g.n);
              return (
                <li key={w.first} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  {step ? <Coin place={step.place} got size={18} /> : <Coin place={3} got={false} size={18} />}
                  <span className="flex-1 tabular-nums">{weekLabel(w.first)}</span>
                  <span className="text-sm text-neutral-400">
                    {w.count} өдөр{step ? ` · ${step.name}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}

/** The line on «Өдрийн дасгал»: what finishing adds, or what it added. */
export function ClassGoalNote({uid, cls}: {uid: string; cls?: string}) {
  const g = useClassGoal(uid, cls);
  if (!g) return null;
  const where = `Анги ${g.week.count} өдөртэй, ${standing(g.week.count, g.n)}.`;
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-neutral-300" data-class-goal-note>
      <Users size={16} className="mt-0.5 shrink-0 text-neutral-400" />
      <span className="min-w-0">{g.mine ? `Чи өнөөдөр ангидаа 1 өдөр нэмсэн. ${where}` : `Дуусгавал ангидаа 1 өдөр нэмнэ. ${where}`}</span>
    </p>
  );
}
