import {BellRing, X} from 'lucide-react';
import {useState} from 'react';
import {pushSupport, turnOnPush} from '../lib/push';
import {Link} from '../lib/router';

const LATER = 'batnab.push.later';
const DAY = 86_400_000;

const permission = () => (typeof Notification === 'function' ? Notification.permission : 'denied');

/**
 * Turning on notifications on the phone itself (lib/push): in the bell's list (`small`) and as a card on the home page
 * until turned on (or put off for a week). On an iPhone not from the home-screen icon, says to add it there first.
 */
export default function PushOn({small = false}: {small?: boolean}) {
  const support = pushSupport();
  const [state, setState] = useState(permission);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [later, setLater] = useState(() => {
    try {
      return Number(localStorage.getItem(LATER)) > Date.now() - 7 * DAY;
    } catch {
      return false;
    }
  });
  if (support === 'no' || state === 'granted' || (!small && later)) return null;
  const putOff = () => {
    try {
      localStorage.setItem(LATER, String(Date.now()));
    } catch {
      // private window: for this visit
    }
    setLater(true);
  };
  const on = () => {
    setBusy(true);
    setError('');
    turnOnPush()
      .then(setState, (e: Error) => setError(`Асааж чадсангүй: ${e.message}`))
      .finally(() => setBusy(false));
  };
  const text =
    support === 'home'
      ? 'iPhone дээр сайтыг нүүр дэлгэцэндээ нэмээд тэндээс нээвэл мэдэгдэл утсанд тань ирнэ.'
      : state === 'denied'
        ? 'Энэ төхөөрөмж дээр мэдэгдэл хаалттай байна. Утасныхаа тохиргооноос энэ сайтад мэдэгдэл зөвшөөрнө үү.'
        : 'Шинэ даалгавар, сануулга, багшийн хариу сайт хаалттай байсан ч утсанд тань ирнэ.';
  const action =
    support === 'home' ? (
      <Link href="/?app" className="rounded-full bg-sky-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-sky-400">
        Яаж нэмэх вэ
      </Link>
    ) : state === 'default' ? (
      <button onClick={on} disabled={busy} className="rounded-full bg-sky-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-60">
        {busy ? 'Асааж байна…' : 'Мэдэгдэл асаах'}
      </button>
    ) : null;
  if (small)
    return (
      <div className="mx-4 mt-2 rounded-xl bg-neutral-800 p-3 text-sm">
        <p className="text-neutral-300">{text}</p>
        {action && <div className="mt-2">{action}</div>}
        {error && <p className="mt-1 text-red-400">{error}</p>}
      </div>
    );
  return (
    <div className="flex gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
      <BellRing size={20} className="mt-0.5 shrink-0 text-sky-300" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-sky-200">Утсандаа мэдэгдэл авах</p>
        <p className="mt-1 text-sm text-neutral-200">{text}</p>
        {action && <div className="mt-2">{action}</div>}
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      </div>
      <button onClick={putOff} aria-label="Дараа" className="-mr-1 -mt-1 h-fit rounded-full p-1.5 text-neutral-400 hover:bg-neutral-800">
        <X size={16} />
      </button>
    </div>
  );
}
