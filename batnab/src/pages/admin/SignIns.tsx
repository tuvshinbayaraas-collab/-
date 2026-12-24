import {Laptop, Smartphone} from 'lucide-react';
import {useState} from 'react';
import PasswordSheet from '../../components/PasswordSheet';
import {device} from '../../lib/push';
import {useSession} from '../../lib/session';
import {useSignInList, useStranger} from '../../lib/signins';
import {clock, dayLabel} from '../../lib/time';

const when = (t: number) => `${dayLabel(t)} ${clock(t)}`;
const iconOf = (d: string) => (/^(Windows|Mac|Linux|Chromebook) /.test(d) ? Laptop : Smartphone);

/** On top of the dashboard: the account was signed in to on a device the teacher hasn't said is theirs. */
export function NewDevice() {
  const {stranger: s, mine} = useStranger();
  const [open, setOpen] = useState(false);
  const Icon = s ? iconOf(s.d) : Laptop;
  return (
    <>
      {s && (
        <section aria-label="Шинэ төхөөрөмж" className="@container mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-amber-500/10 p-4 print:hidden" data-new-device={s.k}>
          <span className="flex min-w-0 flex-1 basis-64 items-start gap-3">
            <Icon size={20} className="mt-0.5 hidden shrink-0 text-amber-300 @3xs:block" aria-hidden />
            <span className="min-w-0">
              <span className="block font-semibold">Таны бүртгэлээр шинэ төхөөрөмжөөс нэвтэрсэн байна</span>
              <span className="mt-0.5 block text-sm text-neutral-300 [overflow-wrap:anywhere]">
                {s.d}, {when(s.t)}
              </span>
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => mine(s)} className="btn btn-quiet">
              Би мөн
            </button>
            <button type="button" onClick={() => setOpen(true)} className="btn btn-main">
              Би биш
            </button>
          </span>
        </section>
      )}
      {open && <PasswordSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** «Тохиргоо»: where the account has been signed in lately, and the way to put the others out. */
export default function SignInsSection() {
  const list = useSignInList();
  const {profile} = useSession();
  const [open, setOpen] = useState(false);
  const here = device();
  return (
    <section className="rounded-2xl bg-neutral-900 p-5" data-sign-ins={list?.length ?? ''}>
      <h2 className="font-semibold">Таны бүртгэлээр нэвтэрсэн төхөөрөмж</h2>
      <ul className="mt-2 divide-y divide-neutral-800">
        {(list ?? []).slice(0, 8).map((s) => {
          const Icon = iconOf(s.d);
          const over = s.t < (profile?.out ?? 0);
          return (
            <li key={s.t} className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5 text-sm ${over ? 'text-neutral-500' : ''}`}>
              <Icon size={18} className="shrink-0 text-neutral-400" aria-hidden />
              <span className="min-w-0 flex-1 basis-40 font-medium [overflow-wrap:anywhere]">
                {s.d}
                {s.k === here && !over && <span className="font-normal text-neutral-400"> (энэ төхөөрөмж)</span>}
              </span>
              <span className={over ? '' : 'text-neutral-400'}>
                {when(s.t)}
                {over && ', гарсан'}
              </span>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-quiet mt-3">
        Нууц үг солих
      </button>
      {open && <PasswordSheet onClose={() => setOpen(false)} />}
    </section>
  );
}
