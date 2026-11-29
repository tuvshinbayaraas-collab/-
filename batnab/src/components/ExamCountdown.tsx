import {CalendarClock} from 'lucide-react';
import {useSettings} from '../lib/settings';
import {dayKey} from '../lib/stats';
import {useNow} from '../lib/time';

/** Days from today (Ulaanbaatar) to the exam the teacher set: null when none is set or it is past. */
export function daysToExam(date: string, now: number) {
  if (!date) return null;
  const d = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${dayKey(now)}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

/** «ЭЕШ хүртэл 186 өдөр»: the days left to the exam the teacher set (in settings); nothing when none is set. */
export default function ExamCountdown({className = ''}: {className?: string}) {
  const settings = useSettings();
  const now = useNow(60_000);
  const left = settings ? daysToExam(settings.examDate, now) : null;
  if (!settings || left === null) return null;
  const name = settings.examName;
  return (
    <p className={`inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-medium text-amber-200 ${className}`} data-exam-countdown={left}>
      <CalendarClock size={15} className="shrink-0" />
      {left === 0 ? `${name} өнөөдөр. Амжилт хүсье!` : left === 1 ? `${name} маргааш. Амжилт хүсье!` : (
        <span>
          {name} хүртэл <span className="font-bold tabular-nums">{left}</span> өдөр
        </span>
      )}
    </p>
  );
}
