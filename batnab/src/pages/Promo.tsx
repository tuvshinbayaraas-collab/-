import {ArrowLeft, Check, Play, Plus, RotateCcw, SkipForward} from 'lucide-react';
import {lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode} from 'react';
import AnimeSky, {LOOKS} from '../components/AnimeSky';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import VideoEmbed, {videoSource} from '../components/VideoEmbed';
import {bunnyPicture, cleanCode, clearSeen, CODE_LENGTH, epLong, looksOf, redeem, saveSeen, showCode, useMyCode, useOwner, useSeen, useShows, type Episode, type Seen, type Show} from '../lib/promo';
import {Link, navigate, useLocation} from '../lib/router';
import {keepHere} from '../lib/sections';
import {useSession} from '../lib/session';
import {timeLabel} from '../lib/videos';

// Owner's tools (codes, adding shows): not loaded for the friends.
const PromoCodes = lazy(() => import('./admin/PromoAdmin').then((m) => ({default: m.PromoCodes})));
const EditShow = lazy(() => import('./admin/PromoAdmin').then((m) => ({default: m.EditShow})));

const to = (sid: string, eid = '') => `/promo?show=${encodeURIComponent(sid)}${eid ? `&ep=${encodeURIComponent(eid)}` : ''}`;

/**
 * /promo «Аниме»: a few friends' place, opened with a promo code (lib/promo). Before the code, only the field for it;
 * after, the shows, each going on from where it was stopped. Owner sees the same, with the codes and the editing.
 */
export default function Promo() {
  const session = useSession();
  const uid = session.user?.uid ?? null;
  const ok = session.ready && !!uid && (session.admin || (!!session.profile && !session.profile.disabled));
  const owner = useOwner(session.user, session.admin);
  const mine = useMyCode(ok && owner === false ? uid : null);
  // While a code is being checked the page waits: the database's own copy says «in» before the answer comes.
  const [checking, setChecking] = useState(false);
  const inside = ok && (!!owner || (!!mine && !checking));
  useEffect(() => {
    if (uid && owner !== null && (owner || mine !== null) && !checking) keepHere(uid, owner || !!mine);
  }, [uid, owner, mine, checking]);
  if (!session.ready) return <Loading />;
  if (!uid) return <LockedNote title="Эхлээд нэвтэрнэ үү" text="Нэвтэрсний дараа promo кодоо бичнэ." />;
  if (!ok) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (owner === null || (!owner && mine === null)) return <Loading />;
  return inside ? <Room uid={uid} owner={!!owner} /> : <CodeForm uid={uid} setChecking={setChecking} />;
}

