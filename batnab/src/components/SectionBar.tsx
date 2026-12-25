import {useLayoutEffect, useRef, useState} from 'react';
import {Link} from '../lib/router';
import {sectionsFor, useSections} from '../lib/sections';
import {looksStudent, useSession} from '../lib/session';

/**
 * On a page of a section with several places (Математик, Анги): those places along the top, this one marked, to move
 * between them in a tap. A student's only (the teacher has the dashboard); not on a page inside a place (a topic, a
 * game), where the work is.
 */
const ALL = sectionsFor({learn: true, leaderboard: true, games: true});

export default function SectionBar({path}: {path: string}) {
  const session = useSession();
  const sections = useSections();
  const box = useRef<HTMLElement>(null);
  // Some of them scrolled off at the start: they fade out there too.
  const [cut, setCut] = useState(false);
  // Found among all the places, so one that shows once the settings come (the leaderboard, «Сурах») has its bar at once.
  const id = ALL.find((s) => s.places.length > 1 && s.places.some((p) => p.href === path))?.id;
  const section = sections.find((s) => s.id === id && s.places.length > 1) ?? ALL.find((s) => s.id === id);
  const shown = !!section && looksStudent(session);
  const count = section?.places.length;
  // The marked one brought into sight on a narrow screen (only as far as needed: the first ones stay where they are).
  // Again when the settings have brought more places, and when the font has come: both push it along.
  useLayoutEffect(() => {
    let live = true;
    const keep = () => {
      const nav = box.current;
      const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!live || !nav || !on) return;
      const n = nav.getBoundingClientRect();
      const a = on.getBoundingClientRect();
      if (a.right > n.right - 32) nav.scrollLeft += a.right - n.right + 40;
      else if (a.left < n.left) nav.scrollLeft -= n.left - a.left + 16;
      setCut(nav.scrollLeft > 4);
    };
    keep();
    if (document.fonts?.status === 'loading') document.fonts.ready.then(keep);
    return () => {
      live = false;
    };
  }, [path, shown, count]);
  if (!shown) return null;
  return (
    <div className="mx-auto -mt-1 mb-3 flex max-w-6xl items-center gap-2" data-section-bar={section.id}>
      {/* The section's name stays put; its places scroll beside it, fading out at the edge while there are more. Room
          above and below them (the scroller clips) lets a finger reach each place 44px high. */}
      <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-neutral-300">
        <section.icon size={16} className="text-neutral-500" /> <span className="hidden min-[400px]:inline">{section.label}</span>
      </span>
      <nav
        ref={box}
        aria-label={section.label}
        onScroll={(e) => setCut(e.currentTarget.scrollLeft > 4)}
        className={`relative -mb-0.5 -mt-1.5 flex min-w-0 flex-1 gap-1 overflow-x-auto overscroll-x-contain py-1.5 ${cut ? '[mask-image:linear-gradient(to_right,transparent,black_2rem,black_calc(100%-2rem),transparent)]' : '[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]'} [scrollbar-width:none]`}
      >
        {section.places.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            aria-current={p.href === path ? 'page' : undefined}
            className={`hit shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${p.href === path ? 'bg-blue-500/15 font-medium text-blue-200' : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100'}`}
          >
            {p.short ?? p.label}
          </Link>
        ))}
        <span className="w-9 shrink-0" aria-hidden />
      </nav>
    </div>
  );
}
