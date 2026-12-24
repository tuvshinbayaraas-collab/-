import {
  AtSign,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  MessageSquareText,
  Plus,
  RotateCcw,
  Target,
  X,
} from 'lucide-react';
import {useEffect, useState, type FormEvent, type ReactNode} from 'react';
import Activity from '../components/Activity';
import Avatar from '../components/Avatar';
import {ColorPanel, ColorSheet, PatternGrid, RingGrid, startPair} from '../components/ColorMaker';
import {accentVars, LooksName, TitleChip} from '../components/Looks';
import ProfileBanner, {BANNER_SHAPE} from '../components/ProfileBanner';
import {ProfileCard, ProfileEffect, themeVars} from '../components/ProfileCard';
import {keepLook, prevOf, PrevRow, Pulse, SaveRow, Tabs, useGate, WAIT, wear, Why, type Saved} from '../components/ProfileParts';
import {BadgeGrid, useBadgeFacts, useEarned} from '../components/Badges';
import {InactiveNote, LockedNote} from '../components/Notices';
import PageHeader from '../components/PageHeader';
import PasswordSheet from '../components/PasswordSheet';
import PhotoPicker from '../components/PhotoPicker';
import {ProgressChart, useWeeks} from '../components/Progress';
import Sheet from '../components/Sheet';
import {PIN_GRID, PinArt, pinName, pinSays, ProfileTags} from '../components/Showcase';
import Track from '../components/Track';
import {saveBanner, saveFrame, saveLooks, saveNickname, savePhoto, saveShown, saveStyle} from '../lib/accounts';
import {ACCENTS, accentOf, MOODS, titleOf} from '../lib/looks';
import {DEFAULT_RING, ownId, parseOwn} from '../lib/own';
import {DEFAULT_PATTERN} from '../lib/ownBanner';
import {keepPair} from '../lib/ownPairs';
import {EFFECTS, effectOf, isOpenTo, THEMES, themeOf, type Effect, type Theme} from '../lib/themes';
import {offered} from '../lib/ayan';
import {lookOf, sameLook, SETS} from '../lib/looksets';
import {ALL_BADGES, liveStreak, useStats} from '../lib/stats';
import {bannerOf} from '../lib/bannerArt';
import {BANNERS, type Banner} from '../lib/banners';
import {FRAMES, frameOf, isOpen, mine, type Frame} from '../lib/frames';
import {useClasses} from '../lib/classes';
import {useKeys} from '../lib/keys';
import {medalPeriod, publicName, refreshMine} from '../lib/leaderboard';
import {useMedals} from '../lib/medals';
import {ABOUT_MAX, saveAbout, syncMine} from '../lib/people';
import {keepPrev} from '../lib/profilePrev';
import {useMyResults} from '../lib/results';
import {favText, GOALS, goalText, PINS_MAX, pinnable, pinsOf, showcased, type Pin} from '../lib/showcase';
import {SKILLS} from '../tests/skills';
import {navigate, useLocation} from '../lib/router';
import {authError, shownName, useSession, type Profile as ProfileData} from '../lib/session';
import Loading from '../components/Loading';
import PublicProfile from './PublicProfile';

const field = 'w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 outline-none focus:border-blue-500';
const card = 'rounded-2xl bg-neutral-900';

type Status = {ok: boolean; text: string} | null;
type Open = 'set' | 'color' | 'nickname' | 'password' | 'frame' | 'banner' | 'looks' | 'style' | 'about' | 'pins' | 'goal' | 'fav' | null;

// «Профайл засах» pressed on the profile as others see it: «Болсон» goes back to it (else it is opened).
let fromView = false;

/**
 * /profile: a student first sees their profile as others see it (PublicProfile), «Профайл засах» on top. That opens
 * /profile?edit=1: the card as others see it (a tap changes the picture), tiles showing what is picked for how it
 * looks, then rows for the rest; each opens its own sheet (from the bottom on a phone). The teacher's is only that.
 */
export default function Profile() {
  const session = useSession();
  const {profile} = session;
  const editing = useLocation().query.has('edit');
  const [open, setOpen] = useState<Open>(null);
  // The last change, with «Буцаах» to put back what was there before.
  const [changed, setChanged] = useState<{text: string; undo: () => Promise<unknown>} | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [undoErr, setUndoErr] = useState('');
  const gate = useGate();
  const saved: Saved = (text, undo) => (setChanged({text, undo}), setUndoErr(''));
  // Back to the view (or the browser's back): no sheet left open for next time.
  useEffect(() => {
    if (!editing) setOpen(null);
  }, [editing]);
  if (!session.ready) return <Loading />;
  if (!session.user) return <LockedNote />;
  if (!profile || profile.disabled) return <InactiveNote blocked={!!profile?.disabled} />;

  const nickname = profile.nickname?.trim();
  const undoBar = changed && (
    <div role="status" className={`${card} flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm`} data-profile-undo>
      <Check size={18} className="shrink-0 text-green-400" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{changed.text}</span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          disabled={undoing}
          onClick={async () => {
            if (!gate.go()) return;
            setUndoing(true);
            setUndoErr('');
            try {
              await changed.undo();
              setChanged(null);
            } catch (e) {
              // Kept, so it can be tried again.
              setUndoErr((e as Error).message);
            }
            setUndoing(false);
          }}
          className="hit flex items-center gap-1.5 rounded-full bg-neutral-800 px-3.5 py-1.5 font-semibold hover:bg-neutral-700"
        >
          <RotateCcw size={15} /> {undoing ? 'Буцааж байна…' : 'Буцаах'}
        </button>
        <button type="button" onClick={() => setChanged(null)} aria-label="Хаах" className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-800">
          <X size={18} />
        </button>
      </span>
      {gate.said && (
        <p role="status" className="w-full text-sm text-amber-300">
          {WAIT}
        </p>
      )}
      {undoErr && <p className="w-full text-xs text-red-400 [overflow-wrap:anywhere]">Буцааж чадсангүй: {undoErr}</p>}
    </div>
  );
  if (!session.admin && !editing)
    return (
      <PublicProfile
        uid={session.user.uid}
        self={{
          profile,
          onEdit: () => {
            fromView = true;
            navigate('/profile?edit=1');
          },
          top: undoBar,
          below: (
            <>
              <p className="type-sub pt-2">Доорхыг зөвхөн чи харна.</p>
              <Growth uid={session.user.uid} />
            </>
          ),
        }}
      />
    );
  const about = profile.about?.trim();
  const looks = [accentOf(profile.accent)?.name, MOODS.find((x) => x.id === profile.mood)?.emoji, titleOf(profile.title)?.name].filter(Boolean).join(' · ');
  const style = [themeOf(profile.theme)?.name, effectOf(profile.effect)?.name].filter(Boolean).join(' · ');
  return (
    <div className="mx-auto max-w-xl space-y-3 py-3 sm:py-6">
      <PageHeader
        title={session.admin ? 'Миний профайл' : 'Профайл засах'}
        side={
          !session.admin && (
            <button
              type="button"
              onClick={() => {
                if (fromView) {
                  fromView = false;
                  history.back();
                } else navigate('/profile');
              }}
              className="btn btn-main"
              data-profile-done
            >
              <Check size={16} /> Болсон
            </button>
          )
        }
      />
      {undoBar}
      <Identity profile={profile} onSaved={saved} />
      {!session.admin && <Completeness profile={profile} />}

      <section aria-labelledby="profile-looks">
        <h2 id="profile-looks" className="type-section">
          Харагдах байдал
        </h2>
        {/* Two columns; one where they would be too narrow (a small phone, large text). */}
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(8rem,calc(50%-0.25rem))),1fr))] gap-2">
          {!session.admin && <SetsTile onClick={() => setOpen('set')} />}
          {!session.admin && <ColorTile profile={profile} onClick={() => setOpen('color')} />}
          <Tile label="Frame" value={frameOf(profile.frame)?.name} round onClick={() => setOpen('frame')}>
            <Avatar name={shownName(profile)} photo={profile.photo} frame={profile.frame} size={40} />
          </Tile>
          <Tile label="Banner" value={bannerOf(profile.banner)?.name} onClick={() => setOpen('banner')}>
            <ProfileBanner id={profile.banner} className="h-10 w-full rounded-xl" />
          </Tile>
          {!session.admin && (
            <Tile label="Нэрийн өнгө" value={looks} onClick={() => setOpen('looks')}>
              <span className="min-w-0 text-center text-base font-bold leading-tight [overflow-wrap:anywhere]">
                <LooksName name={shownName(profile)} accent={profile.accent} mood={profile.mood} />
              </span>
            </Tile>
          )}
          {!session.admin && (
            <Tile label="Картын өнгө" value={style} onClick={() => setOpen('style')}>
              <span className={`relative block h-10 w-full overflow-hidden rounded-xl ${themeOf(profile.theme) ? 'profile-theme' : 'bg-neutral-800'}`} style={themeVars(profile.theme)}>
                <ProfileEffect id={profile.effect} count={6} />
              </span>
            </Tile>
          )}
          {!session.admin && <PinsTile uid={session.user.uid} profile={profile} onClick={() => setOpen('pins')} />}
        </div>
      </section>

      <section aria-labelledby="profile-info">
        <h2 id="profile-info" className="type-section">
          Мэдээлэл
        </h2>
        <div className="rows mt-1">
          <Row icon={<AtSign size={18} />} label="Nickname" value={nickname} onClick={() => setOpen('nickname')} />
          {/* Its first sentence, whole: the rest is in its sheet. */}
          {!session.admin && <Row icon={<MessageSquareText size={18} />} label="Миний тухай" value={about?.split(/(?<=[.!?…])\s/)[0]} onClick={() => setOpen('about')} />}
          {!session.admin && <Row icon={<Target size={18} />} label="Зорилго" value={goalText(profile.goal)} onClick={() => setOpen('goal')} />}
          {!session.admin && <Row icon={<BookOpen size={18} />} label="Дуртай сэдэв" value={favText(profile.fav)} onClick={() => setOpen('fav')} />}
          <Row icon={<KeyRound size={18} />} label="Нууц үг" value={<span className="tracking-widest">••••••</span>} onClick={() => setOpen('password')} />
        </div>
      </section>
      {open === 'set' && <SetSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'color' && <ColorSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'nickname' && <NicknameSheet key={session.user.uid} uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'password' && <PasswordSheet onClose={() => setOpen(null)} />}
      {open === 'frame' && <FrameSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'banner' && <BannerSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'about' && <AboutSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'looks' && <LooksSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'style' && <StyleSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'pins' && <PinsSheet uid={session.user.uid} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />}
      {open === 'goal' && (
        <ChoiceSheet
          field="goal"
          title="Зорилго"
          sub="ЭЕШ-д авах гэсэн оноо."
          options={GOALS.map((g) => [g, goalText(g)!])}
          profile={profile}
          onClose={() => setOpen(null)}
          onSaved={saved}
        />
      )}
      {open === 'fav' && (
        <ChoiceSheet field="fav" title="Дуртай сэдэв" sub="" options={Object.entries(SKILLS)} profile={profile} onClose={() => setOpen(null)} onSaved={saved} />
      )}
    </div>
  );
}

