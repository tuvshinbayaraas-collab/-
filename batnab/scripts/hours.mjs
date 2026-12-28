// The hours at which phones get something whatever else there is: 19:00, the evening's reminder (scripts/remind.mjs), and
// 10:00 on the season's first morning and its ice feast's (scripts/push.mjs MORNINGS). GitHub starts a schedule up to half
// a day late, so runs are asked for all day long (.github/workflows/batnab-remind.yml): one that comes within LONGEST of
// such an hour waits for it, one that comes a little after it goes on at once, the others end. The hours are Mongolia's.
//   node scripts/hours.mjs >> "$GITHUB_OUTPUT"   go=true when a run that comes now has an hour to be there for
import {pathToFileURL} from 'node:url';
import {midnight, MORNINGS} from './push.mjs';

const HOUR = 3_600_000;
/** (A run lasts 6 hours there at most.) */
const LONGEST = 5.6 * HOUR;

/** The hour for a run that comes at `now`: {at, evening} (null: none near). */
export function hourFor(now) {
  const today = midnight(new Date(now + 8 * HOUR).toISOString().slice(0, 10));
  const hours = [...MORNINGS.map((m) => ({at: m.at, evening: false, late: 3 * HOUR})), {at: today + 19 * HOUR, evening: true, late: 2.5 * HOUR}];
  return hours.find((h) => now >= h.at - LONGEST && now < h.at + h.late) ?? null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hour = hourFor(Date.now());
  console.log(`go=${!!hour}`);
  console.error(hour ? `For ${new Date(hour.at + 8 * HOUR).toISOString().slice(0, 16).replace('T', ' ')} in Mongolia.` : 'No hour near.');
}
