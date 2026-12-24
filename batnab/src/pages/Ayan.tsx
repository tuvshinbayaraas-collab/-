import {Check, ChevronRight, CircleUserRound, ClipboardList, Crown, Flame, Image as Picture, NotebookPen, Snowflake, Sparkles, type LucideIcon} from 'lucide-react';
import {useState, type ReactNode} from 'react';
import Avatar from '../components/Avatar';
import {dotted} from '../components/Ayan';
import Loading from '../components/Loading';
import {LooksName, TitleChip} from '../components/Looks';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import ProfileBanner from '../components/ProfileBanner';
import {ProfileCard, ProfileEffect} from '../components/ProfileCard';
import {saveBanner, saveFrame, saveLooks, saveStyle} from '../lib/accounts';
import {daysTo, endsAt, nextStep, phase, POINTS, season, startsAt, useAyan, type Ayan, type Step} from '../lib/ayan';
import {useClasses} from '../lib/classes';
import {Link} from '../lib/router';
import {isStudent, shownName, useSession, type Profile} from '../lib/session';
import {dayKey, doneToday, useStats} from '../lib/stats';
import {useAllUsers} from '../lib/students';
import {dueLeft, nextTask} from '../lib/tasks';
import {useNow} from '../lib/time';
import {useAllDays} from './admin/data';

const DAY = 86_400_000;
const ICONS: LucideIcon[] = [Snowflake, CircleUserRound, Picture, Sparkles, Crown];

// The road in the picture (400×270), from the ger to the top: a stretch for each step, a curve from the last one's end
// ([two pulls, the end]).
const START = [52, 218];
const ROAD = [
  [82, 226, 112, 218, 138, 206],
  [164, 194, 236, 216, 238, 186],
  [240, 158, 166, 172, 174, 142],
  [182, 114, 234, 124, 262, 108],
  [290, 92, 300, 88, 318, 60],
];
const from = (i: number) => (i ? ROAD[i - 1].slice(4) : START);
const mix = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const draw = (i: number, c = ROAD[i]) => `M${from(i).join(' ')} C${c.join(' ')}`;
/** The first `t` of a stretch, as a curve of its own (its end: the last two). */
function cut(i: number, t: number) {
  const [a, b, c, d] = [from(i), ROAD[i].slice(0, 2), ROAD[i].slice(2, 4), ROAD[i].slice(4)];
  const [ab, bc, cd] = [mix(a, b, t), mix(b, c, t), mix(c, d, t)];
  const [abc, bcd] = [mix(ab, bc, t), mix(bc, cd, t)];
  return [...ab, ...abc, ...mix(abc, bcd, t)];
}

const tree = (x: number, y: number, h: number) => (
  <g key={x}>
    <path d={`M${x} ${y - h} l${h * 0.3} ${h} h${-h * 0.6}Z`} fill="#17306b" />
    <path d={`M${x} ${y - h} l${h * 0.15} ${h * 0.5} l${-h * 0.09} ${-h * 0.08} l${-h * 0.06} ${h * 0.12} l${-h * 0.06} ${-h * 0.12} l${-h * 0.09} ${h * 0.08}Z`} fill="#e0ecff" />
  </g>
);

/**
 * The season as a winter road up a mountain: a place on it for each step, the way come so far in amber, and the student's
 * picture where their points are. A place is pressed to see its reward under the picture.
 */
