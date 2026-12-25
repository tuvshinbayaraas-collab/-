import type {ReactNode} from 'react';
import {Link} from '../lib/router';

/** A page or a part with nothing in it yet: what comes here, and the one thing to do meanwhile (`go`, to `href`). */
export default function Empty({children, go, href}: {children: ReactNode; go?: string; href?: string}) {
  return (
    <div className="card mt-4 flex flex-col items-center gap-4 px-5 py-7 text-center" data-empty>
      <p className="text-balance text-neutral-300">{children}</p>
      {href && (
        <Link href={href} className="btn btn-quiet">
          {go}
        </Link>
      )}
    </div>
  );
}
