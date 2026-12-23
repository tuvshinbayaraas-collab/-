// The report's «Эцэг эхэд» (/admin/report?view=parents): one student on a sheet, for their own parents, so nobody else's marks
// are on it. One at a time on the screen (?s={uid}), or everyone's one after another (?s=all); both print.
import {ArrowLeft, ArrowRight, Send} from 'lucide-react';
import {Fragment, useEffect, useState, type ReactNode} from 'react';
import Loading from '../../components/Loading';
import NewYear, {GREETING, isNewYear} from '../../components/NewYear';
import {useClasses} from '../../lib/classes';
import {useAllStats} from '../../lib/english';
import type {History} from '../../lib/history';
import {percent} from '../../lib/keys';
import {formatDate} from '../../lib/results';
import {Link, navigate, useLocation} from '../../lib/router';
import {dayKey} from '../../lib/stats';
import {testInfo} from '../../tests';
import {dayLabel, useNow} from '../../lib/time';
import {useAllMarks, useAllProgress, useTopics, type Progress} from '../../lib/topics';
import {weekStart} from '../../lib/week';
import {forClass} from './Classes';
import {gradeOf, mean, useAllDays, useAllHistory, type AdminData, type Student} from './data';
import {Bar, isDone, useTaskRows, type Row} from './TaskReport';
import {pctOf, topicScores, useAllTopicKeys} from './WeakTopics';

const DAY = 86_400_000;
/** How many days back «Идэвх» looks, and how many weeks of tests are shown. */
export const DAYS = 28;
export const WEEKS = 6;
/** A topic says how it goes once this many of its problems are judged. */
const ENOUGH = 5;

interface Sheet {
  student: Student;
  cls: string;
  tasks: {id: string; title: string; due: number; over: boolean; row: Row}[];
  /** Right and judged, over every topic's first answers. */
  right: number;
  judged: number;
  /** Topics judged enough, the best first. */
  topics: {id: string; title: string; pct: number}[];
  /** The tests' mean, a week each, the oldest first; the class's beside it. */
  weeks: {at: number; pct: number; cls: number | null}[];
  /** The newest of those weeks' tests, each with its best score. */
  tests: {title: string; score: number; total: number}[];
  /** The last DAYS days: problems answered in each (this week's tests too), the oldest first. */
  days: number[];
  /** Tests of an earlier week within those days: kept by the week, so their days aren't known. */
  undated: boolean;
  words: number;
}

/** Everyone's sheet, worked out from what the report reads anyway. */
export function useSheets(data: AdminData): Sheet[] | null {
  const now = useNow(60_000);
  const classes = useClasses();
  const topics = useTopics();
  const progress = useAllProgress();
  const keys = useAllTopicKeys();
  const marks = useAllMarks();
  const tasks = useTaskRows(data);
  const history = useAllHistory();
  const stats = useAllDays();
  const words = useAllStats(true);
  if (!classes || !topics || !progress || !keys || !marks || !tasks || !history || !stats || !words) return null;
  const students = data.students.filter((s) => !s.profile.disabled);
  const scores = topicScores(students, topics, progress, keys, marks);
  const weekly = new Map(students.map((s) => [s.uid, weeksOf(s.uid, data, history[s.uid], now)]));
  // (Only weeks a few took: one classmate's mark isn't «the class».)
  const means = new Map<string, number | null>();
  const classMean = (cls: string | undefined, at: number) => {
    const k = `${cls}/${at}`;
    if (!means.has(k)) {
      const all = students.filter((s) => s.profile.class === cls).flatMap((s) => weekly.get(s.uid)!.get(at) ?? []);
      means.set(k, all.length >= 3 ? mean(all) : null);
    }
    return means.get(k)!;
  };
  return students.map((student) => {
    const {uid, profile} = student;
    const by = scores.flatMap((s) => (s.by.get(uid) ? [{id: s.topic.id, title: s.topic.title, v: s.by.get(uid)!}] : []));
    return {
      student,
      cls: classes.find((c) => c.id === profile.class)?.name ?? '',
      tasks: tasks.flatMap(({a, title, over, rows}) => rows.filter((r) => r.student.uid === uid).map((row) => ({id: a.id, title, due: a.due, over, row}))),
      judged: by.reduce((n, t) => n + t.v[0], 0),
      right: by.reduce((n, t) => n + t.v[1], 0),
      topics: by
        .filter((t) => t.v[0] >= ENOUGH)
        .map((t) => ({id: t.id, title: t.title, pct: pctOf(t.v[1], t.v[0])!}))
        .sort((x, y) => y.pct - x.pct),
      weeks: [...weekly.get(uid)!]
        .sort(([x], [y]) => x - y)
        .slice(-WEEKS)
        .map(([at, pct]) => ({at, pct, cls: classMean(profile.class, at)})),
      tests: testsOf(uid, data, history[uid], now),
      days: daysOf(progress[uid], stats[uid]?.days, data.results.filter((r) => r.uid === uid), now),
      undated: Object.keys(history[uid] ?? {}).some((w) => Number(w) > now - DAYS * DAY),
      words: words[uid]?.learned ?? 0,
    };
  });
}

