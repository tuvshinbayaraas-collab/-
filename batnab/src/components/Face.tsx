import {Crown} from 'lucide-react';
import {usePics} from '../lib/leaderboard';
import Avatar from './Avatar';

/** The first three places: gold, silver, bronze, the same on the light look (black is read on each). */
export const MEDAL = ['#fbbf24', '#cbd5e1', '#fb923c'];

/**
 * A classmate as others see them: their picture in their frame (what they won in the season is seen here). A round pulse
 * until it is in, or while the name isn't known. Read once in ten minutes (lib/leaderboard usePics).
 * `won`: a gold crown at the picture's foot (not over it: some frames have one of their own there).
 */
export default function Face({uid, name, size, won}: {uid: string; name: string | null; size: number; won?: boolean}) {
  const pic = usePics([uid])[uid];
  const face =
    !pic || name === null ? (
      <span aria-hidden className="block shrink-0 animate-pulse rounded-full bg-neutral-500/25 motion-reduce:animate-none" style={{width: size, height: size}} />
    ) : (
      <Avatar name={name.replace(/^@/, '')} photo={pic.photo} frame={pic.frame} size={size} />
    );
  if (!won) return face;
  const mark = Math.round(size * 0.2 + 12);
  return (
    <span className="relative inline-block shrink-0" data-won>
      {face}
      <span aria-hidden className="absolute -bottom-1 -right-2 flex items-center justify-center rounded-full border-2 border-neutral-900 text-black" style={{width: mark, height: mark, background: MEDAL[0]}}>
        <Crown size={Math.round(mark * 0.56)} strokeWidth={2.5} />
      </span>
    </span>
  );
}