function CodeForm({uid, setChecking}: {uid: string; setChecking: (on: boolean) => void}) {
  const {query} = useLocation();
  // Come by the link sent: the code is in already, one tap is left.
  const [code, setCode] = useState(() => cleanCode(query.get('code') ?? ''));
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const left = CODE_LENGTH - code.length;
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (left) {
      setSay(code ? `Код ${CODE_LENGTH} тэмдэгттэй. ${left} нь дутуу байна.` : 'Кодоо бичнэ үү.');
      return field.current?.focus();
    }
    setBusy(true);
    setChecking(true);
    setSay('');
    const slow = setTimeout(() => setSay('Холболт удаан байна. Холбогдмогц шалгана.'), 6000);
    redeem(uid, code)
      .then(
        // (The used code doesn't stay in the address.)
        () => history.replaceState(null, '', '/promo'),
        (err: Error) => {
          setSay(/permission/i.test(err.message) ? 'Код буруу эсвэл өөр хүн ашигласан байна. Код өгсөн хүнээсээ асуугаарай.' : `Шалгаж чадсангүй: ${err.message}`);
          setBusy(false);
        },
      )
      .finally(() => {
        clearTimeout(slow);
        setChecking(false);
      });
  };
  return (
    // A ticket: the picture on it, then, past the perforation, the code.
    <form onSubmit={go} className="mx-auto max-w-sm py-2 sm:py-10" data-promo-form noValidate>
      <div className="overflow-hidden rounded-3xl border border-neutral-700 bg-neutral-900">
        <div className="relative flex min-h-48 items-end p-5">
          <AnimeSky look={TICKET} moving />
          <span className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/80 to-transparent" aria-hidden />
          <div className="relative text-white">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Promo код</h1>
            <p className="text-sm">Нэг удаа бичнэ. Дараа нь шууд орно.</p>
          </div>
        </div>
        <div className="relative border-t-2 border-dashed border-neutral-600" aria-hidden>
          <span className="absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full border border-neutral-700 bg-page" />
          <span className="absolute -right-3.5 -top-3.5 h-7 w-7 rounded-full border border-neutral-700 bg-page" />
        </div>
        <div className="space-y-4 p-5 pt-6">
          <div>
            <label htmlFor="promo-code" className="text-sm font-medium">
              Код
            </label>
            <input
              ref={field}
              id="promo-code"
              value={showCode(code)}
              onChange={(e) => {
                setCode(cleanCode(e.target.value));
                setSay('');
              }}
              autoFocus={!code}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ABCD-2345"
              aria-describedby="promo-say"
              className="mt-1 min-h-16 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-center font-mono text-2xl font-semibold tracking-widest outline-none placeholder:font-normal placeholder:text-neutral-500 focus:border-blue-500"
            />
            <p id="promo-say" role="status" className={say ? 'mt-2 text-sm text-amber-300' : ''}>
              {say}
            </p>
          </div>
          <button type="submit" disabled={busy} className={`btn min-h-12 w-full text-base ${left ? 'btn-quiet text-neutral-400' : 'btn-main'}`}>
            {busy ? 'Шалгаж байна…' : 'Орох'}
          </button>
        </div>
      </div>
    </form>
  );
}

/** A button over a picture. */
const GLASS = 'btn border border-white/35 bg-black/55 text-white hover:bg-black/75';
/** The picture on the ticket, and on an empty page. */
const TICKET = 2;

