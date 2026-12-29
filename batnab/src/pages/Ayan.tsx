import {BookOpen, Check, ChevronRight, ClipboardList, Clapperboard, Flame, Gamepad2, Image, Languages, NotebookPen, Share2, Snowflake, Users, type LucideIcon} from 'lucide-react';
import {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import Avatar from '../components/Avatar';
import {dotted} from '../components/Ayan';
import {EventRow, useEvents} from '../components/EventMenu';
import {GiftBox, LookCard, Secret} from '../components/Gift';
import {Treasure} from '../components/FrameOrnament';
import GiftOpen from '../components/GiftOpen';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import IceTown from '../components/IceTown';
import PalCard from '../components/Pal';
import SledPicture from '../components/SledPicture';
import Stars from '../components/Stars';
import WearButton from '../components/WearButton';
import WinterRoad, {useMatePics, type Mate, type RoadHandle} from '../components/WinterRoad';
import {goToPart, useAnchor} from '../lib/anchor';
import {CARDS, CHAPTERS, daysTo, endsAt, factsOf, feastAhead, feastNow, hasCrown, hasSet, iceStage, isDone, isSurprise, knownSet, levelOf, LEVELS, nextGift, nextStep, openGifts, PART, phase, POINTS, reachedOf, season, setOf, starsOf, startsAt, STONES, towardNext, useAyan, useMates, useStart, type Ayan, type Fact, type Gives, type LongQuest, type Phase, type Quest} from '../lib/ayan';
import {useRoster} from '../lib/lead';
import {askOpening, useArrival, useOpeningAhead} from '../lib/opening';
import {isUploaded} from '../lib/ownPhoto';
import {wantPush} from '../lib/pushBar';
import {Link} from '../lib/router';
import {isStudent, shownName, useSession, type Profile} from '../lib/session';
import {dueLeft, nextTask} from '../lib/tasks';
import {serverNow, useNow} from '../lib/time';

export const DAY = 86_400_000;
const ICONS: Record<string, LucideIcon> = {day: Flame, days: Flame, topic: BookOpen, game: Gamepad2, words: Languages, either: Gamepad2, fixed: NotebookPen, task: ClipboardList, pal: Users};

/** What is picked: a level (0: the first), or a whole part of the road. */
type Pick = {level: number} | {set: number};

// ---- the scene, with its title ----

const HEX = 'M33 3L62 20V54L33 71L4 54V20Z';
/** A crystal with the student's level in it; its edge fills with gold on the way to the next. Pressed: their road as a picture. */
function LevelBadge({points, onPicture}: {points: number; onPicture?: () => void}) {
  const level = levelOf(points);
  const look = 'relative flex h-[74px] w-[66px] shrink-0 flex-col items-center justify-center';
  const inside = (
    <>
      <svg viewBox="0 0 66 74" className="absolute inset-0" aria-hidden>
        <path d={HEX} fill="#1d3f9a" />
        <path d="M33 3L62 20L33 37L4 20Z" fill="#8ed8ff" opacity=".5" />
        <path d="M33 37L62 20V54L33 71Z" fill="#0c1c55" opacity=".55" />
        <path d="M33 3L4 20V54L11 50V24Z" fill="#ffffff" opacity=".28" />
        <path d={HEX} fill="none" stroke="#dff3ff" strokeWidth="4" strokeLinejoin="round" opacity=".55" />
        <path d={HEX} fill="none" stroke="#ffc53d" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.round(towardNext(points) * 100)} 200`} />
      </svg>
      <span className="relative text-[11px] font-bold leading-none" style={{color: '#dff3ff'}}>
        Level
      </span>
      <span className="relative mt-0.5 text-[26px] font-extrabold leading-none tabular-nums" style={{color: '#ffffff'}}>
        {level}
      </span>
    </>
  );
  if (!onPicture)
    return (
      <span className={look} data-level={level}>
        {inside}
      </span>
    );
  return (
    <button type="button" onClick={onPicture} aria-label={`Level ${level}. Замаа зураг болгох`} title="Замаа зураг болгох" className={`${look} press pointer-events-auto rounded-2xl`} data-level={level}>
      {inside}
      <span className="absolute -bottom-[7px] -right-[5px] flex h-[28px] w-[28px] items-center justify-center rounded-full" style={{background: '#ffffff', color: '#1d3f9a'}} aria-hidden>
        <Share2 size={15} strokeWidth={2.5} />
      </span>
    </button>
  );
}

const span = `${dotted(season.from)}–${dotted(season.to)}`;
const left = (p: Phase, now: number) => {
  if (p === 'soon') {
    const n = daysTo(startsAt, now);
    return n > 1 ? `${n} өдрийн дараа эхэлнэ` : 'Маргааш эхэлнэ';
  }
  if (p !== 'on') return 'Дууссан';
  const feast = feastNow(now);
  if (feast) return feast.id === 'ice' ? `${feast.name}: дасгалын оноо, карт хоёр дахин` : 'Өнөөдөр дасгалын оноо, карт хоёр дахин';
  const n = daysTo(endsAt, now);
  return n > 1 ? `${n} өдөр үлдсэн` : 'Сүүлийн өдөр';
};

/** What the title says under itself. */
const says = (p: Phase, now: number, points?: number): [string, string] => {
  if (p !== 'on' || points === undefined) return [span, left(p, now)];
  const next = nextStep(points);
  return [next ? `${nextGift(points)} хүртэл ${next.at - points} оноо` : 'Титэм бүтэн боллоо', left(p, now)];
};
/** The scene's title over its sky (`dates`: only when it is). (With large text only the name is there; the lines are under the scene, `Under`.) */
export function Title({p, now, points, dates, onPicture}: {p: Phase; now: number; points?: number; dates?: boolean; onPicture?: () => void}) {
  const [a, b] = says(p, now, points);
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
      {/* (The close shadow: a snowflake falling behind a letter doesn't take it away.) */}
      <div className="min-w-0" style={{textShadow: '0 0 3px rgba(5,10,31,0.95), 0 0 2px rgba(5,10,31,0.8), 0 1px 10px rgba(5,10,31,0.55)'}}>
        <h1 className="text-[min(1.875rem,13cqw)] font-extrabold leading-none tracking-tight @max-[22rem]:text-[min(1.6875rem,13cqw)] sm:text-4xl">{season.name}</h1>
        {/* (At the top of the road the student's pin is right beside them.) */}
        <p className={`mt-2 text-sm font-medium leading-snug @max-[14rem]:hidden ${points !== undefined && levelOf(points) === LEVELS ? 'max-w-[9.5rem] sm:max-w-none' : ''}`} style={{color: '#dbe7ff'}} data-ayan-left>
          {a}
          {!dates && (
            <>
              <br />
              {b}
            </>
          )}
        </p>
      </div>
      {points !== undefined && <LevelBadge points={points} onPicture={onPicture} />}
    </div>
  );
}
export const Under = ({p, now, points}: {p: Phase; now: number; points?: number}) => (
  <p className="mt-6 hidden text-sm @max-[14rem]:block">{says(p, now, points).join('. ')}</p>
);

/** The crown (after the last level) comes after the road's three parts. */
export const CROWN = CHAPTERS.length;
const GEM_COLORS = ['#2dd4bf', '#f43f5e', '#3b82f6', '#c4b5fd', '#fbbf24'];
/** The road's three parts: pressed, the road goes there, and the card under it wears everything of it. (`crown`: then the crown.) */
export function Parts({chapter, pick, open, crown, onPick}: {chapter: number; pick: Pick; open: number; crown?: boolean; onPick: (c: number) => void}) {
  return (
    <div className={`ay-in mt-3 grid gap-2 @max-[14rem]:grid-cols-1 ${crown ? 'grid-cols-4 @max-[19rem]:grid-cols-2' : 'grid-cols-3'}`} role="group" aria-label="Замын хэсгүүд">
      {[...CHAPTERS, ...(crown ? ['Титэм'] : [])].map((name, c) => {
        const of = c === CROWN ? STONES.length : PART;
        const got = Array.from({length: of}, (_, i) => c * PART + i).filter((i) => open & (1 << i)).length;
        const on = 'set' in pick && pick.set === c;
        return (
          <button
            key={name}
            type="button"
            onClick={() => onPick(c)}
            aria-pressed={on}
            data-part={c}
            className={`press flex min-h-14 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-sm font-semibold ${on ? 'bg-neutral-800 ring-2 ring-blue-400' : chapter === c ? 'bg-neutral-800' : 'bg-neutral-900 text-neutral-300'}`}
          >
            {name}
            <span className="mt-1 flex gap-[3px]" aria-hidden>
              {Array.from({length: of}, (_, i) => (
                <i key={i} className="block h-1.5 w-1.5 rounded-full bg-neutral-600" style={i < got ? {background: c === CROWN ? GEM_COLORS[i] : '#f59e0b'} : undefined} />
              ))}
            </span>
            <span className="sr-only">{`${got}/${of} нээсэн`}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The picked gift on the student's own card, and what to do with it now. (A surprise stays closed; `known`: not for the teacher.) */
export function Stage({pick, points, open, known, me, live, mates, onOpen}: {pick: Pick; points: number; open: number; known?: boolean; me: Profile; live?: boolean; mates?: Mate[]; onOpen?: (levels: number[]) => void}) {
  const set = 'set' in pick;
  const step = set ? null : season.steps[pick.level];
  const [first, n] = set ? [pick.set * PART, PART] : [pick.level, 1];
  const secret = !known && Array.from({length: n}, (_, i) => first + i).some((i) => isSurprise(i, open));
  // (A part worn whole leaves an uploaded picture as it is, and puts on the rest.)
  const {avatar, ...looks}: Gives = set ? (known ? setOf(pick.set) : knownSet(pick.set, open)) : step!.gives;
  const gives: Gives = avatar && !(set && isUploaded(me.photo)) ? {...looks, avatar} : looks;
  const level = levelOf(points);
  const opened = set ? hasSet(open, pick.set) : !!(open & (1 << pick.level));
  const waiting = !set && !opened && pick.level < level;
  const title = set ? `${CHAPTERS[pick.set]}: бүтэн загвар` : secret ? 'Гэнэтийн бэлэг' : step!.name;
  const got = set ? Array.from({length: PART}, (_, i) => pick.set * PART + i).filter((i) => open & (1 << i)).length : 0;
  const says = set ? (opened ? '8 бэлгийг нь бүгдийг нээсэн' : `8 бэлгээр бүрдэнэ${secret ? ', нэг нь гэнэтийн' : ''}.${got ? ` Нээсэн: ${got}.` : ''}`) : waiting ? `Level ${pick.level + 1}, нээгээгүй байна` : opened ? `Level ${pick.level + 1}` : points > 0 ? `Level ${pick.level + 1} хүртэл ${step!.at - points} оноо` : `Level ${pick.level + 1}, ${step!.at} оноо`;
  return (
    <section aria-labelledby="ayan-gift" className="rounded-2xl bg-neutral-900 p-3" data-stage={set ? `set${pick.set}` : pick.level + 1}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1" aria-live="polite">
        <div className="min-w-0 flex-1 basis-40">
          <h2 id="ayan-gift" className="font-semibold leading-snug [overflow-wrap:anywhere]">
            {title}
          </h2>
          <p className="type-sub">{says}</p>
        </div>
        {waiting && onOpen ? (
          <button type="button" onClick={() => onOpen([(pick as {level: number}).level])} className="btn btn-quiet press">
            Нээх
          </button>
        ) : opened && live !== undefined ? (
          <WearButton key={JSON.stringify(gives)} gives={gives} me={me} live={live} />
        ) : null}
      </div>
      {secret && !set ? (
        <div className="mt-3 flex min-h-[172px] flex-col items-center justify-center gap-3 rounded-2xl px-4 py-5 text-center text-sm" style={{background: 'linear-gradient(#16225c, #35509f)', color: '#ffffff'}} data-surprise={first + 1}>
          <Secret size={88} />
        </div>
      ) : (
        <LookCard gives={gives} me={me} className="mt-3 border border-neutral-800" />
      )}
      {mates && <Here key={set ? '' : pick.level} mates={mates} />}
    </section>
  );
}

/** The crown's treasures, one for every 60 points after the last level: the crown with them on the student's own picture, and which are had. */
export function Crown({points, open, me, live, onOpen}: {points: number; open: number; me: Profile; live?: boolean; onOpen: (gifts: number[]) => void}) {
  const [picked, setPicked] = useState<number | null>(null);
  const reached = reachedOf(points);
  const has = (n: number) => !!(open & (1 << (LEVELS + n - 1)));
  const got = STONES.filter((_, i) => has(i + 1)).length;
  // (Shown at first as it is, or with all of them before there is any.)
  const n = picked ?? (got || STONES.length);
  const gives = STONES[n - 1].gives;
  const next = STONES[Math.max(0, reached - LEVELS)];
  return (
    <section aria-labelledby="ayan-gift" className="rounded-2xl bg-neutral-900 p-3" data-stage="crown">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="crown-case" style={{'--gem': `${GEM_COLORS[n - 1]}8c`} as CSSProperties} aria-hidden>
          <Avatar key={n} name={shownName(me)} photo={me.photo} frame={gives.frame} size={92} />
        </span>
        <div className="min-w-0 flex-1 basis-36" aria-live="polite">
          <h2 id="ayan-gift" className="font-semibold leading-snug">
            Титмийн 5 эрдэнэ
          </h2>
          <p className="type-sub mt-0.5">{reached < LEVELS ? `Level ${LEVELS}-ийн дараа 60 оноо бүрд нэг нь нээгдэнэ.` : next ? `Дараагийнх хүртэл ${next.at - points} оноо` : got < STONES.length ? 'Сүүлийнх нь ирлээ. Нээгээрэй.' : 'Бүгд нээгдсэн'}</p>
          {has(n) && live !== undefined && (
            <div className="mt-2 flex">
              <WearButton key={n} gives={gives} me={me} live={live} />
            </div>
          )}
        </div>
      </div>
      <div role="group" aria-label="Эрдэнүүд" className="mt-3 grid grid-cols-5 gap-1 @max-[14rem]:grid-cols-2">
        {STONES.map((s, i) => {
          const waiting = LEVELS + i < reached && !has(i + 1);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => (waiting ? onOpen([LEVELS + i]) : setPicked(i + 1))}
              aria-pressed={n === i + 1}
              aria-label={`${s.name}, ${has(i + 1) ? 'нээсэн' : waiting ? 'нээгээгүй бэлэг' : 'хүрээгүй'}`}
              data-stone={has(i + 1) ? 'open' : waiting ? 'gift' : 'locked'}
              className={`press flex flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-xs font-medium ${n === i + 1 ? 'bg-neutral-800 ring-2 ring-blue-400' : 'hover:bg-neutral-800'}`}
            >
              <span className="relative flex h-[42px] w-[42px] items-center justify-center">
                {waiting ? <GiftBox level={LEVELS + i} size={42} live /> : <Treasure n={i + 1} size={38} className={has(i + 1) ? '' : 'opacity-50'} />}
                {has(i + 1) && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full" style={{background: '#16a34a', color: '#ffffff'}}>
                    <Check size={12} strokeWidth={4} />
                  </span>
                )}
              </span>
              {NAMES[i]}
            </button>
          );
        })}
      </div>
    </section>
  );
}
const NAMES = ['Оюу', 'Шүр', 'Номин', 'Сувд', 'Алт'];

const FEW = 6;
/** Who of the class is at the picked level, each to their profile. */
function Here({mates}: {mates: Mate[]}) {
  const [all, setAll] = useState(false);
  const shown = all ? mates : mates.slice(0, FEW);
  const photo = useMatePics(shown);
  const chip = 'press flex min-h-11 items-center gap-2 rounded-full bg-neutral-800 py-1.5 text-sm font-medium [overflow-wrap:anywhere]';
  return (
    <div className="mt-3 px-1" data-here={mates.length}>
      <h3 className="type-sub">Энд яваа</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {shown.map((m) => (
          <li key={m.uid}>
            <Link href={`/u/${m.uid}`} className={`${chip} pl-1.5 pr-4`}>
              <Avatar name={m.name} photo={photo(m)} size={32} /> {m.name}
            </Link>
          </li>
        ))}
        {!all && mates.length > FEW && (
          <li>
            <button type="button" onClick={() => setAll(true)} className={`${chip} px-4 text-neutral-300`}>
              Бүгд ({mates.length})
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
/** The class by the level they are at (0: the first), the student's friend first (then those whose picture is known). */
export const byLevel = (all: (Mate & {level: number})[]) => {
  const at: Record<number, Mate[]> = {};
  for (const {level, ...m} of [...all].sort((x, y) => Number(!!y.pal) - Number(!!x.pal) || Number(!!y.photo) - Number(!!x.photo) || x.name.localeCompare(y.name))) if (level) (at[level - 1] ??= []).push(m);
  return at;
};
/** A student's classmates on the road, their names as the class knows them. (Their pictures: useMatePics.) */
function useClassmates(uid: string, cls: string | undefined, pal: string | undefined) {
  const mates = useMates(uid, cls);
  const roster = useRoster(cls, !!mates);
  return useMemo(() => (mates && roster ? byLevel(Object.keys(mates).flatMap((u) => (roster[u] ? [{uid: u, name: roster[u], pal: u === pal, level: mates[u]}] : []))) : undefined), [mates, roster, pal]);
}

/** Over the scene's lower edge: the gifts waiting, or today's quests (pressed, the page goes down to them). */
function Dock({waiting, quests, onOpen}: {waiting: number[]; quests: Quest[]; onOpen: (levels: number[]) => void}) {
  const done = quests.filter(isDone).length;
  if (!waiting.length && !quests.length) return null;
  return (
    <div className="relative z-10 -mt-5 flex justify-center px-2">
      {waiting.length ? (
        <button type="button" onClick={() => onOpen(waiting)} className="btn btn-main press min-h-14 !rounded-[28px] !px-[22px] !text-base shadow-lg" data-open-gifts={waiting.length}>
          <GiftBox level={waiting[0]} size={30} live /> {waiting.length > 1 ? `${waiting.length} бэлгээ нээх` : 'Бэлгээ нээх'}
        </button>
      ) : (
        <a href="#quests" onClick={(e) => (e.preventDefault(), goToPart('quests'))} className="press flex min-h-12 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-[28px] border border-neutral-700 bg-neutral-900 px-5 py-2 text-center text-sm font-semibold shadow-lg" data-dock>
          Daily quest
          <span className="flex gap-1" aria-hidden>
            {quests.map((q) => (
              <span key={q.id} className={`flex h-[20px] w-[20px] items-center justify-center rounded-full ${isDone(q) ? 'bg-green-500 text-black' : 'border-2 border-neutral-600'}`}>{isDone(q) && <Check size={13} strokeWidth={4} />}</span>
            ))}
          </span>
          <span className="sr-only">{`${done}/${quests.length}`}</span>
        </a>
      )}
    </div>
  );
}

// ---- the quests ----

/** One row: what to do, how far, its points; the whole row goes there while there is something to do (one of two: a button for each). */
function Row({id, title, points, done, href, sub, bar, side, either}: {id: string; title: string; points?: number; done?: boolean; href?: string; sub?: ReactNode; bar?: number; side?: ReactNode; either?: Quest['either']}) {
  const Icon = ICONS[id] ?? Snowflake;
  const inside = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-green-500/15 text-green-400' : 'bg-neutral-800 text-neutral-300'}`}>{done ? <Check size={22} strokeWidth={3} /> : <Icon size={20} />}</span>
      <span className="min-w-0 flex-1 basis-40">
        <span className={`block font-medium leading-snug text-balance [overflow-wrap:anywhere] ${done ? 'text-neutral-400' : ''}`}>{title}</span>
        {bar !== undefined && (
          <span className="mt-1.5 flex items-center gap-2">
            <span className="block h-2 min-w-12 flex-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
              <span className="block h-full rounded-full" style={{background: '#f59e0b', transform: `translateX(${Math.min(1, bar) * 100 - 100}%)`}} />
            </span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-neutral-400">{sub}</span>
          </span>
        )}
        {bar === undefined && sub && <span className="type-sub block [overflow-wrap:anywhere]">{sub}</span>}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {side}
        {points !== undefined && <span className={`font-bold tabular-nums ${done ? 'text-neutral-500' : 'text-amber-300'}`}>+{points}</span>}
        {href && !done && <ChevronRight size={18} className="text-neutral-500" />}
      </span>
      {either && !done && (
        <span className="mt-1 mb-0.5 flex basis-full flex-wrap gap-2 sm:pl-13">
          {either.map((x) => (
            <Link key={x.href} href={x.href} className="btn btn-quiet press min-h-11 flex-auto px-3 sm:flex-none sm:px-4">
              {x.name}
            </Link>
          ))}
        </span>
      )}
    </>
  );
  // (With large text the points go under the words.)
  const look = 'flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5';
  return (
    <li data-quest={id} data-done={done || undefined}>
      {href && !done ? (
        <Link href={href} className={`${look} hover:bg-neutral-800`}>
          {inside}
        </Link>
      ) : (
        <div className={look}>{inside}</div>
      )}
    </li>
  );
}
const LIST = 'mt-2 divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900';

