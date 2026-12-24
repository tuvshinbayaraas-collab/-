import {BookMarked, ChevronDown, CircleHelp, Download, GraduationCap, ListChecks, LogIn, LogOut, Moon, Settings, Sun, UserRound} from 'lucide-react';
import {Fragment, lazy, Suspense, useState, type ReactNode} from 'react';
import {useOffline} from '../lib/connection';
import {Link, useLocation} from '../lib/router';
import {logOut, shownName, useSession} from '../lib/session';
import {isAt, OTHER, PROMO, promoHere, useSections, type Place} from '../lib/sections';
import {useWide} from '../lib/wide';
import {lightSupported, useTheme} from '../lib/theme';
import Avatar from './Avatar';
import {openGuide} from '../lib/guide';
import {BetaBadge, useGetApp} from './GetApp';
import {useGuideRole} from './Guide';
import Logo from './Logo';

// The bell and its list come in their own file, after the page (it reads a fair bit to know what's new).
const Bell = lazy(() => import('./Bell'));
const TaskCount = lazy(() => import('./TaskCount'));

const navItem = 'whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors';
const look = (on: boolean) => `${navItem} ${on ? 'bg-blue-500/15 text-blue-200' : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100'}`;

/** A place in the top bar: a page, or a section opening its pages under it. */
type NavEntry = {href: string; label: string} | {label: string; places: Place[]};

