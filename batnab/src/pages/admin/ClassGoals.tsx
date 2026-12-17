// «Ангийн зорилго» for the teacher: each class's week of daily practice (lib/classGoal), the picked class or all.
import {Coin, Steps} from '../../components/ClassGoal';
import {usePickedClass, useClasses, type ClassInfo} from '../../lib/classes';
import {classSize, dayNo, standing, stepOf, useClassDays, weekFirst, weekIn} from '../../lib/classGoal';
import {useSettings} from '../../lib/settings';

export default function ClassGoals() {
  const settings = useSettings();
  const classes = useClasses();
  const picked = usePickedClass();
  if (!settings?.classGoal || !classes?.length) return null;
  const shown = picked ? classes.filter((c) => c.id === picked) : classes;
  return (
    <section>
      <h2 className="font-semibold">Ангийн зорилго</h2>
      <p className="mb-2 text-sm text-neutral-400">Энэ долоо хоногт сурагчид өдрийн дасгалаа хэдэн өдөр дуусгасан нь.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((c) => (
          <Row key={c.id} c={c} />
        ))}
      </ul>
    </section>
  );
}

function Row({c}: {c: ClassInfo}) {
  const days = useClassDays(c.id);
  if (!days) return <li className="h-28 rounded-2xl bg-neutral-900" />;
  const n = Math.max(c.n ?? 0, classSize(null, days));
  const week = weekIn(days, weekFirst());
  const step = stepOf(week.count, n);
  const today = Object.keys(days[dayNo()] ?? {}).length;
  return (
    <li className="rounded-2xl bg-neutral-900 p-4" data-class-goal-admin>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="flex items-center gap-2 font-semibold">
          {step && <Coin place={step.place} got />}
          {c.name}
        </h3>
        <p className="text-sm tabular-nums text-neutral-300">
          <b className="text-lg">{week.count}</b> өдөр · өнөөдөр {today}/{n}
        </p>
      </div>
      <Steps count={week.count} n={n} />
      <p className="mt-2 text-xs text-neutral-400">
        {Object.keys(week.by).length} сурагч нэмсэн, {standing(week.count, n)}.
      </p>
    </li>
  );
}