/** Today's small ones and the homework; before the season, those of its first day. */
export function Today({p, quests, a, now}: {p: Phase; quests: Quest[]; a: Ayan | null; now: number}) {
  const on = p === 'on';
  const next = on && a ? nextTask(a.tasks, now) : undefined;
  const done = (on && a?.tasks.filter((t) => t.done).length) || 0;
  return (
    <section id="quests" className="ay-in scroll-mt-20">
      <h2 className="type-section flex items-baseline justify-between gap-3">
        {on ? 'Daily quest' : 'Day 1 quest'}
        {on && <span className="type-sub font-normal tabular-nums">{`${quests.filter(isDone).length}/${quests.length}`}</span>}
      </h2>
      <ul className={LIST}>
        {quests.map((q) => (
          <Row key={q.id} id={q.id} title={q.title} points={q.points} done={isDone(q)} href={on && !q.either ? q.href : undefined} either={on ? q.either : undefined} {...(on && q.need > 1 && !isDone(q) && (!q.either || q.now > 0) ? {bar: q.now / q.need, sub: `${q.now}/${q.need}`} : {})} />
        ))}
        <Row
          id="task"
          title="Даалгавраа дуусгах"
          points={POINTS.task}
          done={!next && done > 0}
          href={next?.href}
          sub={next ? `${next.title}, ${dueLeft(next.due, now).toLowerCase()}` : done > 0 ? `${done} даалгавар дуусгасан` : 'Дуусгасан даалгавар бүрд'}
        />
      </ul>
    </section>
  );
}

