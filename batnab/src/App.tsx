import {WifiOff} from 'lucide-react';
import {lazy, Suspense, useEffect, useState, type ComponentType} from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import {InstallHelpHost} from './components/GetApp';
import GuideHost from './components/Guide';
import Header from './components/Header';
import SectionBar from './components/SectionBar';
import BottomBar from './components/BottomBar';
import {LogoMark} from './components/Logo';
import {CenterNote} from './components/Notices';
import Home from './pages/Home';
import {Link, useLocation} from './lib/router';
import {useUsage} from './lib/usage';
import {useDbLost} from './lib/connection';
import {safePage, useStale} from './lib/newVersion';
import {useKept} from './lib/outbox';
import {usePrefs} from './lib/prefs';
import {useSession} from './lib/session';
import {loadTest} from './tests';
import Loading from './components/Loading';
import PhoneFullscreen from './components/PhoneFullscreen';
import PushAsk from './components/PushAsk';

// The test pages carry the questions, figures and KaTeX, so they load on first visit.
const TestPage = lazy(() => import('./pages/TestPage'));
const Review = lazy(() => import('./pages/Review'));
const MyResults = lazy(() => import('./pages/MyResults'));
const Login = lazy(() => import('./pages/Login'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const Credits = lazy(() => import('./pages/Credits'));
const Intro = lazy(() => import('./pages/Intro'));
const Tasks = lazy(() => import('./pages/Tasks'));
const Ayan = lazy(() => import('./pages/Ayan'));
/**
 * The credits page is tiny: it comes down in the background, so the footer link opens it at once. Once it's here it's
 * shown straight away (a lazy page would still show "Ачаалж байна…" for a moment).
 */
let CreditsReady: ComponentType | null = null;
let creditsWarm = false;
function warmCredits() {
  if (creditsWarm) return;
  creditsWarm = true;
  import('./pages/Credits').then(
    (m) => (CreditsReady = m.default),
    () => (creditsWarm = false),
  );
}
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const People = lazy(() => import('./pages/People'));
const Topics = lazy(() => import('./pages/Topics'));
const Bank = lazy(() => import('./pages/Bank'));
const Videos = lazy(() => import('./pages/Videos'));
const Promo = lazy(() => import('./pages/Promo'));
const Code = lazy(() => import('./pages/Code'));
const English = lazy(() => import('./pages/English'));
const Books = lazy(() => import('./pages/Books'));
const TopicView = lazy(() => import('./pages/TopicView'));
const Mistakes = lazy(() => import('./pages/Mistakes'));
const Daily = lazy(() => import('./pages/Daily'));
const Questions = lazy(() => import('./pages/Questions'));
const LeadPage = lazy(() => import('./pages/LeadPage'));
const Live = lazy(() => import('./pages/Live'));
const PrintTopic = lazy(() => import('./pages/PrintTopic'));
const Games = lazy(() => import('./pages/Games'));
const GamePage = lazy(() => import('./pages/GamePage'));
const Sled = lazy(() => import('./pages/Sled'));
const DuelPage = lazy(() => import('./pages/DuelPage'));
const NewMedal = lazy(() => import('./components/NewMedal'));
const AgentKick = lazy(() => import('./components/AgentKick'));
// (Nothing on screen: it comes once the page is up, and a page isn't lost when it can't.)
const WorkSync = lazy(() => import('./components/WorkSync').catch(() => ({default: () => null})));
const Learn = lazy(() => import('./pages/Learn'));
const Lessons = lazy(() => import('./pages/Lessons'));

export default function App() {
  const {path, query} = useLocation();
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);

  // A test's questions start downloading right away, alongside the page code and the sign-in check, not after them.
  const testId = (parts[0] === 'test' && parts.length === 2) || (parts[0] === 'review' && parts.length === 3) ? parts[1] : undefined;
  useEffect(() => {
    if (testId) loadTest(testId)?.catch(() => {});
  }, [testId]);

  // Once the first page is up and the browser has nothing else to do.
  useEffect(() => {
    // Safari has no requestIdleCallback: a short wait does the same there.
    const idle = window.requestIdleCallback as typeof requestIdleCallback | undefined;
    let id = 0;
    const later = () => (id = idle ? idle(warmCredits, {timeout: 4000}) : window.setTimeout(warmCredits, 2500));
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, {once: true});
    return () => {
      window.removeEventListener('load', later);
      if (idle) cancelIdleCallback(id);
      else clearTimeout(id);
    };
  }, []);

  // "Том үсэг" setting: every size on the site is in rem, so this scales them all.
  const {bigText} = usePrefs();
  useEffect(() => {
    document.documentElement.style.fontSize = bigText ? '112.5%' : '';
  }, [bigText]);

  // Which places students open, counted for the site's upkeep (lib/usage).
  useUsage(path, query);

  let page;
  if (path === '/') page = <Home />;
  else if (parts[0] === 'test' && parts.length === 2) page = <TestPage id={parts[1]} />;
  else if (parts[0] === 'review' && parts.length === 3) page = <Review test={parts[1]} id={parts[2]} uid={query.get('u') ?? undefined} />;
  else if (path === '/results') page = <MyResults />;
  else if (path === '/login') page = <Login />;
  else if (path === '/profile') page = <Profile />;
  else if (path === '/credits') page = CreditsReady ? <CreditsReady /> : <Credits />;
  else if (/^\/eej\/?$/i.test(path)) page = <Intro />;
  else if (path === '/leaderboard') page = <Leaderboard />;
  else if (path === '/settings') page = <SettingsPage />;
  else if (parts[0] === 'u' && parts.length === 2) page = <PublicProfile uid={parts[1]} />;
  else if (path === '/people') page = <People />;
  else if (path === '/topics') page = <Topics />;
  else if (path === '/tasks') page = <Tasks />;
  else if (path === '/ayan') page = <Ayan />;
  else if (path === '/bank') page = <Bank />;
  else if (path === '/videos') page = <Videos />;
  else if (path === '/promo') page = <Promo />;
  else if (path === '/code') page = <Code />;
  else if (path === '/english') page = <English />;
  else if (path === '/books') page = <Books />;
  else if (path === '/mistakes') page = <Mistakes />;
  else if (path === '/daily') page = <Daily />;
  else if (path === '/questions') page = <Questions />;
  else if (path === '/lead') page = <LeadPage />;
  else if (path === '/live') page = <Live />;
  else if (path === '/games') page = <Games />;
  else if (path === '/learn') page = <Learn />;
  else if (path === '/lessons') page = <Lessons />;
  else if (parts[0] === 'learn' && parts.length === 2) page = <Learn test={parts[1]} />;
  else if (parts[0] === 'lessons' && parts.length === 2) page = <Lessons id={parts[1]} />;
  else if (parts[0] === 'games' && parts[1] === 'duel' && parts.length === 3) page = <DuelPage id={parts[2]} />;
  else if (path === '/games/sled') page = <Sled />;
  else if (parts[0] === 'games' && parts.length === 2) page = <GamePage id={parts[1]} />;
  else if (parts[0] === 'print' && parts[1] === 'topic' && parts.length === 3) page = <PrintTopic id={parts[2]} />;
  else if (parts[0] === 'topics' && parts.length === 2) page = <TopicView key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'admin' && (parts.length === 1 || (parts[1] === 'report' && parts.length === 2) || ((parts[1] === 'student' || parts[1] === 'topic') && parts.length === 3)))
    page = <Admin student={parts[1] === 'student' ? parts[2] : undefined} topic={parts[1] === 'topic' ? parts[2] : undefined} report={parts[1] === 'report'} />;
  else
    page = (
      <CenterNote title="Хуудас олдсонгүй">
        <Link href="/" className="text-blue-400 hover:underline">
          Нүүр хуудас руу буцах
        </Link>
      </CenterNote>
    );

  return (
    // A column as tall as the screen at least, so the footer sits at the very bottom even on a short page.
    <div className="flex min-h-screen flex-col supports-[min-height:100dvh]:min-h-dvh">
      <Header />
      <OfflineBar />
      <UpdateBar path={path} />
      <PushAsk path={path} />
      {/* At least a screen tall: the footer starts below it, so a page filling in never pushes it about. */}
      <main className="min-h-screen flex-1 px-4 pb-6 pt-4 supports-[min-height:100dvh]:min-h-dvh sm:px-6 sm:pb-10">
        <SectionBar path={path} />
        <ErrorBoundary resetKey={path}>
          <Suspense fallback={<Loading />}>{page}</Suspense>
        </ErrorBoundary>
      </main>
      {path !== '/credits' && (
        <footer className="border-t border-neutral-800/80 px-4 sm:px-6">
          {/* Low on a phone: two small lines. */}
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-0.5 py-3 text-[11px] text-neutral-500 sm:flex-row sm:justify-between sm:py-4 sm:text-xs">
            <p className="flex items-center gap-1.5 sm:gap-2">
              <LogoMark size={14} />
              <span className="font-semibold text-neutral-300">Batnab</span>
              <span>· Ангийн математикийн тест, дасгал</span>
            </p>
            <Link href="/credits" onPointerEnter={warmCredits} onTouchStart={warmCredits} onFocus={warmCredits} className="hit hover:text-neutral-300">
              © {new Date().getFullYear()} Batnab · Бүтээсэн: Баттүшиг
            </Link>
          </div>
        </footer>
      )}
      <BottomBar />
      <Suspense fallback={null}>
        <WorkSync />
      </Suspense>
      <GuideHost />
      <InstallHelpHost />
      <MedalMoment path={path} />
      <TeacherAgent />
      <PhoneFullscreen />
    </div>
  );
}

