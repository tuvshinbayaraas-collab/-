import {Check, Circle, Eye, EyeOff} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {authError, changePassword, useSession} from '../lib/session';
import Sheet from './Sheet';

/** A password field with its own show/hide eye. */
function Secret({
  label,
  value,
  onChange,
  autoComplete,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="text-sm text-neutral-300">{label}</span>
      <span className="relative mt-1 block">
        <input
          autoFocus={autoFocus}
          className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 pr-11 outline-none focus:border-blue-500"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Нууц үгийг нуух' : 'Нууц үгийг харах'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-400 hover:text-neutral-200"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}

/**
 * «Нууц үг солих» (the profile; for a teacher the settings and the note about a new device too): every other device is
 * signed out with it. A teacher's opens every student's data, so it is a longer one, and the current one has to be
 * typed: the browser doesn't fill it in for whoever sits down at a computer the teacher left open.
 */
export default function PasswordSheet({onClose}: {onClose: () => void}) {
  const {admin: teacher, profile} = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  // «Солих» pressed with something missing: it says what, in one line.
  const [need, setNeed] = useState(false);

  const least = teacher ? 10 : 6;
  const login = profile?.username.toLowerCase();
  const rules = [
    {ok: next.length >= least, text: `${least} тэмдэгтээс багагүй`, fix: `Шинэ нууц үг ${least} тэмдэгтээс багагүй байна.`},
    ...(teacher
      ? [
          {ok: /\d/.test(next) && /\p{L}/u.test(next), text: 'Үсэг, тоотой', fix: 'Шинэ нууц үг үсэг, тоотой байна.'},
          {ok: !!next && !(login && next.toLowerCase().includes(login)), text: 'Нэвтрэх нэр ороогүй', fix: 'Нэвтрэх нэрээ оруулбал таахад амархан. Өөр нууц үг бичнэ үү.'},
        ]
      : []),
    {ok: !!next && next === again, text: 'Хоёр шинэ нь ижил', fix: 'Хоёр шинэ нууц үг өөр байна.'},
    {ok: !!next && next !== current, text: 'Одоогийнхоосоо өөр', fix: 'Шинэ нууц үг одоогийнхоосоо өөр байна.'},
  ];
  const ready = !!current && rules.every((r) => r.ok);
  const missing = !current ? 'Одоогийн нууц үгээ бичээрэй.' : rules.find((r) => !r.ok)?.fix;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return setNeed(true);
    setBusy(true);
    setError('');
    try {
      await changePassword(current, next);
      if (teacher) void import('../lib/signins').then((m) => m.passwordChanged()).catch(() => {});
      setDone(true);
    } catch (err) {
      const code = (err as {code?: string}).code ?? '';
      setError(
        ['auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials'].includes(code) ? 'Одоогийн нууц үг буруу байна.' : authError(err),
      );
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <Sheet title="Нууц үг солих" onClose={onClose}>
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-500/15 text-green-400">
            <Check size={32} />
          </span>
          <p className="mt-4 text-lg font-semibold">Нууц үг солигдлоо</p>
          <p className="mt-1 text-sm text-neutral-400">Бусад төхөөрөмжөөс гарлаа. Тэнд шинэ нууц үгээрээ орно.</p>
          <button onClick={onClose} className="btn btn-main mt-6 w-full">
            Болсон
          </button>
        </div>
      </Sheet>
    );

  return (
    <Sheet title="Нууц үг солих" sub={teacher ? 'Солимогц бусад бүх төхөөрөмжөөс гарна.' : 'Шинэ нууц үгээ хэнд ч бүү хэлээрэй.'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Secret label="Одоогийн нууц үг" value={current} onChange={setCurrent} autoComplete={teacher ? 'one-time-code' : 'current-password'} autoFocus />
        <Secret label="Шинэ нууц үг" value={next} onChange={setNext} autoComplete="new-password" />
        <Secret label="Шинэ нууц үг дахин" value={again} onChange={setAgain} autoComplete="new-password" />
        <ul className="space-y-1 pt-1 text-sm">
          {rules.map((r) => (
            <li key={r.text} className={`flex items-center gap-2 ${r.ok ? 'text-green-400' : 'text-neutral-500'}`}>
              {r.ok ? <Check size={16} /> : <Circle size={16} />} {r.text}
            </li>
          ))}
        </ul>
        {need && missing && (
          <p role="status" className="text-sm text-amber-300">
            {missing}
          </p>
        )}
        {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn btn-quiet">
            Болих
          </button>
          <button disabled={busy} aria-disabled={!ready || undefined} className={ready ? 'btn btn-main' : 'hit rounded-full bg-neutral-800 py-2.5 text-sm font-semibold text-neutral-400'}>
            {busy ? 'Сольж байна…' : 'Солих'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
