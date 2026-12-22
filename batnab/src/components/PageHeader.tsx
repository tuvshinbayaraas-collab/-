import type {ReactNode} from 'react';

/** A page's top: its one h1, and on the right what goes with it (`side`), which moves under it when there's no room. */
export default function PageHeader({title, side}: {title: ReactNode; side?: ReactNode}) {
  return (
    <header className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
      <h1 className="type-title min-w-0 grow [overflow-wrap:anywhere]">{title}</h1>
      {side}
    </header>
  );
}
