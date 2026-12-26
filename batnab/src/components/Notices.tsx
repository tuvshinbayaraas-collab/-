import {Lock, LogIn, UserX} from 'lucide-react';
import type {ReactNode} from 'react';
import {logOut} from '../lib/session';
import {Link} from '../lib/router';

/** A page with nothing to show: why, and the way on (`href`, named `go`). `part`: under a page's own heading. */
export function CenterNote({icon, title, children, href, go, part}: {icon?: ReactNode; title: string; children?: ReactNode; href?: string; go?: string; part?: boolean}) {
  const Title = part ? 'h2' : 'h1';
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      {icon && <div className="mb-3 text-neutral-500">{icon}</div>}
      <Title className="text-xl font-semibold">{title}</Title>
      {children && <div className="mt-2 text-neutral-400">{children}</div>}
      {href && (
        <Link href={href} className="btn btn-quiet press mt-5">
          {go}
        </Link>
      )}
    </div>
  );
}

export const loginHref = (next = location.pathname + location.search) => `/login?next=${encodeURIComponent(next)}`;

export function LoginButton({next, label = 'Нэвтрэх'}: {next?: string; label?: string}) {
  return (
    <Link href={loginHref(next)} className="btn btn-main press">
      <LogIn size={18} /> {label}
    </Link>
  );
}

/** For guests on a page that needs an account. */
export function LockedNote({title = 'Эхлээд нэвтрээрэй', text, trial, part}: {title?: string; text?: string; trial?: string; part?: boolean}) {
  return (
    <CenterNote icon={<Lock size={36} />} title={title} part={part}>
      <p>{text ?? 'Нэвтрэх нэр, нууц үгээ багшаасаа аваарай.'}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <LoginButton />
        {trial && (
          <Link href={`/test/${trial}`} className="btn btn-quiet press">
            Туршилтаар өгөх
          </Link>
        )}
      </div>
    </CenterNote>
  );
}

/** Signed in, but the teacher hasn't made (or has blocked) this account's profile. */
export function InactiveNote({blocked, part}: {blocked?: boolean; part?: boolean}) {
  return (
    <CenterNote icon={<UserX size={36} />} title={blocked ? 'Бүртгэл түр хаалттай байна' : 'Бүртгэл идэвхгүй байна'} part={part}>
      <p>Багшдаа хэлээрэй.</p>
      <button onClick={logOut} className="btn btn-quiet press mt-5">
        Гарах
      </button>
    </CenterNote>
  );
}
