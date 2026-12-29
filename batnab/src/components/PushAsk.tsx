import {BellOff, ChevronDown, ChevronUp, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {useGuideOpen} from '../lib/guide';
import {safePage} from '../lib/newVersion';
import {useOpeningAhead} from '../lib/opening';
import {pushSupport, turnOnPush} from '../lib/push';
import {hidePushBar, usePushBarHidden, usePushWant, wantPush, type PushWant} from '../lib/pushBar';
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

const TITLE = {daily: 'Маргааш сануулах уу?', gift: 'Дараагийн бэлгийг сануулах уу?'};

/**
 * Notifications on the phone (lib/push). Until they are on, a line at the top of the site that folds to a small button;
 * gone as soon as they are on. Not over a test or an editor. The teacher hides the line with its X; anyone, in «Тохиргоо»
 * (lib/pushBar, on this device). And one question («Асаах» / «Үгүй»), once a device, when a student has a reason for it
 * (lib/pushBar wantPush): not the teacher, not one who has answered, turned them on, blocked them or hid the line, not
 * with the evening's reminder off, and never over something else.
 */
export default function PushAsk({path}: {path: string}) {
  const session = useSession();
  // (While the account loads, as this device had it: the line is there from the start instead of shoving the page.)
  const signedIn = likely(session).user;
  const hidden = usePushBarHidden();
  const guide = useGuideOpen();
  const opening = useOpeningAhead(session.admin ? undefined : session.user?.uid);
  const support = pushSupport();
  const [state, setState] = useState(permission);
  const [fold, setFold] = useState(() => read(FOLD));
  const [busy, setBusy] = useState(false);
  const want = usePushWant();
  const [sheet, setSheet] = useState<PushWant | null>(null);
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!want) return;
    wantPush(null);
    // Held back (something else is up): not noted, so a later moment can ask.
    if (!session.user || session.admin || session.profile?.prefs?.remindOff || hidden || support === 'no' || permission() !== 'default' || read(ASKED)) return;
    if (guide || opening || document.querySelector('[aria-modal="true"]')) return;
    // Noted as it is shown: once, even if they leave without pressing.
    write(ASKED, true);
    setSheet(want);
  }, [want]); // eslint-disable-line react-hooks/exhaustive-deps
  // Left the page: the question goes with it.
  useEffect(() => setSheet((s) => (s && s.path !== path ? null : s)), [path]);
  // The keys go into it (and Sheet gives them back).
  useEffect(() => buttons.current?.querySelector<HTMLElement>('.btn-main')?.focus({preventScroll: true}), [sheet]);

  const done = () => {
    write(ASKED, true);
    setSheet(null);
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
  const hide = session.admin && (
    <button onClick={() => hidePushBar(true)} aria-label="Нуух" title="Нуух (Тохиргооноос буцааж гаргана)" className="shrink-0 rounded-full p-1 text-blue-200 hover:bg-blue-500/20">
      <X size={16} />
    </button>
  );

  if (sheet && sheet.path === path)
    return (
      <Sheet title={TITLE[sheet.why]} sub={support === 'home' ? 'iPhone дээр эхлээд сайтыг нүүр дэлгэцэд нэмнэ.' : '19 цагийн сануулга, шинэ даалгавар утсанд чинь ирнэ.'} onClose={done}>
        <div ref={buttons} className="flex gap-2">
          {support === 'home' ? (
            <Link href="/?app" onClick={done} className="btn btn-main press flex-1">
              Яаж нэмэх
            </Link>
          ) : (
            <button onClick={on} disabled={busy} className="btn btn-main press flex-1">
              Асаах
            </button>
          )}
          <button onClick={done} className="btn btn-quiet press flex-1">
            Үгүй
          </button>
        </div>
      </Sheet>
    );
  if (!signedIn || hidden || support === 'no' || state === 'granted' || !safePage(path)) return null;

  if (fold)
    return (
      <div className="flex items-center justify-end gap-1 px-4 pt-2 sm:px-6">
        <button onClick={() => folding(false)} aria-label="Мэдэгдэл асаах" className="btn btn-sm btn-quiet press">
          <BellOff size={14} />
          <ChevronDown size={14} />
        </button>
        {hide}
      </div>
    );

  return (
    <div className="flex items-center gap-3 bg-blue-500/10 px-4 py-2 text-sm text-blue-100 sm:px-6">
      <BellOff size={16} className="shrink-0" />
      <span className="min-w-0 flex-1">
        {support === 'home' ? 'Мэдэгдэл авах бол сайтыг нүүр дэлгэцэндээ нэмнэ.' : state === 'denied' ? 'Мэдэгдэл хаалттай. Утасныхаа тохиргооноос зөвшөөрнө.' : 'Мэдэгдэл унтраатай.'}
      </span>
      {support === 'home' ? (
        <Link href="/?app" className="btn btn-sm btn-main press shrink-0">
          Яаж
        </Link>
      ) : (
        state !== 'denied' && (
          <button onClick={on} disabled={busy} className="btn btn-sm btn-main press shrink-0">
            Асаах
          </button>
        )
      )}
      <button onClick={() => folding(true)} aria-label="Хураах" className={`${hide ? '' : '-mr-1 '}shrink-0 rounded-full p-1 text-blue-200 hover:bg-blue-500/20`}>
        <ChevronUp size={16} />
      </button>
      {hide && <span className="-mr-1 flex">{hide}</span>}
    </div>
  );
}
