import {Lock, RotateCcw} from 'lucide-react';
import {useState, type ReactNode} from 'react';
import {saveSet} from '../lib/accounts';
import {refreshMine} from '../lib/leaderboard';
import type {Look} from '../lib/looksets';
import {syncMine} from '../lib/people';
import {keepPrev, loadPrev, type PrevPart, type PrevValues} from '../lib/profilePrev';
import {Link} from '../lib/router';
import {useSession, type Profile} from '../lib/session';

// What the sheets of «Профайл засах» share (pages/Profile, components/ColorMaker): when a change may be written, the row
// with what was there before, the foot with «Хадгалах», and why something is shut.

export const WAIT = 'Холбогдож байна. Хэдэн секундын дараа дахин дараарай.';
const CHECKING = 'Нээсэн зүйлээ шалгаж байна…';
export const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/**
 * A change is written only once the database has answered (session.live). Before it the profile here is what this phone
 * kept, and a write made from it (the directory entry, the name on the board) could put old values back. `go` says
 * whether to write; if not it keeps the sentence for the sheet to show, and the sheet stays as it is.
 */
export function useGate() {
  const {live} = useSession();
  const [said, setSaid] = useState(false);
  return {wait: !live, said: !live && said, go: () => live || (setSaid(true), false)};
}
export type Gate = ReturnType<typeof useGate>;

/** A change just saved: what it was, and how to put back what was there before. */
export type Saved = (text: string, undo: () => Promise<unknown>) => void;

/** A whole look (lib/looksets) put on: saved, then into the directory and beside the picture others see. */
export async function wear(profile: Profile, look: Look) {
  await saveSet(look);
  const next = {...profile, ...Object.fromEntries(Object.entries(look).map(([k, v]) => [k, v ?? undefined]))};
  await Promise.all([refreshMine(next).catch(() => {}), syncMine(next).catch(() => {})]);
}
/** What each part had, for its own sheet's «Өмнөх нь». */
export function keepLook(uid: string, profile: Profile, look: Look) {
  keepPrev(uid, 'frame', {frame: look.frame});
  keepPrev(uid, 'banner', {banner: look.banner});
  keepPrev(uid, 'style', {theme: look.theme, effect: look.effect});
  keepPrev(uid, 'looks', {accent: look.accent, mood: profile.mood ?? null, title: profile.title ?? null});
}

/** In a sheet: what was there before the last change («Өмнөх нь»), to pick it again with one tap. */
export function PrevRow({text, onPick}: {text: ReactNode; onPick: () => void}) {
  return (
    <button type="button" onClick={onPick} className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl border border-neutral-700 px-3 py-2.5 text-left text-sm hover:bg-neutral-800/60" data-prev>
      <RotateCcw size={16} className="shrink-0 text-neutral-400" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        Өмнөх нь: <b className="font-semibold">{text}</b>
      </span>
      <span className="shrink-0 font-semibold text-blue-300">Буцааж сонгох</span>
    </button>
  );
}

/**
 * A sheet's foot: «Болих» and «Хадгалах». Nothing changed yet, or the database not answered yet (`gate`), «Хадгалах» looks
 * quiet and, pressed, says so (it isn't greyed out unexplained). In a long sheet (`stay`) it keeps to the bottom, always in
 * reach, with what went wrong (`error`) over the buttons.
 */
export function SaveRow({
  busy,
  same,
  gate,
  onCancel,
  onSave,
  cancel = 'Болих',
  submit,
  stay,
  error,
}: {
  busy: boolean;
  same: boolean;
  gate: Gate;
  onCancel: () => void;
  onSave?: () => void;
  cancel?: string;
  submit?: boolean;
  stay?: boolean;
  error?: string;
}) {
  const [need, setNeed] = useState(false);
  const quiet = same || gate.wait;
  const says = (text: string) => (
    <p role="status" className={`${stay ? 'mb-2' : 'mt-3'} text-sm text-amber-300`}>
      {text}
    </p>
  );
  const said = (
    <>
      {error && (
        <p role="alert" className={`${stay ? 'mb-2' : 'mt-3'} text-sm text-red-400`}>
          {error}
        </p>
      )}
      {need && same && says('Өөрчлөлт алга.')}
      {gate.said && says(WAIT)}
    </>
  );
  return (
    <div className={stay ? 'sheet-foot' : undefined}>
      {said}
      {/* (Beside each other; one under the other with very big text.) */}
      <div className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-2 ${stay ? '' : 'mt-4 border-t border-neutral-800 pt-4'}`}>
        <button type="button" disabled={busy} onClick={onCancel} className="btn btn-quiet">
          {cancel}
        </button>
        <button
          type={submit ? 'submit' : 'button'}
          disabled={busy}
          aria-disabled={quiet || undefined}
          onClick={(e) => {
            if (same) {
              e.preventDefault();
              return setNeed(true);
            }
            if (gate.wait) {
              e.preventDefault();
              return void gate.go();
            }
            onSave?.();
          }}
          className={quiet ? 'btn btn-quiet text-neutral-400' : 'btn btn-main'}
        >
          {busy ? 'Хадгалж байна…' : 'Хадгалах'}
        </button>
      </div>
    </div>
  );
}

/** One of a few kinds shown at a time («Энгийн», «Тусгай», «Өөрийн»); the arrow keys go between them. */
export function Tabs<T extends string>({value, items, label = 'Төрөл', className = 'mt-4', onChange}: {value: T; items: readonly (readonly [T, string])[]; label?: string; className?: string; onChange: (id: T) => void}) {
  return (
    <div
      className={`${className} grid rounded-full bg-neutral-800/60 p-1 text-sm font-medium`}
      style={{gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`}}
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => {
        const at = items.findIndex(([id]) => id === value);
        const to = {ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1}[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const i = (to + items.length) % items.length;
        onChange(items[i][0]);
        (e.currentTarget.children[i] as HTMLElement).focus();
      }}
    >
      {items.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          tabIndex={value === id ? 0 : -1}
          onClick={() => onChange(id)}
          className={`hit rounded-full py-2 transition-colors ${value === id ? 'bg-blue-500 text-white' : 'text-neutral-300 hover:text-neutral-100'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** The values kept from before the last change of a part, if any. */
export const prevOf = (uid: string, part: PrevPart): PrevValues | undefined => loadPrev(uid)[part];

/**
 * What a tap on a special one says: how to earn it (a lock beside it), or, while what is open to the student is still
 * on its way, that it is being looked up (nothing is locked or open until it has come).
 */
export function Why({earned, what, earn}: {earned: {waiting: Set<string>} | null; what: string; earn: {badge?: string; season?: true; hint: string}}) {
  return (
    <p role="status" className="mt-3 flex items-start gap-2 rounded-xl bg-neutral-800/60 px-3 py-2 text-sm text-neutral-300">
      {earned ? (
        <>
          <Lock size={15} className="mt-0.5 shrink-0 text-neutral-400" />
          <span>
            {what} нээгдэх нь: {earn.badge && earned.waiting.has(earn.badge) ? 'Winter Pass-ийн бэлгээ нээх' : earn.hint}.{' '}
            {earn.season && (
              <Link href="/ayan" className="hit font-semibold text-blue-300">
                Winter Pass харах
              </Link>
            )}
          </span>
        </>
      ) : (
        <span>{CHECKING}</span>
      )}
    </p>
  );
}
