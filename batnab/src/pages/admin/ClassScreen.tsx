// The report's «Том дэлгэцэд» (/admin/report?view=screen): the class as a whole, for a room of parents. No name is on it, and a mean
// only of three or more, so nobody's own mark can be told. The same four parts fill the screen one at a time in the show.
import {Presentation} from 'lucide-react';
import {useState, type ReactNode} from 'react';
import Loading from '../../components/Loading';
import {Stage, type Part} from '../../components/Stage';
import NewYear from '../../components/NewYear';
import {formatDate} from '../../lib/results';
import {dayLabel} from '../../lib/time';
import {useAllMarks, useAllProgress, useTopics} from '../../lib/topics';
import {mean, type AdminData} from './data';
import {day, DAYS, useSheets, WEEKS} from './ParentSheets';
import {isDone, useTaskRows, type TaskRows} from './TaskReport';
import {pctOf, topicScores, useAllTopicKeys} from './WeakTopics';

const DAY = 86_400_000;
/** Fewer than this isn't «the class». */
const FEW = 3;
const BLUE = 'bg-[#3987e5] [print-color-adjust:exact]';
const soft = 'text-neutral-400 print:text-neutral-600';

export default function ClassScreen({data, name}: {data: AdminData; name: string}) {
  const [at, setAt] = useState<number | null>(null);
  const sheets = useSheets(data);
  const tasks = useTaskRows(data);
  const topics = useClassTopics(data);
  if (!sheets || !tasks || !topics) return <Loading small />;
  if (!sheets.length) return <p className="text-neutral-400">Энэ ангид сурагч алга.</p>;
  const title = name ? `${name} анги` : 'Бүх анги';

  const weeks = [...new Set(sheets.flatMap((s) => s.weeks.map((w) => w.at)))]
    .sort((a, b) => a - b)
    .flatMap((w) => {
      const all = sheets.flatMap((s) => s.weeks.filter((x) => x.at === w).map((x) => x.pct));
      return all.length >= FEW ? [{at: w, pct: mean(all)!, n: all.length}] : [];
    })
    .slice(-WEEKS);
  const active = Array.from({length: DAYS}, (_, i) => sheets.filter((s) => s.days[i]).length);

  // (In the show it is read from the back of the room: larger, so fewer assignments fit.)
  const big = at !== null;
  const part = (name: string, body: ReactNode): Part => ({name, body: big ? <div className="[zoom:1.3]">{body}</div> : body});
  const parts = [
    part('Даалгавар', <Tasks tasks={tasks} most={big ? 4 : 5} />),
    part('Тест', <Weeks weeks={weeks} tall={big} />),
    part('Идэвх', <Days active={active} of={sheets.length} tall={big} />),
    part('Сэдвүүд', <Topics topics={topics} />),
  ];
  if (big) return <Stage label={`${title}, ангийн дүн`} parts={parts} at={at} onAt={setAt} foot={<><span>{title} · {sheets.length} сурагч</span> <NewYear className="ml-4" /></>} />;
  return (
    <section data-class-screen className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className={`text-sm ${soft}`}>
            {formatDate(Date.now())} · {sheets.length} сурагч · нэр гарахгүй
          </p>
          <NewYear className="mt-1 text-sm" />
        </div>
        <button type="button" onClick={() => setAt(0)} className="btn btn-main press hidden md:inline-flex print:hidden" data-show>
          <Presentation size={18} /> Дэлгэц дүүргэх
        </button>
      </header>
      <div className="gap-4 lg:columns-2 print:columns-2 print:gap-8 print:[zoom:0.85]">
        {parts.map((p) => (
          <section key={p.name} aria-label={p.name} className="mb-4 break-inside-avoid rounded-2xl bg-neutral-900 p-4 sm:p-6 print:mb-8 print:bg-white print:p-0">
            <h3 className="mb-4 text-lg font-bold">{p.name}</h3>
            {p.body}
          </section>
        ))}
      </div>
    </section>
  );
}

/** Each topic three or more have begun: the class's first answers that were right, the best first. */
function useClassTopics(data: AdminData) {
  const topics = useTopics();
  const progress = useAllProgress();
  const keys = useAllTopicKeys();
  const marks = useAllMarks();
  if (!topics || !progress || !keys || !marks) return null;
  const students = data.students.filter((s) => !s.profile.disabled);
  return topicScores(students, topics, progress, keys, marks)
    .filter((t) => t.started >= FEW && t.judged)
    .map((t) => ({id: t.topic.id, title: t.topic.title, pct: pctOf(t.right, t.judged)!}))
    .sort((a, b) => b.pct - a.pct);
}

const None = ({children}: {children: ReactNode}) => <p className={soft}>{children}</p>;

