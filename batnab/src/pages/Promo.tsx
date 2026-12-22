import {ArrowLeft, Check, KeyRound, Lock, Pencil, Play, Plus, RotateCcw, Search, SkipForward} from 'lucide-react';
import {lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject} from 'react';
import AnimeSky, {LOOKS} from '../components/AnimeSky';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import VideoEmbed, {videoSource} from '../components/VideoEmbed';
import {bunnyPicture, cleanCode, clearSeen, CODE_LENGTH, epLong, keepOpen, KINDS, looksOf, PIN_LENGTH, pinHash, redeem, saveSeen, setPin, showCode, shutSecret, tryPin, useMyCode, useOwner, usePinSet, useSecretShows, useSecretToo, useSeen, useShows, type Episode, type Seen, type Show} from '../lib/promo';
import {Link, navigate, useLocation} from '../lib/router';
import {keepHere} from '../lib/sections';
import {authError, provePassword, useSession} from '../lib/session';
import {timeLabel} from '../lib/videos';

// Owner's tools (codes, adding shows): not loaded for the friends.
const PromoCodes = lazy(() => import('./admin/PromoAdmin').then((m) => ({default: m.PromoCodes})));
const EditShow = lazy(() => import('./admin/PromoAdmin').then((m) => ({default: m.EditShow})));

const home = (secret: boolean) => (secret ? '/promo?secret=1' : '/promo');
const to = (s: Show, eid = '') => `/promo?${s.secret ? 'secret=1&' : ''}show=${encodeURIComponent(s.id)}${eid ? `&ep=${encodeURIComponent(eid)}` : ''}`;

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
  return inside ? <Room uid={uid} owner={!!owner} code={mine ?? ''} /> : <CodeForm uid={uid} setChecking={setChecking} />;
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
    <form onSubmit={go} data-promo-form noValidate>
      <Ticket title="Promo код" sub="Нэг удаа бичнэ. Дараа нь шууд орно." look={TICKET}>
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
      </Ticket>
    </form>
  );
}

/** A ticket: the picture on it, then, past the perforation, what is to be written. */
function Ticket({title, sub, look, children}: {title: string; sub: string; look: number; children: ReactNode}) {
  return (
    <div className="mx-auto max-w-sm py-2 sm:py-10">
      <div className="overflow-hidden rounded-3xl border border-neutral-700 bg-neutral-900">
        <div className="relative flex min-h-48 items-end p-5">
          <AnimeSky look={look} moving />
          <span className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/80 to-transparent" aria-hidden />
          <div className="relative text-white">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight">{title}</h1>
            <p className="text-sm">{sub}</p>
          </div>
        </div>
        <div className="relative border-t-2 border-dashed border-neutral-600" aria-hidden>
          <span className="absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full border border-neutral-700 bg-page" />
          <span className="absolute -right-3.5 -top-3.5 h-7 w-7 rounded-full border border-neutral-700 bg-page" />
        </div>
        <div className="space-y-4 p-5 pt-6">{children}</div>
      </div>
    </div>
  );
}

/** A button over a picture. */
const GLASS = 'btn border border-white/35 bg-black/55 text-white hover:bg-black/75';
/** The picture on the ticket, and on an empty page. */
const TICKET = 2;

/** The picture on «Secret»: the night sea. */
const NIGHT = 2 + LOOKS.skies;

function Room({uid, owner, code}: {uid: string; owner: boolean; code: string}) {
  const {query} = useLocation();
  const shows = useShows(true);
  const seen = useSeen(uid);
  // «Secret» is there for Owner and the friends they pick; to the others its address is the place itself.
  const picked = useSecretToo(owner ? null : code);
  const secretToo = owner || picked;
  if (!shows || !seen || secretToo === null) return <Loading />;
  return secretToo && query.get('secret') ? <Secret uid={uid} owner={owner} seen={seen} /> : <Shelf shows={shows} seen={seen} uid={uid} owner={owner} secret={false} secretToo={secretToo} />;
}

