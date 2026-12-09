import {Suspense, useEffect} from 'react';
import Loading from '../components/Loading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {GAME, LOAD} from '../games/load';
import GameShell from '../games/Shell';
import {dailyGame, gameOf, ubDay} from '../lib/games';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {GamesClosed} from './Games';

/**
 * /games/{id}: one of the games (src/games), in its shell (the clock, the score, the week's board); /games/daily: the
 * day's challenge, today's game with the same problems for everyone.
 */
export default function GamePage({id}: {id: string}) {
  const session = useSession();
  const settings = useSettings();
  const day = id === 'daily' ? ubDay() : undefined;
  const game = day !== undefined ? dailyGame(day) : gameOf(id);
  // The game's code comes down while its rules are read, so the clock doesn't run while it loads.
  useEffect(() => {
    if (game) LOAD[game.id]().catch(() => {});
  }, [game]);
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  if (session.ready && !session.user) return <LockedNote text="Тоглоом тоглохын тулд нэвтэрнэ үү." />;
  if (session.ready && !allowed) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!game)
    return (
      <CenterNote title="Ийм тоглоом алга">
        <Link href="/games" className="text-blue-400 hover:underline">
          Тоглоомууд
        </Link>
      </CenterNote>
    );
  if (!allowed || !settings) return <Loading />;
  if (!settings.games && !session.admin) return <GamesClosed />;
  const Game = GAME[game.id];
  return (
    <GameShell key={`${game.id}:${day ?? ''}`} game={game} day={day}>
      {(play) => (
        <Suspense fallback={<Loading small />}>
          <Game play={play} />
        </Suspense>
      )}
    </GameShell>
  );
}
