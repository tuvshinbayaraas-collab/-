import {Check, Search, UserPlus} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {PAL, phase, pickPal, POINTS, season, usePickers, type Ayan, type Phase} from '../lib/ayan';
import {useRoster} from '../lib/lead';
import {usePics} from '../lib/leaderboard';
import {nameHas} from '../lib/nameSearch';
import {usePeople} from '../lib/people';
import {Link} from '../lib/router';
import {shownName, type Profile} from '../lib/session';
import Avatar from './Avatar';
import {dotted} from './Ayan';
import Loading from './Loading';
import Sheet from './Sheet';

// «Найзтайгаа» (lib/ayan): a quest of the season with one classmate. A string of twelve lights hangs over the two of them,
// and each day both practised lights one more. The student picks whom; the one picked is told, and may pick them back with
// one press or leave it.

const ALL = PAL[PAL.length - 1];
/** "5 дахь", "4 дэх"; the first in words. */
export const nth = (n: number) => (n === 1 ? 'эхний' : `${n} ${[1, 4, 9].includes(n % 10) ? 'дэх' : 'дахь'}`);

/** A winter night: far mountains, a wood on either side, and a snowy hill for each of the two. */
const NIGHT = `<path d="M0 74l34-24 22 14 40-34 36 30 26-12 40 28 34-30 30 22 38-32 34 26 26-14 20 16v66H0z" fill="#22357f"/><path d="M0 92q60-26 128-4t124 0 128 2v40H0z" fill="#3a52a8"/><g fill="#16266a"><path d="M104 96l9-26 9 26zM121 98l7-20 7 20zM246 97l8-23 8 23zM262 99l10-30 10 30z"/></g><path d="M0 104q44-14 96 4t94 10 94-10 96-4v24H0z" fill="#e6efff"/><path d="M0 104q44-14 96 4t94 10 94-10 96-4" fill="none" stroke="#fff" stroke-width="2"/>`;
const STARS = [[18, 58], [70, 22], [142, 44], [188, 14], [236, 50], [330, 26], [362, 60]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.1 : 1.6}" fill="#fff" opacity="${i % 2 ? 0.6 : 0.85}"/>`).join('');