/** The season's long ones, three stars each. */
export function Long({p, quests}: {p: Phase; quests: LongQuest[]}) {
  return (
    <section>
      <h2 className="type-section flex items-baseline justify-between gap-3">
        Big quest <span className="type-sub font-normal">Од бүр +{POINTS.star}</span>
      </h2>
      <ul className={LIST}>
        {quests.map((q) => {
          const n = starsOf(q);
          const goal = q.steps[Math.min(2, n)];
          return <Row key={q.id} id={q.id} title={q.title} done={n === 3} href={p === 'on' ? q.href : undefined} bar={n === 3 ? 1 : q.now / goal} sub={n === 3 ? `${q.now}` : `${q.now}/${goal}`} side={<Stars n={n} />} />;
        })}
      </ul>
    </section>
  );
}

/** «Чарга» (pages/Sled), the long quest with a picture: open before the season too. */
export function Sledding({q, me}: {q: LongQuest; me: Profile | null}) {
  const n = starsOf(q);
  const goal = q.steps[Math.min(2, n)];
  return (
    <section data-quest={q.id} data-done={n === 3 || undefined} className="ay-in">
      <h2 className="type-section flex items-baseline justify-between gap-3">
        Чарга <span className="type-sub font-normal">Од бүр +{POINTS.star}</span>
      </h2>
      <Link href={q.href} className="press mt-2 block overflow-hidden rounded-2xl bg-neutral-900 hover:bg-neutral-800">
        <SledPicture me={me} />
        <span className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block font-semibold leading-snug">Функцийн тоог тааруулж гурван тугийг дайрч бууна</span>
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="block h-2 min-w-12 flex-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
                <span className="block h-full rounded-full" style={{background: '#f59e0b', transform: `translateX(${(n === 3 ? 1 : q.now / goal) * 100 - 100}%)`}} />
              </span>
              <span className="shrink-0 text-xs font-medium tabular-nums text-neutral-400">{`${q.now}/${goal} уул`}</span>
              <Stars n={n} />
            </span>
          </span>
          <span className="btn btn-quiet">Тоглох</span>
        </span>
      </Link>
    </section>
  );
}