/** The days worked, the badge to go for next (and all of them), then the progress chart. */
function Growth({uid}: {uid: string}) {
  const results = useMyResults();
  const keys = useKeys(results ? results.map((r) => r.test) : []);
  const weeks = useWeeks(uid, results, keys);
  const facts = useBadgeFacts(uid, results, keys);
  const stats = useStats(uid);
  return (
    <>
      <Activity uid={uid} />
      {/* All of them, how each is earned (the card above has those earned). */}
      {facts && stats && <BadgeGrid facts={facts} title="Бүх амжилт" streak={liveStreak(stats)} />}
      {weeks && <ProgressChart points={weeks} />}
    </>
  );
}

/** A setting on one line: what it is, what it is now («Нэмэх» while empty). */
function Row({icon, label, value, onClick}: {icon: ReactNode; label: string; value?: ReactNode; onClick: () => void}) {
  return (
    <button type="button" onClick={onClick} className="row w-full px-1 py-2.5 text-left hover:bg-neutral-800/60" data-row={label}>
      <span className="shrink-0 text-neutral-400" aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{label}</span>
        <span className={`min-w-0 text-sm [overflow-wrap:anywhere] ${value ? 'text-neutral-400' : 'font-medium text-blue-300'}`}>{value || 'Нэмэх'}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-neutral-500" aria-hidden />
    </button>
  );
}

/**
 * A part of how the profile looks: a small picture of what is picked (`children`), its name and the pick's name.
 * Nothing picked: a dashed space and «Нэмэх».
 */
