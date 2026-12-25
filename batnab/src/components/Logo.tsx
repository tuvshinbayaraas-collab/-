import {useId} from 'react';
import {Link} from '../lib/router';

/**
 * Batnab's mark: a square root that is also a tick (a right answer), and a gold dot under its bar (the x under the
 * root), on a tile of the site's own blue. The same drawing makes the favicon and the app icons (public/icons).
 * `snow`: with snow on it while the winter season is on (index.css; components/WorkSync says when).
 */
export function LogoMark({size = 30, className = '', snow}: {size?: number; className?: string; snow?: boolean}) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" overflow={snow ? 'visible' : undefined} aria-hidden className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6b86ff" />
          <stop offset="1" stopColor="#2f3fc9" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id})`} />
      <path d="M6.6 16.9 10.4 15.2 14.3 23.4 19.5 8.7H25.8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22.7" cy="16.9" r="2.55" fill="var(--color-gold)" />
      {snow && <path className="logo-snow" d="M-.3 5.4C-1 1.4 2.6-1.9 8.6-1.9 13-2.7 19-2.7 23.6-1.9 29.4-1.9 33 1.4 32.3 5.8C30.5 5.8 30.5 7.2 28.7 7.2 26.7 7.2 26.7 4.2 24.7 4.2 22.6 4.2 22.6 6.4 20.5 6.4 18.5 6.4 18.5 4 16.5 4 14.4 4 14.4 6.8 12.3 6.8 10.3 6.8 10.3 4.2 8.3 4.2 6.2 4.2 6.2 6.6 4.2 6.6 2 6.6 2 5.4-.3 5.4Z" fill="#f6f9ff" stroke="#bccff5" strokeWidth=".9" strokeLinejoin="round" />}
    </svg>
  );
}

/** The mark and the name, to the home page. */
export default function Logo() {
  return (
    <Link href="/" className="hit flex shrink-0 items-center gap-2.5 rounded-lg" aria-label="Batnab нүүр">
      <LogoMark snow />
      {/* (Inside a `@container` too narrow for the words, the mark alone: the link's name stays.) */}
      <span className="text-xl font-extrabold tracking-tight @max-[11rem]:hidden">Batnab</span>
    </Link>
  );
}
