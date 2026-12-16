// What students open on the site, from the counts src/lib/usage.ts keeps (usage/{day}/{place} = {n: times opened,
// u: students that day}), for the site's upkeep: what is used most, what is hardly found. It only reads, and the
// counts carry no names. Don't commit what it prints.
//   node check/usage.cjs [days]   the last `days` days (7 by default) next to the same stretch before them
// USAGE_DB: another database, e.g. the emulator: USAGE_DB='http://127.0.0.1:9000/?ns=rgtbn-bb94f-default-rtdb'
const fs = require('fs');
const path = require('path');

const LIVE = 'https://rgtbn-bb94f-default-rtdb.firebaseio.com/';
const DAY = 864e5;
/** The date in Ulaanbaatar (UTC+8), as src/lib/stats.ts writes it. */
const dayKey = (at) => new Date(at + 8 * 3600e3).toISOString().slice(0, 10);

/** The student pages App.tsx has (by the first part of the address), so the ones nobody opened show too. */
function pages() {
  const app = fs.readFileSync(path.join(__dirname, '../src/App.tsx'), 'utf8');
  const found = new Set(['home']);
  for (const m of app.matchAll(/path === '\/([a-z]+)'|parts\[0\] === '([a-z]+)'/g)) found.add(m[1] ?? m[2]);
  for (const not of ['login', 'admin', 'print', 'review', 'lead']) found.delete(not);
  return [...found];
}

async function summary(days = 7, db = process.env.USAGE_DB || LIVE) {
  const now = Date.now();
  const from = dayKey(now - (2 * days - 1) * DAY);
  const split = dayKey(now - (days - 1) * DAY);
  const url = new URL(db);
  url.pathname = url.pathname.replace(/\/?$/, '/usage.json');
  url.searchParams.set('orderBy', '"$key"');
  url.searchParams.set('startAt', `"${from}"`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`usage: ${res.status} ${await res.text()}`);
  const all = (await res.json()) ?? {};
  const rows = new Map();
  const row = (place) => rows.get(place) ?? rows.set(place, {place, u: 0, n: 0, u0: 0, n0: 0}).get(place);
  const dates = Object.keys(all).sort();
  for (const day of dates)
    for (const [place, c] of Object.entries(all[day] ?? {})) {
      const r = row(place);
      if (day >= split) (r.u += c.u || 0), (r.n += c.n || 0);
      else (r.u0 += c.u || 0), (r.n0 += c.n || 0);
    }
  const opened = new Set([...rows.values()].filter((r) => r.n).map((r) => r.place.split('-')[0]));
  const lines = [
    `Days with counts: ${dates.length ? `${dates[0]} .. ${dates.at(-1)} (${dates.length})` : 'none yet'}. Last ${days} days from ${split}, then the ${days} before.`,
    'u = students a day, added up over the days; n = times opened.',
    `${'place'.padEnd(26)} ${'u'.padStart(5)} ${'n'.padStart(6)}   ${'u before'.padStart(8)} ${'n before'.padStart(8)}`,
    ...[...rows.values()]
      .sort((a, b) => b.u - a.u || b.n - a.n || b.u0 - a.u0)
      .map((r) => `${r.place.padEnd(26)} ${String(r.u).padStart(5)} ${String(r.n).padStart(6)}   ${String(r.u0).padStart(8)} ${String(r.n0).padStart(8)}`),
    `Pages no student opened in these ${2 * days} days: ${pages().filter((p) => !opened.has(p)).join(', ') || 'none'}`,
  ];
  return {rows: [...rows.values()], dates, text: lines.join('\n')};
}

if (require.main === module)
  summary(Number(process.argv[2]) || 7)
    .then((s) => console.log(s.text))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
module.exports = {summary, pages};
