import {useState, type ReactNode} from 'react';

/** A button that is never dead: while something is `missing` it looks quiet, and pressed it says in one line what that is. */
export default function ReadyButton({missing, busy, onClick, submit, className, children}: {missing?: string | false; busy?: boolean; onClick?: () => void; submit?: boolean; className: string; children: ReactNode}) {
  const [said, setSaid] = useState(false);
  return (
    <>
      <button
        type={submit ? 'submit' : 'button'}
        disabled={busy}
        aria-disabled={!!missing || undefined}
        onClick={(e) => {
          setSaid(!!missing);
          if (missing) e.preventDefault();
          else onClick?.();
        }}
        className={`${className} aria-disabled:opacity-50`}
      >
        {children}
      </button>
      <span role="status" className={said && missing ? 'block w-full text-sm text-amber-200' : 'sr-only'}>
        {said && missing}
      </span>
    </>
  );
}
