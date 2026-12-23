import {ChevronDown, ChevronRight, RefreshCw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import {ProgressChart, useWeeks} from '../components/Progress';
import SkillBreakdown from '../components/SkillBreakdown';
import {isPerfect, PerfectBadge, perfectText} from '../components/Perfect';
import {formatDuration} from '../lib/attempt';
import {grade, percent, useKeys} from '../lib/keys';
import {formatDate, useMyResults} from '../lib/results';
import {skillStats} from '../lib/skills';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {TESTS, testInfo} from '../tests';
import {untilReset} from '../lib/week';

/** The attempts shown before «Бүгдийг харах». */
const FIRST = 6;

/** Where a number will be while its key is still on the way. */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-800 align-middle ${className}`} />;

/** With no test this week yet: how the weeks before went (the page would say nothing till the first test). */
function PastWeeks({uid}: {uid: string}) {
  const weeks = useWeeks(uid, [], {});
  return weeks?.length ? (
    <div className="mt-6" data-past-weeks>
      <ProgressChart points={weeks} />
    </div>
  ) : null;
}

export default function MyResults() {
  const session = useSession();
  const results = useMyResults();
  const keys = useKeys(results ? results.map((r) => r.test) : []);
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  // «Бүгдийг харах» goes once it is tapped: keyboard focus moves on to the first row it added, not to the top of the page.
  useEffect(() => {
    if (all) list.current?.querySelectorAll('a')[FIRST]?.focus();
  }, [all]);

  if (session.ready && !session.user) return <LockedNote text="Дүнгээ харахын тулд нэвтэрнэ үү." />;
  if (session.ready && !session.profile) return <InactiveNote />;

  const graded = (results ?? []).map((r) => ({r, g: grade(r.answers, keys[r.test], testInfo(r.test)!.count)}));
  const taken = TESTS.filter((t) => graded.some((x) => x.r.test === t.id));
  // The newest graded attempt at each test: what the student knows now.
  const latest = taken
    .map((t) => graded.filter((x) => x.r.test === t.id && x.g).sort((a, b) => b.r.at - a.r.at)[0])
    .filter((x) => !!x)
    .map((x) => ({test: x.r.test, answers: x.r.answers, key: keys[x.r.test], g: x.g!}));
  const latestScore = latest.reduce((a, x) => ({score: a.score + x.g.score, total: a.total + x.g.total}), {score: 0, total: 0});
  // A verdict from some of the keys would be a false one: it waits for all.
  const keysKnown = taken.every((t) => keys[t.id] !== undefined);
  const shown = all ? graded : graded.slice(0, FIRST);

  return (
    <div data-results className="mx-auto max-w-3xl py-4 sm:py-6">
      <PageHeader title="Миний дүнгүүд" />
      <p className="type-sub flex items-center gap-1.5">
        <RefreshCw size={14} className="shrink-0" /> Энэ долоо хоногийн дүн. Шинэчлэгдэхэд {untilReset()} үлдлээ.
      </p>
      {results === null ? (
        <Loading what="Дүнг ачаалж байна…" small />
      ) : !results.length ? (
        <div className="mt-6">
          <p className="type-sub">Энэ долоо хоногт тест өгөөгүй байна.</p>
          <Link href="/" className="btn btn-main mt-3">
            Тест өгөх
          </Link>
          {session.user && <PastWeeks uid={session.user.uid} />}
        </div>
      ) : (
        <>
          <h2 className="type-section mb-2 mt-4">Оролдлогууд</h2>
          <ul ref={list} data-results-list className="rows">
            {shown.map(({r, g}) => (
              <li key={r.id}>
                <Link href={`/review/${r.test}/${r.id}`} className="row px-1 hover:bg-neutral-900">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                    <div className="min-w-0 flex-1 basis-36">
                      <p className="flex flex-wrap items-center gap-x-2 font-semibold">
                        {testInfo(r.test)?.title ?? r.test} {isPerfect(g) && <PerfectBadge kind="test" />}
                      </p>
                      <p className="type-sub">
                        {formatDate(r.at)} • {formatDuration(r.seconds)}
                      </p>
                    </div>
                    <p className="text-right">
                      {g ? (
                        <>
                          <span className="text-lg font-bold">
                            {g.score}/{g.total}
                          </span>
                          <span className="ml-2 text-sm text-neutral-400">{percent(g)}%</span>
                        </>
                      ) : keys[r.test] === undefined ? (
                        <Pulse className="h-6 w-20" />
                      ) : (
                        <span className="text-sm text-neutral-400">Түлхүүр хүлээж байна</span>
                      )}
                    </p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-neutral-500" />
                </Link>
              </li>
            ))}
          </ul>
          {graded.length > FIRST && !all && (
            <button
              type="button"
              data-results-more
              onClick={() => setAll(true)}
              className="btn btn-quiet mt-2 w-full"
            >
              Бүгдийг харах ({graded.length}) <ChevronDown size={16} aria-hidden className="shrink-0" />
            </button>
          )}

          {keysKnown && latest.length > 0 && (
            <div className="card mt-3">
              <h2 className="type-section">Юуг давтах вэ</h2>
              <p className="type-sub">Тест бүрийн сүүлийн оролдлогоор.</p>
              <SkillBreakdown stats={skillStats(latest)} percent={Math.round((latestScore.score / Math.max(1, latestScore.total)) * 100)} notebook fold />
            </div>
          )}

          {graded.length > 1 && (
            <details className="card group mt-3 py-0">
              <summary className="hit type-section flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
                Тест тус бүрээр
                <ChevronDown size={18} aria-hidden className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="divide-y divide-neutral-800 pb-2">
                {taken.map((t) => {
                  const mine = graded.filter((x) => x.r.test === t.id);
                  const best = mine.reduce<number | null>((b, x) => (x.g && (b === null || percent(x.g) > b) ? percent(x.g) : b), null);
                  const perfect = mine.some((x) => isPerfect(x.g));
                  return (
                    <li key={t.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
                      <span className="min-w-0 text-sm font-medium">{t.title}</span>
                      <span className="flex items-baseline gap-3">
                        <span className={`text-lg font-bold ${perfect ? perfectText('test') : ''}`}>
                          {keys[t.id] === undefined ? <Pulse className="h-5 w-12" /> : best === null ? '—' : `${best}%`}
                        </span>
                        <span className="text-sm text-neutral-400">шилдэг · {mine.length} удаа</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
