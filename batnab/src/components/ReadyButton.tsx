import {useState, type ReactNode} from 'react';

/**
 * A button that is never dead: while something is `missing` it looks quiet (a grey box, its words still easy to read), and
 * pressed it says in one line what that is, under the buttons beside it. `label`: its name when it is only an icon.
 */
export default function ReadyButton({
  missing,
  busy,
  onClick,
  submit,
  label,
  className,
  children,
  ...data
}: {
  missing?: string | false;
  busy?: boolean;
  onClick?: () => void;
  submit?: boolean;
  label?: string;
  className: string;
  children: ReactNode;
  [data: `data-${string}`]: string | boolean | undefined;
}) {
  const [said, setSaid] = useState(false);
  return (
    <>
      <button
        type={submit ? 'submit' : 'button'}
        disabled={busy}
        aria-label={label}
        aria-disabled={!!missing || undefined}
        onClick={(e) => {
          setSaid(!!missing);
          if (missing) e.preventDefault();
          else onClick?.();
        }}
        className={missing ? `${className.replace('btn-main', 'btn-quiet')} text-neutral-400` : className}
        {...data}
      >
        {children}
      </button>
      <span role="status" className={said && missing ? 'order-last col-span-full block w-full text-sm text-amber-200' : 'sr-only'}>
        {said && missing}
      </span>
    </>
  );
}
