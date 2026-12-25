import type {ReactNode} from 'react';
import {Link} from '../lib/router';
import Face, {MEDAL} from './Face';

export interface Best {
  uid: string;
  name: string;
  s: number;
  /** A quiet line under the score. */
  sub?: ReactNode;
}

/**
 * The first three of a board side by side, each in their picture and frame, leading to their profile; one under another
 * where there is no room (a small phone with large text). `aside`: the teacher's button on each.
 */
export default function TopThree({top, me, unit, aside}: {top: Best[]; me?: string; unit?: string; aside?: (i: number) => ReactNode}) {
  return (
    <div className="@container px-2 pb-1 pt-3">
      <ol className="flex items-stretch justify-center gap-1 @max-[16rem]:flex-col" data-top-three>
        {top.slice(0, 3).map((e, i) => (
          <li key={e.uid} className={`relative min-w-0 max-w-36 flex-1 rounded-xl @max-[16rem]:max-w-none ${e.uid === me ? 'bg-blue-500/10' : ''}`} data-board-row={e.uid}>
            <Link
              href={`/u/${e.uid}`}
              className="flex h-full flex-col items-center rounded-xl px-1 py-2.5 text-center hover:bg-neutral-800/60 @max-[16rem]:flex-row @max-[16rem]:gap-3 @max-[16rem]:px-2 @max-[16rem]:text-left"
            >
              <span className="flex h-14 shrink-0 items-end">
                <span className="relative">
                  <Face uid={e.uid} name={e.name} size={i ? 46 : 56} />
                  {/* (Its size in px, like the picture's: with large text it doesn't cover it.) */}
                  <span className="absolute -bottom-1 -right-1.5 flex h-[20px] w-[20px] items-center justify-center rounded-full border-2 border-neutral-900 text-[11px] font-extrabold leading-none text-black" style={{background: MEDAL[i]}}>
                    {i + 1}
                  </span>
                </span>
              </span>
              <span className="mt-2 min-w-0 max-w-full @max-[16rem]:mt-0 @max-[16rem]:flex-1">
                <span className={`block text-sm font-medium leading-snug [overflow-wrap:anywhere] ${e.uid === me ? 'text-blue-200' : ''}`}>{e.name}</span>
                <span className="block font-bold tabular-nums">
                  {e.s}
                  {unit && <span className="text-xs font-normal text-neutral-400"> {unit}</span>}
                </span>
                {e.sub && <span className="block text-xs text-neutral-500">{e.sub}</span>}
              </span>
            </Link>
            {aside && <span className="absolute right-0 top-0">{aside(i)}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
