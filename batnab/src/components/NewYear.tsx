import {Snowflake} from 'lucide-react';

/** The days around the New Year: from 15 December to 10 January. */
export const isNewYear = (now = Date.now()) => {
  const d = new Date(now);
  return d.getMonth() === 11 ? d.getDate() >= 15 : d.getMonth() === 0 && d.getDate() <= 10;
};
export const GREETING = 'Шинэ жилийн мэнд хүргэе';

/** A few snowflakes and the greeting, on what the parents are shown; nothing the rest of the year. */
export default function NewYear({className = ''}: {className?: string}) {
  if (!isNewYear()) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 text-blue-300 print:text-blue-800 ${className}`} data-new-year>
      <Snowflake aria-hidden className="h-4 w-4 opacity-60" />
      <Snowflake aria-hidden className="h-6 w-6" />
      <span className="font-medium">{GREETING}</span>
    </span>
  );
}
