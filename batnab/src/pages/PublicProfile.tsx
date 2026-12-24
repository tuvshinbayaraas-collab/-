import {useState, type ReactNode} from 'react';
import {ArrowLeft, Crown, EyeOff, Pencil, Swords, Trophy} from 'lucide-react';
import Avatar from '../components/Avatar';
import ProfileBanner, {BANNER_SHAPE} from '../components/ProfileBanner';
import {ProfileCard} from '../components/ProfileCard';
import {LooksName} from '../components/Looks';
import Achievements, {ProfileTags} from '../components/Showcase';
import {useEarned} from '../components/Badges';
import {ChallengeSheet} from '../components/Duels';
import {CenterNote, LockedNote} from '../components/Notices';
import {overall, PLACES, percentOf, ranking, usePics, useWeekBoard, type Medal} from '../lib/leaderboard';
import {useMedals} from '../lib/medals';
import {formatDuration} from '../lib/attempt';
import {useClasses} from '../lib/classes';
import {useRoster} from '../lib/lead';
import {useLive} from '../lib/live';
import {personOf, usePerson} from '../lib/people';
import {Link} from '../lib/router';
import {dayLabel} from '../lib/time';
import {useSession, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {liveStreak, useStats, useStreakOf} from '../lib/stats';
import {TESTS, testInfo} from '../tests';
import Loading from '../components/Loading';

/**
 * /u/{uid}: a student's profile as others see it, one card as on Discord (their banner, colours and effect) — picture
 * and frame, name (the real one to classmates and the teacher, else the nickname or login name), class, «Зорилго» and
 * «Дуртай сэдэв», «Миний тухай», the 4 medals and badges they show (all of them under one line); then this week's places on the leaderboard. Open to every signed-in student, unless they hide it (then only what the leaderboard
 * shows).
 *
 * Their own (`self`) is drawn at once from the saved session: the card, the name (the real one, from their own profile), the
 * picture. What is still on its way (the class's name, the badges, the medals, the leaderboard) comes after: a pulse in its
 * place, never a sentence that may turn out wrong.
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

/** Their own achievements: the badges as worked out here (the directory gets them from the same, a moment later, and has none while the profile is hidden). */
function MyAchievements({uid, pins, medals}: {uid: string; pins?: string; medals: Medal[] | null}) {
  const earned = useEarned(uid);
  return <Achievements pins={pins} medals={medals} badges={earned?.all ?? null} withMedals mine self />;
}

export default function PublicProfile({uid, self}: {uid: string; self?: Self}) {
  const session = useSession();
  const settings = useSettings();
  const allowed = session.ready && !!session.user && (session.admin || (!!session.profile && !session.profile.disabled));
  const lb = allowed && !!settings?.leaderboard;
  const copy = usePerson(allowed ? uid : undefined);
  // Their own: what they have now, at once (the directory's copy may be a moment behind, or gone while it's hidden).
  const person = self ? personOf(uid, self.profile, []) : copy;
  const pics = usePics(allowed && !self ? [uid] : []);
  const myClass = session.admin ? undefined : session.profile?.class;
  const roster = useRoster(allowed && !self ? myClass : undefined);
  const everyone = useLive(allowed && session.admin ? 'classRoster' : null, (v) => (v ?? {}) as Record<string, Record<string, string>>);
  const classes = useClasses();
  const board = useWeekBoard(lb);
  // The games' medals while the games are open (their own, always).
  const gm = allowed && (!!settings?.games || !!self);
  const medals = useMedals(uid, lb || !!self, gm);
  // The streak going on: their own from what the page has, another's while they are in the directory.
  const own = useStats(self ? uid : undefined);
  const theirs = useStreakOf(self || !person ? undefined : uid);
  const streak = self ? liveStreak(own) : theirs;
  const [duel, setDuel] = useState(false);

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
        <p className="text-sm text-neutral-400">Нуусан эсвэл байхгүй болсон байна.</p>
        <Link href="/people" className="hit mt-3 inline-block text-blue-400 hover:underline">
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
  // A classmate can be invited to a duel from here, while the games are open.
  const rival = !self && !mine && !session.admin && !!settings?.games && !!cls && cls === myClass && !!roster?.[uid];

  return (
    <div className="mx-auto max-w-xl space-y-4 py-4 sm:py-6">
      {self ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2" data-profile-view>
          <p className="type-sub min-w-0 flex-[1_1_9rem]">
            {self.profile.prefs?.profileHidden ? (
              <span className="flex items-center gap-1.5">
                <EyeOff size={15} className="shrink-0" /> Профайлаа нуусан тул бусад харахгүй.
              </span>
            ) : (
              'Бусдад ингэж харагдана.'
            )}
          </p>
          <button type="button" onClick={self.onEdit} aria-label="Профайл засах" className="btn btn-quiet">
            <Pencil size={16} aria-hidden /> Засах
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => history.back()} className="hit type-sub inline-flex items-center gap-1 hover:text-neutral-200">
          <ArrowLeft size={16} /> Буцах
        </button>
      )}
      {self?.top}
      {/* One card, as on Discord: the banner whole, the picture over its edge, the name, «Миний тухай», the medals and
          badges; in the student's colours, their effect over it. */}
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
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
            <span className={`profile-ring relative -mt-14 inline-block rounded-full p-1.5 sm:-mt-16 ${leader ? 'ring-4 ring-amber-400' : ''}`}>
              <Avatar
                name={publicName.replace(/^@/, '')}
                photo={self ? self.profile.photo : pics[uid]?.photo}
                frame={self ? self.profile.frame : (pics[uid]?.frame ?? person?.frame)}
                size={104}
              />
            </span>
            {rival && (
              <button type="button" onClick={() => setDuel(true)} className="btn btn-main" aria-label={`${title}: Duel-д урих`} data-profile-duel>
                <Swords size={18} aria-hidden /> Duel
              </button>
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
          <ProfileTags title={person?.title} goal={person?.goal} fav={person?.fav} streak={streak} />
          {top > 0 && top <= 3 && (
            <p className={`mt-3 w-fit rounded-full px-3 py-1 text-sm font-medium ${PLACES[top as 1 | 2 | 3].block} ${PLACES[top as 1 | 2 | 3].text}`}>
              {leader ? `Энэ долоо хоногийн тэргүүлэгч · ${sumRank[0].score} оноо` : `Шилдэг оноогоор ${top}-р байр · ${sumRank[top - 1].score} оноо`}
            </p>
          )}
          {person?.about && (
            <div className="on-card mt-3 rounded-xl px-3 py-2.5">
              <p className="text-xs font-semibold text-neutral-300">Миний тухай</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{person.about}</p>
            </div>
          )}

          {self ? (
            <MyAchievements uid={uid} pins={person?.pins} medals={medals} />
          ) : (
            // The medals while the leaderboard or the games are open.
            <Achievements pins={person?.pins} medals={lb || gm ? medals : []} badges={person?.badges ?? []} withMedals={lb || gm} withBadges={!!person} mine={mine} self={false} />
          )}

          {mine && !self && (
            <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-neutral-400">
              Бусдад ингэж харагдана.
              <Link href="/profile?edit=1" className="btn btn-quiet">
                <Pencil size={14} /> Засах
              </Link>
            </p>
          )}
        </div>
      </ProfileCard>

      {places.length > 0 && (
        <section className="card">
          <h2 className="type-section flex items-center gap-2">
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
      {duel && session.user && <ChallengeSheet me={session.user.uid} roster={roster} to={uid} only onClose={() => setDuel(false)} />}
    </div>
  );
}
