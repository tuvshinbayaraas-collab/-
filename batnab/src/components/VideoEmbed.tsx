import {ExternalLink, Maximize, Play, RotateCcw, RotateCw, SkipBack, SkipForward, X} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode, type RefObject} from 'react';

/** What a video link plays as: YouTube, Google Drive, Vimeo, Facebook, bunny.net, a video file, or (anything else) a link to open. */
export type VideoSource =
  | {kind: 'youtube'; id: string; start: number}
  | {kind: 'drive'; id: string}
  | {kind: 'vimeo'; id: string; hash?: string}
  | {kind: 'facebook'; url: string}
  | {kind: 'bunny'; path: string}
  | {kind: 'file'; url: string}
  | {kind: 'link'; url: string};

/** Seconds from YouTube's "t=" ("90", "1m30s", "1h2m3s"). */
const seconds = (t: string | null) => {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
};

/** The link as written by the teacher, or null when it isn't a web address. */
export function videoSource(link: string): VideoSource | null {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www\.|m\.|web\.|mbasic\.)/, '');
  const yt = /^[\w-]{11}$/;
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1).split('/')[0];
    if (yt.test(id)) return {kind: 'youtube', id, start: seconds(u.searchParams.get('t'))};
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    const id = u.searchParams.get('v') ?? /^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(u.pathname)?.[1] ?? '';
    if (yt.test(id)) return {kind: 'youtube', id, start: seconds(u.searchParams.get('t') ?? u.searchParams.get('start'))};
  }
  if (host === 'drive.google.com') {
    const id = /\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1] ?? u.searchParams.get('id');
    if (id) return {kind: 'drive', id};
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    // vimeo.com/123, vimeo.com/123/abcdef (unlisted: its hash), …/showcase/9/video/123, player.vimeo.com/video/123?h=…
    const m = /(?:^|\/video)\/(\d+)(?:\/([\da-f]+))?\/?$/.exec(u.pathname) ?? /\/(\d+)(?:\/([\da-f]+))?\/?$/.exec(u.pathname);
    if (m) return {kind: 'vimeo', id: m[1], hash: m[2] ?? u.searchParams.get('h') ?? undefined};
  }
  // A Facebook video (a page's /videos/…, /watch?v=…, a reel, a shared one, fb.watch/…): played by Facebook's own player.
  if (host === 'fb.watch' || ((host === 'facebook.com' || host === 'fb.com') && /\/videos\/|^\/watch\/?$|^\/reel\/|^\/share\/[vr]\/|^\/video\.php/.test(u.pathname))) {
    return {kind: 'facebook', url: host === 'fb.watch' ? u.href : `https://www.facebook.com${u.pathname}${u.search}`};
  }
  // bunny.net Stream: its «play» page and its embed are the same video by the same two ids.
  if (host === 'player.mediadelivery.net' || host === 'iframe.mediadelivery.net') {
    const m = /^\/(?:play|embed)\/(\d+)\/([\da-f-]{36})\/?$/i.exec(u.pathname);
    if (m) return {kind: 'bunny', path: `${m[1]}/${m[2]}`};
  }
  if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(u.pathname)) return {kind: 'file', url: u.href};
  return {kind: 'link', url: u.href};
}

const BUNNY = 'https://player.mediadelivery.net';