/** The mean of the best attempts of each week's tests: week start → percent. */
function weeksOf(uid: string, data: AdminData, history: History | undefined, now: number) {
  const out = new Map<number, number>();
  for (const [w, tests] of Object.entries(history ?? {})) {
    const m = mean(Object.values(tests ?? {}).flatMap((v) => (typeof v.score === 'number' && v.total ? [(v.score / v.total) * 100] : [])));
    if (m !== null) out.set(Number(w), m);
  }
  const best = new Map<string, number>();
  for (const r of data.results) {
    const g = r.uid === uid && r.at >= weekStart(now) ? gradeOf(r, data.keys) : null;
    if (g) best.set(r.test, Math.max(best.get(r.test) ?? 0, percent(g)));
  }
  const m = mean([...best.values()]);
  if (m !== null) out.set(weekStart(now), m);
  return out;
}

/** The newest week with a graded test: each of its tests with the best score. */
function testsOf(uid: string, data: AdminData, history: History | undefined, now: number): Sheet['tests'] {
  const best = new Map<string, {score: number; total: number}>();
  for (const r of data.results) {
    const g = r.uid === uid && r.at >= weekStart(now) ? gradeOf(r, data.keys) : null;
    if (g && (best.get(r.test)?.score ?? -1) < g.score) best.set(r.test, {score: g.score, total: g.total});
  }
  if (!best.size) {
    const weeks = Object.entries(history ?? {}).sort(([x], [y]) => Number(y) - Number(x));
    const last = weeks.find(([, tests]) => Object.values(tests ?? {}).some((v) => typeof v.score === 'number'));
    for (const [test, v] of Object.entries(last?.[1] ?? {})) if (typeof v.score === 'number') best.set(test, {score: v.score, total: v.total});
  }
  return [...best].map(([test, g]) => ({title: (testInfo(test)?.title ?? test).replace('Тест ', ''), ...g})).sort((x, y) => x.title.localeCompare(y.title, 'mn'));
}

/** Problems answered on each of the last DAYS days: the topics', the daily practice's and this week's tests'. */
function daysOf(progress: Progress | undefined, practice: Record<string, number> | undefined, results: AdminData['results'], now: number) {
  const n = new Map<string, number>();
  const from = now - (DAYS + 1) * DAY;
  for (const topic of Object.values(progress ?? {})) for (const {at} of Object.values(topic ?? {})) if (at > from) n.set(dayKey(at), (n.get(dayKey(at)) ?? 0) + 1);
  for (const r of results) n.set(dayKey(r.at), (n.get(dayKey(r.at)) ?? 0) + 1);
  for (const [day, c] of Object.entries(practice ?? {})) n.set(day, (n.get(day) ?? 0) + (Number(c) || 0));
  return Array.from({length: DAYS}, (_, i) => n.get(dayKey(now - (DAYS - 1 - i) * DAY)) ?? 0);
}

