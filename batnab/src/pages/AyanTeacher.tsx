// The season's page as the teacher has it: loaded with it only for them (pages/Ayan has what the two share).
import {Clapperboard} from 'lucide-react';
import {lazy, Suspense, useCallback, useMemo, useState} from 'react';
import Avatar from '../components/Avatar';
import {dotted} from '../components/Ayan';
import {GiftBox} from '../components/Gift';
import GiftOpen from '../components/GiftOpen';
import {ClassTown, TownView} from '../components/IceTown';
import Loading from '../components/Loading';
import WinterRoad, {type Mate} from '../components/WinterRoad';
import {CARDS, DAYS, feastNow, FEASTS, firstQuests, freshLong, GIFTS, iceStage, levelOf, LEVELS, phase, POINTS, reachedOf, season, startsAt, STONES, type Feast, type Phase} from '../lib/ayan';
import {pickClass, useClasses, usePickedClass} from '../lib/classes';
import {shownName, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {useAllUsers} from '../lib/students';
import {useNow} from '../lib/time';
import {useAllDays} from './admin/data';
import {byLevel, Cards, COLUMNS, Crown, CROWN, DAY, keepSeen, Long, Parts, seenAt, Sledding, Stage, Title, Today, Under, useRoad} from './Ayan';

const Opening = lazy(() => import('../components/Opening'));
const SAMPLE = {name: 'Сурагч', username: 'sample', photo: 'avatar:fox'} as unknown as Profile;
/** The teacher's: the same road, with a class on it and nothing of it kept secret, to try out at any level (nothing is written); how it opens; and how far each student is. */
export default function AyanTeacher({profile}: {profile: Profile | null}) {
  const now = useNow(60_000);
  const p = phase(now);
  const settings = useSettings();
  const games = settings?.games !== false;
  const me = profile?.photo ? profile : {...SAMPLE, ...(profile?.name ? {name: shownName(profile)} : {})};
  const [level, setLevel] = useState(0);
  const [opened, setOpened] = useState(0);
  const [opening, setOpening] = useState<number[] | null>(null);
  // (/ayan?film: at once, from a link.)
  const [film, setFilm] = useState(() => new URLSearchParams(location.search).has('film'));
  // (A feast tried out: its first day.)
  const [feast, setFeast] = useState<Feast | null>(null);
  const day = feast ? startsAt + feast.from * DAY : now;
  const points = level ? GIFTS[level - 1].at : 0;
  // (All below it opened, but the last one: to be opened here.)
  const open = (2 ** Math.max(0, level - 1) - 1) | (opened & (2 ** level - 1));
  const waiting = level && !(open & (1 << (level - 1))) ? [level - 1] : [];
  const {road, pick, setPicked, chapter, setChapter, part} = useRoad(points, open, 'on', true);
  const press = useCallback((i: number) => (waiting.includes(i) ? setOpening([i]) : setPicked({level: i})), [waiting, setPicked]);
  const [toured] = useState(() => seenAt('teacher'));
  const long = freshLong(games, !!settings?.classGoal);
  const sled = long.find((q) => q.id === 'sled');
  const all = useGoing();
  const mates = useMemo(() => (all ? byLevel(all.going) : undefined), [all]);
  return (
    <>
      <div className="-mx-gut -mt-4 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-2xl">
        <WinterRoad ref={road} points={points} open={open} known me={me} pick={'level' in pick ? pick.level : -1} onPick={press} onChapter={setChapter} quick tour={toured === null} onToured={() => keepSeen('teacher', 0)} hold={!!opening || film} mates={mates} feast={feastNow(day)?.id} ice={iceStage(day)}>
          <Title p={phase(day)} now={day} points={level ? points : undefined} />
        </WinterRoad>
      </div>
      <Under p={phase(day)} now={day} points={level ? points : undefined} />
      <Parts chapter={chapter} pick={pick} open={open} crown onPick={part} />
      <div className={COLUMNS}>
        <div className="space-y-3 lg:col-start-2">
          {'set' in pick && pick.set === CROWN ? <Crown points={points} open={open} me={me} onOpen={setOpening} /> : <Stage pick={pick} points={points} open={open} known me={me} mates={'level' in pick ? mates?.[pick.level] : undefined} onOpen={setOpening} />}
          <div className="rounded-2xl bg-neutral-900 p-4" data-try={level}>
            <label htmlFor="ayan-try" className="flex items-baseline justify-between gap-3 text-sm font-semibold">
              Сурагч шиг туршиж үзэх <span className="tabular-nums text-neutral-400">{level > LEVELS ? `Титэм ${level - LEVELS}/${STONES.length}` : `Level ${level}`}</span>
            </label>
            <input id="ayan-try" type="range" min={0} max={GIFTS.length} value={level} onChange={(e) => (setLevel(Number(e.target.value)), setPicked(null))} className="mt-2 h-11 w-full accent-blue-500" />
            {waiting.length > 0 && (
              <button type="button" onClick={() => setOpening(waiting)} className="btn btn-quiet press mt-1 w-full">
                <GiftBox level={waiting[0]} size={24} /> Бэлгийг нь нээж үзэх
              </button>
            )}
            <div role="group" aria-label="Зам аль өдөр ямар харагдах" className="mt-2 flex flex-wrap gap-2">
              {[null, ...FEASTS].map((f) => (
                <button key={f?.id ?? 'day'} type="button" aria-pressed={feast === f} onClick={() => (setFeast(f), window.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}))} className="chip">
                  {f?.name ?? 'Энгийн өдөр'}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-neutral-900 p-4">
            <button type="button" onClick={() => setFilm(true)} className="btn btn-main press w-full" data-film>
              <Clapperboard size={18} aria-hidden /> Нээлтийн видеог үзэх
            </button>
            <p className="type-sub mt-2">
              {dotted(season.from)}-наас сурагч анх ороход нь нэг удаа гарна.
              {p === 'soon' && ' Тэр хүртэл бэлэг, шинэ зүйлс сурагчдад харагдахгүй.'}
            </p>
          </div>
        </div>
        <div className="space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Students now={now} all={all} />
          {settings?.classGoal && <Towns p={p} level={level} />}
          <Today p="soon" quests={firstQuests(games)} a={null} now={now} />
          {sled && <Sledding q={sled} me={profile} />}
          <Long p="soon" quests={long.filter((q) => q.id !== 'town' && q !== sled)} />
        </div>
        <div className="lg:col-start-2">
          <Cards open={CARDS} p={p ?? 'soon'} now={now} />
        </div>
      </div>
      {film && (
        <Suspense fallback={null}>
          <Opening me={me} onClose={() => setFilm(false)} />
        </Suspense>
      )}
      {opening && <GiftOpen levels={opening} me={me} live={false} onClose={() => (setOpened((v) => opening.reduce((b, i) => b | (1 << i), v)), setOpening(null))} />}
    </>
  );
}
/** Every class's ice town (the picked class's, large); before the season, how one grows with the try-out's level. */
function Towns({p, level}: {p: Phase; level: number}) {
  const classes = useClasses();
  const picked = usePickedClass();
  const one = classes?.find((c) => c.id === picked) ?? (classes?.length === 1 ? classes[0] : undefined);
  if ((p !== 'on' && p !== 'over') || !classes?.length) return <TownView p={level ? 'on' : 'soon'} count={Math.round((100 * level) / LEVELS)} size={25} today={[]} mine={false} />;
  if (one) return <ClassTown key={one.id} cls={one.id} name={one.name} p={p} />;
  return (
    <section>
      <h2 className="type-section">Ангиудын мөсөн хотхон</h2>
      <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3">
        {classes.map((c) => (
          <li key={c.id}>
            <ClassTown cls={c.id} name={c.name} p={p} onPick={() => pickClass(c.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
interface Going extends Mate {
  cls?: string;
  days: number;
  points: number;
  level: number;
}
/** The picked class's students (or everyone's): how many, and those who have begun, the furthest first (null while loading). */
function useGoing(): {n: number; going: Going[]} | null {
  const users = useAllUsers();
  const stats = useAllDays();
  const cls = usePickedClass();
  return useMemo(() => {
    if (!users || !stats) return null;
    const all = Object.entries(users)
      .filter(([, u]) => !u.disabled && u.username && u.class && (!cls || u.class === cls))
      .map(([uid, u]): Going => {
        const days = Object.keys(stats[uid]?.days ?? {}).filter((d) => d >= season.from && d <= season.to).length;
        const points = Math.max(stats[uid]?.ayan?.[season.id] ?? 0, days * POINTS.day);
        return {uid, name: u.name ?? shownName(u), photo: u.photo ?? null, cls: u.class, days, points, level: levelOf(points)};
      });
    return {n: all.length, going: all.filter((r) => r.points > 0).sort((x, y) => y.points - x.points || x.name.localeCompare(y.name))};
  }, [users, stats, cls]);
}
function Students({now, all}: {now: number; all: ReturnType<typeof useGoing>}) {
  const classes = useClasses();
  const picked = usePickedClass();
  const past = Math.max(1, Math.min(DAYS, Math.ceil((now - startsAt) / DAY)));
  const daily = (all?.going.reduce((n, r) => n + r.days, 0) ?? 0) / past;
  return (
    <section>
      <h2 className="type-section">Сурагчид</h2>
      {now < startsAt ? (
        <p className="type-sub mt-1">{dotted(season.from)}-нд эхэлсний дараа хэн хэддүгээр level дээр яваа нь энд, зам дээр гарна.</p>
      ) : (
        <>
          {!!classes && classes.length > 1 && (
            <div role="group" aria-label="Анги" className="mt-2 flex flex-wrap gap-2">
              {[{id: '', name: 'Бүх анги'}, ...classes].map((c) => (
                <button key={c.id} type="button" aria-pressed={picked === c.id} onClick={() => pickClass(c.id)} className="chip">
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {!all ? (
            <Loading small />
          ) : (
            <p className="type-sub mt-3" data-ayan-class={all.going.length}>
              {all.n} сурагчаас {all.going.length} нь явж байна.{all.going.length > 0 && ` Өдөрт дунджаар ${daily.toFixed(1).replace('.0', '')} сурагч дасгал хийсэн.`}
            </p>
          )}
          {!!all?.going.length && (
            <ol className="mt-3 divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
              {all.going.map((r) => (
                <li key={r.uid} className="flex items-center gap-3 px-4 py-2.5">
                  <Avatar name={r.name} photo={r.photo} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium [overflow-wrap:anywhere]">{r.name}</span>
                    <span className="type-sub block">
                      {!picked && `${classes?.find((c) => c.id === r.cls)?.name ?? 'Анги'}, `}
                      {r.days} өдөр, {r.points} оноо
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{reachedOf(r.points) > LEVELS ? `Титэм ${reachedOf(r.points) - LEVELS}/${STONES.length}` : `Level ${r.level}`}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
