import {ArrowLeft, Check, ChevronRight, Play, SkipForward} from 'lucide-react';
import {lazy, Suspense, useEffect, useRef, useState, type FormEvent} from 'react';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import ProfileBanner from '../components/ProfileBanner';
import Track from '../components/Track';
import VideoEmbed, {videoSource} from '../components/VideoEmbed';
import {cleanCode, clearSeen, CODE_LENGTH, epName, redeem, saveSeen, showCode, useMyCode, useOwner, useSeen, useShows, type Episode, type Seen, type Show} from '../lib/promo';
import {Link, useLocation} from '../lib/router';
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
    <form onSubmit={go} className="mx-auto max-w-sm space-y-4 py-8" data-promo-form noValidate>
      <div>
        <PageHeader title="Promo код" />
        <p className="type-sub">Нэг удаа бичнэ. Дараа нь шууд орно.</p>
      </div>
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
          className="mt-1 min-h-14 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-center font-mono text-xl font-semibold tracking-widest outline-none placeholder:font-normal placeholder:text-neutral-500 focus:border-blue-500"
        />
        <p id="promo-say" role="status" className={say ? 'mt-2 text-sm text-amber-300' : ''}>
          {say}
        </p>
      </div>
      <button type="submit" disabled={busy} className={`btn w-full ${left ? 'btn-quiet text-neutral-400' : 'btn-main'}`}>
        {busy ? 'Шалгаж байна…' : 'Орох'}
      </button>
    </form>
  );
}