/** The shows of the place or of its «Secret», and the page of the one opened. */
function Shelf({shows, ...rest}: {shows: Show[]; seen: Record<string, Seen>; uid: string; owner: boolean; secret: boolean; secretToo?: boolean; onNewPin?: () => void}) {
  const {query} = useLocation();
  const looks = useMemo(() => looksOf(shows, LOOKS.skies, LOOKS.places), [shows]);
  const sid = query.get('show');
  if (!sid) return <List shows={shows} looks={looks} {...rest} />;
  const show = shows.find((s) => s.id === sid);
  if (show) return <ShowPage key={show.id} show={show} shows={shows} looks={looks} ep={query.get('ep') ?? ''} seen={rest.seen} uid={rest.uid} owner={rest.owner} />;
  return (
    <div className="mx-auto max-w-3xl space-y-3 py-4">
      <Back secret={rest.secret} />
      <PageHeader title="Цуврал олдсонгүй" />
      <p className="type-sub">Устгасан эсвэл зөөсөн байна.</p>
    </div>
  );
}

/** From this many shows on: a field to look for one by its name. */
const MANY = 9;
/** So many posters at first, and with each «Цааш үзүүлэх». */
const PAGE = 24;
/** So many shows to choose from at the top; with fewer than `PICKS_FROM` only the first. */
const PICKS = 5;
const PICKS_FROM = 4;
// Where the list was left: come back to by the way back from a show.
const left = {y: 0, back: false, q: '', kind: '', n: PAGE};

/**
 * All the shows: at the top the one to go on with and the newest, picked among by their small posters; the others being
 * watched; then all of them, looked through by name and by kind once there are many.
 */