/** When it is over: what was done in it (only what there is of), and the picture of it to keep. */
function Recap({facts, onPicture}: {facts: Fact[]; onPicture: () => void}) {
  return (
    // (On a phone it is the first thing under the road.)
    <section className="-order-1" data-recap={facts.length}>
      <h2 className="type-section">Энэ өвөл хийсэн нь</h2>
      <ul className="mt-2 grid grid-cols-6 gap-2 @max-[16rem]:grid-cols-1">
        {facts.map((f, i) => (
          <li key={f.of} className={`rounded-2xl bg-neutral-900 px-4 py-3.5 @max-[16rem]:col-span-1 ${facts.length === 1 ? 'col-span-6' : facts.length % 3 && (facts.length < 5 || i < 2) ? 'col-span-3' : 'col-span-2 @max-[20rem]:col-span-3'}`}>
            <span className="block text-3xl font-extrabold leading-tight tabular-nums">{f.n}</span>
            <span className="type-sub"> {f.of}</span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPicture} className="btn btn-main press mt-3 w-full @max-[16rem]:px-3">
        <Image size={18} className="shrink-0" /> Зураг болгох
      </button>
    </section>
  );
}

const RoadPicture = lazy(() => import('../components/RoadPicture'));
const Theirs = lazy(() => import('./AyanTeacher'));
const Soon = lazy(() => import('./AyanSoon'));
const Numbers = lazy(() => import('../components/Numbers'));
/** The number cards (components/Numbers): one more opened with each day practised. */
export function Cards({uid, open, p, now}: {uid?: string; open: number; p: Phase; now: number}) {
  const feast = feastAhead(now);
  return (
    <section id="cards" className="scroll-mt-20">
      <h2 className="type-section flex items-baseline justify-between gap-3">
        Тооны карт
        <span className="type-sub font-normal tabular-nums">
          {open}/{CARDS}
        </span>
      </h2>
      {(p === 'soon' || p === 'on') && (
        <p className="type-sub mt-1">
          Дасгал хийсэн өдөр бүр нэг карт нээгдэнэ.{feast && ` ${feast.over} (${dotted(feast.first)}–${dotted(feast.last)}) хоёр карт, дасгалын оноо хоёр дахин.`}
        </p>
      )}
      <Suspense fallback={<div className="h-48" />}>
        <Numbers uid={uid} open={open} next={p === 'soon' || p === 'on'} />
      </Suspense>
    </section>
  );
}

// ---- the student's page ----

const seenKey = (uid: string) => `batnab.ayan.seen.${season.id}.${uid}`;
/** The points at the last visit here (null: the first). */
export const seenAt = (uid: string) => {
  try {
    const v = localStorage.getItem(seenKey(uid));
    return v === null ? null : Number(v) || 0;
  } catch {
    return 0;
  }
};
export const keepSeen = (uid: string, points: number) => {
  try {
    localStorage.setItem(seenKey(uid), String(points));
  } catch {
    // (A private window: shown again next time.)
  }
};

/** The road, its parts, and the picked gift: the same for a student and the teacher's try-out (pages/AyanTeacher). */
export function useRoad(points: number, open: number, p: Phase, known?: boolean) {
  const road = useRef<RoadHandle>(null);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [chapter, setChapter] = useState(0);
  const level = levelOf(points);
  // First the next gift (the crown for one who has it); after the season, the last one had.
  const crown: Pick = known || hasCrown(open) ? {set: CROWN} : {level: LEVELS - 1};
  const pick = picked ?? (level === LEVELS && (p !== 'over' || reachedOf(points) > LEVELS) ? crown : {level: p === 'over' ? Math.max(0, level - 1) : level});
  const part = (c: number) => {
    setPicked(c === CROWN ? crown : {set: c});
    road.current?.go(c === CROWN ? LEVELS - 1 : c * PART + 3);
  };
  return {road, pick, setPicked, chapter, setChapter, part};
}

export const COLUMNS = 'mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_1fr]';

/** The scene's sky and snow at its own height, with the title in it: nothing moves when the road comes. */
const Waiting = ({p, now}: {p: Phase; now: number}) => (
  <>
    <div className="-mx-gut -mt-4 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-2xl">
      <div className="wr" data-road-soon>
        <div className="wr-sky wr-dusk" />
        <div className="wr-sky wr-hills" />
        <div className="relative">
          <Title p={p} now={now} dates={now < startsAt} />
        </div>
      </div>
    </div>
    <Loading small />
  </>
);

/** A student's: before it begins only that it is coming (pages/AyanSoon); at that very moment, all of it. */
function Mine({uid, me, live}: {uid: string; me: Profile; live: boolean}) {
  const now = useNow(60_000);
  useStart();
  if (Math.max(now, serverNow()) >= startsAt) return <Begun uid={uid} me={me} live={live} />;
  return (
    <Suspense fallback={<Waiting p="soon" now={now} />}>
      <Soon me={me} />
    </Suspense>
  );
}
function Begun({uid, me, live}: {uid: string; me: Profile; live: boolean}) {
  const now = useNow(60_000);
  const a = useAyan(uid, me.class);
  const p = phase(now);
  return a ? <Season uid={uid} me={me} live={live} a={a} p={p} now={now} /> : <Waiting p={p} now={now} />;
}

function Season({uid, me, live, a, p, now}: {uid: string; me: Profile; live: boolean; a: Ayan; p: Phase; now: number}) {
  // (While the season's opening is over it, or about to be, nothing opens or moves here.)
  const ahead = useOpeningAhead(uid);
  // (From the home page's gift, straight to opening it.)
  const [opening, setOpening] = useState<number[] | null>(() => (a.gifts.length && !ahead && new URLSearchParams(location.search).has('gift') ? a.gifts : null));
  const [seen] = useState(() => seenAt(uid));
  const {road, pick, setPicked, chapter, setChapter, part} = useRoad(a.points, a.open, p);
  const events = useEvents(me);
  useAnchor();
  const mates = useClassmates(uid, me.class, a.pal?.uid);
  useEffect(() => {
    if (a.full && seen !== null) keepSeen(uid, a.points);
  }, [uid, a.full, a.points, seen]);
  const press = useCallback((i: number) => (a.gifts.includes(i) ? setOpening([i]) : setPicked({level: i})), [a.gifts, setPicked]);
  const facts = useMemo(() => factsOf(a.long, a.cards), [a.long, a.cards]);
  const sled = a.long.find((q) => q.id === 'sled');
  const [picture, setPicture] = useState(false);
  const show = useCallback(() => setPicture(true), []);
  // (Come for the crown, from the opening's menu: the road goes there too.)
  const crown = useRef(() => {});
  crown.current = () => part(CROWN);
  useEffect(() => {
    const go = () => location.hash === '#crown' && crown.current();
    go();
    window.addEventListener('batnab:navigate', go);
    return () => window.removeEventListener('batnab:navigate', go);
  }, []);
  const on = p === 'on';
  // A gift opened and put away: a reason to ask about the next one's reminder (components/PushAsk), if there is one.
  const [shut, setShut] = useState(0);
  const more = on && !!nextStep(a.points);
  useEffect(() => {
    if (!shut || !more) return;
    const t = setTimeout(() => wantPush('gift'), 800);
    return () => clearTimeout(t);
  }, [shut, more]);
  return (
    <>
      <div className="-mx-gut -mt-4 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-2xl">
        <WinterRoad ref={road} points={a.points} open={a.open} me={me} pick={'level' in pick ? pick.level : -1} onPick={press} onChapter={setChapter} from={seen ?? undefined} tour={seen === null} onToured={() => keepSeen(uid, a.points)} hold={!!opening || ahead} mates={mates} feast={feastNow(now)?.id} ice={iceStage(now)}>
          <Title p={p} now={now} points={a.points} onPicture={a.level > 0 ? show : undefined} />
        </WinterRoad>
      </div>
      <Dock waiting={a.gifts} quests={a.today} onOpen={setOpening} />
      {on && <EventRow items={events} me={me} onCrown={() => part(CROWN)} />}
      <Under p={p} now={now} points={a.points} />
      <Parts chapter={chapter} pick={pick} open={a.open} onPick={part} />
      <div className={COLUMNS}>
        <div id="crown" data-near className="ay-in scroll-mb-24 scroll-mt-20 lg:col-start-2">
          {'set' in pick && pick.set === CROWN ? (
            <Crown points={a.points} open={a.open} me={me} live={live} onOpen={setOpening} />
          ) : (
            <Stage pick={pick} points={a.points} open={a.open} me={me} live={live} mates={'level' in pick ? mates?.[pick.level] : undefined} onOpen={setOpening} />
          )}
        </div>
        {/* (On a phone the cards come right after the day's quests; beside them on a wider screen.) */}
        <div className="contents lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:space-y-6">
          {on && a.today.length > 0 && <Today p={p} quests={a.today} a={a} now={now} />}
          {on && sled && <Sledding q={sled} me={me} />}
          {!on && a.level > 0 && facts.length > 0 && <Recap facts={facts} onPicture={show} />}
          {p && me.class && <PalCard uid={uid} cls={me.class} me={me} p={p} a={a} />}
          {p && me.class && <IceTown uid={uid} cls={me.class} me={me} p={p} a={a} />}
          {on && (
            <div className="order-1 space-y-6">
              <Long p={p} quests={a.long.filter((q) => q.id !== 'pal' && q.id !== 'town' && q !== sled)} />
              <p className="type-sub">Одоо эхэлсэн ч бэлэг авч амжина. Дүнд нөлөөлөхгүй.</p>
              <button type="button" onClick={askOpening} className="btn btn-quiet press w-full sm:w-auto" data-again>
                <Clapperboard size={18} aria-hidden /> Нээлтийг дахин үзэх
              </button>
            </div>
          )}
        </div>
        <div className="lg:col-start-2">{p && <Cards uid={uid} open={a.cards} p={p} now={now} />}</div>
      </div>
      {picture && (
        <Suspense fallback={null}>
          <RoadPicture name={shownName(me)} points={a.points} facts={facts} onClose={() => setPicture(false)} />
        </Suspense>
      )}
      {opening && <GiftOpen levels={opening} me={me} live={live} onOpen={(i) => void openGifts(uid, [i]).catch(() => {})} onClose={() => (setOpening(null), setShut((n) => n + 1))} />}
    </>
  );
}

/** /ayan: the season (lib/ayan) — the road with its gifts, the quests, the number cards; for the teacher, a try-out and who is how far. */
export default function AyanPage() {
  const session = useSession();
  const arrive = useArrival();
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote />;
  const student = isStudent(session) && !session.admin;
  if (!student && !session.admin) return <InactiveNote blocked={!!session.profile?.disabled} />;
  return (
    <div className={`@container mx-auto max-w-5xl ${arrive ? 'ay-arrive' : ''}`}>
      {student ? (
        <Mine uid={session.user.uid} me={session.profile!} live={session.live} />
      ) : (
        <Suspense fallback={<Loading />}>
          <Theirs profile={session.profile ?? null} />
        </Suspense>
      )}
    </div>
  );
}
