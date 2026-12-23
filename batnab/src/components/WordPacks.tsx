import {Check, ChevronDown, ChevronRight, ChevronUp, PackagePlus, Search} from 'lucide-react';
import {useEffect, useState, type ReactNode} from 'react';
import Sheet from './Sheet';
import {useClasses} from '../lib/classes';
import {giveWords, type WordSet} from '../lib/english';
import {useLive} from '../lib/live';
import {nameHas} from '../lib/nameSearch';
import type {Pack} from '../lib/wordPacks';
import {useAllUsers} from '../lib/students';

type Packs = typeof import('../lib/wordPacks');

/** Who the packs go to: one's own notes, the class lists (the teacher's, not published), or students the teacher picks. */
type To = {kind: 'me'; uid: string} | {kind: 'class'} | {kind: 'students'};

interface User {
  name?: string;
  username?: string;
  class?: string;
  disabled?: boolean;
}

/**
 * «Бэлэн үгс» on the notes tab: the 11th grade packs (1000 words in 50-word themes). A student adds them to their
 * notes; the teacher makes them class lists, or gives them straight to students (to their own notes). A pack already
 * there (by its note's name) isn't added twice.
 */
export default function WordPacks({uid, admin, have}: {uid: string; admin: boolean; have: WordSet[]}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4" aria-label="Бэлэн үгс" data-packs>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
        <PackagePlus size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Бэлэн үгс · 11-р анги</span>
        <span className="block text-sm text-neutral-400">{admin ? '1000 үг, 20 сэдэв. Ангийн үг болгох эсвэл сурагчид шууд өгнө.' : '1000 үг, 20 сэдэв. Сонгоод тэмдэглэлдээ нэмнэ.'}</span>
      </span>
      <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-400" data-packs-open>
        Үзэх
      </button>
      {open && <PacksSheet uid={uid} admin={admin} have={have} onClose={() => setOpen(false)} />}
    </section>
  );
}

/** The packs' note names start so (lib/wordPacks packTitle), and there are 20 (its PACKS): kept here so the offer
 * shows without loading the 1000 words. */
const PREFIX = '11-р анги · ';
const PACK_COUNT = 20;
const foldKey = (uid: string) => `batnab.packs.offer.${uid}`;

/**
 * For a student, on «Өнөөдөр» until all 20 packs are in their notes (or the class's lists): asked whether to use the
 * 1000 words. «Бүгдийг нэмэх» adds the ones not there yet, «Сэдэв сонгох» opens the packs sheet, «Хураах» folds it to
 * one line for whoever doesn't want them (kept on this device; a tap opens it again). Given `quiet` (the notes tab:
 * the plain packs card), that shows instead once folded or all are added.
 */
