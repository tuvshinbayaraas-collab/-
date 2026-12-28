import {ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, Lightbulb, RotateCcw, Snowflake, Star, Volume2, VolumeX} from 'lucide-react';
import {useState, type KeyboardEvent} from 'react';
import {dotted} from '../components/Ayan';
import Fit from '../components/Fit';
import GamesClosed from '../components/GamesClosed';
import Loading from '../components/Loading';
import MathText from '../components/MathText';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import Sheet from '../components/Sheet';
import {fact, hillAt, hint, isLive, letter, missed, missOf, onDial, partOf, PARTS, passedAll, ride as rideOn, tex, type Dial, type Hill, type Nums, type Ride} from '../games/sled';
import SledScene from '../games/SledScene';
import {season, sledOut, useStart} from '../lib/ayan';
import {Link} from '../lib/router';
import {useSession, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {setSoundOn, sfx, soundOn, unlock} from '../lib/sfx';
import {HILLS, hillsDone, saveSled, useStats} from '../lib/stats';

/** A hill's stars so far (0–3), of the text they are kept in (lib/stats `sled`). */
const starsAt = (kept: string, i: number) => Number(kept[i] ?? 0);
const withStars = (kept: string, i: number, n: number) => Array.from({length: Math.max(kept.length, i + 1)}, (_, k) => (k === i ? Math.max(n, starsAt(kept, k)) : starsAt(kept, k))).join('');
/** The first hill not done from `from` on, then from the start; null once all are. */
function nextHill(kept: string, from = 0) {
  for (let k = 0; k < HILLS; k++) if (!starsAt(kept, (from + k) % HILLS)) return (from + k) % HILLS;
  return null;
}

/**
 * /games/sled — «Чарга»: a hill is the graph of a function; its numbers are the student's to set, so that the sled passes three
 * flags on the way down (games/sled). No clock and no board: three stars for the first go, two for the second, one after.
 * What was done is kept in stats/{uid}/sled, and is one of Winter Pass's long quests (lib/ayan). The teacher's isn't kept.
 */
export default function Sled() {
  const session = useSession();
  const settings = useSettings();
  const student = !!session.profile && !session.admin;
  const uid = student ? session.user?.uid : undefined;
  const stats = useStats(uid);
  useStart();
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  if (session.ready && !session.user) return <LockedNote />;
  if (session.ready && !allowed) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!allowed || !settings || (uid && !stats)) return <Loading />;
  if (!settings.games && !session.admin) return <GamesClosed />;
  if (!session.admin && !sledOut() && !hillsDone(stats?.sled ?? ''))
    return <CenterNote icon={<Snowflake size={36} />} title={`${dotted(season.from)}-нд нээгдэнэ`} href="/ayan" go={season.name} />;
  return <Hills kept={stats?.sled ?? ''} uid={uid} me={session.profile ?? null} />;
}