export default function ParentSheets({data, everyone}: {data: AdminData; everyone: AdminData}) {
  const {query} = useLocation();
  const want = query.get('s') ?? '';
  const all = want === 'all';
  // (From a student's page while another class is picked: that student's own class, never someone else's sheet.)
  const far = !want || all || data.students.some((s) => s.uid === want) ? undefined : everyone.students.find((s) => s.uid === want);
  const sheets = useSheets(far ? forClass(everyone, far.profile.class ?? '') : data);
  const at = sheets && want && !all ? sheets.findIndex((s) => s.student.uid === want) : 0;
  const one = sheets?.[at];
  // (The name a saved PDF gets.)
  const title = !one ? '' : all ? `${one.cls} сурагч бүрийн дүн` : `${one.student.profile.name} ${one.cls}`.trim();
  useEffect(() => {
    if (!title) return;
    const was = document.title;
    document.title = title;
    return () => {
      document.title = was;
    };
  }, [title]);
  if (!sheets) return <Loading small />;
  if (!one) return <p className="text-neutral-400">{want && !all ? 'Энэ сурагч олдсонгүй. Бүртгэл нь хаагдсан байж болно.' : 'Энэ ангид сурагч алга.'}</p>;
  const href = (s: string) => `/admin/report?view=parents&s=${s}`;
  const step = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-neutral-900 text-neutral-200 hover:bg-neutral-800';
  const to = (i: number) => sheets[(i + sheets.length) % sheets.length].student;
  return (
    <section data-parent-sheets className="space-y-4">
      <h2 className="sr-only">Эцэг эхэд өгөх хуудас</h2>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {!all && (
          <Link href={href(to(at - 1).uid)} aria-label={`Өмнөх: ${to(at - 1).profile.name}`} className={step}>
            <ArrowLeft size={18} />
          </Link>
        )}
        <select
          aria-label="Сурагч"
          value={all ? 'all' : one.student.uid}
          onChange={(e) => navigate(href(e.target.value))}
          className="min-h-11 min-w-0 max-w-full flex-1 basis-[160px] rounded-xl border border-neutral-700 bg-neutral-900 px-3 sm:max-w-xs"
        >
          {sheets.map((s) => (
            <option key={s.student.uid} value={s.student.uid}>
              {s.student.profile.name}
            </option>
          ))}
          <option value="all">Бүх сурагч ({sheets.length})</option>
        </select>
        {!all && (
          <Link href={href(to(at + 1).uid)} aria-label={`Дараах: ${to(at + 1).profile.name}`} className={step}>
            <ArrowRight size={18} />
          </Link>
        )}
        {!all && <SendButton key={one.student.uid} text={messageOf(one)} />}
        <p className="w-full text-sm text-neutral-400">{all ? 'Хэвлэхэд сурагч бүр тусдаа хуудсанд гарна.' : 'Зөвхөн энэ сурагчийн дүн. Бүгдийг нэг дор хэвлэх бол «Бүх сурагч»-ийг сонго.'}</p>
      </div>
      {(all ? sheets : [one]).map((s) => (
        <SheetCard key={s.student.uid} s={s} />
      ))}
    </section>
  );
}

