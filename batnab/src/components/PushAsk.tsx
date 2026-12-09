import {BellOff, ChevronDown, ChevronUp, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useGuideOpen} from '../lib/guide';
import {safePage} from '../lib/newVersion';
import {pushSupport, turnOnPush} from '../lib/push';
import {hidePushBar, usePushBarHidden} from '../lib/pushBar';
import {Link} from '../lib/router';
import {likely, useSession} from '../lib/session';
import Sheet from './Sheet';

const ASKED = 'batnab.push.asked';
const FOLD = 'batnab.push.fold';

const read = (k: string) => {
  try {
    return localStorage.getItem(k) === '1';
  } catch {
    return false;
  }
};
const write = (k: string, on: boolean) => {
  try {
    if (on) localStorage.setItem(k, '1');
    else localStorage.removeItem(k);
  } catch {
    // private window: for this visit
  }
};
const permission = () => (typeof Notification === 'function' ? Notification.permission : 'default');

/**
 * Notifications on the phone (lib/push): asked on the first visit on this device («Асаах» / «Үгүй»). Until they are on, a
 * line at the top of the site that folds to a small button; gone as soon as they are on. Not over a test or an editor.
 * The teacher hides the line with its X; anyone, in «Тохиргоо» (lib/pushBar, on this device).
 */
export default function PushAsk({path}: {path: string}) {
  const session = useSession();
  // (While the account loads, as this device had it: the line is there from the start instead of shoving the page.)
  const signedIn = likely(session).user;
  const hidden = usePushBarHidden();
  const guide = useGuideOpen();
  const support = pushSupport();
  const [state, setState] = useState(permission);
  const [asked, setAsked] = useState(() => read(ASKED));
  const [fold, setFold] = useState(() => read(FOLD));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  // A moment after the page opens, not the very first thing on the screen.
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1500);
    return () => clearTimeout(t);
  }, []);
  if (!signedIn || hidden || support === 'no' || state === 'granted' || !safePage(path)) return null;

  const done = () => {
    write(ASKED, true);
    setAsked(true);
  };
  const on = () => {
    setBusy(true);
    turnOnPush()
      .then(setState, () => {})
      .finally(() => {
        setBusy(false);
        done();
      });
  };
  const folding = (v: boolean) => {
    write(FOLD, v);
    setFold(v);
  };
  const button = 'rounded-full bg-sky-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-sky-400 disabled:opacity-60';
  const hide = session.admin && (
    <button onClick={() => hidePushBar(true)} aria-label="Нуух" title="Нуух (Тохиргооноос буцааж гаргана)" className="shrink-0 rounded-full p-1 text-sky-200 hover:bg-sky-500/20">
      <X size={16} />
    </button>
  );

  if (!asked) {
    if (!ready || guide) return null;
    return (
      <Sheet title="Мэдэгдэл асаах уу?" sub={support === 'home' ? 'iPhone дээр эхлээд сайтыг нүүр дэлгэцэндээ нэмнэ.' : 'Шинэ даалгавар, сануулга утсанд тань ирнэ.'} onClose={done}>
        <div className="flex gap-2">
          {support === 'home' ? (
            <Link href="/?app" onClick={done} className={`${button} flex-1 py-2.5 text-center`}>
              Яаж нэмэх
            </Link>
          ) : (
            <button onClick={on} disabled={busy} className={`${button} flex-1 py-2.5`}>
              Асаах
            </button>
          )}
          <button onClick={done} className="flex-1 rounded-full bg-neutral-800 px-4 py-2.5 text-sm font-semibold hover:bg-neutral-700">
            Үгүй
          </button>
        </div>
      </Sheet>
    );
  }

  if (fold)
    return (
      <div className="flex items-center justify-end gap-1 px-4 pt-2 sm:px-6">
        <button onClick={() => folding(false)} aria-label="Мэдэгдэл асаах" className="flex items-center gap-1 rounded-full bg-sky-500/10 px-3 py-1 text-xs text-sky-200 hover:bg-sky-500/20">
          <BellOff size={14} />
          <ChevronDown size={14} />
        </button>
        {hide}
      </div>
    );

  return (
    <div className="flex items-center gap-3 bg-sky-500/10 px-4 py-2 text-sm text-sky-100 sm:px-6">
      <BellOff size={16} className="shrink-0" />
      <span className="min-w-0 flex-1">
        {support === 'home' ? 'Мэдэгдэл авах бол сайтыг нүүр дэлгэцэндээ нэмнэ.' : state === 'denied' ? 'Мэдэгдэл хаалттай. Утасныхаа тохиргооноос зөвшөөрнө.' : 'Мэдэгдэл унтраатай.'}
      </span>
      {support === 'home' ? (
        <Link href="/?app" className={`${button} shrink-0 px-3 py-1 text-xs`}>
          Яаж
        </Link>
      ) : (
        state !== 'denied' && (
          <button onClick={on} disabled={busy} className={`${button} shrink-0 px-3 py-1 text-xs`}>
            Асаах
          </button>
        )
      )}
      <button onClick={() => folding(true)} aria-label="Хураах" className={`${hide ? '' : '-mr-1 '}shrink-0 rounded-full p-1 text-sky-200 hover:bg-sky-500/20`}>
        <ChevronUp size={16} />
      </button>
      {hide && <span className="-mr-1 flex">{hide}</span>}
    </div>
  );
}