function Room({uid, owner}: {uid: string; owner: boolean}) {
  const {query} = useLocation();
  const shows = useShows(true);
  const seen = useSeen(uid);
  const [adding, setAdding] = useState(false);
  if (!shows || !seen) return <Loading />;
  const sid = query.get('show');
  if (sid) {
    const show = shows.find((s) => s.id === sid);
    if (show) return <ShowPage key={show.id} show={show} ep={query.get('ep') ?? ''} seen={seen} uid={uid} owner={owner} />;
    return (
      <div className="mx-auto max-w-3xl space-y-3 py-4">
        <Back />
        <PageHeader title="Цуврал олдсонгүй" />
        <p className="type-sub">Устгасан байна.</p>
      </div>
    );
  }
  const on = goOn(shows, seen);
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:py-6" data-promo>
      <PageHeader
        title="Аниме"
        side={
          owner && (
            <button type="button" onClick={() => setAdding(true)} className="btn btn-quiet">
              Цуврал нэмэх
            </button>
          )
        }
      />
      {on && (
        <section className="card-main flex flex-wrap items-center gap-x-4 gap-y-3" aria-label="Үргэлжлүүлэх" data-promo-on>
          <Cover show={on.show} ep={on.ep} className="w-32 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-[1_1_9rem]">
            <h2 className="type-section [overflow-wrap:anywhere]">{on.show.title}</h2>
            <p className="type-sub [overflow-wrap:anywhere]">
              {epName(on.ep, on.i)}
              {on.t > 0 && ` · ${timeLabel(on.t)} дээрээс`}
            </p>
          </div>
          <Link href={to(on.show.id, on.ep.id)} className="btn btn-main min-w-0 grow px-2 sm:grow-0 sm:px-4">
            <Play size={16} fill="currentColor" aria-hidden /> Үргэлжлүүлэх
          </Link>
        </section>
      )}
      {shows.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-3 sm:grid-cols-3" aria-label="Цуврал">
          {shows.map((s) => {
            const done = s.eps.filter((e) => seen[e.id]?.done).length;
            return (
              <li key={s.id}>
                <Link href={to(s.id)} className="card block h-full overflow-hidden p-0 hover:bg-neutral-800" data-promo-show={s.id}>
                  <Cover show={s} ep={s.eps[0]} className="w-full" />
                  <span className="block p-3">
                    <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">{s.title}</span>
                    <span className="type-sub mt-0.5 block">{done ? `${done}/${s.eps.length} үзсэн` : `${s.eps.length} анги`}</span>
                    {done > 0 && <Track value={done} total={s.eps.length} className="mt-1.5" />}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="card text-center text-neutral-400">{owner ? '«Цуврал нэмэх» дээр дараад ангиудынхаа линкийг тавиарай.' : 'Одоогоор цуврал алга.'}</p>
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
    if (!s.done) return {show, ep, i, t: s.t >= 10 ? s.t : 0};
    const next = show.eps[i + 1];
    if (next && !seen[next.id]?.done) return {show, ep: next, i: i + 1, t: seen[next.id]?.t ?? 0};
  }
  return null;
}

/** A show's picture: the one given, YouTube's own of the episode, else a drawn one from its name. */
function Cover({show, ep, className}: {show: Show; ep?: Episode; className: string}) {
  const s = ep ? videoSource(ep.url) : null;
  const src = show.cover || (s?.kind === 'youtube' ? `https://i.ytimg.com/vi/${s.id}/mqdefault.jpg` : '');
  const [broken, setBroken] = useState('');
  return (
    <span className={`relative block aspect-video overflow-hidden bg-neutral-800 ${className}`} aria-hidden>
      {src && broken !== src ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <ProfileBanner seed={show.title} className="absolute inset-0 flex h-full w-full items-center justify-center">
          <span className="text-4xl font-bold text-white/70">{show.title.trim().charAt(0).toUpperCase()}</span>
        </ProfileBanner>
      )}
    </span>
  );
}

const Back = () => (
  <Link href="/promo" className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
    <ArrowLeft size={16} aria-hidden /> Аниме
  </Link>
);

function ShowPage({show, ep, seen, uid, owner}: {show: Show; ep: string; seen: Record<string, Seen>; uid: string; owner: boolean}) {
  const [editing, setEditing] = useState(false);
  // No episode in the address: the one to go on with, else the first not watched (picked once: it doesn't move on
  // under the one watching when this one is done).
  const [first] = useState(() => goOn([show], seen)?.ep.id ?? show.eps.find((e) => !seen[e.id]?.done)?.id);
  const at = Math.max(0, show.eps.findIndex((e) => e.id === (ep || first)));
  const now = show.eps[at] as Episode | undefined;
  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4 sm:py-6" data-promo-page={show.id}>
      <div>
        <Back />
        <div className="mt-2">
          <PageHeader
            title={show.title}
            side={
              owner && (
                <button type="button" onClick={() => setEditing(true)} className="btn btn-quiet">
                  Засах
                </button>
              )
            }
          />
        </div>
      </div>
      {now ? <Player key={`${now.id} ${now.url}`} ep={now} name={epName(now, at)} next={show.eps[at + 1]} sid={show.id} kept={seen[now.id]} uid={uid} /> : <p className="card text-center text-neutral-400">Анги алга.</p>}
      {show.eps.length > 1 && (
        <section aria-label="Ангиуд">
          <h2 className="type-section mb-2">Ангиуд</h2>
          <ol className="rows">
            {show.eps.map((e, i) => {
              const s = seen[e.id];
              return (
                <li key={e.id}>
                  <Link href={to(show.id, e.id)} aria-current={i === at ? 'true' : undefined} className={`row hover:text-blue-200 ${i === at ? 'font-semibold text-blue-300' : ''}`} data-promo-ep={i + 1}>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{epName(e, i)}</span>
                    {s?.done ? (
                      <span className="flex shrink-0 items-center gap-1 text-sm font-normal text-green-300">
                        <Check size={15} aria-hidden /> Үзсэн
                      </span>
                    ) : s && s.t >= 10 ? (
                      <span className="shrink-0 text-sm font-normal tabular-nums text-neutral-400">{timeLabel(s.t)}</span>
                    ) : null}
                    <ChevronRight size={16} className="shrink-0 text-neutral-500" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {editing && (
        <Suspense fallback={null}>
          <EditShow show={show} onClose={() => setEditing(false)} />
        </Suspense>
      )}
    </div>
  );
}

/** One episode: goes on from where it was stopped (on any device), marked watched near its end or by hand. */
function Player({ep, name, next, sid, kept, uid}: {ep: Episode; name: string; next?: Episode; sid: string; kept?: Seen; uid: string}) {
  const [stopped] = useState(() => (kept && !kept.done && kept.t >= 10 ? kept.t : 0));
  const [fromStart, setFromStart] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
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
    <section aria-label={name} className="space-y-3">
      <h2 className="type-section [overflow-wrap:anywhere]">{name}</h2>
      <VideoEmbed
        link={ep.url}
        title={videoSource(ep.url)?.kind === 'link' ? 'Шинэ цонхонд үзэх' : 'Тоглуулах'}
        from={fromStart ? undefined : stopped || undefined}
        onTime={(t, d) => {
          const p = at.current;
          if (!playing) setPlaying(true);
          p.t = t;
          if (d > 0) p.d = d;
          if (d > 0 && t / d >= 0.9 && !p.done) save(true).catch(() => {});
          else if (Math.abs(t - p.saved) >= 15) save().catch(() => {});
        }}
        className="max-sm:-mx-4 max-sm:[&>a]:ml-4 max-sm:[&>button]:ml-4 max-sm:[&>div:first-child]:rounded-none"
      />
      {stopped > 0 && !fromStart && !playing && (
        <p className="type-sub flex flex-wrap items-center gap-x-3" data-promo-resume>
          {timeLabel(stopped)} дээрээс үргэлжилнэ.
          <button type="button" onClick={() => setFromStart(true)} className="hit font-semibold text-blue-300 hover:underline">
            Эхнээс нь үзэх
          </button>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {next && (
          <Link href={to(sid, next.id)} className={`btn ${done ? 'btn-main' : 'btn-quiet'}`} data-promo-next>
            <SkipForward size={16} aria-hidden /> Дараагийн анги
          </Link>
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