function Hills({kept, uid, me}: {kept: string; uid?: string; me: Profile | null}) {
  // (What was just done counts at once, before it is back from the database; the teacher's only here.)
  const [here, setHere] = useState('');
  const stars = Array.from({length: Math.max(kept.length, here.length)}, (_, i) => Math.max(starsAt(kept, i), starsAt(here, i))).join('');
  const [at, setAt] = useState(() => ({i: nextHill(kept) ?? 0, go: 0}));
  const [map, setMap] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const [lost, setLost] = useState(false);
  const open = (i: number) => {
    setMap(false);
    setAt((a) => ({i, go: a.go + 1}));
  };
  const done = (n: number) => {
    const all = withStars(stars, at.i, n);
    setHere(all);
    setLost(false);
    if (uid && all !== kept) saveSled(uid, all).catch(() => setLost(true));
  };
  const next = nextHill(withStars(stars, at.i, 1), at.i + 1);

  return (
    <div className="mx-auto max-w-xl py-2 sm:py-4 lg:max-w-4xl">
      <header className="mb-2 flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1" data-hill={at.i + 1}>
        <Link href="/games" aria-label="Тоглоом" className="hit -ml-1.5 shrink-0 rounded-full p-1.5 text-neutral-300 hover:bg-neutral-800">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="type-title grow">Чарга</h1>
        <button
          type="button"
          onClick={() => {
            setSoundOn(!sound);
            setSound(!sound);
            if (!sound) unlock();
          }}
          aria-pressed={sound}
          aria-label="Дуу, чичиргээ"
          title={sound ? 'Дуу, чичиргээг унтраах' : 'Дуу, чичиргээг асаах'}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <button type="button" onClick={() => setMap(true)} aria-haspopup="dialog" className="btn btn-quiet" data-map>
          {at.i + 1}-р уул <ChevronDown size={16} aria-hidden />
        </button>
      </header>
      <OneHill key={`${at.i}:${at.go}`} i={at.i} me={me} onDone={done} onAgain={() => open(at.i)} onNext={() => (next === null ? setMap(true) : open(next))} last={next === null} />
      {lost && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          Од хадгалагдсангүй. Интернэтээ шалгаад энэ уулаа дахин давна уу.
        </p>
      )}
      {map && <AllHills stars={stars} at={at.i} onOpen={open} onClose={() => setMap(false)} />}
    </div>
  );
}

const Stars = ({n, size, pop}: {n: number; size: number; pop?: boolean}) => (
  <span role="img" aria-label={`${n} од`} className="inline-flex gap-0.5">
    {[1, 2, 3].map((k) => (
      <Star key={k} size={size} className={`${k <= n ? 'fill-amber-400 text-amber-400' : 'text-neutral-600'} ${pop && k <= n ? 'sled-star' : ''}`} style={pop ? {animationDelay: `${k * 0.14}s`} : undefined} aria-hidden />
    ))}
  </span>
);

type Phase = 'set' | 'ride' | 'missed' | 'done';

