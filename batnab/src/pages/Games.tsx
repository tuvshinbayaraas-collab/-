import {CalendarDays, ChevronRight, Flame, Gamepad2, Medal} from 'lucide-react';
import DuelSection from '../components/Duels';
import Loading from '../components/Loading';
import {CenterNote, InactiveNote, LockedNote} from '../components/Notices';
import {classTotals, dailyGame, GAMES, liveStreak, ubDay, untilMedals, useDailyBoard, useGameBoard, useStreak, useTry, type GameInfo} from '../lib/games';
import {useClasses} from '../lib/classes';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';

/** Where a value will be while it is on its way: never a sentence that may turn out wrong, and never «…». */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/**
 * /games — «Тоглоом»: the day's challenge, duels with classmates, then the five games, each with the student's best this
 * round and who leads, and a line on the medals every 14 days. As short as it can be. The frame (the heading) shows from the
 * saved session at once; the rest is drawn (but kept hidden, so its reads start now) until the teacher's settings are in,
 * so a student never sees the games and then «Тоглоом түр хаалттай». The page only reads.
 */
export default function Games() {
  const session = useSession();
  const settings = useSettings();
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  if (session.ready && !session.user) return <LockedNote text="Тоглоом тоглохын тулд нэвтэрнэ үү." />;
  if (session.ready && !allowed) return <InactiveNote blocked={!!session.profile?.disabled} />;
  if (!allowed) return <Loading />;
  if (settings && !settings.games && !session.admin) return <GamesClosed />;

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-6">
      <h1 className="flex items-center gap-2 text-xl font-bold leading-tight">
        <Gamepad2 size={20} className="shrink-0 text-violet-300" aria-hidden /> Тоглоом
      </h1>
      {!settings && <Loading small what="Ачаалж байна…" />}
      <div hidden={!settings}>
        {session.admin && settings && !settings.games && (
          <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200">Сурагчдад хаалттай байна. Багшийн самбарын Тохиргоо хэсгээс нээнэ.</p>
        )}
        <Daily />
        <DuelSection />
        <h2 className="sr-only">Тоглоомууд</h2>
        <p className="mt-3 flex items-start gap-2 text-sm text-neutral-300" data-medal-info>
          <Medal size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden />
          <span>
            Эхний гурав медаль авна · <b className="whitespace-nowrap text-neutral-100">{untilMedals()}</b> үлдлээ
          </span>
        </p>
        <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
      className="press mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-transparent px-3 py-2.5 hover:brightness-110"
      data-daily-card
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-2xl" aria-hidden>
        {game.sign}
      </span>
      {/* With big text the streak and the arrow go under the words, which never squeeze to a letter a line. */}
      <span className="min-w-0 flex-1 basis-32">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
          <CalendarDays size={13} aria-hidden /> Өнөөдрийн сорил
        </span>
        <span className="block text-lg font-bold leading-snug text-neutral-50">{game.title}</span>
        <span className="block text-sm text-neutral-300">
          {waitTry ? (
            <Pulse className="h-4 w-44 max-w-full" />
          ) : tried && tried.s !== undefined ? (
            <>
              Таны оноо: {tried.s}
              {place ? <span className="whitespace-nowrap"> · {place}-р байр</span> : board === null && <Pulse className="ml-2 h-4 w-12" />}
            </>
          ) : tried ? (
            'Өнөөдрийн оролдлогоо хийсэн'
          ) : (
            'Өнөөдөр бүгдэд ижил бодлого гарна. Нэг л оролдлого тоологдоно.'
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

/**
 * One game as a short row: its sign, name, one line on how it goes, and one on the standings (the student's best, who leads
 * their class, the class that leads). Until the board is in the standings are a pulse, not «nobody played».
 */
function Tile({game}: {game: GameInfo}) {
  const session = useSession();
  const classes = useClasses();
  const board = useGameBoard(game.id);
  const myClass = session.profile?.class;
  const mine = board?.find((e) => e.uid === session.user?.uid)?.s;
  const lead = board?.find((e) => !myClass || session.admin || e.cls === myClass);
  const topClass = board ? classTotals(board)[0] : undefined;
  const topName = topClass ? classes?.find((c) => c.id === topClass.cls)?.name : undefined;
  return (
    <li>
      <Link href={`/games/${game.id}`} className={`press flex h-full items-center gap-2.5 rounded-2xl bg-gradient-to-br px-3 py-2 hover:brightness-110 ${game.tone}`} data-game-tile={game.id}>
        <span className="w-10 shrink-0 text-center text-3xl" aria-hidden>
          {game.sign}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-snug text-neutral-50">{game.title}</span>
          <span className="block text-sm leading-snug text-neutral-300">{game.short}</span>
          <span className="mt-0.5 block text-xs leading-snug text-neutral-300">
            {board === null ? (
              <Pulse className="h-3.5 w-40 max-w-full" />
            ) : !board.length ? (
              'Энэ 14 хоногт тоглосон хүн алга'
            ) : !lead ? (
              `${mine ? `Таны оноо: ${mine} · ` : ''}Ангид тань тоглосон хүн алга`
            ) : (
              <>
                {mine ? `Таны оноо: ${mine} · ` : ''}
                {`${session.admin || !myClass ? 'Тэргүүлж буй' : 'Ангидаа тэргүүлж буй'}: ${lead.name} (${lead.s})`}
                {topClass && (topName ? ` · Тэргүүлж буй анги: ${topName}` : classes === null && <Pulse className="ml-2 h-3.5 w-10" />)}
              </>
            )}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-neutral-400" aria-hidden />
      </Link>
    </li>
  );
}

export function GamesClosed() {
  return (
    <CenterNote icon={<Gamepad2 size={28} />} title="Тоглоом түр хаалттай">
      <p className="text-sm text-neutral-400">Багш нээхээр тоглож болно.</p>
      <Link href="/" className="mt-3 inline-block text-blue-400 hover:underline">
        Нүүр хуудас руу
      </Link>
    </CenterNote>
  );
}