export function PacksOffer({uid, have, quiet}: {uid: string; have: WordSet[]; quiet?: ReactNode}) {
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(foldKey(uid)) === '1';
    } catch {
      return false;
    }
  });
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const there = new Set(have.map((s) => s.title).filter((t) => t.startsWith(PREFIX))).size;
  // Left on screen while its sheet is open or it is adding, so the end of that is seen.
  if (there >= PACK_COUNT && !sheet && !busy) return quiet ?? null;
  const fold = (on: boolean) => {
    setFolded(on);
    try {
      if (on) localStorage.setItem(foldKey(uid), '1');
      else localStorage.removeItem(foldKey(uid));
    } catch {
      // Not kept: folded until the page is opened again.
    }
  };
  const addAll = async () => {
    if (busy) return;
    setErr('');
    setBusy('Ачаалж байна…');
    try {
      const lib = await import('../lib/wordPacks');
      const titles = new Set(have.map((s) => s.title));
      const packs = lib.PACKS.filter((p) => !titles.has(lib.packTitle(p))).map((p) => ({title: lib.packTitle(p), words: lib.packWords(p)}));
      await giveWords(uid, packs, (k) => setBusy(`Нэмж байна ${k}/${packs.length}…`));
    } catch {
      setErr('Нэмж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу. Нэмсэн нь хадгалагдсан.');
    } finally {
      setBusy('');
    }
  };
  if (folded && quiet) return quiet;
  if (folded)
    return (
      <button
        type="button"
        onClick={() => fold(false)}
        aria-expanded={false}
        className="flex w-full items-center gap-2 rounded-2xl bg-neutral-900 px-4 py-2.5 text-left text-sm text-neutral-300 hover:bg-neutral-800"
        data-packs-offer="folded"
      >
        <PackagePlus size={16} className="shrink-0 text-emerald-300" />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">1000 үгийн сан · 11-р анги</span>
        <ChevronDown size={16} className="shrink-0 text-neutral-500" />
      </button>
    );
  return (
    <section className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4" aria-label="1000 үгийн сан" data-packs-offer="open">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
          <PackagePlus size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">1000 үгийн санг ашиглах уу?</h2>
          <p className="text-sm text-neutral-300" data-packs-offer-text>
            {there ? `11-р ангийн 20 сэдвээс ${Math.min(there, PACK_COUNT)}-г нэмсэн. Үлдсэнийг нь нэмэх үү?` : '11-р ангийн 1000 үг, 20 сэдэв. Нэмбэл өдөр бүр хэдэн шинэ үг гарна.'}
          </p>
        </div>
        <button type="button" onClick={() => fold(true)} aria-label="Хураах" aria-expanded className="hit -mr-1 -mt-1 shrink-0 rounded-full p-2 text-neutral-400 hover:bg-neutral-800">
          <ChevronUp size={18} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={addAll} disabled={!!busy} className="min-h-11 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-400 disabled:opacity-60" data-packs-offer-add>
          {busy || (there ? 'Үлдсэнийг нэмэх' : 'Бүгдийг нэмэх')}
        </button>
        <button type="button" onClick={() => setSheet(true)} disabled={!!busy} className="min-h-11 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-60" data-packs-offer-pick>
          Сэдэв сонгох
        </button>
        <button type="button" onClick={() => fold(true)} className="min-h-11 rounded-full px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800" data-packs-offer-fold>
          Хураах
        </button>
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {sheet && <PacksSheet uid={uid} admin={false} have={have} onClose={() => setSheet(false)} />}
    </section>
  );
}

