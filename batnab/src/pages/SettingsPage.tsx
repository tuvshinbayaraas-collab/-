import {AlarmClock, Bell, BellOff, ChevronRight, CircleHelp, Clock, Forward, LayoutList, Medal, Monitor, Moon, Move, PanelTop, Settings2, Smile, Sun, Trophy, Type, UserRound} from 'lucide-react';
import {useState, type ReactNode} from 'react';
import {useGuideRole} from '../components/Guide';
import {InactiveNote, LockedNote} from '../components/Notices';
import Switch, {SavedNote, useSavedNote} from '../components/Switch';
import {showGuideAgain} from '../lib/guide';
import {dropEntry} from '../lib/englishBoard';
import {withdrawGames} from '../lib/games';
import {grade, useKeys} from '../lib/keys';
import {compare, refreshMine, submitScore, withdraw, type Entry} from '../lib/leaderboard';
import {syncMine} from '../lib/people';
import {buddyFor, savePref, usePrefs, type PrefKey} from '../lib/prefs';
import {pushSupport, turnOnPush} from '../lib/push';
import {hidePushBar, usePushBarHidden} from '../lib/pushBar';
import {useMyResults} from '../lib/results';
import {Link} from '../lib/router';
import {useSession} from '../lib/session';
import {useSettings} from '../lib/settings';
import {lightSupported, useTheme, type Theme} from '../lib/theme';
import {testInfo} from '../tests';
import Loading from '../components/Loading';