const WIRE = 'M0 6Q50 62 100 6';
/** The lights, the first `n` of them lit; a star for each step. */
function Lights({n}: {n: number}) {
  return (
    <span className="absolute inset-x-0 top-0 block h-[64px]" role="img" aria-label={`${ALL} гэрлээс ${Math.min(ALL, n)} нь ассан`}>
      <svg viewBox="0 0 100 64" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
        <path d={WIRE} stroke="#0a1035" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({length: ALL}, (_, i) => {
        const t = (i + 0.5) / ALL;
        const [on, star] = [i < n, (PAL as readonly number[]).includes(i + 1)];
        const color = on ? {fill: '#ffd873', stroke: '#fff6d8'} : {fill: '#2c3d86', stroke: '#7f95de'};
        return (
          <span key={i} className={`absolute flex -translate-x-1/2 ${i === n - 1 ? 'pal-lit' : ''}`} style={{left: `${t * 100}%`, top: 6 + 112 * t * (1 - t) - 2}} data-lit={on || undefined} aria-hidden>
            {on && <i className={`absolute left-1/2 -translate-x-1/2 rounded-full ${star ? '-top-[9px] h-[50px] w-[50px]' : '-top-[10px] h-[40px] w-[40px]'}`} style={{background: 'radial-gradient(closest-side, rgba(255,205,92,0.6), rgba(255,205,92,0))'}} />}
            {star ? (
              <svg width="26" height="31" viewBox="0 0 26 31" className="relative" strokeWidth="1.4" strokeLinejoin="round">
                <rect x="11" y="0" width="4" height="6" rx="1" fill="#0a1035" />
                <path d="M13 5l3.4 7.4 8.1.9-6 5.5 1.6 8L13 22.8l-7.1 4 1.6-8-6-5.5 8.1-.9z" {...color} />
              </svg>
            ) : (
              <svg width="12" height="18" viewBox="0 0 12 18" className="relative" strokeWidth="1.2">
                <rect x="4" y="0" width="4" height="5" rx="1" fill="#0a1035" />
                <path d="M6 4.5c3 0 4.6 2.6 4.6 5.4 0 3-2.4 6.6-4.6 6.6S1.4 12.9 1.4 9.9C1.4 7.1 3 4.5 6 4.5z" {...color} />
              </svg>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** One of the two on their hill, and whether they practised today. */
const Face = ({name, photo, frame, done}: {name: string; photo?: string | null; frame?: string | null; done: boolean}) => (
  <span className="relative block">
    <Avatar name={name} photo={photo} frame={frame} size={58} />
    {done && (
      <span className="absolute -bottom-0.5 -right-1 flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-white" style={{background: '#16a34a', color: '#ffffff'}}>
        <Check size={14} strokeWidth={3.5} aria-hidden />
        <span className="sr-only">Өнөөдөр хийсэн</span>
      </span>
    )}
  </span>
);

export interface Friend {
  uid: string;
  name: string;
  photo?: string | null;
  frame?: string | null;
}

/** The card itself: the two and the rope, where they stand today, and the one thing to do. */
export function PalView({p, me, pal, asked, days, mine, theirs, note, onPick, onChoose}: {p: Phase; me: Pick<Profile, 'photo' | 'frame'> & {name: string}; pal: Friend | null; asked: Friend[]; days: number; mine: boolean; theirs: boolean; note?: string; onPick: (uid: string) => void; onChoose: () => void}) {
  const goal = PAL.find((n) => days < n);
  const next = days < ALL ? `${nth(days + 1)} гэрэл асна` : `хамтын ${nth(days + 1)} өдөр болно`;
  const every = 'Хоёулаа дасгал хийсэн өдөр бүр нэг гэрэл асна.';
  const [title, text]: [string, string | null] = !pal
    ? [asked.length ? `${asked.map((x) => x.name).join(', ')} чамайг сонголоо` : 'Найзаа сонго', every]
    : p === 'soon'
      ? [`${dotted(season.from)}-нд хамт эхэлнэ`, every]
      : p === 'over'
        ? [`Хамт ${days} өдөр дасгал хийлээ`, null]
        : mine && theirs
          ? ['Өнөөдөр хоёулаа хийлээ', (PAL as readonly number[]).includes(days) ? `Од аслаа, +${POINTS.star} оноо.` : goal ? `${nth(days)[0].toUpperCase()}${nth(days).slice(1)} гэрэл аслаа. Дараагийн од хүртэл ${goal - days} өдөр.` : `Хамт ${days} өдөр боллоо.`]
          : theirs
            ? [`${pal.name} өнөөдөр хийчихсэн`, `Чи хийвэл ${next}.`]
            : mine
              ? ['Чи өнөөдөр хийчихсэн', `${pal.name} хийвэл ${next}.`]
              : ['Өнөөдөр хоёулаа хийгээрэй', `Тэгвэл ${next}.`];
  return (
    <section id="pal" className="scroll-mt-20" data-pal={pal?.uid ?? ''} data-pal-days={days}>
      <h2 className="type-section flex flex-wrap items-baseline justify-between gap-x-3">
        Найзтайгаа{' '}
        {p === 'over' ? null : pal ? (
          <button type="button" onClick={onChoose} aria-label="Найзаа солих" className="hit rounded text-sm font-medium text-blue-300 hover:underline">
            Солих
          </button>
        ) : (
          <span className="type-sub font-normal">Од бүр +{POINTS.star}</span>
        )}
      </h2>
      <div className="mt-2 overflow-hidden rounded-2xl bg-neutral-900">
        <div style={{color: '#16225c'}}>
          <div className="relative h-[142px] overflow-hidden" style={{background: 'linear-gradient(#0b1340, #2a3f97)'}}>
            <svg viewBox="0 0 380 128" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden dangerouslySetInnerHTML={{__html: STARS + NIGHT}} />
            {/* (The more lights, the warmer the night.) */}
            <span className="absolute inset-0" style={{background: 'radial-gradient(120% 90% at 50% 20%, rgba(255,190,80,0.5), rgba(255,190,80,0) 70%)', opacity: Math.min(1, days / ALL)}} aria-hidden />
            <Lights n={days} />
            <span className="absolute bottom-[7px] left-4">
              <Face name={me.name} photo={me.photo} frame={me.frame} done={p === 'on' && mine} />
            </span>
            {pal && days > 0 && (
              <span className="absolute inset-x-[76px] bottom-[27px] whitespace-nowrap text-center leading-none" style={{color: '#ffffff', textShadow: '0 1px 8px rgba(8,14,44,0.7)'}}>
                <b className="text-[34px] font-extrabold tabular-nums">{days}</b> <span className="text-[15px] font-semibold">өдөр</span>
              </span>
            )}
            <span className="absolute bottom-[7px] right-4">
              {pal ? (
                <Link href={`/u/${pal.uid}`} aria-label={`${pal.name}, профайл`} className="press block rounded-full">
                  <Face name={pal.name} photo={pal.photo} frame={pal.frame} done={p === 'on' && theirs} />
                </Link>
              ) : (
                <button type="button" onClick={onChoose} aria-label="Найзаа сонгох" className="press flex h-[58px] w-[58px] items-center justify-center rounded-full border-2 border-dashed" style={{borderColor: '#c7d5ff', background: '#1f2f7a', color: '#ffffff'}}>
                  <UserPlus size={24} />
                </button>
              )}
            </span>
          </div>
          <div className="relative -mt-px flex items-start justify-between gap-[10px] px-[12px] pb-2.5 text-center text-sm font-semibold leading-tight" style={{background: '#e6efff'}} aria-hidden>
            <span className="min-w-[66px]">Чи</span>
            <span className="min-w-[66px] [overflow-wrap:anywhere]">{pal?.name ?? 'Найз'}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <div className="min-w-0 flex-1 basis-44" aria-live="polite">
            <p className="font-semibold leading-snug [overflow-wrap:anywhere]">{title}</p>
            {text && <p className="type-sub mt-0.5 [overflow-wrap:anywhere]">{text}</p>}
            {note && (
              <p role="alert" className="mt-1 text-sm text-red-300">
                {note}
              </p>
            )}
          </div>
          {!pal && asked.length === 1 ? (
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onPick(asked[0].uid)} className="btn btn-main press">
                Хамт явах
              </button>
              <button type="button" onClick={onChoose} className="btn btn-quiet press">
                Өөр найз
              </button>
            </span>
          ) : !pal ? (
            <button type="button" onClick={onChoose} className="btn btn-main press">
              Сонгох
            </button>
          ) : p === 'on' && theirs && !mine ? (
            <Link href="/daily" className="btn btn-main press">
              Дасгалаа хийх
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** One classmate to pick (their picture loaded as the row comes into view). */
function Row({who, on, asked, onPick}: {who: Friend; on: boolean; asked: boolean; onPick: () => void}) {
  const row = useRef<HTMLLIElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = row.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), {rootMargin: '150px'});
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  const pics = usePics(seen ? [who.uid] : []);
  return (
    <li ref={row}>
      <button type="button" onClick={onPick} aria-pressed={on} className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left ${on ? 'bg-blue-500/15 text-blue-200' : 'hover:bg-neutral-800'}`} data-pal-who={who.uid}>
        <Avatar name={who.name} photo={pics[who.uid]?.photo} frame={pics[who.uid]?.frame} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium [overflow-wrap:anywhere]">{who.name}</span>
          {asked && <span className="type-sub block">Чамайг сонгосон</span>}
        </span>
        {on && <Check size={20} className="shrink-0" aria-hidden />}
      </button>
    </li>
  );
}

/** Picking a classmate: those who picked the student first, then the class by name. One press, and it is done. */
function PalSheet({uid, cls, roster, asked, pal, onPick, onClose}: {uid: string; cls: string; roster: Record<string, string> | null; asked: string[]; pal?: string; onPick: (to: string | null) => void; onClose: () => void}) {
  // (Only those in the directory: one who hides their profile is not in it.)
  const people = usePeople();
  const [q, setQ] = useState('');
  const all = useMemo(() => {
    if (!people || !roster) return null;
    const open = new Set(people.filter((x) => x.cls === cls).map((x) => x.uid));
    return Object.entries(roster)
      .filter(([u]) => u !== uid && open.has(u))
      .map(([u, name]) => ({uid: u, name}))
      .sort((a, b) => Number(asked.includes(b.uid)) - Number(asked.includes(a.uid)) || a.name.localeCompare(b.name, 'mn'));
  }, [people, roster, cls, uid, asked]);
  const shown = all?.filter((x) => nameHas(q, x.name));
  return (
    <Sheet title="Найзаа сонгох" sub="Сонгосныг чинь зөвхөн найз чинь мэднэ." onClose={onClose}>
      {!all || !shown ? (
        <Loading small />
      ) : !all.length ? (
        <p className="type-sub">Ангид чинь сонгох сурагч алга.</p>
      ) : (
        <>
          {all.length > 8 && (
            <label className="mb-2 flex items-center gap-2 rounded-xl bg-neutral-800/70 px-3 ring-1 ring-transparent focus-within:ring-blue-500">
              <Search size={16} className="shrink-0 text-neutral-500" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Нэрээр хайх" aria-label="Нэрээр хайх" className="h-11 min-w-0 flex-1 bg-transparent outline-none" />
            </label>
          )}
          <ul className="-mx-2">
            {shown.map((x) => (
              <Row key={x.uid} who={x} on={x.uid === pal} asked={asked.includes(x.uid)} onPick={() => onPick(x.uid)} />
            ))}
          </ul>
          {!shown.length && <p className="type-sub px-1 py-2">Олдсонгүй.</p>}
          {pal && !q && (
            <button type="button" onClick={() => onPick(null)} className="btn btn-quiet press mt-3 w-full">
              Сонголтоо арилгах
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}

/** «Найзтайгаа» on the season's page. */
export default function PalCard({uid, cls, me, p, a}: {uid: string; cls: string; me: Profile; p: Phase; a: Ayan}) {
  const roster = useRoster(cls);
  const pickers = usePickers(p === 'over' ? undefined : uid, cls);
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState('');
  const asked = useMemo(() => (pickers ?? []).filter((x) => roster?.[x.uid]).map((x) => x.uid), [pickers, roster]);
  // Come for it (from the bell, or the day's practice): straight to it.
  const there = !!a.pal && !!roster;
  useEffect(() => {
    if (!there) return;
    const go = () => location.hash === '#pal' && requestAnimationFrame(() => document.getElementById('pal')?.scrollIntoView({block: 'center'}));
    go();
    window.addEventListener('batnab:navigate', go);
    return () => window.removeEventListener('batnab:navigate', go);
  }, [there]);
  // (One no longer in the class is nobody's friend here.)
  const to = a.pal?.uid && roster?.[a.pal.uid] ? a.pal.uid : undefined;
  const pics = usePics(to ? [to] : []);
  const pick = (who: string | null) => {
    setChoosing(false);
    setNote('');
    if (who !== (to ?? null)) pickPal(uid, cls, who).catch(() => setNote('Сонголт хадгалагдсангүй. Дахин оролдоорой.'));
  };
  if (!a.pal || !roster || (p === 'over' && !(to && a.pal.days))) return null;
  return (
    <>
      <PalView
        p={p}
        me={{name: shownName(me), photo: me.photo, frame: me.frame}}
        pal={to ? {uid: to, name: roster[to], photo: pics[to]?.photo, frame: pics[to]?.frame} : null}
        asked={asked.map((u) => ({uid: u, name: roster[u]}))}
        days={a.pal.days}
        mine={!!a.today[0] && a.today[0].now >= a.today[0].need}
        theirs={a.pal.today}
        note={note}
        onPick={pick}
        onChoose={() => setChoosing(true)}
      />
      {choosing && <PalSheet uid={uid} cls={cls} roster={roster} asked={asked} pal={to} onPick={pick} onClose={() => setChoosing(false)} />}
    </>
  );
}

/** Under a day's practice: whether the friend has done theirs, and how many days that makes. */
export function PalNote({cls, me, a}: {cls: string; me: Profile | null; a: Ayan}) {
  const to = a.pal?.uid;
  const roster = useRoster(cls, !!to);
  const pics = usePics(to ? [to] : []);
  const name = to && roster?.[to];
  if (phase() !== 'on' || !a.pal || !to || !name) return null;
  const {days, today} = a.pal;
  return (
    <Link href="/ayan#pal" className="press mt-3 flex items-center gap-3 rounded-2xl bg-neutral-900 px-3 py-2.5" data-pal-note={days}>
      <span className="flex shrink-0">
        <Avatar name={me ? shownName(me) : 'Чи'} photo={me?.photo} size={34} />
        <span className="-ml-2 rounded-full ring-2 ring-neutral-900">
          <Avatar name={name} photo={pics[to]?.photo} size={34} />
        </span>
      </span>
      <span className="min-w-0 flex-1 text-sm leading-snug [overflow-wrap:anywhere]">
        {today ? `${name} бас хийсэн. Хамтын ${nth(days)} өдөр боллоо.` : `${name} хийвэл хамтын ${nth(days + 1)} өдөр болно.`}
        {today && (PAL as readonly number[]).includes(days) && <b className="block font-semibold text-amber-300">Од аслаа, +{POINTS.star} оноо.</b>}
      </span>
    </Link>
  );
}
