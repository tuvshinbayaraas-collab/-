import {Check} from 'lucide-react';
import {useEffect, useState} from 'react';
import {saveSome} from '../lib/accounts';
import type {Gives} from '../lib/ayan';
import {refreshMine} from '../lib/leaderboard';
import {isUploaded, putAside} from '../lib/ownPhoto';
import {syncMine} from '../lib/people';
import {useSession, type Profile} from '../lib/session';

type Values = Partial<Record<'frame' | 'banner' | 'theme' | 'effect' | 'accent' | 'mood' | 'title' | 'photo', string | null>>;
/** What a gift puts on the profile. */
const valuesOf = ({avatar, ...looks}: Gives): Values => ({...looks, ...(avatar ? {photo: `avatar:${avatar}`} : {})});
export const wears = (g: Gives, p: Profile) => Object.entries(valuesOf(g)).every(([k, v]) => p[k as keyof Values] === v);

/**
 * Puts a season's gift on the profile with one press (only what it is; the rest stays), then «Буцаах» puts back what was
 * there. Written only once the database has answered (`live`): before that the profile here could be an old one. `auto`:
 * put on by itself. A picture's gift puts an uploaded one aside (lib/ownPhoto), and says where it is.
 */
export default function WearButton({gives, me, live, auto}: {gives: Gives; me: Profile; live: boolean; auto?: boolean}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [before, setBefore] = useState<Values | null>(null);
  const on = wears(gives, me);
  const uid = useSession().user?.uid;
  const save = async (values: Values, was: Values | null) => {
    if (!live) return setError('Холбогдож байна. Хэдэн секундын дараа дахин дараарай.');
    setBusy(true);
    setError('');
    try {
      if ('photo' in values) putAside(uid, me.photo, values.photo);
      await saveSome(values);
      setBefore(was);
      // (The directory and the board follow.)
      const next = {...me, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v ?? undefined]))} as Profile;
      await Promise.all([refreshMine(next).catch(() => {}), syncMine(next).catch(() => {})]);
    } catch {
      setError('Хадгалж чадсангүй. Дахин дараарай.');
    }
    setBusy(false);
  };
  const put = () => {
    const v = valuesOf(gives);
    void save(v, Object.fromEntries(Object.keys(v).map((k) => [k, me[k as keyof Values] ?? null])));
  };
  useEffect(() => {
    if (auto && live && !on) put();
    // (Once.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1" data-wear={on ? 'on' : 'off'}>
      {on ? (
        <>
          <span role="status" className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-green-400">
            <Check size={18} /> Профайлд байна
          </span>
          {before && (
            <button type="button" onClick={() => save(before, null)} disabled={busy} className="btn btn-quiet press">
              {busy ? 'Буцааж байна…' : 'Буцаах'}
            </button>
          )}
        </>
      ) : (
        <button type="button" onClick={put} disabled={busy} className="btn btn-main press min-w-[112px]">
          {busy ? 'Зүүж байна…' : 'Зүүх'}
        </button>
      )}
      {!on && gives.avatar && isUploaded(me.photo) && <span className="w-full text-center text-sm text-neutral-400">Одоогийн зураг чинь «Зураг солих» дотор үлдэнэ.</span>}
      {error && (
        <span role="alert" className="w-full text-center text-sm text-amber-300">
          {error}
        </span>
      )}
    </span>
  );
}