/** One hill: the scene, the function, its numbers to turn, and the go. */
function OneHill({i, me, onDone, onAgain, onNext, last}: {i: number; me: Profile | null; onDone: (stars: number) => void; onAgain: () => void; onNext: () => void; last: boolean}) {
  const [hill] = useState(() => hillAt(i));
  const [nums, setNums] = useState<Nums>(hill.first);
  const [phase, setPhase] = useState<Phase>('set');
  const [ride, setRide] = useState<Ride | null>(null);
  const [passed, setPassed] = useState([false, false, false]);
  const [tries, setTries] = useState(0);
  const [tried, setTried] = useState<Nums | null>(null);
  /** 1: the hint is shown, 2: the answer. */
  const [help, setHelp] = useState(0);
  const [same, setSame] = useState(false);
  const [hurry, setHurry] = useState(0);
  const live = isLive(i) || help === 2;
  const stars = tries === 1 ? 3 : tries === 2 ? 2 : 1;

  /** New numbers: the last ride is over with. */
  const put = (n: Nums) => {
    setNums(n);
    setPhase('set');
    setRide(null);
    setPassed([false, false, false]);
    setSame(false);
  };
  const turn = (d: Dial, by: number) => {
    if (phase === 'ride' || phase === 'done') return;
    const k = d.list.findIndex((v) => Math.abs(v - nums[d.id]) < 1e-9) + by;
    if (k < 0 || k >= d.list.length) return;
    unlock();
    sfx.tick();
    put({...nums, [d.id]: d.list[k]});
  };
  const go = () => {
    if (phase === 'ride') return setHurry(hurry + 1);
    if (phase === 'missed') return setSame(true);
    unlock();
    sfx.go();
    setTries(tries + 1);
    setTried(nums);
    setPassed([false, false, false]);
    setRide(rideOn(hill, nums));
    setPhase('ride');
  };
  const end = () => {
    if (!ride) return;
    if (passedAll(ride)) {
      setPhase('done');
      sfx.record();
      onDone(stars);
    } else {
      setPhase('missed');
      sfx.wrong();
    }
  };

  const slip = phase === 'missed' ? ride : null;
  const joint = hill.kind === 'joint';
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:items-start lg:gap-4">
      <SledScene
        hill={hill}
        part={partOf(i)}
        road={live || phase !== 'set' ? nums : null}
        before={!live && phase === 'set' ? tried : null}
        ride={ride}
        passed={passed}
        miss={slip && slip.end !== 'none' ? missOf(hill, nums, slip) : null}
        me={me}
        hurry={hurry}
        onFlag={(k) => {
          sfx.flag(k);
          setPassed((p) => p.map((v, q) => v || q === k));
        }}
        onEnd={end}
      />
      <div className="min-w-0">
        <div className="my-2 flex min-h-11 flex-col justify-center gap-1.5 text-sm leading-snug lg:mt-0" role="status">
          {phase === 'done' ? (
            <p className="flex items-start gap-2 text-neutral-100" data-fact>
              <Check size={18} className="mt-0.5 shrink-0 text-green-400" aria-hidden />
              <MathText text={fact(hill)} className="min-w-0" />
            </p>
          ) : slip ? (
            <p className="text-neutral-100" data-missed>
              <MathText text={missed(hill, nums, slip)} /> {same && <b>Тоогоо өөрчлөөд дахин яв.</b>}
            </p>
          ) : (
            <p className="text-neutral-300" data-say>
              {help === 2 ? 'Энэ тоогоор зам гурван тугаар гарна. «Явах» дар.' : live ? 'Чарга гурван тугаар дайрч өнгөрөх ёстой. Цэнхэр тоог өөрчилбөл зам хөдөлнө.' : 'Гурван тугийн цэгээс цэнхэр тоонуудаа ол. Зам «Явах» дарсны дараа гарна.'}
            </p>
          )}
          {help === 1 && phase !== 'done' && (
            <p className="flex gap-2 text-amber-100" data-hint>
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden />
              <MathText text={hint(hill, nums)} className="min-w-0" />
            </p>
          )}
          {slip && tries >= 2 && help === 0 && (
            <button type="button" onClick={() => setHelp(1)} className="btn btn-quiet press self-start" data-help>
              <Lightbulb size={16} className="text-amber-300" aria-hidden /> Сануулга
            </button>
          )}
          {slip && tries >= 4 && help === 1 && (
            <button type="button" onClick={() => (setHelp(2), put(hill.right))} className="btn btn-quiet self-start" data-answer>
              Хариуг харах
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-neutral-900 px-3 pb-3 pt-2">
          <div className={`sled-tex flex items-center justify-center gap-x-5 text-center ${joint ? 'flex-col' : 'max-[359px]:gap-x-3 lg:flex-col'}`} data-tex>
            <Fit nowrap min={0.4} className={`text-sm text-neutral-400 ${joint ? 'h-14 w-full' : 'h-6 min-w-0 grow-4 basis-0 lg:w-full lg:grow-0 lg:basis-auto'}`}>
              <MathText text={`$${tex(hill)}$`} />
            </Fit>
            <Fit nowrap min={0.4} className={`text-xl text-neutral-50 ${joint ? 'h-20 w-full' : 'h-10 min-w-0 grow-5 basis-0 lg:w-full lg:grow-0 lg:basis-auto'}`}>
              <MathText text={`$${tex(hill, nums)}$`} />
            </Fit>
          </div>
          {phase === 'done' ? (
            <div className="mt-1.5 flex min-h-33 flex-wrap items-center justify-center gap-x-3 gap-y-2" data-done={stars}>
              <div className="flex grow flex-col items-center gap-1 text-center">
                <Stars n={stars} size={34} pop />
                <p className="text-sm text-neutral-300">{tries === 1 ? 'Эхний удаадаа' : `${tries} дахь удаадаа`}</p>
                {stars < 3 && (
                  <button type="button" onClick={onAgain} className="btn text-neutral-300 hover:text-neutral-50" data-again>
                    <RotateCcw size={15} aria-hidden /> Дахин
                  </button>
                )}
              </div>
              <button type="button" onClick={onNext} autoFocus className="btn btn-main min-h-14 grow text-base" data-next>
                {last ? 'Бүх уул' : 'Дараагийн уул'} <ArrowRight size={18} aria-hidden />
              </button>
            </div>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-stretch justify-center gap-2">
              {hill.dials.map((d) => (
                <Turn key={d.id} hill={hill} d={d} v={nums[d.id]} onTurn={(by) => turn(d, by)} />
              ))}
              <button type="button" onClick={go} className="btn btn-main min-w-0 max-w-40 grow basis-13 flex-col gap-1 text-base" data-go-button>
                <SledIcon /> Явах
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** A sled, as a sign. */
const SledIcon = () => (
  <svg viewBox="0 0 32 24" width="36" height="27" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 21h20q6 0 6-7M9 21v-6M20 21v-6M4 14.5h21" />
    <circle cx="13" cy="7" r="4.2" fill="currentColor" stroke="none" />
  </svg>
);

/** A number of the function, to turn up and down through its list (the arrow keys too). */
function Turn({hill, d, v, onTurn}: {hill: Hill; d: Dial; v: number; onTurn: (by: number) => void}) {
  const k = d.list.findIndex((x) => Math.abs(x - v) < 1e-9);
  const name = d.id === 'f' ? 'φ' : d.id;
  const key = (e: KeyboardEvent) => {
    const by = {ArrowUp: 1, ArrowDown: -1}[e.key];
    if (!by) return;
    e.preventDefault();
    onTurn(by);
  };
  const button = (by: number, label: string) => (
    <button
      type="button"
      onClick={() => onTurn(by)}
      aria-label={label}
      aria-disabled={by > 0 ? k >= d.list.length - 1 : k <= 0}
      className="press flex min-h-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 hover:bg-blue-500/25 aria-disabled:opacity-35"
      data-turn={`${d.id}${by > 0 ? '+' : '-'}`}
    >
      {by > 0 ? <ChevronUp size={24} aria-hidden /> : <ChevronDown size={24} aria-hidden />}
    </button>
  );
  return (
    <div role="group" aria-label={name} onKeyDown={key} className="flex min-w-0 max-w-28 grow basis-13 flex-col" data-dial={d.id}>
      {button(1, `${name} ихэсгэх`)}
      <output aria-live="polite" className="sled-tex block h-11 text-lg text-neutral-50">
        <Fit nowrap className="h-full text-center">
          <MathText text={`$${letter(d.id)} = \\textcolor{blue}{${onDial(hill.kind, d.id, v)}}$`} />
        </Fit>
      </output>
      {button(-1, `${name} багасгах`)}
    </div>
  );
}

/** Every hill, part by part, with its stars; any of them can be opened. */
function AllHills({stars, at, onOpen, onClose}: {stars: string; at: number; onOpen: (i: number) => void; onClose: () => void}) {
  const done = hillsDone(stars);
  return (
    <Sheet title="Бүх уул" sub={done ? `Давсан нь: ${done}/${HILLS}` : 'Аль ч уулнаасаа эхэлж болно'} onClose={onClose}>
      {PARTS.map((p, c) => (
        <section key={p.name} className="mt-4">
          <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
            {p.name} <span className="font-normal text-neutral-400">{p.what}</span>
          </h3>
          <ul className="mt-2 grid grid-cols-4 gap-2">
            {Array.from({length: 8}, (_, k) => c * 8 + k).map((i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => onOpen(i)}
                  aria-current={i === at || undefined}
                  aria-label={`${i + 1}-р уул${starsAt(stars, i) ? `, ${starsAt(stars, i)} од` : ''}`}
                  className={`press flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-base font-semibold ${i === at ? 'bg-blue-500/20 ring-2 ring-blue-400' : 'bg-neutral-800 hover:bg-neutral-700'}`}
                  data-open={i + 1}
                >
                  {i + 1}
                  {starsAt(stars, i) > 0 && <Stars n={starsAt(stars, i)} size={12} />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
