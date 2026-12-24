import {Download} from 'lucide-react';
import {nextReset, untilReset, weekStart} from '../../lib/week';
import {download, resultsCsv, type AdminData} from './data';

// Dates in Ulaanbaatar time (UTC+8, no daylight saving), whatever the device's own time zone.
const pad = (n: number) => String(n).padStart(2, '0');
const ub = (ts: number) => new Date(ts + 8 * 3600 * 1000);
const day = (ts: number) => `${pad(ub(ts).getUTCMonth() + 1)}.${pad(ub(ts).getUTCDate())}`;
const ymd = (ts: number) => `${ub(ts).getUTCFullYear()}-${pad(ub(ts).getUTCMonth() + 1)}-${pad(ub(ts).getUTCDate())}`;

/** Which week the numbers are for, when they are cleared, and (once there are any) a way to keep a copy first. */
export default function WeekBanner({data}: {data: AdminData}) {
  const start = weekStart();
  const end = nextReset() - 1;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm">
      <p className="min-w-0 basis-full sm:basis-0 sm:flex-1">
        <span className="font-medium">
          Энэ долоо хоног: {day(start)} – {day(end)}.
        </span>{' '}
        <span className="text-neutral-400">Дүн Баасан гарагийн 24:00-д цэвэрлэгдэнэ. {untilReset()} үлдлээ.</span>
      </p>
      {data.results.length > 0 && (
        <button type="button" onClick={() => download(`batnab-dun-${ymd(start)}.csv`, resultsCsv(data))} className="btn btn-quiet">
          <Download size={15} /> Дүнг хадгалж авах
        </button>
      )}
    </div>
  );
}