function List({shows, looks, seen, owner, secret, secretToo, onNewPin}: {shows: Show[]; looks: Record<string, number>; seen: Record<string, Seen>; owner: boolean; secret: boolean; secretToo?: boolean; onNewPin?: () => void}) {
  const [editing, setEditing] = useState<Show | 'new' | null>(null);
  // («Secret» keeps nothing of what was looked for in it.)
  const [look, setLook] = useState(() => (secret ? {q: '', kind: '', n: PAGE} : {q: left.q, kind: left.kind, n: left.n}));
  const [picked, setPicked] = useState('');
  const [shown, setShown] = useState<string[]>([]);
  useLayoutEffect(() => {
    if (left.back) window.scrollTo(0, left.y);
    left.back = false;
  }, []);
  const find = (d: Partial<typeof look>) => {
    const next = {...look, n: PAGE, ...d};
    setLook(next);
    if (!secret) Object.assign(left, next);
  };
  const going = goingOn(shows, seen);
  const tops: Going[] = [...going.slice(0, 1), ...shows.filter((s) => s.eps.length && s.id !== going[0]?.show.id).map((show) => going.find((g) => g.show.id === show.id) ?? {show, ep: show.eps[0], i: 0, t: 0, d: 0, on: false})].slice(0, shows.length < PICKS_FROM ? 1 : PICKS);
  const top = tops.find((x) => x.show.id === picked) ?? (tops[0] as Going | undefined);
  const rest = going.filter((g) => g.show.id !== tops[0]?.show.id);
  const words = look.q.toLowerCase().split(/\s+/).filter(Boolean);
  const kinds = KINDS.filter(([k]) => shows.some((s) => s.kinds.includes(k)));
  const kind = kinds.length > 1 && kinds.some(([k]) => k === look.kind) ? look.kind : '';
  const hits = shows.filter((s) => (!kind || s.kinds.includes(kind)) && words.every((w) => s.title.toLowerCase().includes(w)));
  const marks = useMemo(() => marksOf(shows, seen), [shows, seen]);
  return (
    <div className="mx-auto max-w-5xl space-y-7 pb-4 sm:py-4" data-promo>
      <div className={`relative isolate flex flex-col justify-between gap-16 overflow-hidden bg-black p-4 text-white max-sm:-mx-4 max-sm:-mt-4 sm:min-h-[26rem] sm:rounded-3xl sm:p-8 ${tops.length > 1 ? 'min-h-[27rem]' : 'min-h-[22rem]'}`}>
        {top ? (
          // Each one looked at stays, so the pictures go one into the other.
          tops
            .filter((x) => x === top || shown.includes(x.show.id))
            .map((x) => (
              <div key={x.show.id} className={`absolute inset-0 animate-[fade-in_0.4s_ease-out] transition-opacity duration-400 ${x === top ? '' : 'opacity-0'}`}>
                <Cover show={x.show} ep={x.ep} look={looks[x.show.id]} moving={x === top} wide />
              </div>
            ))
        ) : (
          <AnimeSky look={secret ? NIGHT : TICKET} moving />
        )}
        {/* Dark behind the words: from higher up on a phone, where the small posters are under them. */}
        <span className={`absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.5),transparent_28%,transparent_40%,rgba(0,0,0,0.68)_64%,rgba(0,0,0,0.92))] ${tops.length > 1 ? 'max-sm:bg-[linear-gradient(to_bottom,rgba(0,0,0,0.5),transparent_20%,transparent_28%,rgba(0,0,0,0.6)_46%,rgba(0,0,0,0.8)_66%,rgba(0,0,0,0.94))]' : ''}`} aria-hidden />
        <header className="relative flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
          {secret && (
            <Link href="/promo" aria-label="Буцах: Аниме" className={`${GLASS} w-11 px-0`}>
              <ArrowLeft size={18} aria-hidden />
            </Link>
          )}
          <h1 className="type-title min-w-0 grow">{secret ? 'Secret' : 'Аниме'}</h1>
          {owner && (
            <button type="button" onClick={() => setEditing('new')} className={GLASS}>
              <Plus size={16} aria-hidden /> Цуврал нэмэх
            </button>
          )}
        </header>
        {top ? (
          <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <section className="min-w-0 max-w-xl grow basis-72" aria-label={top.on ? 'Үргэлжлүүлэх' : 'Цуврал'} data-promo-on={top.on ? 'on' : 'new'}>
              <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{top.show.title}</h2>
              <p className="mt-1.5 text-base [overflow-wrap:anywhere]">
                {top.on ? epLong(top.ep, top.i) : [`${top.show.eps.length} анги`, ...kindNames(top.show)].join(', ')}
                {top.t > 0 && `, ${timeLabel(top.t)} дээрээс`}
              </p>
              {top.t > 0 && top.d > 0 && <Bar part={top.t / top.d} className="mt-3 max-w-xs rounded-full" />}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={top.on ? to(top.show, top.ep.id) : to(top.show)} className="btn btn-main min-h-12 min-w-0 grow text-base sm:grow-0 sm:px-6">
                  <Play size={18} fill="currentColor" className="shrink-0" aria-hidden /> {top.on ? 'Үргэлжлүүлэх' : 'Үзэх'}
                </Link>
                {owner && (
                  <button type="button" onClick={() => setEditing(top.show)} aria-label={`Засах: ${top.show.title}`} className={`${GLASS} min-h-12`} data-promo-fix>
                    <Pencil size={16} aria-hidden /> Засах
                  </button>
                )}
              </div>
            </section>
            {tops.length > 1 && (
              <div role="group" aria-label="Онцлох цуврал" className="flex flex-wrap gap-2" data-promo-picks>
                {tops.map((x) => (
                  <button
                    key={x.show.id}
                    type="button"
                    aria-pressed={x === top}
                    aria-label={x.show.title}
                    onClick={() => {
                      setShown((was) => [...new Set([...was, top.show.id, x.show.id])]);
                      setPicked(x.show.id);
                    }}
                    className={`relative h-16 w-12 overflow-hidden rounded-lg border-2 transition-[border-color,opacity] duration-200 ${x === top ? 'border-white' : 'border-white/25 opacity-75 hover:opacity-100'}`}
                  >
                    <Cover show={x.show} ep={x.show.eps[0]} look={looks[x.show.id]} />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="relative text-base">{owner ? '«Цуврал нэмэх» дээр дараад ангиудынхаа линкийг тавиарай.' : 'Одоогоор цуврал алга.'}</p>
        )}
      </div>
      {/* Only one show: its episodes at once, without a page between. */}
      {shows.length === 1 && shows[0].eps.length > 1 && <Episodes show={shows[0]} at={going[0]?.i ?? -1} seen={seen} />}
      {rest.length > 0 && (
        <Row id="promo-going" title="Үзэж байгаа">
          {rest.slice(0, 12).map((g) => (
            <li key={g.show.id} className="w-52 max-w-[80%] shrink-0 snap-start">
              <Link href={to(g.show, g.ep.id)} className="group block rounded-2xl" data-promo-going={g.show.id}>
                <span className="relative block aspect-video overflow-hidden rounded-2xl bg-neutral-800">
                  <Cover show={g.show} ep={g.ep} look={looks[g.show.id]} />
                  <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white" aria-hidden>
                    <Play size={15} fill="currentColor" />
                  </span>
                  {g.t > 0 && g.d > 0 && <Bar part={g.t / g.d} className="absolute inset-x-0 bottom-0" />}
                </span>
                <span className="mt-2 block font-semibold leading-tight [overflow-wrap:anywhere] group-hover:text-blue-300">{g.show.title}</span>
                <span className="type-sub mt-0.5 block [overflow-wrap:anywhere]">{epLong(g.ep, g.i)}</span>
              </Link>
            </li>
          ))}
        </Row>
      )}
      {shows.length > 1 && (
        <section aria-labelledby="promo-all" className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <h2 id="promo-all" className="type-section grow">
              Бүх цуврал
            </h2>
            {shows.length >= MANY && (
              <div className="relative w-full sm:w-72">
                <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" aria-hidden />
                <input
                  type="search"
                  value={look.q}
                  onChange={(e) => find({q: e.target.value.slice(0, 60)})}
                  aria-label="Цуврал хайх"
                  placeholder="Нэрээр хайх"
                  autoComplete="off"
                  enterKeyHint="search"
                  className="min-h-12 w-full rounded-xl border border-neutral-700 bg-neutral-900 pl-11 pr-3 text-base outline-none placeholder:text-neutral-400 focus:border-blue-500"
                  data-promo-find
                />
              </div>
            )}
          </div>
          {kinds.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Төрлөөр шүүх" data-promo-kinds>
              {[['', 'Бүгд'], ...kinds].map(([k, name]) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => find({kind: k})} className={`btn px-3 font-medium ${kind === k ? 'border border-blue-400 bg-blue-500/20 text-blue-200' : 'btn-quiet'}`}>
                  {name}
                </button>
              ))}
            </div>
          )}
          <p role="status" className={words.length || kind ? 'type-sub' : 'sr-only'}>
            {!words.length && !kind ? '' : hits.length ? `${hits.length} цуврал` : 'Ийм цуврал олдсонгүй.'}
          </p>
          {!hits.length && (
            <button type="button" onClick={() => find({q: '', kind: ''})} className="btn btn-quiet">
              Бүгдийг харах
            </button>
          )}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5">
            {hits.slice(0, look.n).map((s) => (
              <Poster key={s.id} show={s} look={looks[s.id]} seen={seen} mark={marks[s.id]} onEdit={owner ? () => setEditing(s) : undefined} />
            ))}
          </ul>
          {hits.length > look.n && (
            <button type="button" onClick={() => find({n: look.n + PAGE})} className="btn btn-quiet w-full" data-promo-more>
              Цааш үзүүлэх ({hits.length - look.n})
            </button>
          )}
        </section>
      )}
      {secret ? (
        <button type="button" onClick={onNewPin} className="btn btn-quiet" data-promo-newpin>
          <KeyRound size={16} aria-hidden /> Код солих
        </button>
      ) : secretToo ? (
        <Link href={home(true)} className="group relative isolate flex min-h-24 items-center gap-4 overflow-hidden rounded-2xl p-4 text-white" data-promo-secret>
          <AnimeSky look={NIGHT} />
          <span className="absolute inset-0 bg-gradient-to-r from-black/80 to-black/25" aria-hidden />
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/35 bg-black/55" aria-hidden>
            <Lock size={20} />
          </span>
          <span className="relative">
            <span className="block text-xl font-bold group-hover:underline">Secret</span>
            <span className="block text-sm">Өөрийн кодоор нээнэ</span>
          </span>
        </Link>
      ) : null}
      {owner && (
        <Suspense fallback={<Loading small />}>
          {!secret && <PromoCodes />}
          {editing && <EditShow show={editing === 'new' ? null : editing} inSecret={secret} top={editing !== 'new' && editing.id === shows[0]?.id} onClose={() => setEditing(null)} />}
        </Suspense>
      )}
    </div>
  );
}

const kindNames = (s: Show) => KINDS.flatMap(([k, name]) => (s.kinds.includes(k) ? [name.toLowerCase()] : []));

/** A row that goes sideways under the finger. */
function Row({id, title, children}: {id: string; title: string; children: ReactNode}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="type-section mb-2">
        {title}
      </h2>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-1 [scrollbar-width:none] sm:[scrollbar-width:thin]">{children}</ul>
    </section>
  );
}

/** A show in the list: its poster, how much of it is watched, and what is new (`mark`). Owner's has the way to edit it. */
function Poster({show: s, look, seen, mark, onEdit, className = ''}: {show: Show; look: number; seen: Record<string, Seen>; mark?: string; onEdit?: () => void; className?: string}) {
  const done = s.eps.filter((e) => seen[e.id]?.done).length;
  return (
    <li className={`relative ${className}`}>
      <Link href={to(s)} onClick={() => void (left.y = window.scrollY)} className="group block rounded-2xl" data-promo-show={s.id}>
        <span className="relative block aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-800">
          <Cover show={s} ep={s.eps[0]} look={look} />
          {mark && <span className="absolute bottom-3 left-2 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">{mark}</span>}
          {done > 0 && <Bar part={done / s.eps.length} className="absolute inset-x-0 bottom-0" />}
        </span>
        <span className="mt-2 block font-semibold leading-tight [overflow-wrap:anywhere] group-hover:text-blue-300">{s.title}</span>
        <span className="type-sub mt-0.5 block">{!done ? `${s.eps.length} анги` : done < s.eps.length ? `${done}/${s.eps.length} үзсэн` : 'Бүгдийг үзсэн'}</span>
      </Link>
      {onEdit && (
        <button type="button" onClick={onEdit} aria-label={`Засах: ${s.title}`} className={`${GLASS} absolute right-2 top-2 h-11 w-11 rounded-full px-0`} data-promo-fix>
          <Pencil size={16} aria-hidden />
        </button>
      )}
    </li>
  );
}

const WEEK = 7 * 86_400_000;
/** What is new to the one looking, by show: episodes added this week, or a show made this week (unless most were). */
function marksOf(shows: Show[], seen: Record<string, Seen>) {
  const since = Date.now() - WEEK;
  const news = shows.filter((s) => s.at > since);
  return Object.fromEntries(
    shows.flatMap((s) => {
      if (s.eps.every((e) => seen[e.id]?.done)) return [];
      if (s.added > since && s.at <= since) return [[s.id, 'Шинэ анги']];
      return s.at > since && news.length * 2 < shows.length && !s.eps.some((e) => seen[e.id]) ? [[s.id, 'Шинэ']] : [];
    }),
  ) as Record<string, string>;
}

/** An episode to go on with, from `t` seconds of `d` (`on`: something of the show was watched). */
interface Going {
  show: Show;
  ep: Episode;
  i: number;
  t: number;
  d: number;
  on: boolean;
}
/** What to go on with, a show at a time, the last watched first: its episode stopped in, or, that one done, the next. */
function goingOn(shows: Show[], seen: Record<string, Seen>) {
  const out: Going[] = [];
  const last = shows
    .flatMap((show) => show.eps.map((ep, i) => ({show, ep, i, s: seen[ep.id]})))
    .filter((x) => x.s)
    .sort((a, b) => b.s.at - a.s.at);
  for (const {show, ep, i, s} of last) {
    if (out.some((x) => x.show === show)) continue;
    const next = show.eps[i + 1];
    if (!s.done) out.push({show, ep, i, t: s.t >= 10 ? s.t : 0, d: s.d, on: true});
    else if (next && !seen[next.id]?.done) out.push({show, ep: next, i: i + 1, t: seen[next.id]?.t ?? 0, d: seen[next.id]?.d ?? 0, on: true});
  }
  return out;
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

const Back = ({secret}: {secret: boolean}) => (
  <Link href={home(secret)} onClick={() => void (left.back = true)} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
    <ArrowLeft size={16} aria-hidden /> {secret ? 'Secret' : 'Аниме'}
  </Link>
);

// ---- «Secret»

/** Out of sight this long (another app, the phone put away): locked again. */
const AWAY = 60_000;

/**
 * «Secret»: behind the 4-digit code each one sets for themselves, asked for every time: the code given is kept in this
 * page's memory only, and leaving the place, or the page for a minute, locks it. The rules hold the lock (lib/promo).
 */
function Secret({uid, owner, seen}: {uid: string; owner: boolean; seen: Record<string, Seen>}) {
  const set = usePinSet(uid);
  const [hash, setHash] = useState('');
  const [changing, setChanging] = useState(false);
  const now = useRef(hash);
  now.current = hash;
  const open = !!hash;
  useEffect(() => {
    if (!open) return;
    const keep = setInterval(() => keepOpen(uid, now.current).catch(() => {}), 5 * 60_000);
    let since = 0;
    let timer = 0;
    const look = () => {
      clearTimeout(timer);
      if (document.visibilityState === 'hidden') {
        since = Date.now();
        timer = window.setTimeout(() => setHash(''), AWAY);
        // (A phone put away stops the timers: looked at again when it is back.)
      } else if (since && Date.now() - since >= AWAY) setHash('');
    };
    const shut = () => void shutSecret(uid).catch(() => {});
    document.addEventListener('visibilitychange', look);
    window.addEventListener('pagehide', shut);
    return () => {
      clearInterval(keep);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('pagehide', shut);
      shut();
    };
  }, [open, uid]);
  if (set === null) return <Loading />;
  if (!open || changing)
    return (
      <PinGate
        uid={uid}
        isSet={set > 0}
        changing={changing}
        onIn={(h) => {
          setHash(h);
          setChanging(false);
        }}
        onStay={() => setChanging(false)}
      />
    );
  return <SecretShelf uid={uid} owner={owner} seen={seen} onLocked={() => setHash('')} onNewPin={() => setChanging(true)} />;
}

function SecretShelf({onLocked, ...rest}: {uid: string; owner: boolean; seen: Record<string, Seen>; onLocked: () => void; onNewPin: () => void}) {
  const shows = useSecretShows(onLocked);
  return shows ? <Shelf shows={shows} secret {...rest} /> : <Loading />;
}

/** The code asked for; set, twice over, the first time (or anew: from inside, or after the account's password). */
function PinGate({uid, isSet, changing, onIn, onStay}: {uid: string; isSet: boolean; changing: boolean; onIn: (hash: string) => void; onStay: () => void}) {
  const [mode, setMode] = useState<'give' | 'new' | 'password'>(isSet && !changing ? 'give' : 'new');
  const [once, setOnce] = useState('');
  const [pin, setPinText] = useState('');
  const [password, setPassword] = useState('');
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const again = (what: string) => {
    setPinText('');
    setSay(what);
    // (Once it can be written in again.)
    setTimeout(() => field.current?.focus(), 0);
  };
  const label = mode === 'password' ? 'Batnab-ын нууц үг' : mode === 'give' ? 'Кодоо бичнэ үү' : once ? 'Кодоо дахин бичнэ үү' : 'Шинэ код';
  const run = (work: Promise<void>) => {
    setBusy(true);
    setSay('');
    work.catch((e: unknown) => again(authError(e))).finally(() => setBusy(false));
  };
  const give = (p: string) => {
    if (busy) return;
    if (p.length < PIN_LENGTH) return again(p ? `${PIN_LENGTH - p.length} орон дутуу байна.` : `${PIN_LENGTH} оронтой тоогоо бичнэ үү.`);
    if (mode === 'give')
      return run(
        pinHash(uid, p).then(async (h) => {
          const r = await tryPin(uid, h);
          if (r === 'in') onIn(h);
          else again(r === 'wait' ? 'Олон удаа буруу бичлээ. 1 минутын дараа дахин оролдоно уу.' : 'Код буруу байна.');
        }),
      );
    if (!once) {
      setOnce(p);
      return again('');
    }
    if (once !== p) {
      setOnce('');
      return again('Хоёр код таарсангүй. Шинээр бичнэ үү.');
    }
    run(
      pinHash(uid, p).then((h) =>
        setPin(uid, h).then(
          () => onIn(h),
          (e: Error) => {
            if (!/permission/i.test(e.message) || !isSet) throw e;
            // Too long since the password (or the unlocking): asked for again.
            setOnce('');
            setMode('password');
            again('Хугацаа өнгөрсөн байна. Нууц үгээ дахин бичнэ үү.');
          },
        ),
      ),
    );
  };
  const prove = () => {
    if (busy) return;
    if (!password) return again('Нууц үгээ бичнэ үү.');
    run(
      provePassword(password).then(() => {
        setPassword('');
        setOnce('');
        setMode('new');
        again('');
      }),
    );
  };
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'password') prove();
    else give(pin);
  };
  return (
    <form onSubmit={go} data-promo-pin={mode} noValidate>
      <div className="mx-auto max-w-sm">
        {changing ? (
          <button type="button" onClick={onStay} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
            <ArrowLeft size={16} aria-hidden /> Secret
          </button>
        ) : (
          <Back secret={false} />
        )}
      </div>
      <Ticket title={changing ? 'Код солих' : 'Secret'} sub={mode === 'new' ? 'Өөрийн 4 оронтой кодоо үүсгэнэ. Орох бүртээ бичнэ.' : mode === 'password' ? 'Нууц үгээ бичээд шинэ код үүсгэнэ.' : 'Зөвхөн таны кодоор нээгдэнэ.'} look={NIGHT}>
        <div>
          <label htmlFor="promo-pin" className="text-sm font-medium">
            {label}
          </label>
          {mode === 'password' ? (
            <input
              key="password"
              ref={field}
              id="promo-pin"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setSay('');
              }}
              autoComplete="current-password"
              aria-describedby="promo-pin-say"
              className="mt-1 min-h-12 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-base outline-none focus:border-blue-500"
            />
          ) : (
            // One field over four boxes: the phone's number keys, and no offer to keep it as a password.
            <div className="relative mt-2">
              <input
                key="pin"
                ref={field}
                id="promo-pin"
                value={pin}
                onChange={(e) => {
                  const p = e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
                  setPinText(p);
                  if (say) setSay('');
                  if (p.length === PIN_LENGTH && p !== pin) give(p);
                }}
                readOnly={busy}
                autoFocus
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                aria-describedby="promo-pin-say"
                className="peer absolute inset-0 z-10 h-full w-full cursor-pointer rounded-xl opacity-0"
              />
              <span className="grid grid-cols-4 gap-3 peer-focus:[&>[data-now]]:border-blue-400 peer-focus:[&>[data-now]]:ring-2 peer-focus:[&>[data-now]]:ring-blue-400/50" aria-hidden>
                {Array.from({length: PIN_LENGTH}, (_, i) => (
                  <span key={i} data-now={i === Math.min(pin.length, PIN_LENGTH - 1) || undefined} className="flex h-16 items-center justify-center rounded-xl border border-neutral-700 bg-neutral-950">
                    {i < pin.length && <span className="h-3.5 w-3.5 rounded-full bg-neutral-100" />}
                  </span>
                ))}
              </span>
            </div>
          )}
          <p id="promo-pin-say" role="status" className={`mt-2 min-h-5 text-sm ${busy ? 'text-neutral-400' : 'text-amber-300'}`}>
            {busy ? 'Шалгаж байна…' : say}
          </p>
        </div>
        {mode === 'password' && (
          <button type="submit" className={`btn min-h-12 w-full text-base ${password ? 'btn-main' : 'btn-quiet text-neutral-400'}`}>
            Үргэлжлүүлэх
          </button>
        )}
        {mode === 'give' && (
          <button
            type="button"
            onClick={() => {
              setMode('password');
              again('');
            }}
            className="hit text-sm font-semibold text-blue-300 hover:underline"
          >
            Кодоо мартсан уу?
          </button>
        )}
      </Ticket>
    </form>
  );
}

