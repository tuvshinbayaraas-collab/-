import {CalendarDays, ChevronRight, Flame, Medal} from 'lucide-react';
import DuelSection from '../components/Duels';
import GamePicture from '../components/GamePicture';
import GamesClosed from '../components/GamesClosed';
import Loading from '../components/Loading';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import SledPicture from '../components/SledPicture';
import {sledOut, useStart} from '../lib/ayan';
import {dailyGame, GAMES, liveStreak, standing, ubDay, untilMedals, useDailyBoard, useGameBoard, useMyScore, useStreak, useTry, type GameInfo} from '../lib/games';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useGamesOpen} from '../lib/settings';
import {HILLS, hillsDone, useStats} from '../lib/stats';

/** Where a value will be while it is on its way: never a sentence that may turn out wrong, and never «…». */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/**
 * /games — «Тоглоом»: the day's challenge, duels with classmates, «Чарга» (pages/Sled), then the six games, each with the student's best this
 * round and who leads, and a line on the medals every 14 days. As short as it can be. Open the last time they were seen on
 * this device, the games show from the saved session at once (and close if the database says so); otherwise only the heading
 * does, and the rest is drawn (but kept hidden, so its reads start now) until the teacher's settings are in. The page only reads.
 */
export default function Games() {
  const session = useSession();
  const open = useGamesOpen();
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  if (session.ready && !session.user) return <LockedNote />;
  if (session.ready && !allowed) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!allowed) return <Loading />;
  if (open === false && !session.admin) return <GamesClosed />;

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-6">
      <PageHeader title="Тоглоом" />
      {open === null && <Loading small what="Ачаалж байна…" />}
      <div hidden={open === null}>
        {session.admin && open === false && (
          <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200">Сурагчдад хаалттай. Самбарын «Тохиргоо» хэсгээс нээнэ.</p>
        )}
        <Daily />
        <DuelSection />
        <h2 className="sr-only">Тоглоомууд</h2>
        <SledCard />
        <p className="type-sub mt-3 flex items-start gap-2" data-medal-info>
          <Medal size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden />
          <span>
            Эхний гурав медаль авна · <b className="whitespace-nowrap text-neutral-100">{untilMedals()}</b> үлдлээ
          </span>
        </p>
        <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2" data-games>
          {GAMES.map((g) => (
            <Tile key={g.id} game={g} />
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The day's challenge: today's game, the student's days in a row, and how today went if it's done. */
function Daily() {
  const session = useSession();
  const uid = session.user?.uid;
  const student = !!session.profile && !session.admin;
  const day = ubDay();
  const game = dailyGame(day);
  const tried = useTry(student ? uid : undefined, day);
  const streak = useStreak(student ? uid : undefined);
  const board = useDailyBoard(day, game.id);
  const place = board ? board.findIndex((e) => e.uid === uid) + 1 : 0;
  const days = liveStreak(streak, day);
  // `null` is «not answered yet» only for a student: the teacher has no try or streak to wait for.
  const waitTry = student && tried === null;
  const waitStreak = student && streak === null;
  return (
    <Link
      href="/games/daily"
      className="press card-main mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 hover:brightness-110"
      data-daily-card
    >
      <GamePicture game={game.id} />
      {/* With big text the streak and the arrow go under the words, which never squeeze to a letter a line. */}
      <span className="min-w-0 flex-1 basis-32">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
          <CalendarDays size={13} aria-hidden /> Өнөөдрийн сорил
        </span>
        <span className="block text-lg font-bold leading-snug text-neutral-50">{game.title}</span>
        <span className="block text-sm text-neutral-300">
          {waitTry ? (
            <Pulse className="h-4 w-44 max-w-full" />
          ) : tried && tried.s !== undefined ? (
            <>
              Миний оноо: {tried.s}
              {place ? <span className="whitespace-nowrap"> · {place}-р байр</span> : board === null && <Pulse className="ml-2 h-4 w-12" />}
            </>
          ) : tried ? (
            'Өнөөдөр тоглосон'
          ) : (
            'Бүх хүнд ижил бодлого. Эхний оролдлого л тоологдоно.'
          )}
        </span>
      </span>
      {waitStreak ? (
        <Pulse className="h-8 w-14 shrink-0 rounded-full" />
      ) : (
        days > 0 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-orange-500/15 px-2.5 py-1 text-sm font-bold text-orange-300" data-streak>
            <Flame size={15} aria-hidden /> {days}
            <span className="sr-only"> өдөр дараалан</span>
          </span>
        )
      )}
      <ChevronRight size={18} className="ml-auto shrink-0 text-neutral-400" aria-hidden />
    </Link>
  );
}

/** «Чарга», a game of another kind (no clock, no board): its picture, and how many hills are done. */
function SledCard() {
  const session = useSession();
  const student = !!session.profile && !session.admin;
  const stats = useStats(student ? session.user?.uid : undefined);
  const n = hillsDone(stats?.sled ?? '');
  // (Until then only for one who has begun on it already.)
  useStart();
  if (!session.admin && !n && !sledOut()) return null;
  return (
    <Link href="/games/sled" className="press card mt-3 block overflow-hidden p-0 hover:bg-neutral-800" data-sled-card={n}>
      <SledPicture me={session.profile ?? null} />
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
        <span className="min-w-0 flex-1 basis-32">
          <span className="block text-base font-bold leading-snug text-neutral-50">Чарга</span>
          <span className="block text-sm leading-snug text-neutral-300">Функцийн тоог тааруулж гурван тугийг дайрч бууна</span>
          {student && !stats ? <Pulse className="mt-0.5 h-3.5 w-24" /> : n > 0 && <span className="mt-0.5 block text-xs leading-snug tabular-nums text-neutral-300">{`Давсан уул: ${n}/${HILLS}`}</span>}
        </span>
        <ChevronRight size={18} className="ml-auto shrink-0 text-neutral-400" aria-hidden />
      </span>
    </Link>
  );
}

/**
 * One game as a short row: its picture, name, one line on how it goes, and one on the standings: the student's best, their place
 * in the class and who leads it (only the class's scores are read; for the teacher, the one who leads). Until the board is
 * in the standings are a pulse, not «nobody played».
 */
function Tile({game}: {game: GameInfo}) {
  const session = useSession();
  const uid = session.user?.uid;
  const myClass = session.admin ? undefined : session.profile?.class;
  const board = useGameBoard(game.id, true, myClass ? {cls: myClass} : {top: 1});
  const best = useMyScore(game.id, session.admin ? undefined : uid);
  const mine = best ?? 0;
  const lead = board?.[0];
  const place = myClass && board && mine ? standing(board, uid, mine) : null;
  return (
    <li>
      {/* With big text the words go under the picture, which never squeezes them to a letter a line. */}
      <Link href={`/games/${game.id}`} className="press card flex h-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-neutral-800" data-game-tile={game.id}>
        <GamePicture game={game.id} />
        <span className="min-w-0 flex-1 basis-32">
          <span className="block text-base font-bold leading-snug text-neutral-50">{game.title}</span>
          <span className="block text-sm leading-snug text-neutral-300">{game.short}</span>
          {/* (Nobody has played it: nothing to say.) */}
          <span className="mt-0.5 block text-xs leading-snug text-neutral-300">
            {board === null || (best === null && !session.admin) ? (
              <Pulse className="h-3.5 w-40 max-w-full" />
            ) : !lead ? (
              mine > 0 && `Миний оноо: ${mine}`
            ) : place?.place === 1 ? (
              `Миний оноо: ${mine} · ${place.others ? 'Ангидаа тэргүүлж байна' : 'Ангиасаа ганцаараа тоглосон'}`
            ) : (
              `${mine ? `Миний оноо: ${mine} · ` : ''}${place ? `Ангидаа ${place.place}-р байр · ` : ''}Тэргүүлэгч: ${lead.name} (${lead.s})`
            )}
          </span>
        </span>
        <ChevronRight size={18} className="ml-auto shrink-0 text-neutral-400" aria-hidden />
      </Link>
    </li>
  );
}