/** A section's pages under its name in the top bar. */
function NavSection({label, places, path}: {label: string; places: Place[]; path: string}) {
  const [open, setOpen] = useState(false);
  const on = places.some((p) => isAt(path, p.href));
  return (
    <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className={`${look(on)} flex items-center gap-1`} data-nav-section={label}>
        {label} <ChevronDown size={14} className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" className="menu-in absolute left-0 top-10 z-50 min-w-52 origin-top-left rounded-xl bg-neutral-800 py-2 shadow-xl">
            {places.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                role="menuitem"
                aria-current={isAt(path, p.href) ? 'page' : undefined}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 whitespace-nowrap px-4 py-2 text-sm ${isAt(path, p.href) ? 'text-blue-200' : 'text-neutral-200 hover:bg-neutral-700'}`}
              >
                <p.icon size={17} className="shrink-0 text-neutral-400" /> {p.label}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The main places beside the logo (on a computer): pages, and sections that open their pages. */
function NavBar({entries, path, here}: {entries: NavEntry[]; path: string; here: (href: string) => boolean}) {
  return (
    <nav aria-label="Үндсэн цэс" className="relative mr-auto flex min-w-0 flex-1 items-center gap-1">
      {entries.map((e) =>
        'places' in e ? (
          <NavSection key={e.label} label={e.label} places={e.places} path={path} />
        ) : (
          <Link key={e.href} href={e.href} aria-current={here(e.href) ? 'page' : undefined} className={look(here(e.href))}>
            {e.label}
            {e.href === '/tasks' && (
              <Suspense fallback={null}>
                <TaskCount className="ml-1.5 inline-block" />
              </Suspense>
            )}
          </Link>
        ),
      )}
    </nav>
  );
}

export default function Header() {
  const {user, ready, profile, admin} = useSession();
  const {path} = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const app = useGetApp();
  const guideRole = useGuideRole();
  const sections = useSections();
  const name = shownName(profile);
  // What's on the page now ("Төхөөрөмжийн" included): the menu offers the other one.
  const {light, setTheme} = useTheme();
  // Without the internet the account's details don't come, so none of its places show: the downloaded books still open.
  const offline = useOffline();

  // The pages as small tiles, three to a row (the menu fits a phone's screen); the account's own actions as rows.
  const item = (href: string, icon: ReactNode, label: string) => (
    <Link
      href={href}
      onClick={() => setMenuOpen(false)}
      aria-current={path === href ? 'page' : undefined}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-xs leading-tight hover:bg-neutral-700 ${path === href ? 'bg-blue-500/15 text-blue-200' : ''}`}
    >
      {icon}
      <span className="w-full break-words">{label}</span>
    </Link>
  );
  const row = 'flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-neutral-700';
  // A page's row: blue where you are.
  const rowAt = (href: string) => `${row} ${path === href ? 'text-blue-200' : ''}`;
  // The phone's menu in groups: mathematics; the other lessons; games and the class; one's own. (The teacher's own
  // work is on the dashboard: a student's own lists are left out for them.)
  const of = (id: string) => sections.find((x) => x.id === id)?.places ?? [];
  const mineOnly = new Set(['/results', '/daily', '/mistakes', '/questions']);
  const groups = [
    {label: 'Математик', places: of('math')},
    {label: 'Бусад хичээл', places: [...of('english'), ...of('code'), ...of('books')]},
    {label: 'Тоглоом, анги', places: [...of('games'), ...of('class'), ...(promoHere(user?.uid) ? [PROMO] : [])]},
    {label: 'Би', places: [{href: '/profile', label: 'Профайл', icon: UserRound}, {href: '/settings', label: 'Тохиргоо', icon: Settings}]},
  ]
    .map((g) => ({...g, places: admin ? g.places.filter((p) => !mineOnly.has(p.href)) : g.places}))
    .filter((g) => g.places.length);

  // On a computer, the main places as links beside the logo (on a phone they're in the menu under the avatar).
  const wide = useWide();
  const active = profile && !profile.disabled;
  const nav: NavEntry[] = admin
    ? [
        {href: '/admin', label: 'Багшийн самбар'},
        {href: '/live', label: 'Live тэмцээн'},
        {href: '/admin/report', label: 'Тайлан'},
      ]
    : active
      ? [
          ...sections.filter((sec) => !OTHER.includes(sec.id)).map((sec) => (sec.places.length === 1 ? {href: sec.places[0].href, label: sec.label} : {label: sec.label, places: sec.places})),
          {label: 'Бусад', places: [...OTHER.flatMap(of), ...(promoHere(user?.uid) ? [PROMO] : [])]},
        ]
      : [];
  const here = (href: string) =>
    href === '/' ? path === '/' : path === href || (href !== '/admin' && path.startsWith(href + '/')) || (href === '/admin' && path.startsWith('/admin') && !path.startsWith('/admin/report'));

  // A lesson on a phone takes the whole screen, as in an app: its own bar leaves it.
  if (!wide && /^\/lessons\/./.test(path)) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-800/80 bg-page px-4 sm:px-6">
      {/* (Containers: where one is narrow for the text's size, the words go and the marks stay. Never around a menu: a
          container would hold its `fixed` layers in older browsers. So a guest's whole bar, else the logo's box alone.) */}
      <div className={`mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 ${user ? '' : '@container'}`}>
        {user && !wide ? (
          <div className="@container flex min-w-0 flex-1">
            <Logo />
          </div>
        ) : (
          <Logo />
        )}
        {user && wide && nav.length > 0 && <NavBar entries={nav} path={path} here={here} />}
        {user ? (
          <div className="flex items-center gap-2">
            {admin && !wide && path !== '/admin' && (
              <Link href="/admin" className="hidden items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium text-blue-300 hover:bg-blue-500/10 sm:flex">
                <GraduationCap size={18} /> Багшийн самбар
              </Link>
            )}
            {admin || (profile && !profile.disabled) ? (
              <Suspense fallback={<span className="block h-[34px] w-[34px]" />}>
                <Bell />
              </Suspense>
            ) : (
              // The bell's room while the account loads.
              !ready && <span className="block h-[34px] w-[34px]" />
            )}
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} aria-label="Миний бүртгэл" className="hit block rounded-full">
                <Avatar name={name} photo={profile?.photo} frame={profile?.frame} size={32} />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="menu-in absolute right-0 top-11 z-50 max-h-[calc(100vh-4rem)] w-72 origin-top-right max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-neutral-800 py-2 shadow-xl supports-[height:100dvh]:max-h-[calc(100dvh-4rem)]">
                    <div className="flex items-center gap-3 border-b border-neutral-700 px-4 pb-2.5 pt-1">
                      <Avatar name={name} photo={profile?.photo} frame={profile?.frame} size={40} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{name}</p>
                        <p className="truncate text-sm text-neutral-400">{profile ? `@${profile.username}` : ''}</p>
                      </div>
                    </div>
                    {admin && (
                      <div className="grid grid-cols-3 gap-0.5 border-b border-neutral-700 px-2 py-2">
                        {item('/admin', <GraduationCap size={20} />, 'Багшийн самбар')}
                        {item('/admin/report', <ListChecks size={20} />, 'Тайлан')}
                      </div>
                    )}
                    {!ready && offline && (
                      <div className="border-b border-neutral-700 py-1" data-menu-offline>
                        <Link href="/books" onClick={() => setMenuOpen(false)} className={row}>
                          <BookMarked size={20} /> Татсан ном
                        </Link>
                      </div>
                    )}
                    {/* A student's places are in the bars (the top one on a computer, the bottom one on a phone): their own pages here. */}
                    {profile && !profile.disabled && !admin && (
                      <div className="border-b border-neutral-700 py-1" data-menu-mine>
                        <Link href="/profile" onClick={() => setMenuOpen(false)} aria-current={path === '/profile' ? 'page' : undefined} className={rowAt('/profile')}>
                          <UserRound size={20} /> Профайл
                        </Link>
                        <Link href="/settings" onClick={() => setMenuOpen(false)} aria-current={path === '/settings' ? 'page' : undefined} className={rowAt('/settings')}>
                          <Settings size={20} /> Тохиргоо
                        </Link>
                      </div>
                    )}
                    {profile && !profile.disabled && admin && (
                      <div className="border-b border-neutral-700 px-2 py-1" data-menu-groups>
                        {groups.map((g) => (
                          <section key={g.label} aria-label={g.label} className="py-1">
                            <h3 className="px-2 pb-0.5 pt-1 text-xs font-semibold text-neutral-400">{g.label}</h3>
                            <div className="grid grid-cols-3 gap-0.5">
                              {g.places.map((p) => (
                                <Fragment key={p.href}>{item(p.href, <p.icon size={20} />, p.label)}</Fragment>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    )}
                    {guideRole && (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          openGuide();
                        }}
                        className={row}
                      >
                        <CircleHelp size={20} /> Заавар
                      </button>
                    )}
                    {lightSupported && (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setTheme(light ? 'dark' : 'light');
                        }}
                        className={row}
                      >
                        {light ? <Moon size={20} /> : <Sun size={20} />} {light ? 'Бараан загвар' : 'Гэрэлтэй загвар'}
                      </button>
                    )}
                    {!app.installed && (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          app.start();
                        }}
                        className={row}
                      >
                        <Download size={20} /> Апп татах
                        <span className="ml-auto">
                          <BetaBadge />
                        </span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logOut();
                      }}
                      className={row}
                    >
                      <LogOut size={20} /> Гарах
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          ready && (
            <div className="flex items-center gap-1">
              <button onClick={openGuide} aria-label="Заавар" title="Заавар" className="hit rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200">
                <CircleHelp size={20} />
              </button>
              {path !== '/login' && (
                <Link href="/login" aria-label="Нэвтрэх" className="hit flex items-center gap-2 rounded-full border border-neutral-700 px-3 py-1.5 text-sm font-medium text-blue-400 hover:bg-blue-500/10">
                  <LogIn size={18} />
                  <span className="@max-[17rem]:hidden">Нэвтрэх</span>
                </Link>
              )}
            </div>
          )
        )}
      </div>
    </header>
  );
}