function ShowPage({show, shows, looks, ep, seen, uid, owner}: {show: Show; shows: Show[]; looks: Record<string, number>; ep: string; seen: Record<string, Seen>; uid: string; owner: boolean}) {
  const [editing, setEditing] = useState(false);
  // No episode in the address: the one to go on with, else the first not watched (picked once: it doesn't move on
  // under the one watching when this one is done).
  const [first] = useState(() => goingOn([show], seen)[0]?.ep.id ?? show.eps.find((e) => !seen[e.id]?.done)?.id);
  // The episode gone on to from the one before: it plays at once.
  const [auto, setAuto] = useState('');
  // The whole screen is kept from one episode to the next.
  const stage = useRef<HTMLDivElement>(null);
  const at = Math.max(0, show.eps.findIndex((e) => e.id === (ep || first)));
  const now = show.eps[at] as Episode | undefined;
  const title = <h1 className="text-2xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{show.title}</h1>;
  // What else there is: of its kind first, not what is watched to its end.
  const alike = (s: Show) => s.kinds.filter((k) => show.kinds.includes(k)).length;
  const others = shows
    .filter((s) => s.id !== show.id && !s.eps.every((e) => seen[e.id]?.done))
    .sort((a, b) => alike(b) - alike(a))
    .slice(0, 10);
  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-4 sm:py-4" data-promo-page={show.id}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Back secret={show.secret} />
        {owner && (
          <button type="button" onClick={() => setEditing(true)} className="btn btn-quiet">
            <Pencil size={16} aria-hidden /> Засах
          </button>
        )}
      </div>
      <div className={show.eps.length > 1 ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start' : ''}>
        {now ? (
          <div ref={stage} className="min-w-0 bg-page">
            <Player key={`${now.id} ${now.url}`} show={show} look={looks[show.id]} at={at} kept={seen[now.id]} uid={uid} auto={auto === now.id} onNext={setAuto} stage={stage}>
              {title}
            </Player>
          </div>
        ) : (
          <div className="space-y-3">
            {title}
            <p className="card text-center text-neutral-400">Анги алга.</p>
          </div>
        )}
        {show.eps.length > 1 && <Episodes show={show} at={at} seen={seen} />}
      </div>
      {others.length > 0 && (
        <div className="pt-4">
          <Row id="promo-others" title="Бусад цуврал">
            {others.map((s) => (
              <Poster key={s.id} show={s} look={looks[s.id]} seen={seen} className="w-32 max-w-[60%] shrink-0 snap-start" />
            ))}
          </Row>
        </div>
      )}
      {editing && (
        <Suspense fallback={null}>
          <EditShow show={show} top={show.id === shows[0].id} onClose={() => setEditing(false)} />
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
                href={to(show, e.id)}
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
function Player({show, look, at: n, kept, uid, auto, onNext, stage, children}: {show: Show; look: number; at: number; kept?: Seen; uid: string; auto: boolean; onNext: (eid: string) => void; stage: RefObject<HTMLElement | null>; children: ReactNode}) {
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
        stage={stage}
        poster={<Cover show={show} ep={ep} look={look} wide />}
        after={
          next &&
          !stay && (
            <NextUp
              name={epLong(next, n + 1)}
              onGo={() => {
                onNext(next.id);
                navigate(to(show, next.id));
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
          <Link href={to(show, next.id)} onClick={() => onNext(next.id)} className={`btn ${done ? 'btn-main' : 'btn-quiet'}`} data-promo-next>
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