/** «12.24», without the weekday. */
export const day = (at: number) => dayLabel(at).replace(/ \(.*/, '');

// What a parent reads is kind: what the child did comes first, and what isn't done «wasn't managed yet». Nothing untrue is said;
// the plain words and every percent stay in the teacher's own tables.
const GENTLE: Record<Row['state'], string> = {not: 'Орж амжаагүй', wait: 'Хараахан эхлээгүй', short: 'Дуусгаж амжаагүй', part: 'Эхэлсэн', late: 'Хожуу дуусгасан', done: 'Дуусгасан'};
const NOT_YET = 'орж амжаагүй байна';

/** The sheet's three numbers. A low share of right answers is told as how many were right. */
function factsOf({tasks, right, judged, days}: Sheet) {
  const done = tasks.filter((t) => isDone(t.row)).length;
  const total = tasks.reduce((n, t) => n + t.row.total, 0);
  const count = tasks.reduce((n, t) => n + t.row.count, 0);
  const active = days.filter(Boolean).length;
  const pct = pctOf(right, judged) ?? 0;
  return {
    done,
    active,
    solved: Math.max(judged, count),
    facts: [
      !tasks.length
        ? {label: 'Даалгавар', value: '—', more: 'өгөөгүй байна'}
        : done
          ? {label: 'Даалгавар', value: `${done}/${tasks.length}`, more: total ? `дуусгасан, ${count}/${total} бодлого бодсон` : 'дуусгасан'}
          : count
            ? {label: 'Даалгавар', value: `${count}`, more: 'бодлого бодсон'}
            : {label: 'Даалгавар', value: '—', more: NOT_YET},
      judged < ENOUGH || !right
        ? {label: 'Эхний удаадаа зөв', value: '—', more: judged ? `${judged} бодлого бодсон` : NOT_YET}
        : pct >= 50
          ? {label: 'Эхний удаадаа зөв', value: `${pct}%`, more: `${judged} бодлогоос ${right}`}
          : {label: 'Эхний удаадаа зөв', value: `${right}`, more: `бодсон ${judged} бодлогоос`},
      active ? {label: 'Хичээллэсэн өдөр', value: `${active}`, more: `сүүлийн ${DAYS} өдрөөс`} : {label: 'Хичээллэсэн өдөр', value: '—', more: NOT_YET},
    ],
  };
}

/** One or two sentences on what goes well, only what the numbers say; `none`: nothing has been done on the site yet. */
function kindOf(s: Sheet): {text: string; none: boolean} {
  const {done, active, solved} = factsOf(s);
  const [before, last] = [s.weeks[s.weeks.length - 2], s.weeks[s.weeks.length - 1]];
  if (!solved && !done && !active && !last && !s.words) return {text: `Хараахан ${NOT_YET}. ${isNewYear() ? 'Шинэ оноос хамт эхэлье.' : 'Хамт эхэлье.'}`, none: true};
  const {good} = goodAndWeak(s.topics);
  const said = [
    s.tasks.length > 0 && done === s.tasks.length && 'Даалгавраа бүгдийг дуусгасан.',
    before && last && last.pct - before.pct >= 5 ? `Тестийн дүн нь ахисан: өмнө нь ${Math.round(before.pct)}%, одоо ${Math.round(last.pct)}%.` : last && last.pct >= 80 && 'Тестээ сайн өгсөн.',
    active >= 12 && 'Тогтмол хичээллэж байна.',
    good.length > 0 && `«${good[0].title.replace(/\.$/, '')}» сэдвийг сайн ойлгосон.`,
    solved > 0 && `${solved} бодлого бодсон байна.`,
    s.words > 0 && `Англи хэлний ${s.words} үг сурсан.`,
    'Эхлэл тавигдсан, цаашид үргэлжлүүлэхэд нь дэмжээрэй.',
  ].filter((x) => typeof x === 'string');
  return {text: said.slice(0, 2).join(' '), none: false};
}

/** The sheet as a message, for a parent who couldn't come. */
function messageOf(s: Sheet) {
  const {student, cls, tasks, topics, weeks, tests} = s;
  const last = weeks[weeks.length - 1];
  const {facts} = factsOf(s);
  const {text, none} = kindOf(s);
  const {good, weak} = goodAndWeak(topics);
  return [
    `${student.profile.name}${cls ? `, ${cls} анги` : ''}. Математикийн дүн, ${formatDate(Date.now()).split(' ')[0]}`,
    text,
    '',
    ...(none
      ? [tasks.length > 0 && 'Даалгавар:', ...tasks.map((t) => `• ${t.title} (${day(t.due)} ${t.over ? 'дууссан' : 'хүртэл'})`)]
      : [
          tasks.length ? `Даалгавар: ${facts[0].value === '—' ? '' : `${facts[0].value} `}${facts[0].more}` : 'Даалгавар: одоогоор алга',
          ...tasks.map((t) => `• ${t.title} (${day(t.due)} ${t.over ? 'дууссан' : 'хүртэл'}): ${GENTLE[t.row.state].toLowerCase()}${t.row.count > 0 && !isDone(t.row) ? `, ${t.row.count}/${t.row.total} бодсон` : ''}`),
          '',
          facts[1].value !== '—' && `Эхний удаадаа зөв: ${facts[1].value} (${facts[1].more})`,
          last ? `Тестийн дундаж: ${Math.round(last.pct)}% (${day(last.at)})` : 'Тест: өгч амжаагүй байна',
          tests.length > 0 && `Сүүлд өгсөн тест: ${tests.map((t) => `${t.title} ${t.score}/${t.total}`).join(', ')}`,
          facts[2].value !== '—' && `Хичээллэсэн өдөр: ${facts[2].value} (${facts[2].more})`,
          good.length > 0 && `Сайн байгаа: ${good.map((t) => t.title).join(', ')}`,
          weak.length > 0 && `Цаашид давтах: ${weak.map((t) => t.title).join(', ')}`,
        ]),
    isNewYear() && `\n${GREETING}.`,
  ]
    .filter((l) => l !== false)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** On a phone its own «share» sheet opens (Messenger, a text message); on a computer the text is copied. */
function SendButton({text}: {text: string}) {
  const [state, setState] = useState<'' | 'copied' | 'shown'>('');
  const send = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({text});
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('shown');
    }
  };
  return (
    <>
      <button onClick={send} data-send className="flex min-h-11 items-center gap-2 rounded-full bg-neutral-900 px-4 text-sm text-neutral-200 hover:bg-neutral-800">
        <Send size={16} /> Мессежээр явуулах
      </button>
      <span role="status" className="text-sm text-green-300">
        {state === 'copied' && 'Хуулсан. Мессеждээ буулга.'}
      </span>
      {state === 'shown' && <textarea readOnly aria-label="Мессежийн текст" value={text} rows={8} onFocus={(e) => e.target.select()} className="w-full rounded-xl border border-neutral-700 bg-neutral-900 p-3 text-sm" />}
    </>
  );
}