function Tile({label, value, round, onClick, children}: {label: string; value?: string; round?: boolean; onClick: () => void; children: ReactNode}) {
  return (
    <button type="button" onClick={onClick} aria-label={value ? `${label}: ${value}, солих` : `${label}: Нэмэх`} className="card flex min-w-0 flex-col gap-1.5 p-2.5 text-left hover:bg-neutral-800" data-tile={label}>
      <span className="flex min-h-10 w-full items-center" aria-hidden>
        {value ? (
          children
        ) : (
          <span className={`flex h-10 items-center justify-center border-2 border-dashed border-neutral-700 text-neutral-500 ${round ? 'w-10 rounded-full' : 'w-full rounded-xl'}`}>
            <Plus size={18} />
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight">{label}</span>
        <span className={`block text-xs [overflow-wrap:anywhere] ${value ? 'text-neutral-400' : 'font-medium text-blue-300'}`}>{value || 'Нэмэх'}</span>
      </span>
    </button>
  );
}

/** A student's medals and badges, as a pick of the Showcase is made from them (`all`: null while they are on their way). */
function useMyPins(uid: string): {all: Pin[] | null; badges?: string[]} {
  const medals = useMedals(uid, true);
  const earned = useEarned(uid);
  return {all: medals && earned ? pinnable(medals, earned.all) : null, badges: earned?.all};
}

/** The ready looks: a few of their banners, one over the other. */
function SetsTile({onClick}: {onClick: () => void}) {
  return (
    <button type="button" onClick={onClick} className="card flex min-w-0 flex-col gap-1.5 p-2.5 text-left hover:bg-neutral-800" data-tile="Бэлэн загвар">
      <span className="flex h-9 items-center -space-x-3" aria-hidden>
        {SETS.slice(0, 5).map((s) => (
          <span key={s.id} className="h-8 w-8 rounded-full ring-2 ring-neutral-900" style={{background: bannerOf(s.look.banner)?.bg, backgroundSize: 'cover'}} />
        ))}
      </span>
      <span className="text-sm font-semibold leading-tight">Бэлэн загвар</span>
    </button>
  );
}

/** Colours of one's own (components/ColorMaker): the two worn now, or every colour there is. */
function ColorTile({profile, onClick}: {profile: ProfileData; onClick: () => void}) {
  const own = [profile.theme, profile.banner, profile.frame, profile.accent].map(parseOwn).find(Boolean);
  return (
    <button type="button" onClick={onClick} className="card flex min-w-0 flex-col gap-1.5 p-2.5 text-left hover:bg-neutral-800" data-tile="Өөрийн өнгө">
      <span
        className="block h-9 w-full rounded-xl"
        style={{background: own ? bannerOf(ownId(own.a, own.b, 'glow'))!.bg : 'linear-gradient(90deg, #f43f5e, #fb923c, #facc15, #4ade80, #22d3ee, #6366f1, #d946ef)'}}
        aria-hidden
      />
      <span className="text-sm font-semibold leading-tight">Өөрийн өнгө</span>
    </button>
  );
}

/**
 * The ready looks (lib/looksets): the profile's own card in the one picked, on top; under it all of them, small. Saved at
 * once; every part's own sheet then offers what was there before («Өмнөх нь»), as after a change of its own.
 */
function SetSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const was = lookOf(profile);
  const worn = SETS.find((s) => sameLook(s.look, was)) ?? null;
  const [pick, setPick] = useState(worn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = shownName(profile);
  const shown = pick?.look ?? was;
  const save = async () => {
    if (!pick || !gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await wear(profile, pick.look);
      keepLook(uid, profile, was);
      onSaved(`Загвар: ${pick.name}.`, async () => {
        await wear(profile, was);
        keepLook(uid, profile, pick.look);
      });
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title="Бэлэн загвар" onClose={onClose} stay>
      <div className="sheet-top">
        <ProfileCard as="div" theme={shown.theme} effect={shown.effect} className="rounded-2xl" banner={<ProfileBanner id={shown.banner} seed={publicName(profile)} className="aspect-[4/1] w-full" />}>
          <div className="relative flex flex-wrap items-end gap-x-3 px-4 pb-3" data-set-preview={pick?.id ?? ''}>
            <span className="profile-ring -mt-8 inline-block shrink-0 rounded-full p-1">
              <Avatar name={name} photo={profile.photo} frame={shown.frame} size={64} />
            </span>
            <span className="min-w-[7rem] flex-1 pt-1 text-lg font-bold leading-tight [overflow-wrap:anywhere]">
              <LooksName name={name} accent={shown.accent} mood={profile.mood} />
            </span>
          </div>
        </ProfileCard>
      </div>
      <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-2" role="group" aria-label="Бэлэн загвар">
        {SETS.map((s) => {
          const on = pick?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setPick(s)}
              aria-pressed={on}
              className={`relative rounded-2xl border p-1 text-left ${on ? 'border-blue-400 bg-blue-500/10' : 'border-transparent hover:bg-neutral-800/60'}`}
              data-set={s.id}
            >
              <ProfileCard as="div" theme={s.look.theme} effect={s.look.effect} count={5} className="rounded-xl" banner={<ProfileBanner id={s.look.banner} className="aspect-[4/1] w-full" />}>
                <span className="relative flex items-center gap-2 px-2 pb-2">
                  <span className="profile-ring -mt-3 inline-block shrink-0 rounded-full p-0.5">
                    <Avatar name={name} photo={profile.photo} frame={s.look.frame} size={32} />
                  </span>
                  <span className="min-w-0 pt-1 text-sm font-bold leading-tight">
                    <LooksName name={s.name} accent={s.look.accent} />
                  </span>
                </span>
              </ProfileCard>
              {on && (
                <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-black">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <SaveRow stay busy={busy} same={!pick || pick.id === worn?.id} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}

/** The Showcase, the whole width under the other tiles: the four places as the card shows them, a dashed one empty. */
function PinsTile({uid, profile, onClick}: {uid: string; profile: ProfileData; onClick: () => void}) {
  const {all} = useMyPins(uid);
  const {list, chosen} = showcased(profile.pins, all ?? []);
  const says = !all ? '' : chosen ? `${list.length} сонгосон` : list.length ? 'Автоматаар' : 'Нэмэх';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={!all ? 'Showcase: солих' : list.length ? `Showcase: ${list.map(pinName).join(', ')}, солих` : 'Showcase: Нэмэх'}
      className="card col-span-full flex min-w-0 flex-col gap-1.5 p-2.5 text-left hover:bg-neutral-800"
      data-tile="Showcase"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-semibold leading-tight">Showcase</span>
        <span className={`text-xs ${says === 'Нэмэх' ? 'font-medium text-blue-300' : 'text-neutral-400'}`}>{says}</span>
      </span>
      <span className={PIN_GRID} aria-hidden>
        {Array.from({length: PINS_MAX}, (_, i) =>
          list[i] ? (
            <span key={list[i].key} className="flex h-11 items-center justify-center" data-slot={list[i].key}>
              <PinArt pin={list[i]} size={44} />
            </span>
          ) : !all ? (
            <Pulse key={i} className="h-11 rounded-xl" />
          ) : (
            <span key={i} className="flex h-11 items-center justify-center rounded-xl border-2 border-dashed border-neutral-700 text-neutral-500" data-slot="">
              <Plus size={16} />
            </span>
          ),
        )}
      </span>
    </button>
  );
}

/**
 * The Showcase: the four places on top, what they have earned under them. A tap puts one in the first free place or takes it
 * out; a tap on a place picks it, to move left or right. None chosen: the card fills the places itself (lib/showcase).
 */
function PinsSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const {all, badges} = useMyPins(uid);
  const was = pinsOf(profile.pins);
  const [picks, setPicks] = useState(was);
  const [at, setAt] = useState<string | null>(null);
  // Why the last tap did nothing, in one line.
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const by = new Map((all ?? []).map((p) => [p.key, p]));
  // Only what they really have (a medal can be taken back).
  const real = (keys: string[]) => (all ? keys.filter((k) => by.has(k)) : keys);
  const now = real(picks);
  const same = now.join() === real(was).join();
  const spot = at ? now.indexOf(at) : -1;
  const toggle = (key: string) => {
    setSaid('');
    if (now.includes(key)) {
      setPicks(now.filter((k) => k !== key));
      if (at === key) setAt(null);
    } else if (now.length >= PINS_MAX) setSaid('4 болсон. Эхлээд нэгийг нь ав.');
    else setPicks([...now, key]);
  };
  const move = (by1: -1 | 1) => {
    const to = spot + by1;
    if (to < 0 || to >= now.length) return setSaid(by1 < 0 ? 'Эхний нүдэнд байна.' : 'Сүүлийн нүдэнд байна.');
    setSaid('');
    const next = [...now];
    [next[spot], next[to]] = [next[to], next[spot]];
    setPicks(next);
  };
  const apply = async (keys: string[]) => {
    const pins = keys.join(',') || undefined;
    await saveShown('pins', pins ?? null);
    // With the badges as they are now, so a picked one shows to others at once.
    await syncMine({...profile, pins}, badges).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(now);
      onSaved(now.length ? 'Showcase хадгалагдлаа.' : 'Showcase автоматаар гарна.', () => apply(was));
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  const moveBtn = (ok: boolean) => `btn btn-quiet ${ok ? '' : 'text-neutral-500'}`;
  return (
    <Sheet title="Showcase" sub="4 хүртэл медаль, амжилт сонгоно." onClose={onClose}>
      <ul className={PIN_GRID} aria-label="Showcase" data-pin-slots>
        {Array.from({length: PINS_MAX}, (_, i) => {
          const p = by.get(now[i]);
          return (
            <li key={p?.key ?? i} className="min-w-0">
              {p ? (
                <button
                  type="button"
                  onClick={() => (setAt(at === p.key ? null : p.key), setSaid(''))}
                  aria-pressed={at === p.key}
                  aria-label={`${i + 1}-р нүд: ${pinName(p)}`}
                  className={`flex h-20 w-full items-center justify-center rounded-xl border-2 ${at === p.key ? 'border-blue-400 bg-blue-500/10' : 'border-transparent bg-neutral-800/60'}`}
                  data-place={p.key}
                >
                  <PinArt pin={p} size={52} />
                </button>
              ) : (
                <span className="flex h-20 items-center justify-center rounded-xl border-2 border-dashed border-neutral-700 text-sm text-neutral-500" data-place="">
                  {i + 1}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {spot >= 0 ? (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => move(-1)} aria-disabled={spot === 0 || undefined} className={moveBtn(spot > 0)}>
            <ChevronLeft size={16} aria-hidden /> Зүүн
          </button>
          <button type="button" onClick={() => move(1)} aria-disabled={spot === now.length - 1 || undefined} className={moveBtn(spot < now.length - 1)}>
            Баруун <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-neutral-400">{now.length ? 'Байрыг нь солих бол нүдэн дээр нь дар.' : 'Сонгоогүй бол сайн нь өөрөө гарна.'}</p>
      )}

      <h3 className="mt-4 text-sm font-semibold">Медаль, амжилт</h3>
      {!all ? (
        <Pulse className="mt-2 h-24 w-full rounded-xl" />
      ) : all.length ? (
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,6rem),1fr))] gap-2">
          {all.map((p) => {
            const n = now.indexOf(p.key);
            return (
              <li key={p.key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => toggle(p.key)}
                  aria-pressed={n >= 0}
                  aria-label={p.medal ? `${pinSays(p)}, ${medalPeriod(p.medal)}` : pinSays(p)}
                  className={`relative flex h-full w-full flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center ${n >= 0 ? 'border-blue-400 bg-blue-500/10' : 'border-neutral-800 hover:bg-neutral-800/60'}`}
                  data-pick={p.key}
                >
                  {n >= 0 && <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-black">{n + 1}</span>}
                  <span className="flex h-12 items-center">
                    <PinArt pin={p} size={p.medal ? 48 : 40} />
                  </span>
                  <span className="text-xs font-medium leading-tight [overflow-wrap:anywhere]">{pinName(p)}</span>
                  {p.medal && <span className="text-[11px] leading-tight text-neutral-400">{medalPeriod(p.medal)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-neutral-300">Анхны тестээ өгвөл эхний амжилт нээгдэнэ.</p>
      )}
      {/* At the foot of the sheet however long the list is, with why a tap did nothing. */}
      <div className="sticky -bottom-5 -mx-5 -mb-5 bg-neutral-900 px-5 pb-5 pt-1">
        {said && (
          <p role="status" className="mt-1 text-sm text-amber-300">
            {said}
          </p>
        )}
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
        <SaveRow busy={busy} same={same} gate={gate} onCancel={onClose} onSave={save} />
      </div>
    </Sheet>
  );
}

/** «Зорилго» and «Дуртай сэдэв»: one of a ready list, or none. */
function ChoiceSheet({field: key, title, sub, options, profile, onClose, onSaved}: {field: 'goal' | 'fav'; title: string; sub: string; options: [string, string][]; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const was = options.find(([id]) => id === profile[key])?.[0] ?? null;
  const [pick, setPick] = useState(was);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const apply = async (value: string | null) => {
    await saveShown(key, value);
    await syncMine({...profile, [key]: value ?? undefined}).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(pick);
      const name = options.find(([id]) => id === pick)?.[1];
      onSaved(name ? `${title}: ${name}.` : `${title} арилгалаа.`, () => apply(was));
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title={title} sub={sub} onClose={onClose}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
        {[[null, 'Сонгохгүй'] as const, ...options].map(([id, name]) => (
          <button
            key={id ?? 'none'}
            type="button"
            onClick={() => setPick(id)}
            aria-pressed={pick === id}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium ${pick === id ? 'border-blue-400 bg-blue-500/15 text-neutral-50' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
          >
            {name}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      <SaveRow busy={busy} same={pick === was} gate={gate} onCancel={onClose} onSave={save} />
    </Sheet>
  );
}

/**
 * The top of the profile card as others see it (PublicProfile), short: the banner, the picture over its edge, the name,
 * the class, the title, «Зорилго» and «Дуртай сэдэв»; in the student's colours, their effect over it. A tap on the picture changes it.
 */
function Identity({profile, onSaved}: {profile: ProfileData; onSaved: Saved}) {
  const [picking, setPicking] = useState(false);
  const earned = useEarned(useSession().user?.uid);
  const myClass = useClasses()?.find((c) => c.id === profile.class)?.name;
  const [status, setStatus] = useState<Status>(null);
  const gate = useGate();
  const name = shownName(profile);
  // Without a connection the change is kept on the device and sent once it's back; the sheet doesn't wait for that.
  const apply = (photo: string | null) => savePhoto(photo).then(() => refreshMine({...profile, photo: photo ?? undefined}).catch(() => {}));
  const save = async (photo: string | null) => {
    // (The sheet says it first, and stays open; this is the guard.)
    if (gate.wait) throw new Error(WAIT);
    const was = profile.photo ?? null;
    const write = apply(photo);
    const sent = await Promise.race([write.then(() => true), new Promise<false>((r) => setTimeout(() => r(false), 6000))]);
    // Sent: «Буцаах» puts the picture before back (it is gone otherwise).
    if (sent) {
      setStatus(null);
      onSaved(photo ? 'Зураг солигдлоо.' : 'Зураг арилгалаа.', () => apply(was));
    } else setStatus({ok: true, text: 'Интернэт орохоор хадгална.'});
    write.catch((e) => setStatus({ok: false, text: authError(e)}));
  };
  const pick = () => {
    setStatus(null);
    setPicking(true);
  };
  // The name as others see it: to classmates the real one first, then the nickname.
  const real = profile.class ? profile.name : undefined;
  const shown = publicName(profile);

  return (
    <ProfileCard theme={profile.theme} effect={profile.effect} className="rounded-2xl" banner={<ProfileBanner id={profile.banner} seed={shown} className="aspect-[3/1] w-full" />}>
      <div className="relative px-4 pb-3 sm:px-5">
        <button type="button" onClick={pick} aria-label="Зураг солих" className="relative -mt-11 flex max-w-full flex-wrap items-end gap-x-3 gap-y-1 rounded-full text-left">
          <span className="profile-ring shrink-0 rounded-full p-1.5">
            <Avatar name={name} photo={profile.photo} frame={profile.frame} size={80} />
          </span>
          <span className="on-card flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium">
            <Camera size={16} /> Зураг солих
          </span>
        </button>
        <p className="mt-2 break-words text-xl font-bold">
          <LooksName name={real ?? shown} accent={profile.accent} mood={profile.mood} />
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-400">
          {real && real !== shown && <span className="[overflow-wrap:anywhere]">{shown}</span>}
          {myClass && <span className="on-card rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-300">{myClass} анги</span>}
        </p>
        <ProfileTags title={profile.title} goal={profile.goal} fav={profile.fav} />
        {status && (
          <p className={`mt-3 flex items-center gap-1 text-sm ${status.ok ? 'text-green-400' : 'text-red-400'}`}>
            {status.ok && <Check size={16} />} {status.text}
          </p>
        )}
        {picking && <PhotoPicker name={name} photo={profile.photo} frame={profile.frame} earned={earned} wait={gate.wait ? WAIT : undefined} onSave={save} onClose={() => setPicking(false)} />}
      </div>
    </ProfileCard>
  );
}

/** How much of the profile is filled in (picture, frame, banner, «Миний тухай», nickname), one line. Gone at five. */
function Completeness({profile}: {profile: ProfileData}) {
  const parts = [profile.photo, frameOf(profile.frame), bannerOf(profile.banner), profile.about?.trim(), profile.nickname?.trim()];
  const done = parts.filter(Boolean).length;
  if (done === parts.length) return null;
  return (
    <p className="flex items-center gap-3 px-1 text-sm font-medium" data-profile-meter>
      <span className="shrink-0">
        Профайл {done}/{parts.length}
      </span>
      <Track value={done} total={parts.length} className="min-w-0 flex-1" />
    </p>
  );
}

type Kind = 'plain' | 'special' | 'own';
const KINDS = [
  ['plain', 'Энгийн'],
  ['special', 'Тусгай'],
  ['own', 'Өөрийн'],
] as const;
const kindOf = (id: string | null | undefined, earn: unknown): Kind => (parseOwn(id) ? 'own' : earn ? 'special' : 'plain');
/** Beside one's own colours the look on top stays in sight while they are tried. */
const stay = (own: boolean) => (own ? 'sheet-top' : '');

/** One's own two colours for one part of the profile (`id`): the ones it has, else the ones it last had here (another tab
 * looked at in between), else the ones the rest of the profile wears. */
function useOwn(profile: ProfileData, id: string | null, plain: string) {
  const o = parseOwn(id);
  const now = o && {a: o.a, b: o.b, style: o.style ?? plain};
  const [last, setLast] = useState(() => {
    const [a, b] = startPair(profile);
    return now ?? {a, b, style: plain};
  });
  return {...(now ?? last), keep: () => now && setLast(now)};
}

/**
 * The frames: the one picked shows big at the top (and small, as in a list, at the bottom); the plain ones, the special
 * ones and one's own two colours on three tabs. A special one not earned yet shows with a lock beside its name; a tap on
 * it says how to earn it.
 */
function FrameSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const earned = useEarned(uid);
  const gate = useGate();
  const now = frameOf(profile.frame)?.id ?? null;
  const [pick, setPick] = useState<string | null>(now);
  const [tab, setTab] = useState<Kind>(kindOf(now, frameOf(now)?.earn));
  const own = useOwn(profile, pick, DEFAULT_RING);
  const [why, setWhy] = useState<Frame | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = shownName(profile);
  const got = earned?.open ?? new Set<string>();
  const open = (f: Frame) => isOpen(f, got, !!profile.lead);
  const picked = frameOf(pick);
  const turn = (to: Kind) => {
    own.keep();
    setTab(to);
    setWhy(null);
    if (to === 'own') setPick(ownId(own.a, own.b, own.style));
  };
  // The one before the last change, while it can still be worn.
  const before = prevOf(uid, 'frame');
  const prev = before ? (frameOf(before.frame)?.id ?? null) : undefined;
  const prevOk = prev === null || (!!prev && open(frameOf(prev)!));
  const apply = async (id: string | null) => {
    await saveFrame(id);
    await refreshMine({...profile, frame: id ?? undefined}).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(pick);
      keepPrev(uid, 'frame', {frame: now});
      if (parseOwn(pick)) keepPair(uid, own.a, own.b);
      onSaved(`Frame: ${picked?.name ?? 'байхгүй'}.`, async () => {
        await apply(now);
        keepPrev(uid, 'frame', {frame: pick});
      });
      onClose();
    } catch (e) {
      setError(/permission/i.test((e as Error).message) ? 'Энэ frame нээгдээгүй байна.' : authError(e));
      setBusy(false);
    }
  };
  const option = (f: Frame | null) => {
    const id = f?.id ?? null;
    // Not locked or open until what the student has earned has come: a tap then says it is being looked up.
    const shut = !!earned && !!f && !open(f);
    const checking = !earned && !!f?.earn;
    const on = pick === id;
    return (
      <button
        key={id ?? 'none'}
        type="button"
        onClick={() => (shut || checking ? setWhy(f) : (setPick(id), setWhy(null)))}
        aria-pressed={on}
        aria-label={`${f?.name ?? 'Байхгүй'}${shut ? ' (түгжээтэй)' : ''}`}
        className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-1 pb-2.5 pt-4 ${on ? 'border-blue-400 bg-blue-500/10' : 'border-transparent hover:bg-neutral-800/60'}`}
      >
        {on && (
          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-black">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        <Avatar name={name} photo={profile.photo} frame={id} size={64} />
        <span className={`mt-1 text-center text-sm font-medium leading-snug ${shut ? 'text-neutral-300' : 'text-neutral-100'}`}>
          {f?.name ?? 'Байхгүй'}
          {shut && <Lock size={13} className="ml-1 inline text-neutral-400" />}
        </span>
        {id === now && <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-200">Одоогийн</span>}
        {id === prev && id !== now && <span className="rounded-full bg-neutral-700 px-2 py-0.5 text-[11px] font-semibold text-neutral-200">Өмнөх</span>}
      </button>
    );
  };
  return (
    <Sheet title="Frame" onClose={onClose} stay>
      {/* The one picked, as it will look. */}
      <div className={stay(tab === 'own')}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-neutral-800/50 p-4">
          <span className="shrink-0 p-2">
            <Avatar name={name} photo={profile.photo} frame={pick} size={88} />
          </span>
          {/* (With big text the words go under the picture.) */}
          <span className="min-w-[6rem] flex-1 border-l border-neutral-700 pl-4">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold">{picked?.name ?? 'Байхгүй'}</span>
              <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-200">Сонгосон</span>
            </span>
          </span>
        </div>
      </div>
      {prev !== undefined && prevOk && prev !== pick && (
        <PrevRow
          text={frameOf(prev)?.name ?? 'Байхгүй'}
          onPick={() => {
            setPick(prev);
            setTab(kindOf(prev, frameOf(prev)?.earn));
            setWhy(null);
          }}
        />
      )}

      <Tabs value={tab} items={KINDS} onChange={turn} />

      {tab === 'own' ? (
        <div className="mt-3 space-y-3">
          <RingGrid a={own.a} b={own.b} value={own.style} name={name} photo={profile.photo} onChange={(style) => setPick(ownId(own.a, own.b, style))} />
          <ColorPanel a={own.a} b={own.b} uid={uid} photo={profile.photo} onChange={(a, b) => setPick(ownId(a, b, own.style))} />
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {/* «Байхгүй» on both tabs: a frame is taken off from wherever one looks. */}
          {[option(null), ...FRAMES.filter((f) => (tab === 'plain' ? !f.earn : !!f.earn && (offered(f, got) || f.id === now))).map((f) => option(mine(f, got)))]}
        </div>
      )}
      {why?.earn && !open(why) && <Why earned={earned} what={`«${why.name}» frame`} earn={why.earn} />}

      {/* Small, as in the students' list. */}
      <p className="mt-4 border-t border-neutral-800 pt-3 text-sm font-semibold">Жижиг хэмжээнд</p>
      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-neutral-800/50 px-4 py-3" aria-hidden>
        <Avatar name={name} photo={profile.photo} frame={pick} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">{profile.name}</span>
          <span className="block text-sm leading-tight text-neutral-400 [overflow-wrap:anywhere]">@{profile.nickname?.trim() || profile.username}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-neutral-500" />
      </div>

      <SaveRow stay busy={busy} same={pick === now} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}

/** The banners, picked as the frames are: the plain ones, the special ones (a lock on one not earned), one's own colours. */
function BannerSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const earned = useEarned(uid);
  const gate = useGate();
  const now = bannerOf(profile.banner)?.id ?? null;
  const [pick, setPick] = useState<string | null>(now);
  const [tab, setTab] = useState<Kind>(kindOf(now, bannerOf(now)?.earn));
  const own = useOwn(profile, pick, DEFAULT_PATTERN);
  const [why, setWhy] = useState<Banner | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = shownName(profile);
  const got = earned?.open ?? new Set<string>();
  const open = (b: Banner) => isOpen(b, got, !!profile.lead);
  const turn = (to: Kind) => {
    own.keep();
    setTab(to);
    setWhy(null);
    if (to === 'own') setPick(ownId(own.a, own.b, own.style));
  };
  const before = prevOf(uid, 'banner');
  const prev = before ? (bannerOf(before.banner)?.id ?? null) : undefined;
  const prevOk = prev === null || (!!prev && open(bannerOf(prev)!));
  const apply = async (id: string | null) => {
    await saveBanner(id);
    await syncMine({...profile, banner: id ?? undefined}).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(pick);
      keepPrev(uid, 'banner', {banner: now});
      if (parseOwn(pick)) keepPair(uid, own.a, own.b);
      onSaved(`Banner: ${bannerOf(pick)?.name ?? 'байхгүй'}.`, async () => {
        await apply(now);
        keepPrev(uid, 'banner', {banner: pick});
      });
      onClose();
    } catch (e) {
      setError(/permission/i.test((e as Error).message) ? 'Энэ banner нээгдээгүй байна.' : authError(e));
      setBusy(false);
    }
  };
  const option = (b: Banner | null) => {
    const id = b?.id ?? null;
    const shut = !!earned && !!b && !open(b);
    const checking = !earned && !!b?.earn;
    const on = pick === id;
    return (
      <button
        key={id ?? 'none'}
        type="button"
        onClick={() => (shut || checking ? setWhy(b) : (setPick(id), setWhy(null)))}
        aria-pressed={on}
        aria-label={`${b?.name ?? 'Байхгүй'}${shut ? ' (түгжээтэй)' : ''}`}
        className={`relative flex flex-col gap-1.5 rounded-2xl border p-1.5 pb-2 text-left ${on ? 'border-blue-400 bg-blue-500/10' : 'border-transparent hover:bg-neutral-800/60'}`}
      >
        <ProfileBanner id={id} className={`${BANNER_SHAPE} rounded-xl`} />
        {on && (
          <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-black">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        <span className="flex flex-wrap items-center gap-1.5 px-1 text-sm font-medium">
          {b?.name ?? 'Байхгүй'}
          {shut && <Lock size={13} className="text-neutral-400" />}
          {id === now && <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-200">Одоогийн</span>}
          {id === prev && id !== now && <span className="rounded-full bg-neutral-700 px-2 py-0.5 text-[11px] font-semibold text-neutral-200">Өмнөх</span>}
        </span>
      </button>
    );
  };
  return (
    <Sheet title="Banner" onClose={onClose} stay>
      {/* The one picked, as the profile will look. */}
      <div className={stay(tab === 'own')}>
        <ProfileCard as="div" theme={profile.theme} className="rounded-2xl" banner={<ProfileBanner id={pick} seed={publicName(profile)} className={BANNER_SHAPE} />}>
          <div className="relative flex items-end gap-3 px-4 pb-3">
            <span className="profile-ring relative -mt-8 shrink-0 rounded-full p-1">
              <Avatar name={name} photo={profile.photo} frame={profile.frame} size={60} />
            </span>
            <span className="min-w-0 pb-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{bannerOf(pick)?.name ?? 'Байхгүй'}</span>
                <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-200">Сонгосон</span>
              </span>
            </span>
          </div>
        </ProfileCard>
      </div>
      {prev !== undefined && prevOk && prev !== pick && (
        <PrevRow
          text={bannerOf(prev)?.name ?? 'Байхгүй'}
          onPick={() => {
            setPick(prev);
            setTab(kindOf(prev, bannerOf(prev)?.earn));
            setWhy(null);
          }}
        />
      )}

      <Tabs value={tab} items={KINDS} onChange={turn} />

      {tab === 'own' ? (
        <div className="mt-3 space-y-3">
          <ColorPanel a={own.a} b={own.b} uid={uid} photo={profile.photo} onChange={(a, b) => setPick(ownId(a, b, own.style))} />
          <PatternGrid a={own.a} b={own.b} value={own.style} onChange={(style) => setPick(ownId(own.a, own.b, style))} />
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[option(null), ...BANNERS.filter((b) => (tab === 'plain' ? !b.earn : !!b.earn && (offered(b, got) || b.id === now))).map(option)]}
        </div>
      )}
      {why?.earn && !open(why) && <Why earned={earned} what={`«${why.name}» banner`} earn={why.earn} />}
      <SaveRow stay busy={busy} same={pick === now} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}

const READY = [
  ['ready', 'Бэлэн'],
  ['own', 'Өөрийн'],
] as const;

/**
 * «Картын өнгө, effect», as Discord's profile themes and effects: the card in two colours (top and bottom), ready or
 * one's own, and bits drifting over it, with the profile as it will look at the top. The special ones open with a badge
 * (a lock beside their name; a tap says how).
 */
function StyleSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const earned = useEarned(uid);
  const gate = useGate();
  const [theme, setTheme] = useState<string | null>(themeOf(profile.theme)?.id ?? null);
  const [effect, setEffect] = useState<string | null>(effectOf(profile.effect)?.id ?? null);
  const own = useOwn(profile, theme, '');
  const mine = !!parseOwn(theme);
  const [ready, setReady] = useState(mine ? null : theme);
  const [why, setWhy] = useState<Theme | Effect | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = shownName(profile);
  const got = earned?.open ?? new Set<string>();
  const nowTheme = themeOf(profile.theme)?.id ?? null;
  const nowEffect = effectOf(profile.effect)?.id ?? null;
  const same = theme === nowTheme && effect === nowEffect;
  const named = (t: string | null, e: string | null) => `${themeOf(t)?.name ?? 'Энгийн өнгө'} · ${effectOf(e)?.name ?? 'effect байхгүй'}`;
  // Before the last change, while both can still be had.
  const before = prevOf(uid, 'style');
  const prevTheme = before ? (themeOf(before.theme)?.id ?? null) : null;
  const prevEffect = before ? (effectOf(before.effect)?.id ?? null) : null;
  const prevOk =
    !!before && (!prevTheme || isOpenTo(themeOf(prevTheme)!, got)) && (!prevEffect || isOpenTo(effectOf(prevEffect)!, got)) && (prevTheme !== theme || prevEffect !== effect);
  const apply = async (t: string | null, e: string | null) => {
    await saveStyle({theme: t, effect: e});
    await syncMine({...profile, theme: t ?? undefined, effect: e ?? undefined}).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(theme, effect);
      keepPrev(uid, 'style', {theme: nowTheme, effect: nowEffect});
      if (mine) keepPair(uid, own.a, own.b);
      onSaved(`Картын өнгө: ${named(theme, effect)}.`, async () => {
        await apply(nowTheme, nowEffect);
        keepPrev(uid, 'style', {theme, effect});
      });
      onClose();
    } catch (e) {
      setError(/permission/i.test((e as Error).message) ? 'Энэ нь нээгдээгүй байна.' : authError(e));
      setBusy(false);
    }
  };
  const head = 'mt-4 text-xs font-semibold text-neutral-400';
  const tick = (
    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-black">
      <Check size={12} strokeWidth={3} />
    </span>
  );
  const tile = (on: boolean) =>
    `relative flex flex-col gap-1 rounded-xl border p-1 pb-1.5 text-left text-xs font-medium ${on ? 'border-blue-400 bg-blue-500/10' : 'border-transparent hover:bg-neutral-800/60'}`;
  const label = (text: string, shut: boolean) => (
    <span className="flex items-center gap-1 px-0.5 leading-tight">
      <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
      {shut && <Lock size={11} className="shrink-0 text-neutral-400" />}
    </span>
  );
  // The tiles of the effects show them on the colours picked.
  const ground = theme ? 'profile-theme' : 'bg-neutral-800';
  return (
    <Sheet title="Картын өнгө, effect" onClose={onClose} stay>
      {/* The profile as it will look. */}
      <div className={stay(mine)} data-style-preview>
        <ProfileCard as="div" theme={theme} effect={effect} className="rounded-2xl" banner={<ProfileBanner id={profile.banner} seed={publicName(profile)} className={mine ? 'aspect-[4/1] w-full' : BANNER_SHAPE} />}>
          <div className="relative px-4 pb-4">
            <span className="profile-ring relative -mt-9 inline-block rounded-full p-1">
              <Avatar name={name} photo={profile.photo} frame={profile.frame} size={64} />
            </span>
            <p className="mt-1 break-words text-lg font-bold">
              <LooksName name={name} accent={profile.accent} mood={profile.mood} />
            </p>
            <p className="text-sm text-neutral-400">@{profile.username}</p>
            <div className="on-card mt-2 rounded-xl px-3 py-2">
              <p className="text-xs font-semibold text-neutral-300">Миний тухай</p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{profile.about?.trim() || 'Өөрийнхөө тухай энд бичнэ.'}</p>
            </div>
          </div>
        </ProfileCard>
      </div>
      {prevOk && (
        <PrevRow
          text={named(prevTheme, prevEffect)}
          onPick={() => {
            setTheme(prevTheme);
            setEffect(prevEffect);
            setWhy(null);
          }}
        />
      )}

      <p className={head}>Картын өнгө</p>
      <Tabs
        className="mt-2"
        value={mine ? 'own' : 'ready'}
        items={READY}
        label="Картын өнгө"
        onChange={(to) => {
          setWhy(null);
          own.keep();
          if (to === 'own') {
            if (!mine) setReady(theme);
            setTheme(ownId(own.a, own.b));
          } else if (mine) setTheme(ready);
        }}
      />
      {mine && (
        <div className="mt-3">
          <ColorPanel a={own.a} b={own.b} uid={uid} photo={profile.photo} onChange={(a, b) => setTheme(ownId(a, b))} />
        </div>
      )}
      <div className={`${mine ? 'hidden' : 'grid'} mt-3 grid-cols-4 gap-1.5 sm:grid-cols-6`} role="group" aria-label="Картын өнгө">
        <button type="button" onClick={() => (setTheme(null), setWhy(null))} aria-pressed={!theme} aria-label="Энгийн өнгө" className={tile(!theme)}>
          <span className="block h-11 rounded-lg border border-neutral-700 bg-neutral-900" />
          {label('Энгийн', false)}
          {!theme && tick}
        </button>
        {THEMES.filter((t) => !t.earn || offered(t, got) || t.id === nowTheme).map((t) => {
          const shut = !!earned && !isOpenTo(t, got);
          const on = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => (shut || (!earned && t.earn) ? setWhy(t) : (setTheme(t.id), setWhy(null)))}
              aria-pressed={on}
              aria-label={`${t.name}${shut ? ' (түгжээтэй)' : ''}`}
              className={tile(on)}
            >
              <span className="profile-theme block h-11 rounded-lg" style={themeVars(t.id)} />
              {label(t.name, shut)}
              {on && tick}
            </button>
          );
        })}
      </div>

      <p className={head}>Effect</p>
      <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="group" aria-label="Effect">
        <button type="button" onClick={() => (setEffect(null), setWhy(null))} aria-pressed={!effect} aria-label="Байхгүй" className={tile(!effect)}>
          <span className={`${ground} block h-14 rounded-lg`} style={themeVars(theme)} />
          {label('Байхгүй', false)}
          {!effect && tick}
        </button>
        {EFFECTS.filter((e) => !e.earn || offered(e, got) || e.id === nowEffect).map((e) => {
          const shut = !!earned && !isOpenTo(e, got);
          const on = effect === e.id;
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => (shut || (!earned && e.earn) ? setWhy(e) : (setEffect(e.id), setWhy(null)))}
              aria-pressed={on}
              aria-label={`${e.name}${shut ? ' (түгжээтэй)' : ''}`}
              className={tile(on)}
            >
              <span className={`${ground} relative block h-14 overflow-hidden rounded-lg`} style={themeVars(theme)}>
                <ProfileEffect id={e.id} count={8} />
              </span>
              {label(e.name, shut)}
              {on && tick}
            </button>
          );
        })}
      </div>
      {why?.earn && !isOpenTo(why, got) && <Why earned={earned} what={`«${why.name}»`} earn={why.earn} />}
      <SaveRow stay busy={busy} same={same} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}

/** The little lock on a round thing not opened yet. */
const LockDot = () => (
  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-neutral-800 text-neutral-200 ring-2 ring-neutral-900">
    <Lock size={11} />
  </span>
);

/** The colour of the name, a sign beside it and a title under it (a badge earned): each picked from what is there. */
function LooksSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const earned = useEarned(uid);
  const gate = useGate();
  const [accent, setAccent] = useState<string | null>(profile.accent ?? null);
  const [mood, setMood] = useState<string | null>(profile.mood ?? null);
  const [title, setTitle] = useState<string | null>(profile.title ?? null);
  const own = useOwn(profile, accent, '');
  const mine = !!parseOwn(accent);
  const [ready, setReady] = useState(mine ? null : accent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A season's colour or sign tapped before its gift is opened: how it is had.
  const [why, setWhy] = useState<{what: string; earn: {badge: string; season?: true; hint: string}} | null>(null);
  const got = earned?.open ?? new Set<string>();
  const shutTo = (x: {earn?: {badge: string}}) => !!x.earn && !got.has(x.earn.badge);
  const name = shownName(profile);
  // (A medal's title once the medal is given: the rules check it.)
  const titles = ALL_BADGES.filter((b) => earned?.open.has(b.id));
  const was = {accent: profile.accent ?? null, mood: profile.mood ?? null, title: profile.title ?? null};
  const same = accent === was.accent && mood === was.mood && title === was.title;
  const named = (l: {accent: string | null; mood: string | null; title: string | null}) =>
    [accentOf(l.accent)?.name ?? 'Энгийн өнгө', MOODS.find((x) => x.id === l.mood)?.emoji ?? 'тэмдэггүй', titleOf(l.title)?.name ?? 'цолгүй'].join(' · ');
  // Before the last change: what is still there of it (a title no longer had is left off); once the titles have come.
  const before = earned && prevOf(uid, 'looks');
  const prev = before && {
    accent: accentOf(before.accent)?.id ?? null,
    mood: MOODS.find((x) => x.id === before.mood)?.id ?? null,
    title: titles.find((b) => b.id === before.title)?.id ?? null,
  };
  const apply = async (l: {accent: string | null; mood: string | null; title: string | null}) => {
    await saveLooks(l);
    await syncMine({...profile, accent: l.accent ?? undefined, mood: l.mood ?? undefined, title: l.title ?? undefined}).catch(() => {});
  };
  const save = async () => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      const next = {accent, mood, title};
      await apply(next);
      keepPrev(uid, 'looks', was);
      if (mine) keepPair(uid, own.a, own.b);
      onSaved(`Нэрийн өнгө: ${named(next)}.`, async () => {
        await apply(was);
        keepPrev(uid, 'looks', next);
      });
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  const chip = (on: boolean) => `hit rounded-full border px-3 py-1.5 text-sm ${on ? 'border-blue-400 bg-blue-500/15 text-neutral-50' : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'}`;
  const head = 'mt-4 text-xs font-semibold text-neutral-400';
  return (
    <Sheet title="Нэрийн өнгө, тэмдэг, цол" onClose={onClose} stay>
      <div className={stay(mine)}>
        <div className="flex flex-col items-center rounded-2xl bg-neutral-800/50 px-4 py-4 text-center" data-looks-preview>
          <Avatar name={name} photo={profile.photo} frame={profile.frame} size={64} />
          <p className="mt-2 max-w-full break-words text-xl font-bold">
            <LooksName name={name} accent={accent} mood={mood} />
          </p>
          <TitleChip id={title} className="mt-1" />
        </div>
      </div>
      {prev && (prev.accent !== accent || prev.mood !== mood || prev.title !== title) && (
        <PrevRow
          text={named(prev)}
          onPick={() => {
            setAccent(prev.accent);
            setMood(prev.mood);
            setTitle(prev.title);
          }}
        />
      )}
      <p className={head}>Нэрийн өнгө</p>
      <Tabs
        className="mt-2"
        value={mine ? 'own' : 'ready'}
        items={READY}
        label="Нэрийн өнгө"
        onChange={(to) => {
          setWhy(null);
          own.keep();
          if (to === 'own') {
            if (!mine) setReady(accent);
            setAccent(ownId(own.a, own.b));
          } else if (mine) setAccent(ready);
        }}
      />
      {mine && (
        <div className="mt-3">
          <ColorPanel a={own.a} b={own.b} uid={uid} photo={profile.photo} onChange={(a, b) => setAccent(ownId(a, b))} />
        </div>
      )}
      <div className={`${mine ? 'hidden' : 'flex'} mt-3 flex-wrap gap-x-2 gap-y-2.5`} role="group" aria-label="Нэрийн өнгө">
        <button type="button" onClick={() => (setAccent(null), setWhy(null))} aria-pressed={!accent} className={chip(!accent)}>
          Энгийн
        </button>
        {/* (A season's while it can be earned, with a lock until then.) */}
        {ACCENTS.filter((a) => !a.earn || offered(a, got) || a.id === was.accent).map((a) => {
          const shut = shutTo(a) && a.id !== was.accent;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => (shut ? setWhy({what: `«${a.name}» нэрийн өнгө`, earn: a.earn!}) : (setAccent(a.id), setWhy(null)))}
              aria-pressed={accent === a.id}
              aria-label={`${a.name}${shut ? ' (түгжээтэй)' : ''}`}
              title={a.name}
              className={`accent-swatch hit relative h-9 w-9 rounded-full ${accent === a.id ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-neutral-900' : ''}`}
              style={a.stops ? {background: `linear-gradient(120deg, ${a.stops.join(', ')})`} : accentVars(a)}
            >
              {shut && <LockDot />}
            </button>
          );
        })}
      </div>
      {why && ACCENTS.some((a) => a.earn === why.earn) && <Why earned={earned} {...why} />}
      <p className={head}>Тэмдэг</p>
      <div className="mt-2 flex flex-wrap gap-x-2 gap-y-2.5" role="group" aria-label="Тэмдэг">
        <button type="button" onClick={() => (setMood(null), setWhy(null))} aria-pressed={!mood} className={chip(!mood)}>
          Тэмдэггүй
        </button>
        {MOODS.filter((m) => !m.earn || offered(m, got) || m.id === was.mood).map((m) => {
          const shut = shutTo(m) && m.id !== was.mood;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => (shut ? setWhy({what: `${m.emoji} тэмдэг`, earn: m.earn!}) : (setMood(m.id), setWhy(null)))}
              aria-pressed={mood === m.id}
              aria-label={`Тэмдэг ${m.emoji}${shut ? ' (түгжээтэй)' : ''}`}
              className={`hit relative h-9 w-9 rounded-full text-lg ${mood === m.id ? 'bg-blue-500/20 ring-2 ring-blue-400' : 'bg-neutral-800 hover:bg-neutral-700'}`}
            >
              {m.emoji}
              {shut && <LockDot />}
            </button>
          );
        })}
      </div>
      {why && MOODS.some((m) => m.earn === why.earn) && <Why earned={earned} {...why} />}
      <p className={head}>Цол</p>
      <div className="mt-2 flex flex-wrap gap-x-2 gap-y-2.5" role="group" aria-label="Цол" aria-busy={!earned}>
        <button type="button" onClick={() => setTitle(null)} aria-pressed={!title} className={chip(!title)}>
          Цолгүй
        </button>
        {/* The titles are the badges earned: a pulse for them until they have come, never «no title yet». */}
        {earned ? (
          titles.map((b) => (
            <button key={b.id} type="button" onClick={() => setTitle(b.id)} aria-pressed={title === b.id} className={chip(title === b.id)}>
              {b.icon} {b.name}
            </button>
          ))
        ) : (
          <>
            <Pulse className="h-[34px] w-24 rounded-full" />
            <Pulse className="h-[34px] w-28 rounded-full" />
          </>
        )}
      </div>
      <p className="mt-2 text-xs text-neutral-400">
        {!earned ? (
          <Pulse className="h-4 w-52 max-w-full" />
        ) : titles.length ? (
          'Амжилт бүр нэг цол нээнэ.'
        ) : (
          'Эхний тестээ өгвөл «First Step» цол нээгдэнэ.'
        )}
      </p>
      <SaveRow stay busy={busy} same={same} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}

/** «Миний тухай»: a few words on the public profile. */
function AboutSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const [text, setText] = useState(profile.about ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const was = profile.about?.trim() ?? '';
  const prev = prevOf(uid, 'about')?.about?.trim() ?? '';
  const save = async (value: string) => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await saveAbout(profile, value);
      keepPrev(uid, 'about', {about: was || null});
      onSaved(value.trim() ? '«Миний тухай» хадгалагдлаа.' : '«Миний тухай» арилгалаа.', async () => {
        await saveAbout({...profile, about: value.trim() || undefined}, was);
        keepPrev(uid, 'about', {about: value.trim() || null});
      });
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title="Миний тухай" sub="Бусад сурагч уншина. Зохисгүй бол багш арилгана." onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() !== was) save(text);
        }}
      >
        <div className="relative">
          <textarea
            autoFocus
            rows={3}
            className={`${field} resize-none pb-6`}
            value={text}
            maxLength={ABOUT_MAX}
            onChange={(e) => setText(e.target.value)}
            placeholder="Жишээ нь: Геометр хамгийн их таалагддаг. Шатар тоглох дуртай."
            aria-label="Миний тухай"
          />
          <span className="pointer-events-none absolute bottom-2.5 right-3 text-xs tabular-nums text-neutral-500">
            {text.length}/{ABOUT_MAX}
          </span>
        </div>
        {prev && prev !== text.trim() && <PrevRow text={prev} onPick={() => setText(prev)} />}
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <SaveRow busy={busy} same={text.trim() === was} gate={gate} onCancel={profile.about ? () => save('') : onClose} cancel={profile.about ? 'Арилгах' : 'Болих'} submit />
      </form>
    </Sheet>
  );
}

function NicknameSheet({uid, profile, onClose, onSaved}: {uid: string; profile: ProfileData; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const [nickname, setNickname] = useState(profile.nickname ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const was = profile.nickname?.trim() ?? '';
  const prev = prevOf(uid, 'nickname')?.nickname?.trim() ?? '';
  const apply = async (value: string) => {
    await saveNickname(value);
    await refreshMine({...profile, nickname: value.trim().replace(/\s+/g, ' ').slice(0, 30) || undefined}).catch(() => {});
  };
  const save = async (value: string) => {
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await apply(value);
      keepPrev(uid, 'nickname', {nickname: was || null});
      onSaved(value.trim() ? `Nickname: ${value.trim()}.` : 'Nickname арилгалаа.', async () => {
        await apply(was);
        keepPrev(uid, 'nickname', {nickname: value.trim() || null});
      });
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (nickname.trim() !== was) save(nickname);
  };
  const preview = nickname.trim() || profile.name;
  const unchanged = nickname.trim() === (profile.nickname ?? '').trim();

  return (
    <Sheet title="Nickname" sub="Бусад сурагч энэ нэрийг харна. Багш жинхэнэ нэрийг бас харна." onClose={onClose}>
      <form onSubmit={submit}>
        <div className="relative">
          <input
            autoFocus
            className={`${field} pr-14`}
            value={nickname}
            maxLength={30}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={profile.name}
            aria-label="Nickname"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs tabular-nums text-neutral-500">{nickname.length}/30</span>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-neutral-800/50 px-3 py-2.5">
          <Avatar name={preview} photo={profile.photo} frame={profile.frame} size={32} />
          <div className="min-w-0">
            <p className="text-xs text-neutral-500">Ингэж харагдана</p>
            <p className="font-medium leading-tight [overflow-wrap:anywhere]">{preview}</p>
          </div>
        </div>
        {prev && prev !== nickname.trim() && <PrevRow text={prev} onPick={() => setNickname(prev)} />}
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <SaveRow busy={busy} same={unchanged} gate={gate} onCancel={profile.nickname ? () => save('') : onClose} cancel={profile.nickname ? 'Арилгах' : 'Болих'} submit />
      </form>
    </Sheet>
  );
}
