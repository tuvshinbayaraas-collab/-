// /eej: what the site is, for parents. Reached only by its address (or the QR code on it): nothing on the site links here, so
// it is in no student's way. Written so that a parents' meeting can go through it: «Дэлгэцэд үзүүлэх» on a computer shows it a part at a time, large, turned with the
// arrows or a clicker. The little pictures in it are made-up examples drawn as the site draws the real ones.
import {ArrowLeft, ArrowRight, Check, Flame, FlaskConical, Moon, Presentation, Sun, X} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {LogoMark} from '../components/Logo';
import {rest} from '../lib/connection';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {applyTheme, lightSupported, useTheme} from '../lib/theme';
import {testInfo} from '../tests';

const PAGE = 'batnab.web.app/eej';

export default function Intro() {
  const settings = useSettings();
  // (Тест 1.А until the settings come, as it is unless the teacher changed it: the buttons don't move about.)
  const trial = testInfo(settings ? settings.trial : '1A');
  // (A visitor needs only the settings from the database.)
  const {ready, user} = useSession();
  const visitor = ready && !user && !!settings;
  useEffect(() => (visitor ? rest() : undefined), [visitor]);
  const [at, setAt] = useState<number | null>(null);
  const showing = at !== null;

  const parts: {name: string; body: ReactNode}[] = [
    {
      name: 'Batnab',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-14">
          <div>
            {showing && (
              <p className="mb-5 flex items-center gap-3 text-2xl font-bold">
                <LogoMark size={64} /> Batnab
              </p>
            )}
            <h1 className="text-balance text-[min(2.125rem,9vw)] font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-[3.4rem]">Алдсан бодлогоо сурах хүртлээ давтана</h1>
            <p className="mt-4 max-w-[34rem] text-lg text-neutral-300 sm:text-xl">
              Batnab бол манай ангийн математикийн сайт. Хүүхэд тань тест өгөөд алдсанаа тэр дор нь мэднэ. Алдсан бодлого нь хэдэн өдрийн дараа дахин гарч ирнэ.
            </p>
            {!showing && (
              <div className="mt-6 flex flex-wrap gap-2.5">
                <button type="button" onClick={() => setAt(0)} className="btn btn-main press hidden lg:inline-flex">
                  <Presentation size={18} /> Дэлгэцэд үзүүлэх
                </button>
                {trial && (
                  <Link href={`/test/${trial.id}`} className="btn btn-quiet press">
                    <FlaskConical size={18} /> Тест туршиж үзэх
                  </Link>
                )}
              </div>
            )}
          </div>
          <ProblemPath key={at ?? 'page'} />
        </div>
      ),
    },
    {
      name: 'Хэн юу хийдэг вэ',
      body: (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2 lg:gap-14">
            <Doings
              title="Хүүхэд тань"
              rows={[
                ['Тест өгнө', 'Тест бүр 30 бодлоготой. Дуусмагц оноо нь гарч, аль сэдвээ давтахыг нь хэлж өгнө.'],
                ['Өдөр бүр 5 бодлого бодно', 'Өмнө нь алдсан бодлогууд нь түрүүлж гарна.'],
                ['Хичээлээ гэртээ давтана', 'Ангид үзсэн сэдвийн тайлбар, бодлогыг багш нь оруулсан байгаа.'],
                ['Ойлгоогүйгээ асууна', 'Бодлогоос шууд багшдаа бичнэ. Хариу нь мэдэгдлээр ирнэ.'],
              ]}
            />
            <Doings
              title="Багш нь"
              rows={[
                ['Дүнг нь харна', 'Хэн аль бодлогод алдсан, анги аль сэдэвт сул байгааг мэднэ. Хүүхдийн тань дүнг танд хэвлэж өгч болно.'],
                ['Даалгавар өгнө', 'Хэн хийсэн, хэн хийгээгүй нь харагдана.'],
                ['Бодолтыг нь шалгана', 'Дэвтрийн зургийг нь үзээд зөв эсэхийг хэлж, тайлбар бичнэ.'],
                ['Шалгалт авна', 'Шалгалтын үеэр өөр апп руу гарвал багшид харагдана.'],
              ]}
            />
          </div>
          <p className="mt-8 max-w-[46rem] text-lg text-neutral-300">
            Математикаас гадна англи хэлний үг, эссэ, C++ програмчлалын бодлого, монгол, англи ном бий.
            {settings?.games !== false && ' Тоглоомууд нь хурдан тооцоолох, график таних, өнцөг олох дасгал.'}
          </p>
        </>
      ),
    },
    {
      name: 'Гэртээ хамт үзэх зүйлс',
      body: (
        <>
          <p className="-mt-2 max-w-[42rem] text-lg text-neutral-300">Хүүхдээрээ утсан дээр нь нээлгээд хамт хараарай.</p>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-9 lg:grid-cols-3">
            <Look title="Миний дүн" text="Хамгийн их алддаг сэдэв нь хамгийн дээр гарна." ask="«Геометрээ давтсан уу?» гэж асуугаарай.">
              <Skills />
            </Look>
            <Look title="Өдрийн дасгалын цуваа" text="Хэдэн өдөр дараалан бодсоныг тоолно. Өдөр алгасвал эхнээсээ эхэлнэ." ask="«Өнөөдрийн 5-аа бодсон уу?» гэж асуугаарай.">
              <Streak />
            </Look>
            <Look title="Алдааны дэвтэр" text="Алдсан бодлого бүр энд ордог. 3 удаа зөв бодвол «Сурсан»-д шилжинэ." ask="«Өнөөдөр давтах» нь 0 болсон бол давтлагаа дуусгажээ.">
              <Notebook />
            </Look>
          </div>
          <p className="mt-6 text-sm text-neutral-400">Зураг дээрх тоонууд жишээ.</p>
        </>
      ),
    },
    {
      name: 'Эцэг эхийн асуудаг зүйл',
      body: (
        <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-7 lg:grid-cols-2">
          {(
            [
              ['Яаж орох вэ?', 'Нэвтрэх нэр, нууц үгийг багш өгнө. Утас, компьютерын аль алинаар нь орж болно.'],
              ['Гадны хүн орж ирэх үү?', 'Өөрөө бүртгүүлэх боломжгүй. Бүртгэлийг зөвхөн багш үүсгэнэ.'],
              [
                'Дүнг нь хэн харах вэ?',
                settings?.leaderboard === false
                  ? 'Хүүхэд өөрөө, багш хоёр харна.'
                  : 'Хүүхэд өөрөө, багш хоёр харна. Шилдэг оноо нь хочоороо жагсаалтад гардаг. Хүсэхгүй бол тохиргооноосоо гарч болно.',
              ],
              ['Нууц үгээ мартвал яах вэ?', 'Сэргээх боломжгүй, шинээр бүртгүүлнэ. Тиймээс нэр, нууц үгийг нь хамт тэмдэглээд авчихаарай.'],
            ] as const
          ).map(([q, a]) => (
            <div key={q}>
              <dt className="text-xl font-semibold">{q}</dt>
              <dd className="mt-1.5 max-w-[34rem] text-lg text-neutral-300">{a}</dd>
            </div>
          ))}
        </dl>
      ),
    },
    {
      name: 'Өөрөө туршаад үзээрэй',
      body: (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-14">
          <SiteCode className={`hidden shrink-0 lg:block ${showing ? 'w-[22rem]' : 'w-56'}`} />
          <div>
            <p className="hidden text-3xl font-bold tracking-tight lg:block">{PAGE}</p>
            <p className="max-w-[34rem] text-lg text-neutral-300 lg:mt-3 lg:text-xl">
              <span className="hidden lg:inline">Утасныхаа камераар уншуулаад нээнэ. </span>
              {trial ? `Нэвтрэхгүйгээр ${trial.title}-г өгч үзэж болно. Дүн нь хадгалагдахгүй.` : 'Нэвтрэх нэрээ багшаасаа авна.'}
            </p>
            {trial && !showing && (
              <Link href={`/test/${trial.id}`} className="btn btn-quiet press mt-5">
                <FlaskConical size={18} /> {trial.title}-г эхлэх
              </Link>
            )}
          </div>
        </div>
      ),
    },
  ];

  if (showing) return <Stage parts={parts} at={at} onAt={setAt} />;
  return (
    <div className="mx-auto max-w-6xl space-y-16 py-4 [overflow-wrap:anywhere] lg:space-y-24 lg:py-10" data-intro>
      {parts.map((p, i) => (
        <section key={p.name} aria-label={i ? undefined : p.name}>
          {i > 0 && <Heading>{p.name}</Heading>}
          {p.body}
        </section>
      ))}
    </div>
  );
}

