import {CheckCircle2, ChevronDown, NotebookPen, RotateCcw, Sparkles} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {InactiveNote, LockedNote} from '../components/Notices';
import NextUp from '../components/NextUp';
import {MistakeItem, mistakeExists, mistakeLabel, mistakeTopic, useLastSeen} from '../components/Practice';
import {choiceAt, useKeys} from '../lib/keys';
import {addMistakes, isDue, LAST_BOX, reopen, STEPS, useMistakes, whenNext, WHYS, type Mistake, type Why} from '../lib/mistakes';
import {useMyResults} from '../lib/results';
import {isStudent, useSession} from '../lib/session';
import {useStats} from '../lib/stats';
import {dayLabel, serverNow} from '../lib/time';
import {forClassOf, readKey, useMarks, useProgress, useTopics, verdict} from '../lib/topics';
import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';

const PAGE = 3;
const when = whenNext;

type Tab = 'due' | 'all' | 'learned' | 'notes';

/**
 * /mistakes: the mistakes notebook. Due problems first; each solved right comes back later, until it is learned (the
 * last time on a similar problem). By topic, why they went wrong, the learned ones and one's own notes to look back on.
 */
export default function Mistakes() {
  const session = useSession();
  const uid = isStudent(session) ? session.user!.uid : undefined;
  const mistakes = useMistakes(uid);
  const topics = useTopics();
  const stats = useStats(uid);
  const [tab, setTab] = useState<Tab>('due');
  // A topic picked: just its problems, in every tab.
  const [topic, setTopic] = useState<string | null>(null);
  // A learned problem (or one with a note) opened to look at again.
  const [opened, setOpened] = useState<string | null>(null);
  // Every problem due during this visit stays on screen (with its outcome) once solved, though no longer due.
  const [kept, setKept] = useState<string[]>([]);
  const find = useLastSeen(mistakes);
  useEffect(() => {
    if (!mistakes) return;
    const now = serverNow();
    const ids = mistakes.filter((m) => isDue(m, now)).map((m) => m.id);
    setKept((k) => (ids.every((id) => k.includes(id)) ? k : [...new Set([...k, ...ids])]));
  }, [mistakes]);
  const [shown, setShown] = useState(PAGE);
  // Whether any reason was given when the page was read (set below).
  const [hadWhy, setHadWhy] = useState<boolean>();
  // The reason behind 3 or more problems still in the notebook, as it was when the page was read (null: none).
  const [common, setCommon] = useState<Why | null>();
  // Those problems being reviewed (null: not), each with whether it was due when «Давтах» was pressed.
  const [review, setReview] = useState<{id: string; due: boolean}[] | null>(null);
  // How each of them was answered first in that review.
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [more, setMore] = useState(PAGE);
  useBackfill(uid, mistakes);
  const testIds = [...new Set((mistakes ?? []).filter((m) => m.s === 't').map((m) => m.t))];
  const keys = useKeys(testIds);

  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote />;
  if (!uid) return session.admin ? <p className="py-24 text-center text-neutral-400">Энэ хуудас сурагчдынх.</p> : <InactiveNote blocked={!!session.profile?.disabled} />;
  // Until the notebook and topics are read, the page's frame shows and only the list waits.
  const ready = !!mistakes && !!topics;
  const ms = mistakes ?? [];
  const ts = topics ?? [];

  const now = serverNow();
  const there = ready ? ms.filter((m) => mistakeExists(m, ts)) : [];
  const inTopic = (m: Mistake) => !topic || mistakeTopic(m, ts).key === topic;
  const list = there.filter((m) => !m.done && inTopic(m)).sort((a, b) => a.next - b.next || a.at - b.at);
  const learned = there.filter((m) => !!m.done && inTopic(m)).sort((a, b) => b.done! - a.done!);
  const notes = there.filter((m) => !!m.note && inTopic(m)).sort((a, b) => b.at - a.at);
  // Oldest mistakes first, in an order that stays put while they are solved (solving one moves its `next`).
  const due = [...new Set([...kept, ...list.filter((m) => isDue(m, now)).map((m) => m.id)])]
    .map(find)
    .filter((m): m is Mistake => !!m && mistakeExists(m, ts) && inTopic(m))
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const dueCount = list.filter((m) => isDue(m, now)).length;
  // By topic: the problems still in the notebook, most first.
  const byTopic = new Map<string, {name: string; n: number}>();
  for (const m of there.filter((x) => !x.done)) {
    const t = mistakeTopic(m, ts);
    byTopic.set(t.key, {name: t.name, n: (byTopic.get(t.key)?.n ?? 0) + 1});
  }
  const chips = [...byTopic.entries()].sort((a, b) => b[1].n - a[1].n);
  // Why they went wrong (as the student said), most first, with a word on the commonest.
  const whys = WHYS.map(([id, name, tip]) => ({id, name, tip, n: there.filter((m) => m.why === id).length}))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  // The box below comes for reasons only if there was one when the page was read: the first one, picked on a card
  // under it, would push that card down.
  if (ready && hadWhy === undefined) setHadWhy(whys.length > 0);
  // The line under the tiles, decided once for the same reason.
  const waiting = there.filter((m) => !m.done);
  if (ready && common === undefined) {
    const most = WHYS.map(([id]) => ({id, n: waiting.filter((m) => m.why === id).length})).sort((a, b) => b.n - a.n)[0];
    setCommon(most.n >= 3 ? most.id : null);
  }
  const same = waiting.filter((m) => m.why === common);
  const [, commonName, commonTip] = WHYS.find((w) => w[0] === common) ?? [];
  const toggleReview = () => {
    if (review) return setReview(null);
    setTopic(null);
    setMore(PAGE);
    setAnswers({});
    // Due ones first, then the rest; the oldest mistake first in each.
    setReview(same.map((m) => ({id: m.id, due: isDue(m, now), at: m.at})).sort((a, b) => Number(b.due) - Number(a.due) || a.at - b.at || a.id.localeCompare(b.id)));
  };
  const reviewing = (review ?? []).flatMap(({id, due}) => {
    const m = find(id);
    return m && mistakeExists(m, ts) ? [{m, due}] : [];
  });
  const right = reviewing.filter(({m}) => answers[m.id]).length;
  // Due today in all topics.
  const dueAll = waiting.filter((m) => isDue(m, now)).length;
  const pickTopic = (key: string | null) => {
    setTopic(key);
    setReview(null);
  };
  const learnedCount = Math.max(stats?.learned ?? 0, there.filter((m) => m.done).length);
  const tile = (t: Tab, label: string, value: number, tone = '') => (
    <button
      type="button"
      onClick={() => {
        setTab(t);
        setReview(null);
      }}
      aria-pressed={!review && tab === t}
      className={`hit min-h-[44px] min-w-0 rounded-2xl px-1.5 py-3 text-center sm:p-4 ${!review && tab === t ? 'bg-blue-500/15 ring-1 ring-blue-500/70' : 'bg-neutral-900 hover:bg-neutral-800'}`}
    >
      {ready ? <p className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</p> : <p className="mx-auto my-1 h-6 w-6 animate-pulse rounded bg-neutral-800" aria-hidden />}
      <p className="text-xs text-neutral-400">{label}</p>
    </button>
  );
  // (No notes yet: nothing to go to.)
  const withNotes = tab === 'notes' || there.some((m) => !!m.note);
  const whyName = (m: Mistake) => WHYS.find((w) => w[0] === m.why)?.[1];

  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-6">
      <PageHeader title="Алдааны дэвтэр" />
      <details className="group type-sub">
        <summary className="hit cursor-pointer list-none hover:text-neutral-200 [&::-webkit-details-marker]:hidden">
          Алдсан бодлого энд цуглаж, дахин{' '}
          <span className="whitespace-nowrap">
            гарна. <ChevronDown size={16} aria-hidden className="inline transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </span>
        </summary>
        <p className="pb-1 pt-1">
          Маргааш, 3, 7 хоногийн дараа дахин гарна. {STEPS} удаа зөв бодвол «Сурсан»-д орно.
        </p>
      </details>

      {/* All across where the names fit whole, else two by two (a small phone, big text). */}
      <div className="@container mt-4">
        <div className={`grid grid-cols-2 gap-2 sm:gap-3 ${withNotes ? '@[20rem]:grid-cols-4' : '@[16rem]:grid-cols-3'}`}>
          {tile('due', 'Өнөөдөр давтах', dueCount)}
          {tile('all', 'Дэвтэрт', there.filter((m) => !m.done).length)}
          {tile('learned', 'Сурсан', learnedCount, learnedCount ? 'text-green-400' : '')}
          {withNotes && tile('notes', 'Тэмдэглэл', notes.length)}
        </div>
      </div>

      {ready && common && (same.length > 0 || !!review) && (
        <div className="mt-3 rounded-2xl bg-neutral-900 py-2 pl-4 pr-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="min-w-0 text-sm [overflow-wrap:anywhere]">
              {commonName}: <b className="tabular-nums">{review ? reviewing.length : same.length}</b> алдаа
            </p>
            <button type="button" onClick={toggleReview} aria-label={review ? 'Буцах' : `Давтах: ${commonName}`} className="btn btn-quiet press">
              {review ? 'Буцах' : 'Давтах'}
            </button>
          </div>
          {review && <p className="py-1 pr-2 text-sm text-neutral-300">{commonTip}</p>}
        </div>
      )}

      {ready && (chips.length > 1 || (hadWhy && whys.length > 0) || !!topic) && (
        <details className="group mt-3 rounded-2xl bg-neutral-900 text-sm">
          <summary className="hit flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 py-2 font-medium [&::-webkit-details-marker]:hidden">
            <span>Шүүлтүүр ба шалтгаан</span>
            {topic && <span className="min-w-0 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs text-blue-100 [overflow-wrap:anywhere]">{byTopic.get(topic)?.name ?? 'Сэдэв'}</span>}
            <ChevronDown size={16} className="ml-auto shrink-0 text-neutral-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-4 pb-4">
            {(chips.length > 1 || !!topic) && (
              <div className="-mx-gut flex gap-2 overflow-x-auto px-gut py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Сэдвээр шүүх">
                <button
                  type="button"
                  onClick={() => pickTopic(null)}
                  aria-pressed={!topic}
                  className="chip"
                >
                  Бүх сэдэв
                </button>
                {chips.map(([key, c]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pickTopic(topic === key ? null : key)}
                    aria-pressed={topic === key}
                    className="chip"
                  >
                    {c.name} · <b className="tabular-nums">{c.n}</b>
                  </button>
                ))}
              </div>
            )}
            {whys.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-neutral-300">Миний алдааны шалтгаан</p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  {whys.map((w) => (
                    <span key={w.id}>
                      {w.name} <b className="tabular-nums">{w.n}</b>
                    </span>
                  ))}
                </p>
                <p className="mt-2 text-neutral-300">💡 {whys[0].tip}</p>
              </div>
            )}
          </div>
        </details>
      )}

      {!ready && <Loading small what="Бодлогуудыг ачаалж байна…" />}

      {ready && review && (
        <div className="mt-5 space-y-6">
          {reviewing.slice(0, more).map(({m, due}) => (
            // One not due when pressed is practice: nothing counted.
            <MistakeItem
              key={m.id}
              m={m}
              topics={ts}
              testKey={m.s === 't' ? keys[m.t] : undefined}
              stats={stats}
              practice={due ? undefined : true}
              onDone={(ok) => setAnswers((a) => (m.id in a ? a : {...a, [m.id]: ok}))}
            />
          ))}
          {reviewing.length > more && (
            <button onClick={() => setMore((n) => n + PAGE)} className="btn btn-quiet press w-full">
              Дараагийн {Math.min(PAGE, reviewing.length - more)} бодлого ({reviewing.length - more} үлдсэн)
            </button>
          )}
          {reviewing.length > 0 && reviewing.every(({m}) => m.id in answers) && (
            <div className="space-y-3" data-mistakes-end>
              <p className="rounded-2xl bg-neutral-900 px-4 py-3 font-semibold" role="status">
                {reviewing.length} бодлого давтлаа{right ? `, ${right === reviewing.length ? 'бүгд' : `${right} нь`} зөв` : ''}.
              </p>
              {dueAll ? (
                <button
                  type="button"
                  onClick={() => {
                    // Only those left: the ones just answered would come first.
                    setKept(waiting.filter((m) => isDue(m, now)).map((m) => m.id));
                    setShown(PAGE);
                    setTab('due');
                    setReview(null);
                    scrollTo({top: 0});
                  }}
                  className="btn btn-main press w-full"
                >
                  Өнөөдөр давтах {dueAll} бодлого
                </button>
              ) : (
                <NextUp uid={uid} not="/mistakes" />
              )}
            </div>
          )}
        </div>
      )}

      {ready && !review && tab === 'due' &&
        (!due.length ? (
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-neutral-900 p-8 text-center">
              <Sparkles size={28} className="mx-auto text-amber-300" />
              <p className="mt-3 font-semibold">{list.length ? 'Өнөөдөр давтах бодлого алга' : 'Дэвтэр хоосон байна'}</p>
              <p className="mt-1 text-sm text-neutral-400">
                {list.length ? 'Дараагийн давталт ' + when(list[0].next, now) + '.' : 'Алдсан бодлого энд нэмэгдэнэ.'}
              </p>
            </div>
            <NextUp uid={uid} not="/mistakes" />
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {due.slice(0, shown).map((m) => (
              <MistakeItem key={m.id} m={m} topics={ts} testKey={m.s === 't' ? keys[m.t] : undefined} stats={stats} />
            ))}
            {due.length > shown && (
              <button onClick={() => setShown((n) => n + PAGE)} className="btn btn-quiet press w-full">
                Дараагийн {Math.min(PAGE, due.length - shown)} бодлого ({due.length - shown} үлдсэн)
              </button>
            )}
            {due.length <= shown && !dueAll && (
              <div className="space-y-3" data-mistakes-end>
                <p className="rounded-2xl bg-neutral-900 px-4 py-3 font-semibold" role="status">
                  Өнөөдрийн давталт дууслаа.{list.length > 0 && ` Дараагийнх нь ${when(list[0].next, now)}.`}
                </p>
                <NextUp uid={uid} not="/mistakes" />
              </div>
            )}
          </div>
        ))}

      {ready && !review && tab === 'all' && (
        <ul className="mt-5 divide-y divide-neutral-800 rounded-2xl bg-neutral-900">
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-medium [overflow-wrap:anywhere]">{mistakeLabel(m, ts)}</span>
                <span className="block text-xs text-neutral-500">
                  {mistakeTopic(m, ts).name} · {when(m.next, now)}
                  {m.why && ` · ${whyName(m)}`}
                </span>
                {m.note && <span className="mt-1 block text-xs text-amber-100/90 [overflow-wrap:anywhere]">📝 {m.note}</span>}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="flex gap-0.5" aria-hidden>
                  {Array.from({length: LAST_BOX + 1}, (_, i) => (
                    <span key={i} className={`h-1.5 w-4 rounded-full ${i < m.box ? 'bg-violet-400' : 'bg-neutral-700'}`} />
                  ))}
                </span>
                <span className="text-xs tabular-nums text-neutral-400">
                  {m.box}/{STEPS} шат
                </span>
              </span>
            </li>
          ))}
          {!list.length && <li className="px-4 py-6 text-center text-sm text-neutral-400">Дэвтэр хоосон байна.</li>}
        </ul>
      )}

      {ready && !review && (tab === 'learned' || tab === 'notes') && (
        <div className="mt-5 space-y-3">
          {tab === 'learned' && learnedCount > learned.length && !topic && (
            <p className="text-xs text-neutral-500">Хуучин сурсан {learnedCount - learned.length} бодлого энд гарахгүй.</p>
          )}
          {(tab === 'learned' ? learned : notes).map((m) => (
            <div key={m.id} className="rounded-2xl bg-neutral-900">
              <button
                type="button"
                onClick={() => setOpened(opened === m.id ? null : m.id)}
                aria-expanded={opened === m.id}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-4 py-3 text-left hover:bg-neutral-800/50"
              >
                {m.done ? <CheckCircle2 size={18} className="shrink-0 text-green-400" /> : <NotebookPen size={18} className="shrink-0 text-neutral-400" />}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium [overflow-wrap:anywhere]">{mistakeLabel(m, ts)}</span>
                  <span className="block text-xs text-neutral-500">
                    {mistakeTopic(m, ts).name}
                    {m.done ? ` · сурсан ${dayLabel(m.done)}` : ` · давтах ${when(m.next, now)}`}
                    {m.why && ` · ${whyName(m)}`}
                  </span>
                  {m.note && opened !== m.id && <span className="mt-1 block whitespace-pre-wrap text-sm text-amber-100 [overflow-wrap:anywhere]">📝 {m.note}</span>}
                </span>
                <ChevronDown size={16} className={`shrink-0 text-neutral-500 transition-transform ${opened === m.id ? 'rotate-180' : ''}`} />
              </button>
              {opened === m.id && (
                <div className="space-y-3 border-t border-neutral-800 p-3">
                  {/* Keyed: once it is no longer due, the card starts again as practice. */}
                  <MistakeItem key={m.done || !isDue(m, now) ? 'practice' : 'due'} m={m} topics={ts} testKey={m.s === 't' ? keys[m.t] : undefined} stats={stats} practice={!!m.done || !isDue(m, now)} />
                  {m.done && (
                    <button type="button" onClick={() => void reopen(m)} className="btn btn-quiet press">
                      <RotateCcw size={15} /> Дахин дэвтэрт оруулах
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {!(tab === 'learned' ? learned : notes).length && (
            <p className="rounded-2xl bg-neutral-900 px-4 py-6 text-center text-sm text-neutral-400">
              {tab === 'learned'
                ? `${STEPS} шатаа давсан бодлого энд орно.`
                : 'Тэмдэглэл бодлогын доорх «Тэмдэглэл» товчоор орно.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Mistakes made before the notebook existed (or on another device): this week's wrong test answers and wrong first
 * answers in topics go in once per visit. Only the missing ones: a learned one stays learned.
 */
function useBackfill(uid: string | undefined, mistakes: Mistake[] | null) {
  const results = useMyResults();
  const topics = useTopics();
  const progress = useProgress(uid);
  const marks = useMarks(uid);
  const session = useSession();
  const keys = useKeys(results ? results.map((r) => r.test) : []);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !uid || !mistakes || !results || !topics || !progress || !marks) return;
    if (results.some((r) => keys[r.test] === undefined)) return;
    done.current = true;
    (async () => {
      const items: {s: 'p' | 't'; t: string; q: string}[] = [];
      for (const r of results) {
        const key = keys[r.test];
        if (!key) continue;
        for (let qi = 0; qi < r.answers.length; qi++) {
          const a = choiceAt(r.answers, qi);
          const k = choiceAt(key, qi);
          if (a !== null && k !== null && a !== k) items.push({s: 't', t: r.test, q: String(qi)});
        }
      }
      for (const t of topics.filter((x) => forClassOf(x, session.profile?.class))) {
        for (const p of t.problems) {
          const mine = progress[t.id]?.[p.id];
          if (!mine) continue;
          const key = await readKey(t.id, p.id).catch(() => null);
          if (verdict(mine.a, key, marks[t.id]?.[p.id]) === false) items.push({s: 'p', t: t.id, q: p.id});
        }
      }
      await addMistakes(items, mistakes, true);
    })().catch(() => {});
  }, [uid, mistakes, results, topics, progress, marks, keys, session.profile?.class]);
}
