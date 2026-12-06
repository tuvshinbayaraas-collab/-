import {ArrowLeft, RotateCcw, Swords, Trophy} from 'lucide-react';
import {Suspense, useEffect, useState} from 'react';
import {ChallengeSheet, nameIn} from '../components/Duels';
import Loading from '../components/Loading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {GAME, LOAD} from '../games/load';
import GameShell from '../games/Shell';
import {DUEL_OPEN, duelRng, duelState, endGo, goEnd, liveScore, refuse, rivalOf, startGo, useDuel, type Duel} from '../lib/duels';
import {gameOf} from '../lib/games';
import {useRoster} from '../lib/lead';
import {useLive} from '../lib/live';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {useNow} from '../lib/time';
import {until} from '../lib/week';
import {GamesClosed} from './Games';

type Name = (uid: string) => string;

/** The players' names: a student's classmates from the class list; for the teacher, from the accounts. */
function useNames(d: Duel | null | false, student: boolean, cls: string | undefined, admin: boolean): Name {
  const roster = useRoster(cls, student);
  const a = useLive(admin && d ? `users/${d.a}/name` : null, (v) => (typeof v === 'string' ? v : ''));
  const b = useLive(admin && d ? `users/${d.b}/name` : null, (v) => (typeof v === 'string' ? v : ''));
  if (!admin) return nameIn(roster);
  return (uid) => (d && uid === d.a ? a : d && uid === d.b ? b : '') || 'Сурагч';
}

/**
 * /games/duel/{id}: a duel. The player who hasn't played gets the game (in the game's shell, the same problems as the
 * other's, the other's score live under the clock); otherwise how it stands, live, and a rematch when it's over.
 */
export default function DuelPage({id}: {id: string}) {
  const session = useSession();
  const settings = useSettings();
  const uid = session.user?.uid;
  const admin = session.admin;
  const student = !!session.profile && !admin;
  const allowed = session.ready && !!session.user && (admin || (!!session.profile && !session.profile.disabled));
  const d = useDuel(allowed ? id : undefined);
  const now = useNow(5_000);
  const names = useNames(d, student, session.profile?.class, admin);
  const [entered, setEntered] = useState(false);
  const game = d ? gameOf(d.g) : null;
  // The game's code comes down while the duel is read.
  useEffect(() => {
    if (game) LOAD[game.id]().catch(() => {});
  }, [game]);
  if (session.ready && !session.user) return <LockedNote text="Тоглоом тоглохын тулд нэвтэрнэ үү." />;
  if (session.ready && !allowed) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!allowed || !settings || d === null) return <Loading />;
  if (!settings.games && !admin) return <GamesClosed />;
  if (!d || !game || !uid)
    return (
      <CenterNote title="Тулаан олдсонгүй">
        <Link href="/games" className="text-blue-400 hover:underline">
          Тоглоомууд
        </Link>
      </CenterNote>
    );
  const player = student && (d.a === uid || d.b === uid);
  const st = duelState(d, player ? uid : d.a, now);
  if (player && (entered || st.canPlay)) {
    const Game = GAME[game.id];
    const rival = rivalOf(d, uid);
    return (
      <GameShell
        key={d.id}
        game={game}
        duel={{
          rngAt: duelRng(d),
          begin: () => {
            setEntered(true);
            return startGo(d.id);
          },
          score: (s) => liveScore(d.id, s),
          end: (s) => endGo(d.id, s),
          intro: <Intro d={d} me={uid} name={names} now={now} />,
          rival: (mine) => <RivalLive d={d} rival={rival} name={names(rival)} mine={mine} now={now} />,
          after: <Standing d={d} me={uid} name={names} now={now} />,
        }}
      >
        {(play) => (
          <Suspense fallback={<Loading small />}>
            <Game play={play} />
          </Suspense>
        )}
      </GameShell>
    );
  }
  return <DuelView d={d} me={player ? uid : null} name={names} now={now} />;
}

/** Before the start: who it is against and how they did; turning it down (or calling it off). */
function Intro({d, me, name, now}: {d: Duel; me: string; name: Name; now: number}) {
  const rival = rivalOf(d, me);
  const theirs = d.p[rival];
  const done = goEnd(theirs, now) !== undefined;
  const [busy, setBusy] = useState(false);
  const canRefuse = !d.p[d.b];
  return (
    <div className="mx-auto mt-4 max-w-sm rounded-xl bg-neutral-800/60 p-3 text-left text-sm" data-duel-intro>
      <p className="flex items-center gap-2">
        <Swords size={15} className="shrink-0 text-rose-300" aria-hidden />
        <span>
          {me === d.b ? 'Урьсан' : 'Өрсөлдөгч'}: <b className="text-neutral-50">{name(rival)}</b>
        </span>
      </p>
      <p className="mt-1.5 text-neutral-300">
        {done
          ? `${name(rival)} ${theirs!.s} оноо авсан. Үүнээс илүү авбал ялна.`
          : theirs
            ? `${name(rival)} одоо тоглож байна.`
            : me === d.a
              ? `${name(rival)} тоглоогүй байна (${until(d.at + DUEL_OPEN, now)} үлдсэн).`
              : 'Хоёулаа ижил бодлого бодно.'}{' '}
        Нэг л удаа тоглоно, эхэлмэгц тоологдоно.
      </p>
      {canRefuse && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!confirm(me === d.b ? 'Урилгаас татгалзах уу?' : 'Тулааныг цуцлах уу?')) return;
            setBusy(true);
            refuse(d.id)
              .catch((e) => alert((e as Error).message))
              .finally(() => setBusy(false));
          }}
          className="mt-2 rounded-full px-3 py-1 text-sm text-neutral-400 hover:bg-neutral-700/60 hover:text-neutral-200 disabled:opacity-50"
          data-duel-refuse
        >
          {me === d.b ? 'Татгалзах' : 'Цуцлах'}
        </button>
      )}
    </div>
  );
}