const Heading = ({children}: {children: ReactNode}) => <h2 className="mb-6 text-balance text-[min(1.5rem,8vw)] font-bold tracking-tight sm:text-3xl lg:mb-8 lg:text-4xl">{children}</h2>;

/** The parts one at a time over the whole screen, everything as large as the screen lets it. */
function Stage({parts, at, onAt}: {parts: {name: string; body: ReactNode}[]; at: number; onAt: (i: number | null) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const last = parts.length - 1;
  const go = useRef<(d: number) => void>(() => {});
  go.current = (d) => onAt(Math.max(0, Math.min(last, at + d)));
  const close = useRef(() => {});
  close.current = () => onAt(null);
  // A projector in a bright room reads better in the light look: for the show only, the device's own look comes back after.
  const {light} = useTheme();
  useEffect(() => () => applyTheme(), []);

  useEffect(() => {
    const root = document.documentElement;
    const was = root.style.fontSize;
    // Laid out for 1240 × 700, then grown to the screen (every size is in rem).
    const fit = () => (root.style.fontSize = `${Math.max(100, Math.min(260, Math.min(innerWidth / 1240, innerHeight / 700) * 100))}%`);
    fit();
    addEventListener('resize', fit);
    void root.requestFullscreen?.()?.catch(() => {});
    let full = false;
    const changed = () => {
      if (document.fullscreenElement) full = true;
      else if (full) close.current();
    };
    document.addEventListener('fullscreenchange', changed);
    // The arrows, the space bar, and a clicker (which sends Page Up and Page Down).
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      else if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !(e.target as HTMLElement).closest?.('button'))) go.current(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) go.current(-1);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    box.current?.focus();
    return () => {
      removeEventListener('resize', fit);
      removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', changed);
      root.style.fontSize = was;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  const round = 'flex h-11 w-11 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-800 hover:text-neutral-50 aria-disabled:opacity-30';
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Танилцуулга" className="fixed inset-0 z-[70] overflow-y-auto bg-page outline-none" data-stage>
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center px-6 pb-16 pt-8">
        <section key={at} className="animate-[fade-in_.35s_var(--ease-out)]">
          {at > 0 && <Heading>{parts[at].name}</Heading>}
          {parts[at].body}
        </section>
      </div>
      <div className="fixed bottom-3 right-4 flex items-center gap-1">
        {lightSupported && (
          <button type="button" onClick={() => applyTheme(light ? 'dark' : 'light')} aria-label={light ? 'Бараан дэвсгэр' : 'Цайвар дэвсгэр'} title={light ? 'Бараан дэвсгэр' : 'Цайвар дэвсгэр'} className={round} data-stage-look>
            {light ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>
        )}
        <button type="button" onClick={() => go.current(-1)} aria-disabled={at === 0} aria-label="Өмнөх" className={round}>
          <ArrowLeft className="h-6 w-6" />
        </button>
        <span className="min-w-10 text-center text-sm tabular-nums text-neutral-400" aria-live="polite">
          {at + 1} / {last + 1}
        </span>
        <button type="button" onClick={() => go.current(1)} aria-disabled={at === last} aria-label="Дараах" className={round}>
          <ArrowRight className="h-6 w-6" />
        </button>
        <button type="button" onClick={() => close.current()} aria-label="Хаах" className={round}>
          <X className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}

/**
 * One problem from the day it went wrong to the day it is learned, as the notebook brings it back (lib/mistakes: the next
 * day, after 3 days, after 7): the site in one picture. It comes in once, a day at a time.
 */
function ProblemPath() {
  const days: {day: string; a: string; ok: boolean; text: string}[] = [
    {day: 'Даваа', a: '14', ok: false, text: 'Тест дээр алдлаа'},
    {day: 'Мягмар', a: '10', ok: true, text: 'Маргааш нь дахин гарч ирлээ'},
    {day: 'Баасан', a: '10', ok: true, text: '3 хоногийн дараа бас зөв'},
    {day: 'Дараагийн баасан', a: '10', ok: true, text: '7 хоногийн дараа ч зөв. Сурсан'},
  ];
  return (
    <figure className="rounded-3xl bg-neutral-900 p-[min(1.25rem,5vw)] shadow-xl shadow-black/10 sm:p-7">
      <figcaption className="text-sm text-neutral-400">Нэг бодлогын зам</figcaption>
      <p className="mt-1.5 text-[min(1.75rem,8vw)] font-semibold tracking-tight">
        <span aria-label="6-гийн квадрат нэмэх нь 8-ын квадратаас язгуур хэд вэ?">
          <span className="inline-flex items-stretch align-bottom">
            <svg viewBox="0 0 12 28" preserveAspectRatio="none" className="w-[0.55em]" fill="none" stroke="currentColor" aria-hidden>
              <path d="M0.5 17 3 15.5 7 26.5 12 1" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" />
            </svg>
            <span className="-ml-px border-t-2 border-current pl-1 pr-0.5 pt-0.5">6² + 8²</span>
          </span>{' '}
          = ?
        </span>
      </p>
      <ol className="relative mt-5">
        {/* The line through the days, from the wrong one down to the learned one. */}
        <span aria-hidden className="absolute bottom-7 left-[calc(min(2.5rem,12vw)/2-1px)] top-5 w-0.5 origin-top animate-[grow-down_1.5s_.35s_var(--ease-in-out)_both] bg-neutral-700 motion-reduce:animate-none" />
        {days.map((d, i) => {
          const end = i === days.length - 1;
          return (
            <li key={d.day} className="relative flex items-center gap-[min(1rem,3vw)] pb-4 last:pb-0 animate-[rise-in_.45s_var(--ease-out)_both] motion-reduce:animate-none" style={{animationDelay: `${0.15 + i * 0.45}s`}}>
              <span
                className={`flex h-[min(2.5rem,12vw)] w-[min(2.5rem,12vw)] shrink-0 items-center justify-center rounded-full ${!d.ok ? 'bg-red-500 text-black' : end ? 'bg-[var(--color-gold)] text-black' : 'bg-green-500 text-black'}`}
              >
                {d.ok ? <Check className="h-5 w-5" strokeWidth={3} /> : <X className="h-5 w-5" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{d.day}</span>
                <span className="block text-[0.9375rem] text-neutral-300">{d.text}</span>
              </span>
              <span className={`shrink-0 text-xl font-semibold tabular-nums ${d.ok ? 'text-neutral-50' : 'text-red-300 line-through decoration-2'}`}>{d.a}</span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function Doings({title, rows}: {title: string; rows: [string, string][]}) {
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold text-blue-300">{title}</h3>
      <ul className="rows">
        {rows.map(([what, how]) => (
          <li key={what} className="border-b border-[var(--hairline)] py-3.5">
            <p className="text-lg font-semibold">{what}</p>
            <p className="mt-0.5 text-neutral-300">{how}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A page of the child's to look at together: what it says, and what to ask. */
function Look({title, text, ask, children}: {title: string; text: string; ask: string; children: ReactNode}) {
  return (
    <div className="flex flex-col">
      <div aria-hidden className="flex min-h-44 flex-col justify-center overflow-hidden rounded-2xl bg-neutral-900 px-[min(1.25rem,5vw)] py-4">
        {children}
      </div>
      <h3 className="mt-4 text-xl font-semibold">{title}</h3>
      <p className="mt-1 text-neutral-300">{text}</p>
      <p className="mt-2 font-medium text-blue-300">{ask}</p>
    </div>
  );
}
function Skills() {
  const rows: [string, number, number, string][] = [
    ['Геометр', 2, 6, 'bg-[var(--color-gold)]'],
    ['Функц, график', 4, 6, 'bg-blue-500'],
    ['Тэгшитгэл', 5, 6, 'bg-green-500'],
  ];
  return (
    <div className="space-y-3">
      {rows.map(([name, right, all, tone]) => (
        <div key={name}>
          <p className="flex flex-wrap justify-between gap-x-2 text-[0.9375rem]">
            <span className="font-medium">{name}</span>
            <span className="tabular-nums text-neutral-300">
              {right}/{all}
            </span>
          </p>
          <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-neutral-800">
            <span className={`block h-full rounded-full ${tone}`} style={{width: `${(right / all) * 100}%`}} />
          </span>
        </div>
      ))}
    </div>
  );
}
function Streak() {
  return (
    <>
      <p className="flex flex-wrap items-center gap-2">
        <Flame className="h-9 w-9 fill-[var(--color-gold)] text-[var(--color-gold)]" />
        <span className="text-4xl font-bold tabular-nums">5</span>
        <span className="mt-2 text-neutral-300">өдөр дараалан</span>
      </p>
      <div className="mt-4 flex flex-wrap justify-between gap-x-1 gap-y-2">
        {['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'].map((d, i) => (
          <span key={d} className="flex flex-col items-center gap-1 text-xs text-neutral-400">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full ${i < 5 ? 'bg-[var(--color-gold)] text-black' : 'border-2 border-neutral-700'}`}>{i < 5 && <Check className="h-4 w-4" strokeWidth={3} />}</span>
            {d}
          </span>
        ))}
      </div>
    </>
  );
}
function Notebook() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-3">
      <div className="rounded-xl bg-neutral-800 p-4">
        <p className="text-4xl font-bold tabular-nums">3</p>
        <p className="mt-1 text-[0.9375rem] text-neutral-300">Өнөөдөр давтах</p>
      </div>
      <div className="rounded-xl bg-neutral-800 p-4">
        <p className="text-4xl font-bold tabular-nums text-green-400">12</p>
        <p className="mt-1 text-[0.9375rem] text-neutral-300">Сурсан</p>
      </div>
    </div>
  );
}

/** This page's address for a phone's camera (always dark on white, so it reads in either look). */
const SiteCode = ({className = ''}: {className?: string}) => (
  <svg viewBox="0 0 33 33" role="img" aria-label={`${PAGE} хаягийн QR код`} shapeRendering="crispEdges" className={`rounded-2xl bg-white ${className}`}>
    <path fill="#000" d="M4 4h7v1h-7zM12 4h4v1h-4zM17 4h2v1h-2zM22 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM12 5h5v1h-5zM18 5h1v1h-1zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h2v1h-2zM15 6h1v1h-1zM17 6h1v1h-1zM19 6h1v1h-1zM22 6h1v1h-1zM24 6h3v1h-3zM28 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM13 7h2v1h-2zM17 7h2v1h-2zM20 7h1v1h-1zM22 7h1v1h-1zM24 7h3v1h-3zM28 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h2v1h-2zM15 8h4v1h-4zM20 8h1v1h-1zM22 8h1v1h-1zM24 8h3v1h-3zM28 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM17 9h2v1h-2zM22 9h1v1h-1zM28 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h7v1h-7zM13 11h8v1h-8zM4 12h1v1h-1zM7 12h10v1h-10zM18 12h2v1h-2zM21 12h1v1h-1zM24 12h1v1h-1zM26 12h3v1h-3zM6 13h1v1h-1zM8 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM18 13h2v1h-2zM23 13h5v1h-5zM5 14h1v1h-1zM7 14h5v1h-5zM14 14h3v1h-3zM18 14h2v1h-2zM21 14h2v1h-2zM25 14h1v1h-1zM28 14h1v1h-1zM5 15h4v1h-4zM12 15h3v1h-3zM18 15h2v1h-2zM22 15h1v1h-1zM25 15h4v1h-4zM4 16h1v1h-1zM6 16h2v1h-2zM10 16h1v1h-1zM12 16h1v1h-1zM14 16h3v1h-3zM20 16h1v1h-1zM22 16h2v1h-2zM28 16h1v1h-1zM4 17h4v1h-4zM9 17h1v1h-1zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h2v1h-2zM19 17h1v1h-1zM21 17h1v1h-1zM24 17h1v1h-1zM27 17h1v1h-1zM4 18h3v1h-3zM9 18h4v1h-4zM14 18h1v1h-1zM16 18h2v1h-2zM19 18h4v1h-4zM24 18h5v1h-5zM4 19h1v1h-1zM15 19h2v1h-2zM18 19h3v1h-3zM22 19h2v1h-2zM25 19h2v1h-2zM28 19h1v1h-1zM4 20h1v1h-1zM7 20h1v1h-1zM10 20h3v1h-3zM14 20h1v1h-1zM16 20h2v1h-2zM19 20h6v1h-6zM26 20h2v1h-2zM12 21h1v1h-1zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM26 21h2v1h-2zM4 22h7v1h-7zM12 22h2v1h-2zM15 22h1v1h-1zM17 22h2v1h-2zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM28 22h1v1h-1zM4 23h1v1h-1zM10 23h1v1h-1zM12 23h2v1h-2zM17 23h4v1h-4zM24 23h1v1h-1zM4 24h1v1h-1zM6 24h3v1h-3zM10 24h1v1h-1zM12 24h1v1h-1zM14 24h1v1h-1zM16 24h1v1h-1zM19 24h6v1h-6zM4 25h1v1h-1zM6 25h3v1h-3zM10 25h1v1h-1zM12 25h1v1h-1zM15 25h1v1h-1zM17 25h6v1h-6zM27 25h2v1h-2zM4 26h1v1h-1zM6 26h3v1h-3zM10 26h1v1h-1zM14 26h2v1h-2zM17 26h1v1h-1zM19 26h1v1h-1zM21 26h1v1h-1zM24 26h5v1h-5zM4 27h1v1h-1zM10 27h1v1h-1zM14 27h2v1h-2zM18 27h1v1h-1zM23 27h2v1h-2zM26 27h3v1h-3zM4 28h7v1h-7zM12 28h1v1h-1zM14 28h3v1h-3zM20 28h2v1h-2zM25 28h1v1h-1zM28 28h1v1h-1z" />
  </svg>
);
