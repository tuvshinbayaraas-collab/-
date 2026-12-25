import {ClipboardList, Home, Languages, MoreHorizontal, Settings, Sigma, UserRound} from 'lucide-react';
import {Suspense, useEffect, useState, type ReactNode} from 'react';
import {extra} from '../lib/extra';
import {Link, useLocation} from '../lib/router';
import {isAt, OTHER, PROMO, promoHere, useSections, type Place} from '../lib/sections';
import {looksStudent, useSession} from '../lib/session';
import {useWide} from '../lib/wide';
import Sheet from './Sheet';

const TaskCount = extra(() => import('./TaskCount'));

/** The bar's height (and the room left for it at the foot of the page). */
const BAR = 56;

/** Where the bar stays out of the way: a test, a game being played, the live contest, a print, a quiz or cards, a book being read, a lesson being gone through. */
const busy = (path: string, query: URLSearchParams) => (/^\/(test|games|print|live)(\/|$)/.test(path) && path !== '/games') || /^\/lessons\/./.test(path) || (path === '/english' && query.has('play')) || (path === '/books' && query.has('read'));

/**
 * On a phone, a student's sections along the foot of the screen, as in an app: Нүүр, Математик, Англи, Даалгавар, Бусад.
 * Математик and Бусад open their places from the bottom; the rest go straight to their page. Not on a computer (the top
 * bar has them), not for the teacher (the dashboard), not while working on a test, a game or a quiz.
 */
export default function BottomBar() {
  const session = useSession();
  const {path, query} = useLocation();
  const wide = useWide();
  const sections = useSections();
  const [open, setOpen] = useState<'math' | 'more' | null>(null);
  const shown = !wide && looksStudent(session) && !busy(path, query);
  // Things floating at the foot of the page («Хадгалагдлаа») sit above the bar while it's there.
  useEffect(() => {
    if (!shown) return;
    document.documentElement.style.setProperty('--bottom-bar', `${BAR}px`);
    return () => {
      document.documentElement.style.removeProperty('--bottom-bar');
    };
  }, [shown]);
  // A page changed: whatever was opened closes.
  useEffect(() => setOpen(null), [path]);
  if (!shown) return null;
  const of = (id: string) => sections.find((s) => s.id === id)?.places ?? [];
  const math = of('math');
  const more: Place[] = [...OTHER.flatMap(of), ...of('class'), ...(promoHere(session.user?.uid) ? [PROMO] : []), {href: '/profile', label: 'Профайл', icon: UserRound}, {href: '/settings', label: 'Тохиргоо', icon: Settings}];
  const tab = (key: string, label: string, icon: ReactNode, on: boolean, act: {href: string} | {open: 'math' | 'more'}) => {
    const look = `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] leading-none ${on ? 'font-semibold text-blue-300' : 'text-neutral-400'}`;
    return 'href' in act ? (
      <Link key={key} href={act.href} aria-current={on ? 'page' : undefined} className={look} data-tab={key}>
        {icon}
        <span className="max-w-full text-center [overflow-wrap:anywhere]">{label}</span>
      </Link>
    ) : (
      <button key={key} type="button" onClick={() => setOpen(act.open)} aria-haspopup="dialog" aria-expanded={open === act.open} className={look} data-tab={key}>
        {icon}
        <span className="max-w-full text-center [overflow-wrap:anywhere]">{label}</span>
      </button>
    );
  };
  return (
    <>
      {/* Room at the foot of the page, so its end isn't under the bar. */}
      <div aria-hidden style={{height: BAR}} className="shrink-0" />
      <nav
        aria-label="Хэсгүүд"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-neutral-800 bg-page pb-[env(safe-area-inset-bottom)]"
        style={{height: `calc(${BAR}px + env(safe-area-inset-bottom))`}}
        data-bottom-bar
      >
        {tab('home', 'Нүүр', <Home size={21} />, path === '/', {href: '/'})}
        {tab('math', 'Математик', <Sigma size={21} />, math.some((p) => isAt(path, p.href)), {open: 'math'})}
        {tab('english', 'Англи', <Languages size={21} />, isAt(path, '/english'), {href: '/english'})}
        {tab(
          'tasks',
          'Даалгавар',
          // (The number sits on the sign it counts.)
          <span className="relative">
            <ClipboardList size={21} />
            <Suspense fallback={null}>
              <TaskCount className="absolute -right-3 -top-1.5 ring-2 ring-page" />
            </Suspense>
          </span>,
          isAt(path, '/tasks'),
          {href: '/tasks'},
        )}
        {tab('more', 'Бусад', <MoreHorizontal size={21} />, more.some((p) => isAt(path, p.href)), {open: 'more'})}
      </nav>
      {open && (
        <Sheet title={open === 'math' ? 'Математик' : 'Бусад'} onClose={() => setOpen(null)}>
          {/* Three across; fewer where the names would break (a narrow phone, large text). */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(5.5rem,30%)),1fr))] gap-1 pb-2" data-bar-sheet={open}>
            {(open === 'math' ? math : more).map((p) => (
              <Link
                key={p.href}
                href={p.href}
                onClick={() => setOpen(null)}
                aria-current={isAt(path, p.href) ? 'page' : undefined}
                className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-center text-xs leading-tight ${isAt(path, p.href) ? 'bg-blue-500/15 text-blue-200' : 'text-neutral-200 hover:bg-neutral-800'}`}
              >
                <p.icon size={24} className={isAt(path, p.href) ? 'text-blue-300' : 'text-neutral-400'} />
                <span className="w-full break-words">{p.label}</span>
              </Link>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