/** The teacher's open site starts the agent while a student's essay or review waits (components/AgentKick). */
function TeacherAgent() {
  const {admin} = useSession();
  if (!admin) return null;
  return (
    <Suspense fallback={null}>
      <AgentKick />
    </Suspense>
  );
}

/** A student's new medal, shown once (components/NewMedal) between tasks: not in a test, a topic or a game. */
function MedalMoment({path}: {path: string}) {
  const session = useSession();
  const uid = session.user?.uid;
  if (!uid || !session.profile || session.profile.disabled || session.admin || !(safePage(path) || path === '/games')) return null;
  return (
    <Suspense fallback={null}>
      <NewMedal uid={uid} />
    </Suspense>
  );
}

/**
 * Shown while the device has no connection (e.g. the installed app opened offline), or is online but can't reach the
 * database for a while, so a page waiting on it doesn't look stuck.
 */
function OfflineBar() {
  const lost = useDbLost();
  // Answers sent meanwhile wait on the phone (lib/outbox): said, so no one thinks they are gone.
  const kept = useKept(useSession().user?.uid);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  // Held: on a flaky line the bar doesn't blink in and out, shoving the page each time.
  const shown = useHeld(!online || lost, 1500, 4000);
  if (!shown) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-200">
      <WifiOff size={16} className="shrink-0" />
      {online ? 'Сервер хариу өгөхгүй байна. Холбогдохоор үргэлжилнэ.' : 'Интернэт алга. Холбогдохоор үргэлжилнэ.'}
      {kept > 0 && <span>Илгээгээгүй {kept} хариулт энд хадгалаатай.</span>}
      {online && (
        <button onClick={() => location.reload()} className="font-semibold text-amber-100 underline underline-offset-2">
          Дахин ачаалах
        </button>
      )}
    </p>
  );
}

/** `on`, held: it turns true once it has been true for `rise` ms, and false once it has been false for `fall` ms. */
function useHeld(on: boolean, rise: number, fall: number) {
  const [held, setHeld] = useState(on);
  useEffect(() => {
    if (on === held) return;
    const t = setTimeout(() => setHeld(on), on ? rise : fall);
    return () => clearTimeout(t);
  }, [on, held, rise, fall]);
  return held;
}

/** A newer version of the site is out than this page runs (lib/newVersion): a line to load it. */
function UpdateBar({path}: {path: string}) {
  const stale = useStale();
  if (!stale) return null;
  const busy = !safePage(path);
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-blue-500/15 px-4 py-2 text-center text-sm text-blue-100">
      <span>{busy ? 'Сайт шинэчлэгдсэн. Дуусгаад шинэчлээрэй.' : 'Сайт шинэчлэгдсэн.'}</span>
      <button type="button" onClick={() => location.reload()} className="rounded-full bg-blue-500 px-3 py-1 text-xs font-semibold text-black hover:bg-blue-400">
        Шинэчлэх
      </button>
    </div>
  );
}
