import {useState, type ReactNode} from 'react';
import {ArrowLeft, Award, ChevronDown, Crown, EyeOff, Medal as MedalIcon, Pencil, Trophy} from 'lucide-react';
import Avatar from '../components/Avatar';
import ProfileBanner, {BANNER_SHAPE} from '../components/ProfileBanner';
import {ProfileCard} from '../components/ProfileCard';
import {LooksName, TitleChip} from '../components/Looks';
import {CenterNote, LockedNote} from '../components/Notices';
import {overall, PLACES, percentOf, ranking, usePics, useWeekBoard} from '../lib/leaderboard';
import {useMedals} from '../lib/medals';
import MedalCase from '../components/MedalCase';
import {formatDuration} from '../lib/attempt';
import {useClasses} from '../lib/classes';
import {useRoster} from '../lib/lead';
import {useLive} from '../lib/live';
import {personOf, usePerson} from '../lib/people';
import {Link} from '../lib/router';
import {dayLabel} from '../lib/time';
import {useSession, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {BADGES, type Badge} from '../lib/stats';
import {TESTS, testInfo} from '../tests';
import Loading from '../components/Loading';

/**
 * /u/{uid}: a student's profile as others see it, one card as on Discord (their banner, colours and effect) — picture
 * and frame, name (the real one to classmates and the teacher, else the nickname or login name), class, «Миний тухай»,
 * the badges they earned, medals; then this week's places on the leaderboard. Open to every signed-in student, unless they hide it (then only what the leaderboard
 * shows).
 *
 * Their own (`self`) is drawn at once from the saved session: the card, the name (the real one, from their own profile), the
 * picture. What is still on its way (the class's name, the badges, the medals, the leaderboard) comes after: a pulse in its
 * place, never a sentence that may turn out wrong. Theirs is short: «Амжилтууд» folded to one line, the first 3 medals.
 */
/** The student's own profile page (/profile) showing it this way: from their profile as it is now, «Профайл засах» on top. */
export interface Self {
  profile: Profile;
  onEdit: () => void;
  /** Above the card (the last change, to undo). */
  top?: ReactNode;
  /** Under it, what only they see. */
  below?: ReactNode;
}

/** Where a value will be while it is on its way: never a sentence that may turn out wrong, and never «…». */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

type Earned = Omit<Badge, 'earned'>;

/** The badges earned, named, in a grid. */
function BadgeList({earned}: {earned: Earned[]}) {
  return (
    <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
      {earned.map((b) => (
        <li key={b.id} className="on-card flex flex-col items-center rounded-xl px-2 py-3 text-center" title={b.hint}>
          <span className="text-2xl" aria-hidden>
            {b.icon}
          </span>
          <span className="mt-1 text-xs font-medium leading-tight">{b.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** The student's own «Амжилтууд» on the card: one line (the count, a chevron), the badges under it when it is opened. */
function FoldedBadges({earned}: {earned: Earned[]}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5">
      <h2>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="on-card flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold hover:brightness-125">
          <Award size={18} className="shrink-0 text-amber-300" aria-hidden />
          <span className="flex-auto">
            Амжилтууд <span className="text-sm font-normal text-neutral-300">{earned.length}/{BADGES.length}</span>
          </span>
          <ChevronDown size={18} className={`shrink-0 text-neutral-300 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </h2>
      {open && <BadgeList earned={earned} />}
    </div>
  );
}

export default function PublicProfile({uid, self}: {uid: string; self?: Self}) {
  const session = useSession();
  const settings = useSettings();
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  const lb = allowed && !!settings?.leaderboard;
  const copy = usePerson(allowed ? uid : undefined);
  // Their own: what they have now, at once (the directory's copy may be a moment behind, or gone while it's hidden); only the
  // badges are the directory's, `badgesIn` once they have come.
  const person = self ? personOf(uid, self.profile, copy?.badges ?? []) : copy;
  const badgesIn = !self || copy !== null;
  const pics = usePics(allowed && !self ? [uid] : []);
  const myClass = session.admin ? undefined : session.profile?.class;
  const roster = useRoster(allowed && !self ? myClass : undefined);
  const everyone = useLive(allowed && session.admin ? 'classRoster' : null, (v) => (v ?? {}) as Record<string, Record<string, string>>);
  const classes = useClasses();
  const board = useWeekBoard(lb);
  // The games' medals while the games are open (their own, always).
  const gm = allowed && (!!settings?.games || !!self);
  const medals = useMedals(uid, lb || !!self, gm);

  if (session.ready && !session.user) return <LockedNote />;
  // (Their own doesn't wait for the settings, the leaderboard or the medals: they come in their places.)
  if (!allowed || (!self && (person === null || !settings || (lb && !board) || ((lb || gm) && !medals)))) return <Loading />;

  // This week's places, every test they are on (the leaderboard's own order).
  const places =
    lb && board
      ? TESTS.flatMap((t) => {
          const r = ranking(board[t.id] ?? []);
          const i = r.findIndex((e) => e.uid === uid);
          return i < 0 ? [] : [{e: r[i], place: i + 1, of: r.length}];
        })
      : [];
  const sumRank = lb && board ? overall(board) : [];
  const top = sumRank.findIndex((e) => e.uid === uid) + 1;
  if (!person && !places.length)
    return (
      <CenterNote title="Профайл олдсонгүй">
        <p className="text-sm text-neutral-400">Энэ сурагч профайлаа нуусан эсвэл одоогоор байхгүй байна.</p>
        <Link href="/people" className="mt-3 inline-block text-blue-400 hover:underline">
          Сурагчид
        </Link>
      </CenterNote>
    );

  const publicName = person?.name ?? places[0].e.name;
  const cls = person?.cls;
  // The real name: to classmates and the teacher (to themselves, from their own profile: it never changes after the page is drawn).
  const real = cls ? (self ? self.profile.name : session.admin ? everyone?.[cls]?.[uid] : cls === myClass ? roster?.[uid] : undefined) : undefined;
  const title = real ?? publicName;
  const className = cls ? classes?.find((c) => c.id === cls)?.name : undefined;
  const mine = uid === session.user?.uid;
  const leader = top === 1;
  const got = new Set(person?.badges ?? []);
  const earned = BADGES.filter((b) => got.has(b.id));

  return (
    <div className="mx-auto max-w-xl space-y-4 py-4 sm:py-6">
      {self ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2" data-profile-view>
          <p className="min-w-0 text-sm text-neutral-400">
            {self.profile.prefs?.profileHidden ? (
              <span className="flex items-center gap-1.5">
                <EyeOff size={15} className="shrink-0" /> Профайлаа нуусан тул бусад харахгүй.
              </span>
            ) : (
              'Бусдад таны профайл ингэж харагдана.'
            )}
          </p>
          <button type="button" onClick={self.onEdit} className="hit flex items-center gap-1.5 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400">
            <Pencil size={15} /> Профайл засах
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => history.back()} className="hit inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200">
          <ArrowLeft size={16} /> Буцах
        </button>
      )}
      {self?.top}
      {/* One card, as on Discord: the banner whole, the picture over its edge, the name, «Миний тухай», the badges and
          medals; in the student's colours, their effect over it. */}
      <ProfileCard
        theme={person?.theme}
        effect={person?.effect}
        className="rounded-2xl"
        banner={
          <ProfileBanner id={person?.banner} seed={publicName} className={BANNER_SHAPE}>
            {leader && <Crown size={24} className="absolute left-3 top-3 text-amber-300 drop-shadow" aria-label="Энэ долоо хоногийн тэргүүлэгч" />}
          </ProfileBanner>
        }
      >
        <div className="relative px-4 pb-5 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <span className={`profile-ring relative -mt-14 shrink-0 rounded-full p-1.5 sm:-mt-16 ${leader ? 'ring-4 ring-amber-400' : ''}`}>
              <Avatar
                name={publicName.replace(/^@/, '')}
                photo={self ? self.profile.photo : pics[uid]?.photo}
                frame={self ? self.profile.frame : (pics[uid]?.frame ?? person?.frame)}
                size={104}
              />
            </span>
            {/* The badges in a row at the side, as Discord shows them; all of them, named, further down. */}
            {earned.length > 0 && (
              <span className="on-card mt-3 flex min-w-0 flex-wrap items-center gap-1 rounded-lg px-2 py-1 text-lg leading-none" role="img" aria-label={`${earned.length} амжилт`}>
                {earned.slice(0, 6).map((b) => (
                  <span key={b.id} aria-hidden title={b.name}>
                    {b.icon}
                  </span>
                ))}
                {earned.length > 6 && <span className="ml-0.5 text-xs font-medium text-neutral-300">+{earned.length - 6}</span>}
              </span>
            )}
          </div>
          <h1 className="mt-3 max-w-full break-words text-2xl font-bold">
            <LooksName name={title} accent={person?.accent} mood={person?.mood} />
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-400">
            {real && real !== publicName && <span>{publicName}</span>}
            {className ? (
              <span className="on-card rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-300">{className} анги</span>
            ) : (
              self && cls && classes === null && <Pulse className="h-5 w-16 rounded-full" />
            )}
          </p>
          <TitleChip id={person?.title} className="mt-2" />
          {top > 0 && top <= 3 && (
            <p className={`mt-3 w-fit rounded-full px-3 py-1 text-sm font-medium ${PLACES[top as 1 | 2 | 3].block} ${PLACES[top as 1 | 2 | 3].text}`}>
              {leader ? `Энэ долоо хоногийн тэргүүлэгч · ${sumRank[0].score} оноо` : `«Шилдэг оноогоор» ${top}-р байр · ${sumRank[top - 1].score} оноо`}
            </p>
          )}
          {person?.about && (
            <div className="on-card mt-3 rounded-xl px-3 py-2.5">
              <p className="text-xs font-semibold text-neutral-300">Миний тухай</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{person.about}</p>
            </div>
          )}

          {self && !badgesIn ? (
            <div className="mt-5 h-11">
              <Pulse className="h-full w-full rounded-xl" />
            </div>
          ) : self && earned.length > 0 ? (
            <FoldedBadges earned={earned} />
          ) : (
            person && (
              <div className="mt-5">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Award size={18} className="text-amber-300" /> Амжилтууд{' '}
                  <span className="text-sm font-normal text-neutral-400">
                    {earned.length}/{BADGES.length}
                  </span>
                </h2>
                {earned.length ? (
                  <BadgeList earned={earned} />
                ) : (
                  <p className="mt-1 text-sm text-neutral-400">{mine && !self ? 'Профайл хуудсаа нээхэд амжилтууд энд гарна.' : 'Одоогоор амжилт алга.'}</p>
                )}
              </div>
            )
          )}

          {(lb || gm) && (
            <div className="mt-5" data-medals>
              <h2 className="flex items-center gap-2 font-semibold">
                <MedalIcon size={18} className="text-amber-300" /> Медалиуд{' '}
                {!!medals?.length && <span className="text-sm font-normal text-neutral-400">{medals.length}</span>}
              </h2>
              {!medals ? (
                <p className="mt-1 text-sm">
                  <Pulse className="h-4 w-44" />
                </p>
              ) : medals.length ? (
                <MedalCase medals={medals} detail={!!self} first={self ? 3 : undefined} />
              ) : (
                <p className="mt-1 text-sm text-neutral-400">Одоогоор медаль аваагүй байна.</p>
              )}
            </div>
          )}

          {mine && !self && (
            <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-neutral-400">
              Бусдад таны профайл ингэж харагдана.
              <Link href="/profile?edit=1" className="on-card inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium text-neutral-200 hover:brightness-125">
                <Pencil size={14} /> Засах
              </Link>
            </p>
          )}
        </div>
      </ProfileCard>

      {places.length > 0 && (
        <section className="rounded-2xl bg-neutral-900 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Trophy size={18} className="text-amber-300" /> Энэ долоо хоногийн leaderboard
          </h2>
          <ul className="mt-3 divide-y divide-neutral-800">
            {places.map(({e, place, of}) => (
              <li key={e.test} className="flex items-center gap-3 py-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${place <= 3 ? PLACES[place as 1 | 2 | 3].badge : 'bg-neutral-800 text-neutral-300'}`}
                >
                  {place}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{testInfo(e.test)?.title}</span>
                  <span className="block text-xs text-neutral-500">
                    {of} сурагчаас {place}-р байр · {formatDuration(e.seconds)}
                    {e.at ? ` · ${dayLabel(e.at)}` : ''}
                  </span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="block font-semibold">
                    {e.score}/{e.total}
                  </span>
                  <span className="block text-xs text-neutral-400">{percentOf(e)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {self?.below}
    </div>
  );
}
