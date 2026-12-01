import {useLayoutEffect, useRef} from 'react';
import {Link} from '../lib/router';
import {useSections} from '../lib/sections';
import {useSession} from '../lib/session';

/**
 * On a page of a section with several places (Математик, Анги): those places along the top, this one marked, to move
 * between them in a tap. A student's only (the teacher has the dashboard); not on a page inside a place (a topic, a
 * game), where the work is.
 */
export default function SectionBar({path}: {path: string}) {
  const {profile, admin} = useSession();
  const sections = useSections();
  const box = useRef<HTMLElement>(null);
  const section = sections.find((s) => s.places.length > 1 && s.places.some((p) => p.href === path));
  const shown = !!section && !admin && !!profile && !profile.disabled;
  // The marked one in the middle on a narrow screen (once the bar is there: the account may come a moment later).
  useLayoutEffect(() => {
    const nav = box.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !on) return;
    const n = nav.getBoundingClientRect();
    const a = on.getBoundingClientRect();
    nav.scrollLeft += a.left - n.left - (n.width - a.width) / 2;
  }, [path, shown]);
  if (!shown) return null;
  return (
    <nav ref={box} aria-label={section.label} className="relative mx-auto -mt-1 mb-3 flex max-w-6xl gap-1 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none]" data-section-bar={section.id}>
      <span className="flex shrink-0 items-center gap-1.5 pr-1 text-sm font-semibold text-neutral-300">
        <section.icon size={16} className="text-neutral-500" /> {section.label}
      </span>
      {section.places.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          aria-current={p.href === path ? 'page' : undefined}
          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${p.href === path ? 'bg-blue-500/15 font-medium text-blue-200' : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100'}`}
        >
          {p.short ?? p.label}
        </Link>
      ))}
    </nav>
  );
}