/** The menu's "Тохиргоо": the user's own settings, saved to their account. */
export default function SettingsPage() {
  const session = useSession();
  const settings = useSettings();
  const prefs = usePrefs();
  const results = useMyResults();
  const keys = useKeys(results ? results.map((r) => r.test) : []);
  const guideRole = useGuideRole();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<PrefKey | null>(null);
  const [saved, flash] = useSavedNote();
  const {theme, setTheme} = useTheme();

  if (session.ready && !session.user) return <LockedNote text="Тохиргоогоо өөрчлөхийн тулд нэвтэрнэ үү." />;
  if (!session.ready) return <Loading />;
  if (!session.profile || session.profile.disabled) return <InactiveNote blocked={!!session.profile?.disabled} />;
  const profile = session.profile;

  const change = async (key: PrefKey, on: boolean) => {
    setError('');
    // The switch flips at once: the database applies the change on this device straight away and sends it as soon
    // as it can (also when offline). Only the leaderboard one waits, as it takes this week's scores off or back on.
    const save = savePref(key, on);
    // Hidden or open again: out of the directory (and the picture, but for the podium), or back in.
    if (key === 'profileHidden') {
      const me = {...profile, prefs: {...profile.prefs, profileHidden: on}};
      return void save
        .then(() => Promise.all([syncMine(me), refreshMine(me)]))
        .then(flash, (e) => setError((e as Error).message));
    }
    if (key !== 'lbOff') return void save.then(flash, (e) => setError((e as Error).message));
    setBusy(key);
    try {
      await save;
      if (on) await Promise.all([withdraw(), withdrawGames(), ...(session.user ? [dropEntry(session.user.uid).catch(() => {})] : [])]);
      // Back on the leaderboard: this week's best score of each test goes up again.
      if (!on) {
        const best = new Map<string, Entry>();
        for (const r of results ?? []) {
          const g = grade(r.answers, keys[r.test], testInfo(r.test)!.count);
          if (!g) continue;
          const e: Entry = {uid: r.uid, test: r.test, score: g.score, total: g.total, seconds: r.seconds, name: '', rid: r.id, at: r.at};
          const b = best.get(r.test);
          if (!b || compare(e, b) < 0) best.set(r.test, e);
        }
        const me = {...profile, prefs: {...profile.prefs, lbOff: false}};
        await Promise.all([...best.values()].map((e) => submitScore(e.test, {score: e.score, total: e.total, count: e.total}, e.seconds, e.rid, me)));
      }
      flash();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const toggle = (key: PrefKey, tone: Tone, icon: ReactNode, title: string, text: string, invert = false) => (
    <Switch on={invert ? !prefs[key] : prefs[key]} busy={busy === key} onChange={(on) => change(key, invert ? !on : on)} className="px-4 py-4">
      <Icon tone={tone}>{icon}</Icon>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400">{text}</span>
      </span>
    </Switch>
  );

  return (
    <div className="mx-auto max-w-xl space-y-6 py-4 sm:py-6">
      <header className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-300">
          <Settings2 size={24} />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Тохиргоо</h1>
          <p className="text-sm text-neutral-400">Шууд хадгалагдана. Өөр утас, компьютер дээр ч адилхан.</p>
        </div>
      </header>

      {!session.admin && (
        <Group title="Профайл">
          {toggle(
            'profileHidden',
            'blue',
            <UserRound size={18} />,
            'Профайлаа бусдад харуулах',
            'Ангийнхан жинхэнэ нэрийг тань, бусад нь nickname-ийг харна.',
            true,
          )}
        </Group>
      )}

      {settings?.leaderboard && (
        <Group title="Leaderboard">
          {session.admin ? (
            <p className="px-4 py-4 text-sm text-neutral-400">
              Багш leaderboard-д оролцохгүй. Leaderboard-ийг бүхэлд нь{' '}
              <Link href="/admin?tab=settings" className="text-blue-400 hover:underline">
                багшийн самбарын Тохиргоо
              </Link>{' '}
              хэсгээс унтраана.
            </p>
          ) : (
            <>
              {toggle(
                'lbOff',
                'amber',
                <Trophy size={18} />,
                'Оноогоо leaderboard-д харуулах',
                'Бусдад nickname, зураг, оноо тань харагдана. Унтраавал медаль авахгүй.',
                true,
              )}
              {toggle('lbHideRank', 'amber', <Medal size={18} />, 'Тест дуусахад байраа харуулах', 'Тестээ дуусгахад leaderboard-д хэддүгээрт явааг харуулна.', true)}
            </>
          )}
        </Group>
      )}

      <Group title="Тест өгөх">
        {toggle('hideTimer', 'green', <Clock size={18} />, 'Цаг харуулах', 'Тест өгөх үед хэдэн минут болсныг дээд талд харуулна.', true)}
        {toggle('autoNext', 'green', <Forward size={18} />, 'Дараагийн бодлого руу шилжих', 'Хариултаа сонгомогц дараагийн бодлого руу өөрөө гүйлгэнэ.')}
      </Group>

      {buddyFor(session) && (
        <Group title="Бодоо">
          {toggle('buddyOff', 'blue', <Smile size={18} />, 'Бодоог харуулах', 'Хичээл, сэдэв дээр хариулт бүрт Бодоо үг хэлж, хөдөлнө, чамайг санана. Аль үг нь тусалдгийг нэргүй тоолно.', true)}
          {!prefs.buddyOff && toggle('buddyTopicOff', 'blue', <Move size={18} />, 'Сэдэв дээр ч харуулах', 'Бодлого бодох үед буланд сууна. Удаан дараад хүссэн газраа зөөнө.', true)}
        </Group>
      )}

      <Group title="Харагдац">
        <div className="flex flex-wrap items-center gap-3 px-4 py-4">
          <Icon tone="violet">{theme === 'light' ? <Sun size={18} /> : theme === 'auto' ? <Monitor size={18} /> : <Moon size={18} />}</Icon>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Загвар</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400">
              {lightSupported ? 'Гэрэлтэй нь проектор дээр сайн харагдана.' : 'Энэ хөтөч гэрэлтэй загварыг харуулж чадахгүй. Хөтчөө шинэчилбэл болно.'}
            </span>
          </span>
          <div className="grid w-full grid-cols-3 rounded-full bg-neutral-800 p-1 text-sm sm:flex sm:w-auto" role="radiogroup" aria-label="Загвар">
            {THEMES.map(([t, label, icon]) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={theme === t}
                disabled={t !== 'dark' && !lightSupported}
                onClick={() => setTheme(t)}
                title={t === 'auto' ? 'Төхөөрөмжийн өдөр/шөнийн тохиргоог дагана' : undefined}
                className={`hit flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 font-medium disabled:opacity-40 sm:px-3 ${theme === t ? 'bg-neutral-600 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
              >
                {icon} {label}
              </button>
            ))}
          </div>
        </div>
        {toggle('bigText', 'violet', <Type size={18} />, 'Том үсэг', 'Сайтын бүх бичгийг томруулж харуулна.')}
        {!session.admin &&
          toggle(
            'fullCards',
            'violet',
            <LayoutList size={18} />,
            'Нүүр хуудсыг дэлгэрэнгүй харуулах',
            'Унтраавал нүүр хуудсанд зөвхөн дүрс нь харагдана.',
          )}
      </Group>

      <PushGroup>
        {!session.admin && toggle('remindOff', 'amber', <AlarmClock size={18} />, 'Оройн сануулга', 'Тэр өдөр сайтад ороогүй бол 19 цагт нэг удаа ирнэ.', true)}
      </PushGroup>

      {guideRole && (
        <Group title="Тусламж">
          <button
            onClick={() => showGuideAgain(guideRole)}
            className="flex w-full items-center gap-3 px-4 py-4 text-left outline-none transition-colors hover:bg-neutral-800/50 focus-visible:bg-neutral-800/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400"
          >
            <Icon tone="blue">
              <CircleHelp size={18} />
            </Icon>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Зааврыг дахин үзэх</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400">Сайтыг хэрхэн ашиглахыг алхам алхмаар дахин үзүүлнэ.</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black">
              Үзэх <ChevronRight size={16} />
            </span>
          </button>
        </Group>
      )}

      {error && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">Хадгалж чадсангүй: {error}</p>}
      <SavedNote show={saved} />
    </div>
  );
}

/** Notifications on this device: on or off (turned on here), and the line at the top of the site that asks for them. `children`: what only matters while they are on. */
function PushGroup({children}: {children?: ReactNode}) {
  const support = pushSupport();
  const [state, setState] = useState(() => (typeof Notification === 'function' ? Notification.permission : 'default'));
  const [busy, setBusy] = useState(false);
  const hidden = usePushBarHidden();
  if (support === 'no') return null;
  const on = state === 'granted';
  const turnOn = () => {
    setBusy(true);
    turnOnPush()
      .then(setState, () => {})
      .finally(() => setBusy(false));
  };
  const button = 'shrink-0 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-black hover:bg-blue-400 disabled:opacity-60';
  return (
    <Group title="Мэдэгдэл">
      <div className="flex items-center gap-3 px-4 py-4">
        <Icon tone="blue">{on ? <Bell size={18} /> : <BellOff size={18} />}</Icon>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Утсанд ирэх мэдэгдэл</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400">
            {on ? 'Энэ төхөөрөмж дээр асаалттай.' : support === 'home' ? 'iPhone дээр эхлээд сайтыг нүүр дэлгэцэндээ нэмнэ.' : state === 'denied' ? 'Хаалттай. Утасныхаа тохиргооноос зөвшөөрнө.' : 'Энэ төхөөрөмж дээр унтраатай.'}
          </span>
        </span>
        {!on &&
          (support === 'home' ? (
            <Link href="/?app" className={button}>
              Яаж
            </Link>
          ) : (
            state !== 'denied' && (
              <button type="button" onClick={turnOn} disabled={busy} className={button}>
                Асаах
              </button>
            )
          ))}
      </div>
      {on && children}
      {!on && (
        <Switch on={!hidden} onChange={(v) => hidePushBar(!v)} className="px-4 py-4">
          <Icon tone="blue">
            <PanelTop size={18} />
          </Icon>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Дээд талд сануулах</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400">Сайтын дээд талд «Мэдэгдэл унтраатай» мөр гарна. Зөвхөн энэ төхөөрөмж дээр.</span>
          </span>
        </Switch>
      )}
    </Group>
  );
}

const THEMES: [Theme, string, ReactNode][] = [
  ['dark', 'Бараан', <Moon key="d" size={14} />],
  ['light', 'Гэрэлтэй', <Sun key="l" size={14} />],
  ['auto', 'Автомат', <Monitor key="a" size={14} />],
];

const TONES = {
  amber: 'bg-amber-500/15 text-amber-300',
  green: 'bg-green-500/15 text-green-300',
  violet: 'bg-violet-500/15 text-violet-300',
  blue: 'bg-blue-500/15 text-blue-300',
};
type Tone = keyof typeof TONES;

function Group({title, children}: {title: string; children: ReactNode}) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold text-neutral-400">{title}</h2>
      <div className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">{children}</div>
    </section>
  );
}

const Icon = ({tone, children}: {tone: Tone; children: ReactNode}) => <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>{children}</span>;