function Room({uid, owner}: {uid: string; owner: boolean}) {
  const {query} = useLocation();
  const shows = useShows(true);
  const seen = useSeen(uid);
  const [adding, setAdding] = useState(false);
  const looks = useMemo(() => looksOf(shows ?? [], LOOKS.skies, LOOKS.places), [shows]);
  if (!shows || !seen) return <Loading />;
  const sid = query.get('show');
  if (sid) {
    const show = shows.find((s) => s.id === sid);
    if (show) return <ShowPage key={show.id} show={show} look={looks[show.id]} ep={query.get('ep') ?? ''} seen={seen} uid={uid} owner={owner} />;
    return (
      <div className="mx-auto max-w-3xl space-y-3 py-4">
        <Back />
        <PageHeader title="Цуврал олдсонгүй" />
        <p className="type-sub">Устгасан байна.</p>
      </div>
    );
  }
  const on = goOn(shows, seen);
  // At the top: what to go on with, else the newest show.
  const top = on ?? (shows[0]?.eps.length ? {show: shows[0], ep: shows[0].eps[0], i: 0, t: 0, d: 0} : null);
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-4 sm:py-4" data-promo>
      <div className="relative isolate flex min-h-[22rem] flex-col justify-between gap-16 overflow-hidden p-4 text-white max-sm:-mx-4 max-sm:-mt-4 sm:min-h-[26rem] sm:rounded-3xl sm:p-8">
        {top ? <Cover show={top.show} ep={top.ep} look={looks[top.show.id]} moving wide /> : <AnimeSky look={TICKET} moving />}
        <span className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.5),transparent_28%,transparent_40%,rgba(0,0,0,0.68)_64%,rgba(0,0,0,0.92))]" aria-hidden />
        <header className="relative flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="type-title min-w-0 grow">Аниме</h1>
          {owner && (
            <button type="button" onClick={() => setAdding(true)} className={GLASS}>
              <Plus size={16} aria-hidden /> Цуврал нэмэх
            </button>
          )}
        </header>
        {top ? (
          <section className="relative max-w-xl" aria-label={on ? 'Үргэлжлүүлэх' : 'Шинэ цуврал'} data-promo-on={on ? 'on' : 'new'}>
            <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{top.show.title}</h2>
            <p className="mt-1.5 text-base [overflow-wrap:anywhere]">
              {on ? epLong(top.ep, top.i) : `${top.show.eps.length} анги`}
              {top.t > 0 && `, ${timeLabel(top.t)} дээрээс`}
            </p>
            {top.t > 0 && top.d > 0 && <Bar part={top.t / top.d} className="mt-3 max-w-xs rounded-full" />}
            <Link href={on ? to(top.show.id, top.ep.id) : to(top.show.id)} className="btn btn-main mt-4 min-h-12 min-w-0 text-base max-sm:w-full sm:px-6">
              <Play size={18} fill="currentColor" className="shrink-0" aria-hidden /> {on ? 'Үргэлжлүүлэх' : 'Үзэх'}
            </Link>
          </section>
        ) : (
          <p className="relative text-base">{owner ? '«Цуврал нэмэх» дээр дараад ангиудынхаа линкийг тавиарай.' : 'Одоогоор цуврал алга.'}</p>
        )}
      </div>
      {/* Only one show: its episodes at once, without a page between. */}
      {shows.length === 1 && shows[0].eps.length > 1 && <Episodes show={shows[0]} at={on?.i ?? -1} seen={seen} />}
      {shows.length > 1 && (
        <section aria-labelledby="promo-all">
          <h2 id="promo-all" className="type-section mb-3">
            Бүх цуврал
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-5">
            {shows.map((s) => {
              const done = s.eps.filter((e) => seen[e.id]?.done).length;
              return (
                <li key={s.id}>
                  <Link href={to(s.id)} className="group block rounded-2xl" data-promo-show={s.id}>
                    <span className="relative block aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-800">
                      <Cover show={s} ep={s.eps[0]} look={looks[s.id]} />
                      {done > 0 && <Bar part={done / s.eps.length} className="absolute inset-x-0 bottom-0" />}
                    </span>
                    <span className="mt-2 block font-semibold leading-tight [overflow-wrap:anywhere] group-hover:text-blue-300">{s.title}</span>
                    <span className="type-sub mt-0.5 block">{!done ? `${s.eps.length} анги` : done < s.eps.length ? `${done}/${s.eps.length} үзсэн` : 'Бүгдийг үзсэн'}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {owner && (
        <Suspense fallback={<Loading small />}>
          <PromoCodes />
          {adding && <EditShow show={null} onClose={() => setAdding(false)} />}
        </Suspense>
      )}
    </div>
  );
}

/** What to go on with: the episode last watched, or, that one done, the next one of its show. */
function goOn(shows: Show[], seen: Record<string, Seen>) {
  const last = shows
    .flatMap((show) => show.eps.map((ep, i) => ({show, ep, i, s: seen[ep.id]})))
    .filter((x) => x.s)
    .sort((a, b) => b.s.at - a.s.at);
  for (const {show, ep, i, s} of last) {
    if (!s.done) return {show, ep, i, t: s.t >= 10 ? s.t : 0, d: s.d ?? 0};
    const next = show.eps[i + 1];
    if (next && !seen[next.id]?.done) return {show, ep: next, i: i + 1, t: seen[next.id]?.t ?? 0, d: seen[next.id]?.d ?? 0};
  }
  return null;
}

/** How far in, over a picture. */
const Bar = ({part, className}: {part: number; className: string}) => (
  <span className={`block h-1.5 overflow-hidden bg-white/35 ${className}`} aria-hidden>
    <span className="block h-full bg-blue-500" style={{width: `${Math.min(100, Math.max(2, part * 100))}%`}} />
  </span>
);

/**
 * A show's picture, filling its box: the one given, else YouTube's or bunny.net's own of the episode, else (and until
 * that comes) a drawn sky.
 */
function Cover({show, ep, look, moving, wide}: {show: Show; ep?: Episode; look: number; moving?: boolean; wide?: boolean}) {
  const s = ep ? videoSource(ep.url) : null;
  const bunny = !show.cover && s?.kind === 'bunny' ? s.path : '';
  const [found, setFound] = useState({path: '', src: ''});
  useEffect(() => {
    if (!bunny) return;
    let on = true;
    void bunnyPicture(bunny).then((src) => on && setFound({path: bunny, src}));
    return () => {
      on = false;
    };
  }, [bunny]);
  const src = show.cover || (s?.kind === 'youtube' ? `https://i.ytimg.com/vi/${s.id}/${wide ? 'hqdefault' : 'mqdefault'}.jpg` : bunny && found.path === bunny ? found.src : '');
  const [state, setState] = useState({src: '', ok: false});
  const ok = state.src === src && state.ok;
  const failed = state.src === src && !state.ok;
  return (
    <span className="absolute inset-0 block" aria-hidden>
      {!ok && <AnimeSky look={look} moving={moving} />}
      {src && !failed && (
        <img
          src={src}
          alt=""
          loading="lazy"
          // (bunny.net gives its pictures to the sites allowed, so it is told which one asks.)
          referrerPolicy={bunny ? undefined : 'no-referrer'}
          onLoad={() => setState({src, ok: true})}
          onError={() => setState({src, ok: false})}
          className={`absolute inset-0 h-full w-full object-cover object-[50%_25%] ${ok ? '' : 'opacity-0'}`}
        />
      )}
    </span>
  );
}

const Back = () => (
  <Link href="/promo" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
    <ArrowLeft size={16} aria-hidden /> Аниме
  </Link>
);

function ShowPage({show, look, ep, seen, uid, owner}: {show: Show; look: number; ep: string; seen: Record<string, Seen>; uid: string; owner: boolean}) {
  const [editing, setEditing] = useState(false);
  // No episode in the address: the one to go on with, else the first not watched (picked once: it doesn't move on
  // under the one watching when this one is done).
  const [first] = useState(() => goOn([show], seen)?.ep.id ?? show.eps.find((e) => !seen[e.id]?.done)?.id);
  // The episode gone on to from the one before: it plays at once.
  const [auto, setAuto] = useState('');
  const at = Math.max(0, show.eps.findIndex((e) => e.id === (ep || first)));
  const now = show.eps[at] as Episode | undefined;
  const title = <h1 className="text-2xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{show.title}</h1>;
  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-4 sm:py-4" data-promo-page={show.id}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Back />
        {owner && (
          <button type="button" onClick={() => setEditing(true)} className="btn btn-quiet">
            Засах
          </button>
        )}
      </div>
      <div className={show.eps.length > 1 ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start' : ''}>
        {now ? (
          <Player key={`${now.id} ${now.url}`} show={show} look={look} at={at} kept={seen[now.id]} uid={uid} auto={auto === now.id} onNext={setAuto}>
            {title}
          </Player>
        ) : (
          <div className="space-y-3">
            {title}
            <p className="card text-center text-neutral-400">Анги алга.</p>
          </div>
        )}
        {show.eps.length > 1 && <Episodes show={show} at={at} seen={seen} />}
      </div>
      {editing && (
        <Suspense fallback={null}>
          <EditShow show={show} onClose={() => setEditing(false)} />
        </Suspense>
      )}
    </div>
  );
}

/** So many episodes at a time; the rest are a tap away. */
const PART = 50;

/**
 * The episodes to pick from (`at`: the one on): numbers side by side, or, when they have names, a line for each. A long
 * show's come in parts, the one with `at` open.
 */
function Episodes({show, at, seen}: {show: Show; at: number; seen: Record<string, Seen>}) {
  const named = show.eps.filter((e) => e.title).length * 2 > show.eps.length;
  const [open, setOpen] = useState({at, part: Math.floor(Math.max(0, at) / PART)});
  // Gone on into another part: that one opens.
  if (open.at !== at) setOpen({at, part: Math.floor(Math.max(0, at) / PART)});
  const parts = Math.ceil(show.eps.length / PART);
  const from = Math.min(open.part, parts - 1) * PART;
  const watched = show.eps.filter((e) => seen[e.id]?.done).length;
  return (
    <section aria-labelledby="promo-eps">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="promo-eps" className="type-section">
          Ангиуд
        </h2>
        <p className="type-sub">{watched ? `${watched}/${show.eps.length} үзсэн` : show.eps.length}</p>
      </div>
      {parts > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Ангиудын хэсэг">
          {Array.from({length: parts}, (_, k) => (
            <button
              key={k}
              type="button"
              aria-pressed={k * PART === from}
              onClick={() => setOpen({at, part: k})}
              className={`btn px-3 font-medium tabular-nums ${k * PART === from ? 'border border-blue-400 bg-blue-500/20 text-blue-200' : 'btn-quiet'}`}
            >
              {k * PART + 1}–{Math.min(show.eps.length, (k + 1) * PART)}
            </button>
          ))}
        </div>
      )}
      <ol className={named ? 'space-y-1' : 'grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2'}>
        {show.eps.slice(from, from + PART).map((e, k) => {
          const i = from + k;
          const s = seen[e.id];
          const part = s && !s.done && s.t >= 10 ? (s.d ? s.t / s.d : 0.1) : 0;
          return (
            <li key={e.id}>
              <Link
                href={to(show.id, e.id)}
                aria-current={i === at ? 'true' : undefined}
                aria-label={`${epLong(e, i)}${s?.done ? ', үзсэн' : part ? `, ${timeLabel(s.t)} хүртэл үзсэн` : ''}`}
                className={`relative flex items-center overflow-hidden rounded-xl border font-semibold tabular-nums ${named ? 'min-h-12 gap-3 px-3 py-2' : 'h-13 justify-center text-lg'} ${
                  i === at ? 'border-blue-400 bg-blue-500/20 text-blue-200' : s?.done ? 'border-transparent bg-neutral-900 text-neutral-400 hover:border-neutral-600' : 'border-transparent bg-neutral-800 hover:border-neutral-600'
                }`}
                data-promo-ep={i + 1}
              >
                <span className={named ? 'w-6 shrink-0 text-center' : ''}>{i + 1}</span>
                {named && <span className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">{e.title}</span>}
                {s?.done && <Check size={named ? 16 : 13} strokeWidth={3} className={`text-green-400 ${named ? 'shrink-0' : 'absolute right-1 top-1'}`} aria-hidden />}
                {part > 0 && (
                  <span className="absolute inset-x-0 bottom-0 h-1 bg-neutral-700" aria-hidden>
                    <span className="block h-full bg-blue-500" style={{width: `${part * 100}%`}} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * One episode: goes on from where it was stopped (on any device), marked watched near its end or by hand; at its end
 * the next one comes up. The show's name (`children`) goes under the picture.
 */
function Player({show, look, at: n, kept, uid, auto, onNext, children}: {show: Show; look: number; at: number; kept?: Seen; uid: string; auto: boolean; onNext: (eid: string) => void; children: ReactNode}) {
  const ep = show.eps[n];
  const next = show.eps[n + 1] as Episode | undefined;
  const name = epLong(ep, n);
  const [stopped] = useState(() => (kept && !kept.done && kept.t >= 10 ? kept.t : 0));
  const [playing, setPlaying] = useState(false);
  const [stay, setStay] = useState(false);
  const [error, setError] = useState('');
  // Played at once: come to from the episode before (from where it was stopped), or asked for from its start.
  const [go, setGo] = useState(() => (auto ? {t: stopped, n: 1} : undefined));
  const done = !!kept?.done;
  const at = useRef({t: stopped, d: kept?.d ?? 0, saved: stopped, done});
  at.current.done = done;
  const save = (end = false) => {
    const p = at.current;
    p.saved = p.t;
    if (end) p.done = true;
    return saveSeen(uid, ep.id, p);
  };
  // Left in the middle (another page, the phone put away): kept to the second.
  useEffect(() => {
    const keep = () => {
      if (Math.abs(at.current.t - at.current.saved) >= 3) save().catch(() => {});
    };
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
      keep();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = () => {
    setError('');
    (done ? clearSeen(uid, ep.id) : save(true)).catch((e) => setError(`Хадгалж чадсангүй: ${(e as Error).message}`));
  };
  return (
    <section aria-label={name} className="min-w-0 space-y-3">
      <VideoEmbed
        link={ep.url}
        title={videoSource(ep.url)?.kind === 'link' ? 'Шинэ цонхонд үзэх' : stopped ? `${timeLabel(stopped)} дээрээс` : name}
        from={stopped || undefined}
        at={go}
        poster={<Cover show={show} ep={ep} look={look} wide />}
        after={
          next &&
          !stay && (
            <NextUp
              name={epLong(next, n + 1)}
              onGo={() => {
                onNext(next.id);
                navigate(to(show.id, next.id));
              }}
              onStay={() => setStay(true)}
            />
          )
        }
        onTime={(t, d) => {
          const p = at.current;
          if (!playing) setPlaying(true);
          p.t = t;
          if (d > 0) p.d = d;
          if (d > 0 && t / d >= 0.9 && !p.done) save(true).catch(() => {});
          else if (Math.abs(t - p.saved) >= 15) save().catch(() => {});
        }}
        className="max-sm:-mx-4 max-sm:[&>a]:rounded-none max-sm:[&>button]:ml-4 max-sm:[&>div:first-child]:rounded-none"
      />
      <div>
        {children}
        <h2 className="mt-0.5 text-base text-neutral-300 [overflow-wrap:anywhere]">{name}</h2>
      </div>
      <div className="flex flex-wrap gap-2">
        {next && (
          <Link href={to(show.id, next.id)} onClick={() => onNext(next.id)} className={`btn ${done ? 'btn-main' : 'btn-quiet'}`} data-promo-next>
            <SkipForward size={16} aria-hidden /> Дараагийн анги
          </Link>
        )}
        {stopped > 0 && !go && !playing && (
          <button type="button" onClick={() => setGo({t: 0, n: 1})} className="btn btn-quiet" data-promo-start>
            <RotateCcw size={16} aria-hidden /> Эхнээс нь үзэх
          </button>
        )}
        <button type="button" onClick={toggle} aria-pressed={done} className={`btn btn-quiet ${done ? 'text-green-300' : ''}`} data-promo-done>
          {done && <Check size={16} aria-hidden />} {done ? 'Үзсэн' : 'Үзсэн гэж тэмдэглэх'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </section>
  );
}

const WAIT = 8;
/** Over an episode that has ended: the next one, played by itself in a few seconds unless it is stopped. */
function NextUp({name, onGo, onStay}: {name: string; onGo: () => void; onStay: () => void}) {
  const [left, setLeft] = useState(WAIT);
  const go = useRef(onGo);
  go.current = onGo;
  useEffect(() => {
    if (left <= 0) return go.current();
    // (Not while the phone is put away.)
    const t = setInterval(() => document.visibilityState === 'visible' && setLeft((n) => n - 1), 1000);
    return () => clearInterval(t);
  }, [left]);
  return (
    <div className="absolute inset-0 z-20 flex overflow-y-auto bg-black/85 p-4 text-white" data-promo-after>
      <div className="m-auto flex max-w-md flex-col items-center gap-3 text-center">
        <p role="status">
          <span className="block text-sm">Дараагийн анги</span>
          <span className="block text-xl font-bold leading-tight [overflow-wrap:anywhere]">{name}</span>
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onGo} className="btn btn-main tabular-nums">
            <Play size={16} fill="currentColor" aria-hidden /> Үзэх <span aria-hidden>({Math.max(0, left)})</span>
          </button>
          <button type="button" onClick={onStay} className={GLASS}>
            Болих
          </button>
        </div>
      </div>
    </div>
  );
}