/** Under the clock: the rival's score as it grows (or how they finished). */
function RivalLive({d, rival, name, mine, now}: {d: Duel; rival: string; name: string; mine: number; now: number}) {
  const go = d.p[rival];
  const status = !go ? 'тоглоогүй' : goEnd(go, now) !== undefined ? 'дууссан' : 'тоглож байна';
  const ahead = !!go && go.s > mine;
  return (
    <div className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 text-sm" data-rival>
      <Swords size={15} className="shrink-0 text-rose-300" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {name}
        <span className="ml-1.5 text-xs text-neutral-500">{status}</span>
      </span>
      <span className={`font-bold tabular-nums ${ahead ? 'text-amber-300' : 'text-neutral-300'}`} aria-label={`${name}-ийн оноо`} data-rival-score>
        {go ? go.s : '–'}
      </span>
    </div>
  );
}

/** How the duel stands: each one's score and whether they've played, and who won once it's over. */
function Standing({d, me, name, now}: {d: Duel; me: string | null; name: Name; now: number}) {
  const first = me ?? d.a;
  const other = rivalOf(d, first);
  const st = duelState(d, first, now);
  const side = (uid: string, label: string) => {
    const go = d.p[uid];
    const end = goEnd(go, now);
    return (
      <div className={`min-w-0 flex-1 rounded-xl px-3 py-3 ${st.outcome && st.outcome !== 'off' && ((uid === first && st.outcome === 'win') || (uid === other && st.outcome === 'lose')) ? 'bg-green-500/10 ring-1 ring-green-400/40' : 'bg-neutral-800/60'}`}>
        <p className="truncate text-sm text-neutral-300">{label}</p>
        <p className="text-3xl font-extrabold tabular-nums" data-duel-score={uid}>
          {go ? go.s : '–'}
        </p>
        <p className="text-xs text-neutral-500">{!go ? 'тоглоогүй' : end === undefined ? 'тоглож байна' : 'дууссан'}</p>
      </div>
    );
  };
  const rivalName = name(other);
  const head =
    st.outcome === 'win'
      ? me
        ? 'Та яллаа!'
        : `${name(first)} яллаа`
      : st.outcome === 'lose'
        ? `${rivalName} яллаа`
        : st.outcome === 'draw'
          ? 'Тэнцлээ'
          : st.off === 'declined'
            ? `${name(d.b)} татгалзсан`
            : st.off === 'cancelled'
              ? 'Тулаан цуцлагдсан'
              : st.off === 'expired'
                ? 'Хэн ч тоглоогүй'
                : null;
  const myGo = me ? d.p[me] : undefined;
  const wait = !st.outcome && me && myGo
    ? goEnd(myGo, now) === undefined
      ? 'Таны тоглолт дуусаагүй. Удахгүй одоогийн оноо тань тоологдоно.'
      : d.p[other]
        ? `${rivalName} одоо тоглож байна.`
        : `${rivalName} тоглохыг хүлээж байна. ${until(d.at + DUEL_OPEN, now)} үлдлээ.`
    : null;
  return (
    <div className="mt-4" data-duel-standing={st.outcome ?? 'open'}>
      {head && (
        <p className={`flex items-center justify-center gap-1.5 text-lg font-bold ${st.outcome === 'win' && me ? 'text-green-300' : st.outcome === 'lose' && me ? 'text-red-300' : 'text-neutral-100'}`} data-duel-head>
          {st.outcome === 'win' && me && <Trophy size={18} aria-hidden />}
          {head}
        </p>
      )}
      {st.forfeit && <p className="mt-1 text-sm text-neutral-400">{st.outcome === 'win' ? `${rivalName} хугацаандаа тоглоогүй.` : 'Та хугацаандаа тоглоогүй.'}</p>}
      {wait && <p className="text-sm text-neutral-300" data-duel-wait>{wait}</p>}
      {st.outcome !== 'off' || Object.keys(d.p).length ? (
        <div className="mt-3 flex gap-2 text-center">
          {side(first, me ? 'Та' : name(first))}
          {side(other, rivalName)}
        </div>
      ) : null}
    </div>
  );
}

/** The duel when there is nothing to play: how it stands, and a rematch. */
function DuelView({d, me, name, now}: {d: Duel; me: string | null; name: Name; now: number}) {
  const session = useSession();
  const game = gameOf(d.g)!;
  const st = me ? duelState(d, me, now) : null;
  const roster = useRoster(session.profile?.class, !!me);
  const [again, setAgain] = useState(false);
  return (
    <div className="mx-auto max-w-xl py-4 sm:py-6" data-duel={d.id}>
      <Link href="/games" className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
        <ArrowLeft size={16} /> Тоглоомууд
      </Link>
      <section className="mt-3 rounded-2xl bg-neutral-900 p-5 text-center">
        <span className="text-5xl" aria-hidden>
          {game.sign}
        </span>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-rose-300">Тулаан</p>
        <h1 className="mt-1 text-2xl font-bold">{game.title}</h1>
        <Standing d={d} me={me} name={name} now={now} />
        {me && st?.outcome && (
          <button
            type="button"
            onClick={() => setAgain(true)}
            className="mx-auto mt-5 flex items-center gap-2 rounded-full bg-rose-500 px-6 py-2.5 font-semibold text-black hover:bg-rose-400"
            data-duel-again
          >
            <RotateCcw size={17} /> Дахин урих
          </button>
        )}
      </section>
      {again && me && <ChallengeSheet me={me} roster={roster} game={d.g} to={rivalOf(d, me)} onClose={() => setAgain(false)} />}
    </div>
  );
}