function Tasks({tasks, most}: {tasks: TaskRows[]; most: number}) {
  if (!tasks.length) return <None>Одоогоор даалгавар алга.</None>;
  return (
    <>
      <ul className="space-y-5">
        {tasks.slice(0, most).map(({a, title, over, rows}) => {
          const done = rows.filter(isDone).length;
          const begun = rows.filter((r) => r.state === 'part' || r.state === 'short').length;
          const bits = [
            {n: done, word: 'дуусгасан', look: BLUE},
            {n: begun, word: over ? 'дуусгаж амжаагүй' : 'эхэлсэн', look: `${BLUE} opacity-45`},
            {n: rows.length - done - begun, word: over ? 'орж амжаагүй' : 'хараахан эхлээгүй', look: 'bg-neutral-700 [print-color-adjust:exact] print:bg-neutral-300'},
          ].filter((b) => b.n);
          return (
            <li key={a.id} className="break-inside-avoid">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{title}</span>
                <span className={`text-sm ${soft}`}>
                  {dayLabel(a.due)} {over ? 'дууссан' : 'хүртэл'}
                </span>
              </p>
              <span aria-hidden className="mt-1.5 flex h-4 gap-0.5 overflow-hidden rounded">
                {bits.map((b) => (
                  <span key={b.word} className={b.look} style={{flexGrow: b.n}} />
                ))}
              </span>
              <span className="mt-1.5 flex flex-wrap gap-x-5 text-sm">
                {bits.map((b) => (
                  <span key={b.word} className="flex items-center gap-1.5">
                    <span aria-hidden className={`h-2.5 w-2.5 rounded-sm ${b.look}`} />
                    <span>
                      <b className="tabular-nums">{b.n}</b> {b.word}
                    </span>
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {tasks.length > most && <p className={`mt-4 text-sm ${soft}`}>Хугацаа нь хамгийн ойр {most} нь. Нийт {tasks.length} даалгавартай.</p>}
    </>
  );
}

function Weeks({weeks, tall}: {weeks: {at: number; pct: number; n: number}[]; tall: boolean}) {
  const last = weeks[weeks.length - 1];
  if (!last) return <None>Гурав ба түүнээс олон сурагч өгсөн тест одоогоор алга.</None>;
  const before = weeks[weeks.length - 2];
  return (
    <>
      <p>
        <b className="text-4xl tabular-nums">{Math.round(last.pct)}%</b> <span className={soft}>сүүлийн долоо хоногийн дундаж{before && ` (өмнөх нь ${Math.round(before.pct)}%)`}</span>
      </p>
      <ul className="mt-3 flex items-end" aria-label="Долоо хоног бүрийн тестийн дундаж">
        {weeks.map((w) => (
          <li key={w.at} className="min-w-0 flex-1 text-center text-sm tabular-nums">
            <span className={`flex flex-col items-center justify-end border-b border-neutral-700 print:border-neutral-400 ${tall ? 'h-60' : 'h-44'}`}>
              <span className="font-semibold">{Math.round(w.pct)}%</span>
              <span aria-hidden className={`mt-1 block w-3/4 max-w-16 rounded-t ${BLUE}`} style={{height: `${Math.max(2, w.pct * 0.85)}%`}} />
            </span>
            <span className="mt-1.5 block">{day(w.at)}</span>
            <span className={`block text-xs ${soft}`}>{w.n} сурагч</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Days({active, of, tall}: {active: number[]; of: number; tall: boolean}) {
  const each = Math.round(active.reduce((a, b) => a + b, 0) / DAYS);
  const top = Math.max(...active);
  if (!top) return <None>Сүүлийн {DAYS} өдөрт бодлого бодсон сурагч алга.</None>;
  const from = Date.now() - (DAYS - 1) * DAY;
  return (
    <>
      <p>
        <b className="text-4xl tabular-nums">{each}</b> <span className={soft}>сурагч өдөрт дунджаар бодлого боддог (нийт {of})</span>
      </p>
      <div role="img" aria-label={`Сүүлийн ${DAYS} өдөр. Хамгийн олондоо ${top} сурагч нэг өдөр бодсон.`} className={`mt-5 flex items-end gap-0.5 border-b border-neutral-700 sm:gap-1 print:border-neutral-400 ${tall ? 'h-52' : 'h-36'}`}>
        {active.map((n, i) => (
          <span key={i} title={`${day(from + i * DAY)}: ${n} сурагч`} className="flex h-full min-w-0 flex-1 items-end">
            <span className={`block w-full rounded-t-sm ${n ? BLUE : ''}`} style={{height: `${(n / of) * 100}%`}} />
          </span>
        ))}
      </div>
      <p className={`mt-1.5 flex justify-between text-sm tabular-nums ${soft}`}>
        <span>{day(from)}</span>
        <span>өнөөдөр</span>
      </p>
      <p className="mt-2 text-sm">Багана бүр нэг өдөр. Хамгийн олондоо {top} сурагч нэг өдөр бодсон.</p>
    </>
  );
}

function Topics({topics}: {topics: {id: string; title: string; pct: number}[]}) {
  if (!topics.length) return <None>Гурав ба түүнээс олон сурагч бодсон сэдэв одоогоор алга.</None>;
  // A few: all of them. More: the best three, and of the others those the class still finds hard, the hardest first.
  const few = topics.length <= 4;
  const good = few ? topics : topics.slice(0, 3);
  const weak = few ? [] : topics.slice(3).filter((t) => t.pct < 70).slice(-3).reverse();
  const list = (title: string, items: typeof topics) =>
    items.length > 0 && (
      <div>
        {title && <h4 className={`mb-2 text-sm ${soft}`}>{title}</h4>}
        <ul className="space-y-3">
          {items.map((t) => (
            <li key={t.id}>
              <span className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 [overflow-wrap:anywhere]">{t.title}</span>
                <b className="tabular-nums">{t.pct}%</b>
              </span>
              <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-neutral-800 [print-color-adjust:exact] print:bg-neutral-200">
                <span className={`block h-full rounded-full ${BLUE}`} style={{width: `${t.pct}%`}} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <>
      <div className="space-y-6">
        {list(few ? '' : 'Хамгийн сайн', good)}
        {list('Дахин давтах', weak)}
      </div>
      <p className={`mt-4 text-sm ${soft}`}>Хувь нь эхний удаадаа зөв бодсон хэмжээ.</p>
    </>
  );
}