const frame = (s: VideoSource, at?: number) =>
  s.kind === 'youtube'
    ? // The page talks to the player (enablejsapi): jumps without reloading, knows when it is paused or done.
      `https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}${(at ?? s.start) ? `&start=${at ?? s.start}` : ''}`
    : s.kind === 'drive'
      ? `https://drive.google.com/file/d/${s.id}/preview`
      : s.kind === 'vimeo'
        ? `https://player.vimeo.com/video/${s.id}?autoplay=1${s.hash ? `&h=${s.hash}` : ''}${at ? `#t=${at}s` : ''}`
        : s.kind === 'facebook'
          ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(s.url)}&show_text=false&autoplay=true&allowfullscreen=true`
          : s.kind === 'bunny'
            ? `${BUNNY}/embed/${s.path}?autoplay=true${at ? `&t=${at}` : ''}`
            : '';

/** Whether a point in the video can be jumped to (a Google Drive or Facebook video can't be told where to start). */
export const canSeek = (s: VideoSource | null) => !!s && (s.kind === 'youtube' || s.kind === 'vimeo' || s.kind === 'bunny' || s.kind === 'file');

/** YouTube's player states, as its player reports them. */
const ENDED = 0;
const PAUSED = 2;

/**
 * A video. It loads only when tapped (a phone doesn't spend its data on a video nobody watches); a link that isn't a
 * known player opens in a new tab. A YouTube video paused or ended is covered by its own button, not YouTube's other
 * videos and their pictures over it; «Томоор үзэх» plays it on the whole screen (turned on its side on a phone).
 */
export default function VideoEmbed({
  link,
  title = 'Видео тайлбар',
  className = '',
  at,
  from,
  marks,
  onWatched,
  onTime,
  poster,
  after,
  stage,
}: {
  link: string;
  title?: string;
  className?: string;
  /** A point to play from (`n` counts the taps, so the same point can be gone back to). */
  at?: {t: number; n: number};
  /** Where to start when first played (where the student stopped last time). */
  from?: number;
  /** Its parts («3:20 Дискриминант»): gone through on the whole screen. */
  marks?: {t: number; label: string}[];
  /** Watched to the end (nine tenths of it): a YouTube or bunny.net video tells. */
  onWatched?: () => void;
  /** Where it is playing, and how long it is (a YouTube or bunny.net video or a file tells). */
  onTime?: (t: number, length: number) => void;
  /** What it shows before it is played (filling its box), under a play button with the title below it. */
  poster?: ReactNode;
  /** What goes over it once it has ended (a YouTube or bunny.net video or a file tells). */
  after?: ReactNode;
  /**
   * What goes on the whole screen, the video over all of it (else the video's own box): an element that stays while one
   * video follows another, so the whole screen isn't left between them.
   */
  stage?: RefObject<HTMLElement | null>;
}) {
  const [on, setOn] = useState(false);
  const s = videoSource(link);
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLIFrameElement>(null);
  // Whether the YouTube player answers (then it is told where to go, instead of being loaded again from there).
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<number | null>(null);
  // Played at least once (a phone can keep a video from starting by itself: then YouTube's own button is what starts it,
  // and nothing of ours goes over it), and the cover put away by a tap (until it plays again).
  const [played, setPlayed] = useState(false);
  const [away, setAway] = useState(false);
  const [over, setOver] = useState(false);
  const see = (n: number) => {
    setState(n);
    if (n === 1 || n === 3) {
      setPlayed(true);
      setAway(false);
      setOver(false);
    }
    if (n === ENDED) setOver(true);
  };
  // Where the player was loaded from, and a count to load it again.
  const [load, setLoad] = useState<{t?: number; n: number}>({n: 0});
  const told = useRef(false);
  const watched = useRef(onWatched);
  watched.current = onWatched;
  const [full, setFull] = useState(() => !!stage?.current && document.fullscreenElement === stage.current);
  // On the whole screen with only a way out over it: seen a moment, then when the top edge is touched.
  const [way, setWay] = useState(true);
  const [touch, setTouch] = useState(0);
  useEffect(() => {
    if (!full) return;
    setWay(true);
    const t = setTimeout(() => setWay(false), 2500);
    return () => clearTimeout(t);
  }, [full, touch]);
  const youtube = s?.kind === 'youtube';
  const bunny = s?.kind === 'bunny';
  const file = useRef<HTMLVideoElement>(null);
  // Where it is and how fast (for the buttons on the whole screen and the page's parts).
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  const timed = useRef(onTime);
  timed.current = onTime;
  const tell = (t: number, d: number) => {
    setTime(t);
    // Gone back in it after the end.
    if (d > 0 && t < d - 3) setOver(false);
    timed.current?.(t, d);
  };

  const send = (func: string, args: unknown[] = []) => player.current?.contentWindow?.postMessage(JSON.stringify({event: 'command', func, args, id: 1, channel: 'widget'}), '*');

  // bunny.net's player speaks player.js (github.com/embedly/player.js).
  const sendBunny = (method: string, value?: unknown, listener?: string) => player.current?.contentWindow?.postMessage(JSON.stringify({context: 'player.js', version: '0.0.11', method, value, listener}), BUNNY);

  // A point picked: there, in the player already playing; else loaded from there.
  useEffect(() => {
    if (!at) return;
    setOn(true);
    if (youtube && ready) {
      send('seekTo', [at.t, true]);
      send('playVideo');
    } else if (bunny && ready) {
      sendBunny('setCurrentTime', at.t);
      sendBunny('play');
    } else setLoad((l) => ({t: at.t, n: l.n + 1}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  // Listening to the YouTube player: asked until it answers (it may not be ready yet when loaded).
  useEffect(() => {
    if (!on || !youtube) return;
    setReady(false);
    setState(null);
    setPlayed(false);
    setAway(false);
    const hello = () => player.current?.contentWindow?.postMessage(JSON.stringify({event: 'listening', id: 1, channel: 'widget'}), '*');
    let tries = 0;
    const ask = window.setInterval(() => {
      if (++tries > 40) window.clearInterval(ask);
      else hello();
    }, 250);
    const done = () => {
      if (told.current) return;
      told.current = true;
      watched.current?.();
    };
    const heard = (e: MessageEvent) => {
      if (!player.current || e.source !== player.current.contentWindow || typeof e.data !== 'string') return;
      let m: {event?: string; info?: unknown};
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.event === 'onReady' || m.event === 'initialDelivery' || m.event === 'infoDelivery') {
        setReady(true);
        window.clearInterval(ask);
      }
      if (m.event === 'onStateChange' && typeof m.info === 'number') {
        see(m.info);
        if (m.info === ENDED) done();
      }
      const info = (m.event === 'infoDelivery' || m.event === 'initialDelivery') && m.info && typeof m.info === 'object' ? (m.info as {playerState?: unknown; currentTime?: unknown; duration?: unknown}) : null;
      if (info) {
        if (typeof info.playerState === 'number') {
          see(info.playerState);
          if (info.playerState === ENDED) done();
        }
        const t = Number(info.currentTime);
        const d = Number(info.duration);
        if (Number.isFinite(t) && info.currentTime !== undefined) tell(t, Number.isFinite(d) ? d : 0);
        if (d > 0 && t / d >= 0.9) done();
      }
    };
    window.addEventListener('message', heard);
    return () => {
      window.clearInterval(ask);
      window.removeEventListener('message', heard);
    };
  }, [on, youtube, load.n]);

  // The same of bunny.net's: it says when it is ready, then tells its time as it plays.
  useEffect(() => {
    if (!on || !bunny) return;
    setReady(false);
    const heard = (e: MessageEvent) => {
      if (!player.current || e.source !== player.current.contentWindow || e.origin !== BUNNY) return;
      let m: {context?: string; event?: string; value?: {seconds?: unknown; duration?: unknown} | null};
      try {
        m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (m?.context !== 'player.js') return;
      if (m.event === 'ready') {
        setReady(true);
        sendBunny('addEventListener', 'timeupdate', 'batnab-time');
        sendBunny('addEventListener', 'ended', 'batnab-end');
      } else if (m.event === 'ended') {
        setOver(true);
      } else if (m.event === 'timeupdate') {
        const t = Number(m.value?.seconds);
        const d = Number(m.value?.duration);
        if (!Number.isFinite(t) || m.value?.seconds === undefined) return;
        tell(t, Number.isFinite(d) ? d : 0);
        if (d > 0 && t / d >= 0.9 && !told.current) {
          told.current = true;
          watched.current?.();
        }
      }
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, [on, bunny, load.n]);

  // On the whole screen: turned on its side on a phone that can (an Android one); back when left.
  useEffect(() => {
    const change = () => {
      const whole = stage ? stage.current : box.current;
      const now = !!whole && document.fullscreenElement === whole;
      setFull(now);
      if (!now) (screen.orientation as {unlock?: () => void} | undefined)?.unlock?.();
    };
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const big = () =>
    (stage ?? box).current
      ?.requestFullscreen?.()
      .then(() => (screen.orientation as {lock?: (o: string) => Promise<void>} | undefined)?.lock?.('landscape').catch(() => {}))
      .catch(() => {});

  const control = (youtube && ready) || s?.kind === 'file';
  // Its own buttons do (all but a lesson's video, gone through by its parts): no bar of ours over the picture.
  const bare = !!poster || !(youtube || s?.kind === 'file');
  const seek = (t: number) => {
    const to = Math.max(0, Math.round(t));
    if (s?.kind === 'file' && file.current) file.current.currentTime = to;
    else if (youtube && ready) {
      send('seekTo', [to, true]);
      send('playVideo');
    } else return;
    setTime(to);
  };
  const RATES = [1, 1.25, 1.5, 2, 0.75];
  const faster = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    if (s?.kind === 'file' && file.current) file.current.playbackRate = r;
    else send('setPlaybackRate', [r]);
    setRate(r);
  };
  // The part playing, the one before (its start, when a little way in) and the next.
  const parts = marks ?? [];
  const here = parts.reduce<number>((k, m, i) => (m.t <= time + 0.5 ? i : k), -1);
  const back = here >= 0 && time - parts[here].t > 3 ? parts[here] : parts[here - 1];
  const next = parts[here + 1];
  const bar = 'flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full bg-white/15 px-2.5 text-sm font-semibold text-white hover:bg-white/25 disabled:opacity-40';

  if (!s) return null;
  const start = poster && (
    <>
      {poster}
      <span className="absolute inset-0 bg-black/15" />
      <span className="relative flex flex-col items-center gap-2.5">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform group-hover:scale-105 group-active:scale-95">
          <Play size={28} fill="currentColor" className="translate-x-0.5" aria-hidden />
        </span>
        <span className="flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-sm font-semibold text-white">
          {title} {s.kind === 'link' && <ExternalLink size={14} aria-hidden />}
        </span>
      </span>
    </>
  );
  if (s.kind === 'link' && start)
    return (
      <div className={className}>
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-black">
          {start}
        </a>
      </div>
    );
  if (s.kind === 'link')
    return (
      <a href={s.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 rounded-full bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/25 ${className}`}>
        <Play size={16} /> {title} <ExternalLink size={14} />
      </a>
    );
  const covered = youtube && ready && played && !away && (state === PAUSED || state === ENDED);
  return (
    <div className={className}>
      <div ref={box} className={`w-full overflow-hidden bg-black ${full ? (stage ? 'fixed inset-0 z-50 h-full' : 'relative') : 'relative aspect-video rounded-xl'}`} data-player={s.kind}>
        {on ? (
          s.kind === 'file' ? (
            <video
              key={load.n}
              ref={file}
              src={load.t ? `${s.url}#t=${load.t}` : s.url}
              controls
              autoPlay
              playsInline
              onEnded={() => setOver(true)}
              onTimeUpdate={(e) => tell(e.currentTarget.currentTime, e.currentTarget.duration || 0)}
              className="h-full w-full"
            />
          ) : (
            <iframe
              key={load.n}
              ref={player}
              src={frame(s, load.t)}
              title={title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write; web-share"
              allowFullScreen
              className="h-full w-full border-0"
            />
          )
        ) : (
          <button
            type="button"
            onClick={() => {
              // From where the student stopped last time, when known.
              if (from) setLoad((l) => ({t: from, n: l.n + 1}));
              setOn(true);
            }}
            aria-label={`${title}: тоглуулах`}
            className="group absolute inset-0 flex items-center justify-center"
          >
            {start || (
              <>
            {s.kind === 'youtube' && <img src={`https://i.ytimg.com/vi/${s.id}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80" />}
            <span className="relative flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform group-hover:scale-105">
              <Play size={18} fill="currentColor" /> {title}
            </span>
              </>
            )}
          </button>
        )}
        {full && bare && (
          <>
            <div className="absolute inset-x-0 top-0 z-10 h-14" onPointerMove={() => setTouch((n) => n + 1)} onPointerDown={() => setTouch((n) => n + 1)} data-video-edge aria-hidden />
            <button
              type="button"
              onClick={() => void document.exitFullscreen?.().catch(() => {})}
              onFocus={() => setTouch((n) => n + 1)}
              aria-label="Бүтэн дэлгэцээс гарах"
              className={`absolute right-[max(0.75rem,env(safe-area-inset-right))] top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white transition-opacity duration-300 ${way ? '' : 'pointer-events-none opacity-0'}`}
              data-video-exit
            >
              <X size={20} aria-hidden />
            </button>
          </>
        )}
        {full && !bare && (
          <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-1.5 bg-gradient-to-b from-black/90 via-black/70 to-transparent px-3 pb-6 pt-2" data-video-bar>
            {control && (
              <>
                <button type="button" onClick={() => seek(time - 10)} aria-label="10 секунд ухраах" className={bar} data-bar-back>
                  <RotateCcw size={16} /> 10
                </button>
                <button type="button" onClick={() => seek(time + 10)} aria-label="10 секунд урагшлуулах" className={bar} data-bar-on>
                  10 <RotateCw size={16} />
                </button>
                <button type="button" onClick={faster} aria-label={`Хурд: ${rate}×. Солих`} className={`${bar} tabular-nums`} data-bar-rate>
                  {rate}×
                </button>
              </>
            )}
            {control && parts.length > 0 ? (
              <>
                <button type="button" onClick={() => back && seek(back.t)} disabled={!back} aria-label="Өмнөх хэсэг" className={bar} data-bar-prev>
                  <SkipBack size={16} />
                </button>
                <span className="min-w-0 flex-1 truncate px-1 text-sm font-medium text-white" data-bar-part>
                  {here >= 0 ? parts[here].label : ''}
                </span>
                <button type="button" onClick={() => next && seek(next.t)} disabled={!next} aria-label="Дараагийн хэсэг" className={bar} data-bar-next>
                  <SkipForward size={16} />
                </button>
              </>
            ) : (
              <span className="flex-1" />
            )}
            <button type="button" onClick={() => void document.exitFullscreen?.().catch(() => {})} className={`${bar} ml-1`} data-bar-exit>
              <X size={16} /> Гарах
            </button>
          </div>
        )}
        {/* Paused: YouTube's bar and its other videos («More videos») kept off the picture, its middle left to see (a
            formula on the board); done: its suggestions covered. A tap plays on. */}
        {covered && (
          <button
            type="button"
            onClick={() => {
              // Put away at once: should the phone not let it play from here, YouTube's own button is there to tap.
              setAway(true);
              if (state === ENDED) send('seekTo', [0, true]);
              send('playVideo');
            }}
            className={`absolute inset-0 flex items-end justify-center pb-[6%] ${state === ENDED ? 'bg-black/90' : 'bg-[linear-gradient(to_bottom,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.92)_10%,transparent_18%,transparent_58%,rgba(0,0,0,0.92)_70%)]'}`}
            data-video-cover={state === ENDED ? 'ended' : 'paused'}
          >
            <span className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-lg">
              {state === ENDED ? <RotateCcw size={17} /> : <Play size={17} fill="currentColor" />} {state === ENDED ? 'Дахин үзэх' : 'Үргэлжлүүлэх'}
            </span>
          </button>
        )}
        {over && after}
      </div>
      {on && s.kind !== 'file' && document.fullscreenEnabled && (
        <button type="button" onClick={() => void big()} className="mt-2 flex items-center gap-1.5 rounded-full bg-neutral-800 px-3 py-1.5 text-sm font-medium hover:bg-neutral-700" data-video-big>
          <Maximize size={15} /> Томоор үзэх
        </button>
      )}
    </div>
  );
}
