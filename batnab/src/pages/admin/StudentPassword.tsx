import {Check, Copy, Loader2, RefreshCw, TriangleAlert} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import Sheet from '../../components/Sheet';
import {randomPassword} from '../../lib/accounts';
import {givePassword, LEAST, MOST, RUN_PASSWORD, type Given} from '../../lib/passwords';

/** The new password, kept by the student's page to show until it is left (it can't be read back). */
export interface NewPassword {
  uid: string;
  password: string;
  /** What went wrong with starting the run that sets it. */
  trouble: string;
}

/** After this long it is said that it is slow. */
const SLOW = 120_000;

/**
 * «Нууц үг солих» on a student's page, for one who forgot theirs: one is offered, and the teacher may type their own.
 * Then both names to sign in with, to pass on, and whether they work yet (lib/passwords: within a minute).
 */
export default function StudentPassword({
  uid,
  name,
  username,
  state,
  given,
  onGiven,
  onClose,
}: {
  uid: string;
  name: string;
  username: string;
  state: Given | false | null;
  given: NewPassword | null;
  onGiven: (p: NewPassword | null) => void;
  onClose: () => void;
}) {
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches);
  const [text, setText] = useState(() => randomPassword());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const password = text.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < LEAST) return setError(`Нууц үг ${LEAST} тэмдэгтээс багагүй байна.`);
    setBusy(true);
    setError('');
    try {
      onGiven({uid, password, trouble: await givePassword(uid, password)});
    } catch (err) {
      setError((err as {code?: string}).code === 'PERMISSION_DENIED' ? 'Энэ бүртгэлийн нууц үгийг эндээс солих боломжгүй.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (given)
    return (
      <Sheet title="Нууц үг солих" sub={name} onClose={onClose}>
        <NewOne username={username} password={given.password} />
        <State state={state} trouble={given.trouble} />
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => (setText(randomPassword()), onGiven(null))} className="btn btn-quiet">
            Дахин солих
          </button>
          <button type="button" onClick={onClose} className="btn btn-main">
            Болсон
          </button>
        </div>
      </Sheet>
    );

  return (
    <Sheet title="Нууц үг солих" sub={name} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="block">
          <span className="text-sm text-neutral-300">Шинэ нууц үг</span>
          <span className="relative mt-1 block">
            <input
              // (Not on a phone: its keyboard would cover «Солих», and one is offered already.)
              autoFocus={!touch}
              onFocus={(e) => e.target.select()}
              value={text}
              onChange={(e) => (setText(e.target.value), setError(''))}
              maxLength={MOST}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 pr-[48px] font-mono text-lg outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => (setText(randomPassword()), setError(''))}
              aria-label="Өөр нууц үг"
              className="absolute inset-y-0 right-0 flex w-[44px] items-center justify-center text-neutral-400 hover:text-neutral-200"
            >
              <RefreshCw size={18} />
            </button>
          </span>
        </label>
        <p role="status" className={`mt-2 text-sm ${error ? 'text-amber-300' : 'text-neutral-400'}`}>
          {error || 'Өөрөө зохиож бичиж болно. Дүн, ахиц нь хэвээр үлдэнэ.'}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="btn btn-quiet">
            Болих
          </button>
          <button disabled={busy} className="btn btn-main">
            {busy ? 'Сольж байна…' : 'Солих'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** What the student signs in with, large enough to read out, and copied together to send. */
function NewOne({username, password}: {username: string; password: string}) {
  const [copied, setCopied] = useState(false);
  const text = `${location.host}\nНэвтрэх нэр: ${username}\nНууц үг: ${password}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert(text);
    }
  };
  return (
    <div className="rounded-2xl bg-neutral-950 p-4">
      <dl className="space-y-2">
        {[
          ['Нэвтрэх нэр', username],
          ['Шинэ нууц үг', password],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-neutral-400">{k}</dt>
            <dd className="font-mono text-xl font-semibold [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={copy} className="btn btn-quiet mt-3">
        {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Хууллаа' : 'Хуулах'}
      </button>
    </div>
  );
}

/** Whether the new password works yet. */
function State({state, trouble}: {state: Given | false | null; trouble: string}) {
  const waiting = !!state && !state.done && !state.error;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setSlow(true), SLOW);
    return () => clearTimeout(t);
  }, [waiting]);
  const line = 'mt-4 flex items-start gap-2 text-sm';
  if (state && state.done)
    return (
      <p role="status" className={`${line} text-green-400`} data-password="done">
        <Check size={18} className="shrink-0" aria-hidden /> Солигдлоо. Сурагч одоо нэвтэрч болно.
      </p>
    );
  if (state && state.error)
    return (
      <p role="status" className={`${line} text-amber-300`} data-password="error">
        <TriangleAlert size={18} className="shrink-0" aria-hidden /> {state.error}
      </p>
    );
  if (trouble || slow)
    return (
      <div role="status" className={`${line} text-amber-300`} data-password="slow">
        <TriangleAlert size={18} className="shrink-0" aria-hidden />
        <p>
          {trouble || 'GitHub удааширч байна. Хааж болно, солигдохоор сурагчийн хуудсанд бичигдэнэ.'}{' '}
          <a href={RUN_PASSWORD} target="_blank" rel="noreferrer" className="hit font-semibold underline underline-offset-2">
            Одоо эхлүүлэх
          </a>
        </p>
      </div>
    );
  return (
    <p role="status" className={`${line} text-neutral-300`} data-password="waiting">
      <Loader2 size={18} className="shrink-0 animate-spin text-blue-400 motion-reduce:animate-none" aria-hidden /> Солиж байна. 1 минут орчим болно.
    </p>
  );
}