function Road({points, me, pick, onPick}: {points: number; me?: Profile; pick: number; onPick: (i: number) => void}) {
  const i = season.steps.findIndex((s) => points < s.at);
  const done = i < 0 ? season.steps.length : i;
  const base = done ? season.steps[done - 1].at : 0;
  const part = i < 0 ? 0 : (points - base) / (season.steps[i].at - base);
  const now = i < 0 ? null : cut(i, part);
  const at = now ? now.slice(4) : ROAD[ROAD.length - 1].slice(4);
  return (
    <div className="pe-night relative overflow-hidden rounded-2xl" data-road={done}>
      <svg viewBox="0 0 400 270" className="block w-full" aria-hidden>
        <defs>
          <linearGradient id="ay-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0a1330" />
            <stop offset=".55" stopColor="#1d3a7c" />
            <stop offset="1" stopColor="#6f93d1" />
          </linearGradient>
          <linearGradient id="ay-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f4f9ff" />
            <stop offset="1" stopColor="#c3d7f5" />
          </linearGradient>
        </defs>
        <rect width="400" height="270" fill="url(#ay-sky)" />
        <g fill="#ffffff">
          {[[24, 30, 1.1], [62, 62, 0.8], [96, 22, 1.2], [148, 44, 0.9], [188, 18, 1], [226, 52, 0.8], [252, 24, 1.1], [372, 24, 1], [384, 66, 0.8], [40, 96, 0.8]].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} opacity=".85" />
          ))}
          <circle cx="78" cy="46" r="13" opacity=".96" />
          <circle cx="78" cy="46" r="22" opacity=".12" />
        </g>
        <path d="M0 176 L52 118 L92 150 L142 96 L196 146 L236 112 L290 150 L400 92 V270 H0Z" fill="#2f4c91" />
        <path d="M52 118 l12 10 l-8 3 l-7 -4 l-9 5Z M142 96 l17 16 l-10 2 l-7 -5 l-9 6 l-7 -3Z M236 112 l12 8 l-10 3 l-12 0Z" fill="#dbe8ff" />
        {/* The mountain the road goes up, and its side in the shade. */}
        <path d="M74 214 L128 152 L152 160 L182 118 L214 122 L262 82 L286 84 L320 44 L346 76 L362 74 L400 118 V270 H0 V220 Q40 206 74 214Z" fill="url(#ay-snow)" />
        <path d="M320 44 L346 76 L362 74 L400 118 V270 H330 Q352 196 326 150 Q312 110 320 44Z" fill="#7f9fd6" opacity=".45" />
        <path d="M182 118 L214 122 L206 142 Q196 132 182 118Z M262 82 L286 84 L276 104Z M128 152 L152 160 L146 176Z" fill="#7f9fd6" opacity=".35" />
        <path d="M0 236 Q90 216 190 232 T400 222 V270 H0Z" fill="#edf4ff" />
        {tree(300, 222, 34)}
        {tree(322, 228, 24)}
        {tree(348, 220, 40)}
        {tree(374, 230, 26)}
        {tree(12, 236, 30)}
        {/* The ger the road begins at. */}
        <path d="M20 232 v-13 q3 -4 8 -6 q10 -8 20 0 q5 2 8 6 v13Z" fill="#ffffff" stroke="#9db4dc" strokeWidth=".8" />
        <path d="M20.4 219.5 H55.6" stroke="#f59e0b" strokeWidth="2" />
        <rect x="33.5" y="221" width="9" height="11" rx="1" fill="#c2410c" />
        <path d="M38 206 q-4 -6 1 -10 t0 -10" fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" opacity=".6" />
        {/* The flag at the top. */}
        <path d="M330 52 V24" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M330.6 24 q8 -4 14 0 t10 0 v11 q-5 4 -10 0 t-14 0Z" fill="#ef4444" />

        <g fill="none" strokeLinecap="round">
          {ROAD.map((_, k) => (
            <path key={k} d={draw(k)} stroke="#5b7cb8" strokeWidth="3.4" strokeDasharray=".1 7.6" />
          ))}
          {ROAD.slice(0, done).map((_, k) => (
            <path key={k} d={draw(k)} stroke="#f59e0b" strokeWidth="4.5" />
          ))}
          {now && part > 0 && <path d={draw(i, now)} stroke="#f59e0b" strokeWidth="4.5" />}
        </g>
      </svg>
      <ProfileEffect id="snow" count={10} />

      {me && (
        // (At a place, its point is on the circle's edge, not over the sign in it; at the top, where there is no room
        // over it, beside it. On a small phone smaller, so it hides no other place.)
        <span
          className="pointer-events-none absolute z-10 origin-top-left rounded-full p-0.5 shadow-lg max-[380px]:scale-75"
          style={{left: `${at[0] / 4}%`, top: `${at[1] / 2.7}%`, background: '#f59e0b', transform: i < 0 ? 'translate(calc(-100% - 23px), -50%)' : `translate(-50%, calc(-100% - ${done && !part ? 20 : 5}px))`}}
          data-me
        >
          <Avatar name={shownName(me)} photo={me.photo} size={34} />
          <span aria-hidden className={`absolute border-[6px] border-transparent ${i < 0 ? 'left-full top-1/2 -ml-px -translate-y-1/2' : 'left-1/2 top-full -mt-px -translate-x-1/2'}`} style={i < 0 ? {borderLeftColor: '#f59e0b'} : {borderTopColor: '#f59e0b'}} />
        </span>
      )}
      {season.steps.map((s, k) => {
        const [x, y] = ROAD[k].slice(4);
        const Icon = ICONS[k];
        const got = points >= s.at;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onPick(k)}
            aria-pressed={pick === k}
            aria-label={`${s.at} оноо: ${s.name}${got ? ', нээгдсэн' : ''}`}
            className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{left: `${x / 4}%`, top: `${y / 2.7}%`}}
            data-step={s.at}
          >
            <span
              className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 transition-transform motion-reduce:transition-none"
              style={{background: got ? '#f59e0b' : '#14235a', borderColor: pick === k ? '#ffffff' : got ? '#b45309' : '#7f9fd6', color: got ? '#1c1003' : '#ffffff', transform: pick === k ? 'scale(1.22)' : undefined, boxShadow: '0 2px 6px rgba(10,19,48,0.45)'}}
            >
              <Icon size={16} strokeWidth={2.4} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Whether what a step gives is on the profile now. */
const worn = ({gives: g}: Step, p: Profile) =>
  (!g.mood || p.mood === g.mood) && (!g.frame || p.frame === g.frame) && (!g.banner || p.banner === g.banner) && (!g.theme || p.theme === g.theme) && (!g.effect || p.effect === g.effect) && (!g.title || p.title === g.title);

/** Puts it on: only what it is; the rest of the profile stays. (The directory follows by itself: WorkSync.) */
async function wear({gives: g}: Step, p: Profile) {
  if (g.frame) await saveFrame(g.frame);
  if (g.banner) await saveBanner(g.banner);
  if (g.theme || g.effect) await saveStyle({theme: g.theme ?? p.theme ?? null, effect: g.effect ?? p.effect ?? null});
  if (g.mood || g.title) await saveLooks({accent: p.accent ?? null, mood: g.mood ?? p.mood ?? null, title: g.title ?? p.title ?? null});
}

/** The step picked on the road: its reward as it looks on the student, and how far it is, or the button to put it on. */
function Reward({step, points, me, live}: {step: Step; points: number; me?: Profile; live?: boolean}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const g = step.gives;
  const name = me ? shownName(me) : 'Сурагч';
  const got = points >= step.at;
  const on = !!me && worn(step, me);
  const put = () => {
    setBusy(true);
    setError(false);
    wear(step, me!)
      .catch(() => setError(true))
      .finally(() => setBusy(false));
  };
  return (
    <section aria-labelledby="ayan-reward" className="flex min-w-0 flex-col rounded-2xl bg-neutral-900 p-4" data-reward={step.at}>
      {/* (As tall for every reward: nothing under it moves when another place is pressed.) */}
      {g.banner ? (
        <ProfileBanner id={g.banner} className="min-h-32 flex-1 rounded-xl" />
      ) : (
        <ProfileCard as="div" theme={g.theme} effect={g.effect} className={`flex min-h-32 flex-1 flex-col items-center justify-center gap-2 rounded-xl p-3 text-center ${g.title ? 'pt-7' : ''} ${g.theme ? '' : '!bg-neutral-800/60'}`}>
          <div className="relative">
            <Avatar name={name} photo={me?.photo} frame={g.frame ?? me?.frame} size={g.title ? 68 : g.frame ? 92 : 60} />
          </div>
          {!g.frame && (
            <p className="relative text-lg font-bold leading-tight [overflow-wrap:anywhere]">
              <LooksName name={name} accent={me?.accent} mood={g.mood ?? me?.mood} />
            </p>
          )}
          {g.title && <TitleChip id={g.title} />}
        </ProfileCard>
      )}
      <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2" aria-live="polite">
        <div className="min-w-0 flex-1 basis-40">
          <h2 id="ayan-reward" className="font-semibold leading-snug">
            {step.name}
          </h2>
          <p className="type-sub">{got ? 'Нээгдсэн' : me && points > 0 ? `${step.at} оноо, ${step.at - points} дутуу` : `${step.at} оноо`}</p>
        </div>
        {got &&
          me &&
          (on ? (
            <span className="flex items-center gap-1 text-sm font-medium text-green-400">
              <Check size={16} /> Профайлд байна
            </span>
          ) : (
            live && (
              <button type="button" onClick={put} disabled={busy} className="btn btn-main press">
                Зүүх
              </button>
            )
          ))}
      </div>
      {error && <p className="mt-1 text-sm text-red-400">Хадгалж чадсангүй. Дахин дарна уу.</p>}
    </section>
  );
}

/** One way to earn: what it is, how it stands now, and its points; the whole row goes there when there is something to do. */
function Way({icon: Icon, title, points, href, done, children}: {icon: LucideIcon; title: string; points: number; href?: string; done?: boolean; children: ReactNode}) {
  const inside = (
    <>
      <span className="flex min-w-0 flex-1 basis-44 items-center gap-3">
        {done ? <Check size={22} className="shrink-0 text-green-400" /> : <Icon size={22} className="shrink-0 text-neutral-400" />}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="type-sub block [overflow-wrap:anywhere]">{children}</span>
        </span>
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-3">
        <span className="font-bold tabular-nums text-amber-300">+{points}</span>
        {href && <ChevronRight size={18} className="text-neutral-500" />}
      </span>
    </>
  );
  // (With large text the points go under the words.)
  const look = 'flex min-h-11 flex-wrap items-center gap-x-3 px-4 py-3';
  return href ? (
    <Link href={href} className={`${look} hover:bg-neutral-800`}>
      {inside}
    </Link>
  ) : (
    <div className={look}>{inside}</div>
  );
}

function Ways({a, today, now}: {a: Ayan | null; today: boolean; now: number}) {
  const on = phase(now) === 'on';
  const next = on && a ? nextTask(a.tasks, now) : undefined;
  const done = (on && a?.tasks.filter((t) => t.done).length) || 0;
  return (
    <section className="mt-6">
      <h2 className="type-section">Оноо авах</h2>
      <div className="mt-2 divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
        <Way icon={Flame} title="Өдрийн дасгал" points={POINTS.day} href={on && !today ? '/daily' : undefined} done={on && today}>
          {on && today ? 'Өнөөдрийнхийг авсан' : 'Өдөр бүр'}
        </Way>
        <Way icon={ClipboardList} title="Даалгавар" points={POINTS.task} href={next?.href} done={!next && done > 0}>
          {next ? `${next.title}, ${dueLeft(next.due, now).toLowerCase()}` : done > 0 ? `${done} даалгавар дуусгасан` : 'Дуусгасан даалгавар бүр'}
        </Way>
        <Way icon={NotebookPen} title="Алдааны дэвтэр" points={POINTS.learned} href={on ? '/mistakes' : undefined}>
          {a?.learned ? `${a.learned} бодлого бүрэн сурсан` : 'Бүрэн сурсан бодлого бүр'}
        </Way>
      </div>
    </section>
  );
}

/** The season's days, a week a row: a flake on each one practised. */
function Days({days}: {days: Set<string>}) {
  const today = dayKey();
  return (
    <section className="mt-6">
      <h2 className="type-section">
        Өдрүүд <span className="type-sub font-normal">{days.size ? `${days.size} өдөр дасгал хийсэн` : 'Дасгал хийсэн өдөр ❄️ болно'}</span>
      </h2>
      <ol className="mt-2 grid grid-cols-7 gap-1.5" data-ayan-days={days.size}>
        {Array.from({length: Math.round((endsAt - startsAt) / DAY)}, (_, i) => {
          const day = dayKey(startsAt + i * DAY);
          const did = days.has(day);
          return (
            <li
              key={day}
              aria-label={`${dotted(day)}${did ? ': хийсэн' : ''}`}
              aria-current={day === today ? 'date' : undefined}
              className={`flex aspect-square max-h-14 w-full flex-col items-center justify-center rounded-xl text-xs font-medium tabular-nums ${did ? 'bg-sky-500/20 text-sky-200' : day < today ? 'bg-neutral-900 text-neutral-500' : 'bg-neutral-900 text-neutral-400'} ${day === today ? 'ring-2 ring-blue-400' : ''}`}
            >
              {did ? <Snowflake size={20} aria-hidden /> : <span aria-hidden>{Number(day.slice(8))}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const span = `${dotted(season.from)}–${dotted(season.to)}`;

function Mine({uid, me, live}: {uid: string; me: Profile; live: boolean}) {
  const now = useNow(60_000);
  const a = useAyan(uid, me.class);
  const stats = useStats(uid);
  const points = a?.points ?? 0;
  const [picked, setPicked] = useState<number | null>(null);
  const p = phase(now);
  if (!stats) return <Loading small />;
  const next = nextStep(points);
  // Shown first: the reward to come; once it is over, the last one had.
  const step = picked ?? ((p === 'soon' || p === 'on') && next ? season.steps.indexOf(next) : Math.max(0, season.steps.filter((s) => points >= s.at).length - 1));
  return (
    <>
      <p className="type-sub mt-1" data-ayan-left>
        {p === 'soon' ? `${dotted(season.from)}-нд эхэлж, ${dotted(season.to)} хүртэл үргэлжилнэ.` : p === 'on' ? `${span}. ${daysTo(endsAt, now)} өдөр үлдсэн.` : `${span}. Дууссан.`}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[3fr_2fr]">
        <Road points={points} me={me} pick={step} onPick={setPicked} />
        <Reward key={step} step={season.steps[step]} points={points} me={me} live={live} />
      </div>
      {(p === 'soon' || p === 'on') && <Ways a={a} today={doneToday(stats)} now={now} />}
      {p !== 'soon' && <Days days={a?.days ?? new Set()} />}
      {(p === 'soon' || p === 'on') && <p className="type-sub mt-4">Хожуу эхэлсэн ч гүйцнэ. Дүнд нөлөөлөхгүй.</p>}
    </>
  );
}

/** The teacher's: the same road, and how far each student is. */
function Theirs() {
  const now = useNow(60_000);
  const users = useAllUsers();
  const stats = useAllDays();
  const classes = useClasses();
  const [pick, setPick] = useState(0);
  const begun = now >= startsAt;
  const rows = Object.entries(users ?? {})
    .filter(([, u]) => !u.disabled && u.username && u.class)
    .map(([uid, u]) => {
      const s = stats?.[uid];
      const days = Object.keys(s?.days ?? {}).filter((d) => d >= season.from && d <= season.to);
      return {uid, u, days, points: Math.max(s?.ayan?.[season.id] ?? 0, days.length * POINTS.day)};
    })
    .sort((x, y) => y.points - x.points || shownName(x.u).localeCompare(shownName(y.u)));
  const going = rows.filter((r) => r.points > 0);
  const past = Math.max(1, Math.min(Math.round((endsAt - startsAt) / DAY), Math.ceil((now - startsAt) / DAY)));
  const daily = going.reduce((n, r) => n + r.days.length, 0) / past;
  return (
    <>
      <p className="type-sub mt-1">{span}. Сурагчийн нүүр хуудсанд гарна.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[3fr_2fr]">
        <Road points={0} pick={pick} onPick={setPick} />
        <Reward key={pick} step={season.steps[pick]} points={0} />
      </div>
      <section className="mt-6">
        <h2 className="type-section">Сурагчид</h2>
        {!users || !stats ? (
          <Loading small />
        ) : !begun ? (
          <p className="type-sub mt-1">{dotted(season.from)}-нд эхэлсний дараа хэн хэдэн оноотой яваа нь энд гарна.</p>
        ) : (
          <>
            <p className="type-sub mt-1" data-ayan-class={going.length}>
              {rows.length} сурагчаас {going.length} нь явж байна. Өдөрт дунджаар {daily.toFixed(1).replace('.0', '')} сурагч дасгал хийсэн.
            </p>
            {going.length > 0 && (
              <ol className="mt-3 divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
                {going.map((r) => (
                  <li key={r.uid} className="flex items-center gap-3 px-4 py-2.5">
                    <Avatar name={shownName(r.u)} photo={r.u.photo} frame={r.u.frame} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]">{r.u.name}</span>
                      <span className="type-sub block">
                        {classes?.find((c) => c.id === r.u.class)?.name ?? 'Анги'}, {r.days.length} өдөр, {season.steps.filter((s) => r.points >= s.at).length} шагнал
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{r.points} оноо</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>
    </>
  );
}

/** /ayan: the season (lib/ayan) — the road with its rewards, the ways to earn, the days; for the teacher, who is how far. */
export default function AyanPage() {
  const session = useSession();
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote text="Аянд оролцохын тулд нэвтэрнэ үү." />;
  const student = isStudent(session) && !session.admin;
  if (!student && !session.admin) return <InactiveNote blocked={!!session.profile?.disabled} />;
  return (
    <div className="mx-auto max-w-3xl py-4">
      <PageHeader title={season.name} side={student && phase() !== 'soon' ? <Points uid={session.user.uid} classId={session.profile?.class} /> : undefined} />
      {student ? <Mine uid={session.user.uid} me={session.profile!} live={session.live} /> : <Theirs />}
    </div>
  );
}

function Points({uid, classId}: {uid: string; classId?: string}) {
  const a = useAyan(uid, classId);
  return a && <span className="text-xl font-bold tabular-nums text-amber-300">{a.points} оноо</span>;
}