const goodAndWeak = (topics: Sheet['topics']) => ({
  good: topics.filter((t) => t.pct >= 70).slice(0, 3),
  weak: topics
    .filter((t) => t.pct < 50)
    .slice(-3)
    .reverse(),
});

const soft = 'text-neutral-400 print:text-neutral-600';

function SheetCard({s}: {s: Sheet}) {
  const {student, tasks, weeks, tests, days, topics} = s;
  const {active, facts} = factsOf(s);
  const {text, none} = kindOf(s);
  const {good, weak} = goodAndWeak(topics);
  const last = weeks[weeks.length - 1];
  // One page of paper each: with many assignments everything is printed smaller, and the lines for notes go.
  const many = tasks.length > 5;
  const fit = tasks.length > 12 ? 'print:[zoom:0.65]' : tasks.length > 9 ? 'print:[zoom:0.72]' : many ? 'print:[zoom:0.84]' : tasks.length > 2 ? 'print:[zoom:0.9]' : 'print:[zoom:0.96]';
  return (
    <article data-parent-sheet={student.uid} className={`break-after-page rounded-2xl bg-neutral-900 p-4 last:break-after-auto sm:p-6 print:rounded-none print:bg-white print:p-0 ${fit}`}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-neutral-700 pb-3 print:border-neutral-400">
        <div className="min-w-0">
          <h3 className="text-2xl font-bold [overflow-wrap:anywhere]">{student.profile.name}</h3>
          <p className={`text-sm ${soft}`}>{[s.cls && `${s.cls} анги`, 'математикийн дүн', formatDate(Date.now())].filter(Boolean).join(' · ')}</p>
        </div>
        <NewYear className="text-sm sm:mt-1.5" />
      </header>
      <p className="mt-4 rounded-xl bg-blue-500/10 px-4 py-3 font-medium [overflow-wrap:anywhere] print:mt-3 print:bg-transparent print:p-0" data-kind>
        {text}
      </p>
      {!none && (
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3 print:mt-3 print:grid-cols-3">
          {facts.map((f) => (
            <Fact key={f.label} {...f} />
          ))}
        </dl>
      )}
      <Part title="Даалгавар">
        {tasks.length ? (
          <ul className="divide-y divide-neutral-800 text-sm print:divide-neutral-300">
            {tasks.map((t) => (
              <li key={t.id} className="flex break-inside-avoid flex-wrap items-center gap-x-4 gap-y-1 py-2 print:py-1.5">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block font-medium [overflow-wrap:anywhere]">{t.title}</span>
                  <span className={`block text-xs ${soft}`}>
                    {dayLabel(t.due)} {t.over ? 'дууссан' : 'хүртэл'}
                  </span>
                </span>
                {!none && (
                  <span className="w-44 max-w-full shrink-0">
                    <span className={isDone(t.row) ? 'text-green-300 print:text-green-800' : t.row.count > 0 ? '' : soft}>{GENTLE[t.row.state]}</span>
                    {t.row.count > 0 && !isDone(t.row) && (
                      <>
                        <span className={soft}>
                          , {t.row.count}/{t.row.total} бодсон
                        </span>
                        <Bar row={{...t.row, state: 'part'}} />
                      </>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={`text-sm ${soft}`}>Одоогоор даалгавар алга.</p>
        )}
      </Part>
      {!none && (
        <div className="grid gap-x-10 sm:grid-cols-2 print:grid-cols-2">
          <Part title="Тест">
            {weeks.length ? (
              <>
                <ul className="flex items-end gap-3" aria-label="Долоо хоног бүрийн тестийн дундаж">
                  {weeks.map((w) => (
                    <li key={w.at} className="w-12 text-center text-xs tabular-nums">
                      <span className="font-semibold">{Math.round(w.pct)}%</span>
                      <span aria-hidden className="mx-auto mt-1 flex h-16 w-6 items-end">
                        <span className="block w-full rounded-t bg-[#3987e5] [print-color-adjust:exact]" style={{height: `${Math.max(3, w.pct)}%`}} />
                      </span>
                      <span className={`mt-1 block border-t border-neutral-700 pt-1 print:border-neutral-400 ${soft}`}>{day(w.at)}</span>
                    </li>
                  ))}
                </ul>
                <p className={`mt-2 text-sm ${soft}`}>
                  Долоо хоног бүрийн дундаж.{last.cls !== null && last.pct >= last.cls && ` Сүүлийнх нь ${Math.round(last.pct)}%, ангийн дундаж ${Math.round(last.cls)}%.`}
                </p>
                {tests.length > 0 && (
                  <p className="mt-1 text-sm">
                    Сүүлд өгсөн тест:{' '}
                    {tests.map((t, i) => (
                      <Fragment key={t.title}>
                        <span className="whitespace-nowrap tabular-nums">
                          {t.title} {t.score}/{t.total}
                        </span>
                        {i < tests.length - 1 && ', '}
                      </Fragment>
                    ))}
                  </p>
                )}
              </>
            ) : (
              <p className={`text-sm ${soft}`}>Тест өгч амжаагүй байна.</p>
            )}
          </Part>
          <Part title={`Сүүлийн ${DAYS} өдөр`}>
            <div className="flex max-w-md gap-[3px]" role="img" aria-label={`${DAYS} өдрөөс ${active}-д нь бодлого бодсон`}>
              {days.map((n, i) => (
                <span key={i} className={`h-5 min-w-0 flex-1 rounded-[3px] [print-color-adjust:exact] ${n ? 'bg-[#3987e5]' : 'bg-neutral-800 print:bg-neutral-200'}`} />
              ))}
            </div>
            <p className={`mt-1.5 text-sm ${soft}`}>
              Будсан нь бодлого бодсон өдөр, баруун захынх нь өнөөдөр.{s.undated && ' Өмнөх долоо хоногуудын тестийн өдөр ороогүй.'}{s.words > 0 && ` Англи хэлний ${s.words} үг сурсан.`}
            </p>
          </Part>
        </div>
      )}
      {(good.length > 0 || weak.length > 0) && (
        <Part title="Сэдвүүд">
          <div className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 print:grid-cols-2">
            {good.length > 0 && <Topics title="Сайн байгаа" items={good} />}
            {weak.length > 0 && <Topics title="Цаашид давтах" items={weak} bare />}
          </div>
        </Part>
      )}
      {!many && (
        <div className="mt-4 hidden print:block">
          <p className="text-sm font-semibold">Тэмдэглэл</p>
          <div className="mt-7 border-b border-neutral-400" />
          <div className="mt-8 border-b border-neutral-400" />
        </div>
      )}
    </article>
  );
}

function Fact({label, value, more}: {label: string; value: string; more: string}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 sm:block print:block">
      <dt className="w-full text-sm">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
      <dd className={`text-sm ${soft}`}>{more}</dd>
    </div>
  );
}

function Part({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="mt-5 break-inside-avoid print:mt-4">
      <h4 className="mb-1.5 font-semibold">{title}</h4>
      {children}
    </section>
  );
}

function Topics({title, items, bare}: {title: string; items: {id: string; title: string; pct: number}[]; bare?: boolean}) {
  return (
    <div>
      <p className={soft}>{title}</p>
      <ul>
        {items.map((t) => (
          <li key={t.id} className="flex justify-between gap-3 py-0.5">
            <span className="[overflow-wrap:anywhere]">{t.title}</span>
            {!bare && <span className="tabular-nums">{t.pct}%</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