function PacksSheet({uid, admin, have, onClose}: {uid: string; admin: boolean; have: WordSet[]; onClose: () => void}) {
  const [lib, setLib] = useState<Packs | null>(null);
  const [failed, setFailed] = useState(false);
  const [to, setTo] = useState<To>(admin ? {kind: 'class'} : {kind: 'me', uid});
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [students, setStudents] = useState<Set<string>>(new Set());
  const [peek, setPeek] = useState('');
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    import('../lib/wordPacks').then(
      (m) => live && setLib(m),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);
  const titles = new Set(have.map((s) => s.title));
  // Students: one's own notes, the teacher: the class lists; the titles already there aren't picked.
  const there = (p: Pack) => to.kind !== 'students' && !!lib && titles.has(lib.packTitle(p));
  const chosen = picked ?? new Set((lib?.PACKS ?? []).filter((p) => !there(p)).map((p) => p.id));
  const list = (lib?.PACKS ?? []).filter((p) => chosen.has(p.id) && !there(p));
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  const go = async () => {
    if (!lib || !list.length || busy) return;
    if (to.kind === 'students' && !students.size) return;
    setErr('');
    setDone('');
    try {
      const packs = list.map((p) => ({title: lib.packTitle(p), words: lib.packWords(p)}));
      const owners = to.kind === 'me' ? [to.uid] : to.kind === 'students' ? [...students] : [null];
      let n = 0;
      for (const owner of owners) {
        setBusy(owners.length > 1 ? `${n + 1}/${owners.length} сурагч…` : 'Нэмж байна…');
        n++;
        await giveWords(owner, packs, (k) => setBusy(owners.length > 1 ? `${n}/${owners.length} сурагч · ${k}/${packs.length}` : `Нэмж байна ${k}/${packs.length}…`));
      }
      setPicked(new Set());
      setDone(to.kind === 'me' ? 'Нэмсэн. Шинэ үгс өдөр бүр «Өнөөдөр» хэсэгт гарна.' : to.kind === 'class' ? 'Ангийн үгс болсон. Нийтэлбэл сурагчид харна.' : `${owners.length} сурагчид өгсөн.`);
    } catch {
      setErr('Нэмж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу. Нэмсэн нь хадгалагдсан.');
    } finally {
      setBusy('');
    }
  };
  return (
    <Sheet title="Бэлэн үгс · 11-р анги" sub="Сэдэв бүр 50 үг, жишээ өгүүлбэртэй." onClose={onClose} wide>
      <div className="space-y-3 pb-2" data-packs-sheet>
        {admin && (
          <div className="flex gap-1 rounded-full bg-neutral-950 p-1" role="group" aria-label="Хэнд">
            {(
              [
                ['class', 'Ангийн үгс болгох'],
                ['students', 'Сурагчид өгөх'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => (setTo({kind: k}), setPicked(null), setDone(''))}
                aria-pressed={to.kind === k}
                className={`flex-1 rounded-full px-3 py-1.5 text-sm ${to.kind === k ? 'bg-neutral-700 text-neutral-50' : 'text-neutral-400 hover:text-neutral-200'}`}
                data-packs-to={k}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {to.kind === 'students' && <Students picked={students} onPick={setStudents} />}
        {failed ? (
          <p className="text-sm text-red-400">Ачаалж чадсангүй. Интернэтээ шалгаад дахин нээнэ үү.</p>
        ) : !lib ? (
          <p className="text-sm text-neutral-400">Ачаалж байна…</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-neutral-400">
                {list.length} сэдэв · {list.length * 50} үг
              </span>
              <button
                type="button"
                onClick={() => setPicked(list.length ? new Set() : new Set(lib.PACKS.filter((p) => !there(p)).map((p) => p.id)))}
                className="rounded-full px-3 py-1 text-sky-300 hover:bg-sky-500/10"
                data-packs-all
              >
                {list.length ? 'Бүгдийг болих' : 'Бүгдийг сонгох'}
              </button>
            </div>
            <ul className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-950">
              {lib.PACKS.map((p) => {
                const added = there(p);
                const on = !added && chosen.has(p.id);
                const words = lib.packWords(p);
                return (
                  <li key={p.id} data-pack={p.id}>
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={p.title}
                        disabled={added}
                        onClick={() => toggle(p.id)}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${on ? 'border-emerald-400 bg-emerald-500 text-black' : 'border-neutral-600'} disabled:opacity-40`}
                        data-pack-check
                      >
                        {on && <Check size={14} />}
                      </button>
                      <button type="button" onClick={() => setPeek(peek === p.id ? '' : p.id)} aria-expanded={peek === p.id} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{p.title}</span>
                          <span lang="en" className="block truncate text-xs text-neutral-500">
                            {words
                              .slice(0, 6)
                              .map((w) => w.en)
                              .join(', ')}
                            …
                          </span>
                        </span>
                        {added && <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Нэмсэн</span>}
                        <ChevronRight size={16} className={`shrink-0 text-neutral-500 transition-transform ${peek === p.id ? 'rotate-90' : ''}`} />
                      </button>
                    </div>
                    {peek === p.id && (
                      <ul tabIndex={0} aria-label={`${p.title}: үгс`} className="max-h-60 space-y-1 overflow-y-auto overscroll-contain px-4 pb-3 text-sm outline-none focus-visible:ring-1 focus-visible:ring-sky-500" data-pack-words>
                        {words.map((w) => (
                          <li key={w.en}>
                            <span lang="en" className="font-medium">
                              {w.en}
                            </span>{' '}
                            <span className="text-neutral-400">· {w.mn}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={go}
                disabled={!list.length || !!busy || (to.kind === 'students' && !students.size)}
                className="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 disabled:opacity-40"
                data-packs-add
              >
                {busy ||
                  (to.kind === 'me' ? `Тэмдэглэлд нэмэх (${list.length})` : to.kind === 'class' ? `Ангийн үгс болгох (${list.length})` : `${students.size} сурагчид өгөх (${list.length} сэдэв)`)}
              </button>
              {done && (
                <span className="text-sm text-emerald-300" role="status" data-packs-done>
                  {done}
                </span>
              )}
            </div>
            {to.kind === 'students' && <p className="text-xs text-neutral-500">Сурагчийн өөрийн тэмдэглэлд нэмэгдэнэ. Түүнд аль хэдийн байгаа сэдэв давхардахгүй.</p>}
            {err && <p className="text-sm text-red-400">{err}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** The teacher picks students (not teachers, not closed accounts): by class, or by name or login name. */
function Students({picked, onPick}: {picked: Set<string>; onPick: (s: Set<string>) => void}) {
  const users = useAllUsers() as Record<string, User | null> | null;
  const admins = useLive('admins', (v) => (v ?? {}) as Record<string, unknown>);
  const classes = useClasses();
  const [cls, setCls] = useState('');
  const [q, setQ] = useState('');
  if (!users || !admins) return <p className="text-sm text-neutral-400">Сурагчдыг ачаалж байна…</p>;
  const rows = Object.entries(users)
    .flatMap(([id, u]) => (u && u.username && !u.disabled && !admins[id] ? [{id, name: u.name || u.username, login: u.username, cls: u.class ?? ''}] : []))
    .filter((r) => (!cls || r.cls === cls) && nameHas(q, r.name, r.login))
    .sort((a, b) => a.name.localeCompare(b.name));
  const all = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const flip = (ids: string[], on: boolean) => {
    const next = new Set(picked);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onPick(next);
  };
  return (
    <div className="space-y-2 rounded-2xl bg-neutral-950 p-3" data-packs-students>
      <div className="flex flex-wrap gap-2">
        <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Анги" className="rounded-xl bg-neutral-900 px-3 py-2 text-sm outline-none ring-1 ring-neutral-800 focus:ring-sky-500" data-packs-class>
          <option value="">Бүх анги</option>
          {(classes ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-neutral-900 px-3 ring-1 ring-neutral-800 focus-within:ring-sky-500">
          <Search size={14} className="shrink-0 text-neutral-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Нэр эсвэл нэвтрэх нэр" aria-label="Сурагч хайх" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" data-packs-search />
        </label>
      </div>
      <div className="flex items-center justify-between text-xs text-neutral-400">
        <span>{picked.size} сурагч сонгосон</span>
        {rows.length > 0 && (
          <button type="button" onClick={() => flip(rows.map((r) => r.id), !all)} className="rounded-full px-2 py-1 text-sky-300 hover:bg-sky-500/10">
            {all ? 'Энэ жагсаалтыг болих' : `Энэ жагсаалтыг сонгох (${rows.length})`}
          </button>
        )}
      </div>
      <ul className="max-h-48 space-y-0.5 overflow-y-auto overscroll-contain">
        {rows.map((r) => (
          <li key={r.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-neutral-900">
              <input type="checkbox" checked={picked.has(r.id)} onChange={(e) => flip([r.id], e.target.checked)} className="h-4 w-4 accent-emerald-500" data-packs-student={r.login} />
              <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{r.name}</span>
              <span className="shrink-0 text-xs text-neutral-500">@{r.login}</span>
            </label>
          </li>
        ))}
        {!rows.length && <li className="px-2 py-1.5 text-sm text-neutral-500">Олдсонгүй.</li>}
      </ul>
    </div>
  );
}
