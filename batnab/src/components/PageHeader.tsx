import type {ReactNode} from 'react';

/**
 * A page's top: its one h1, named as the menu names the page; under it what must be known first (`sub`), if anything;
 * on the right what goes with it (`side`), which moves under the title when there's no room.
 */
export default function PageHeader({title, sub, side}: {title: ReactNode; sub?: ReactNode; side?: ReactNode}) {
  return (
    <header className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
      <div className={`min-w-0 ${sub ? 'flex-1 basis-[min(9rem,100%)]' : 'grow'}`}>
        <h1 className="type-title [overflow-wrap:anywhere]">{title}</h1>
        {sub && <p className="type-sub mt-0.5">{sub}</p>}
      </div>
      {side}
    </header>
  );
}
