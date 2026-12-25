import {Check, ChevronDown, ChevronRight, Loader2, Search, Swords} from 'lucide-react';
import {useState} from 'react';
import {challenge, duelState, DUEL_OPEN, rivalOf, refuse, tally, useDuels, useMyDuelIds, type Duel, type DuelState} from '../lib/duels';
import {GAMES, gameOf, type GameId} from '../lib/games';
import {useRoster} from '../lib/lead';
import {useListMotion} from '../lib/listMotion';
import {nameHas} from '../lib/nameSearch';
import {Link, navigate} from '../lib/router';
import {useSession} from '../lib/session';
import {useNow} from '../lib/time';
import {until} from '../lib/week';
import Face from './Face';
import GameIcon from './GameIcon';
import Sheet from './Sheet';

/** How many of the student's duels the hub reads (the newest). */
const SHOWN = 20;
/** How many finished duels the fold «Сүүлийн дүн» lists (the newest). */
const LAST = 5;

/** Where a value will be while it is on its way: never a sentence that may turn out wrong. */
const Pulse = ({className}: {className: string}) => <span aria-hidden className={`inline-block animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none ${className}`} />;

/** A classmate's name (from the class list), or a stand-in while it isn't there. */
export const nameIn = (roster: Record<string, string> | null) => (uid: string) => roster?.[uid] ?? 'Ангийн сурагч';

/** One word on how it ended, for the lists. */
export function outcomeWord(st: DuelState) {
  if (st.outcome === 'off') return st.off === 'declined' ? 'Татгалзсан' : st.off === 'cancelled' ? 'Цуцалсан' : 'Хугацаа дууссан';
  return st.outcome === 'win' ? 'Ялсан' : st.outcome === 'lose' ? 'Ялагдсан' : st.outcome === 'draw' ? 'Тэнцсэн' : '';
}
const TONE: Record<string, string> = {win: 'bg-green-500/15 text-green-300', lose: 'bg-red-500/15 text-red-300', draw: 'bg-neutral-700/60 text-neutral-200', off: 'bg-neutral-800 text-neutral-400'};

/**
 * On /games, for a student: duels with classmates, as short as it can be. One row (title, the tally or a line about it,
 * «Invite») when there are none. Invitations first (play or turn down), then the ones under way, then the last results in a
 * fold (shut: they are history, and the tally above them says how they went). «Invite» picks a classmate and a game. Only
 * reads, until a button is pressed. A classmate's name or the tally not yet in is a pulse.
 */
export default function DuelSection() {
  const session = useSession();
  const uid = session.user?.uid;
  const student = !!session.profile && !session.admin;
  const ids = useMyDuelIds(student ? uid : undefined);
  const duels = useDuels(ids ? ids.slice(0, SHOWN).map((x) => x.id) : null);
  const roster = useRoster(session.profile?.class, student);
  const now = useNow(30_000);
  const [picking, setPicking] = useState(false);
  // (The finished ones' pictures only once the fold is open.)
  const [past, setPast] = useState(false);
  const inviteList = useListMotion<HTMLUListElement>();
  const rowList = useListMotion<HTMLUListElement>();
  if (!student || !uid) return null;
  // A classmate's name: nothing until the class list is in (a stand-in name would be a wrong one for a moment). With no
  // class there is no list to wait for.
  const name = (u: string) => (roster || !session.profile?.class ? nameIn(roster)(u) : null);
  const rows = (duels ?? []).map((d) => ({d, st: duelState(d, uid, now)}));
  const invites = rows.filter((r) => r.st.invited);
  const going = rows.filter((r) => !r.st.invited && !r.st.outcome);
  const over = rows.filter((r) => r.st.outcome).slice(0, LAST);
  const t = tally(duels ?? [], uid, now);
  const played = t.win + t.lose + t.draw > 0;
  return (
    <section className="card mt-3 p-3" data-duels>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Swords size={22} className="shrink-0 text-neutral-400" aria-hidden />
        <div className="min-w-[min(8rem,100%)] flex-1">
          <h2 className="type-section leading-tight">Duel</h2>
          {duels === null ? (
            <p className="mt-0.5 text-sm">
              <Pulse className="h-4 w-40 max-w-full" />
            </p>
          ) : played ? (
            <p className="text-sm text-neutral-300" data-duel-tally>
              <b className="text-green-300">{t.win}</b> ялалт · <b className="text-red-300">{t.lose}</b> ялагдал · <b className="text-neutral-100">{t.draw}</b> тэнцээ
            </p>
          ) : (
            <p className="text-sm text-neutral-300">Ангийнхантайгаа ижил бодлогоор өрсөлдөнө</p>
          )}
        </div>
        <button type="button" onClick={() => setPicking(true)} className="btn btn-quiet shrink-0" data-duel-new>
          <span lang="en">Invite</span>
        </button>
      </div>
      {/* The lists stay in place while they empty, so a row leaving (an invitation turned down) can fade out. */}
      {/* (One filled button on the page: the newest invitation's «Тоглох».) */}
      <ul ref={inviteList} className={invites.length ? 'rows mt-2' : ''}>
        {invites.map(({d}, i) => (
          <Invite key={d.id} d={d} from={name(d.a)} now={now} main={i === 0} />
        ))}
      </ul>
      <ul ref={rowList} className={going.length ? `divide-y divide-neutral-800 ${invites.length ? '' : 'mt-2 border-t border-neutral-800'}` : ''}>
        {going.map(({d, st}) => (
          <Row key={d.id} d={d} me={uid} st={st} rival={name(rivalOf(d, uid))} note={st.canPlay ? 'Чиний ээлж' : d.p[rivalOf(d, uid)] ? 'Тоглож байна' : 'Хүлээж байна'} hot={st.canPlay} />
        ))}
      </ul>
      {over.length > 0 && (
        <details className="group mt-2 border-t border-neutral-800" onToggle={(e) => setPast(e.currentTarget.open)} data-duel-last>
          <summary className="hit flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-neutral-200 [&::-webkit-details-marker]:hidden">
            Сүүлийн дүн ({over.length})
            <ChevronDown size={18} aria-hidden className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="divide-y divide-neutral-800 border-t border-neutral-800">
            {over.map(({d, st}) => (
              <Row key={d.id} d={d} me={uid} st={st} rival={name(rivalOf(d, uid))} note={outcomeWord(st)} tone={TONE[st.outcome!]} face={past} />
            ))}
          </ul>
        </details>
      )}
      {picking && <ChallengeSheet me={uid} roster={roster} onClose={() => setPicking(false)} />}
    </section>
  );
}

/** A classmate's invitation: play it, or turn it down. */
function Invite({d, from, now, main}: {d: Duel; from: string | null; now: number; main: boolean}) {
  const game = gameOf(d.g)!;
  const [busy, setBusy] = useState(false);
  return (
    <li className="row flex-wrap gap-x-2.5 gap-y-0.5 py-1.5" data-duel-invite={d.id}>
      <Face uid={d.a} name={from} size={40} />
      <span className="min-w-[6rem] flex-1">
        <span className="block font-semibold leading-snug break-words">{from ?? <Pulse className="h-4 w-16" />} урилаа</span>
        <span className="block text-xs text-neutral-400">
          <span className="inline-block">{game.title} ·</span> <span className="inline-block">{until(d.at + DUEL_OPEN, now)}</span>
        </span>
      </span>
      <span className="ml-auto flex flex-wrap items-center justify-end gap-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!confirm(`${from ?? 'Ангийн сурагч'}-ийн урилгаас татгалзах уу?`)) return;
            setBusy(true);
            refuse(d.id)
              .catch((e) => alert((e as Error).message))
              .finally(() => setBusy(false));
          }}
          className="btn btn-text press"
          data-duel-decline
        >
          Татгалзах
        </button>
        <Link href={`/games/duel/${d.id}`} className={`btn ${main ? 'btn-main' : 'btn-quiet'}`} data-duel-play>
          Тоглох
        </Link>
      </span>
    </li>
  );
}

/**
 * One duel as a row (44px high at least). A classmate's name wraps by words, and by letters if one word is longer than the
 * row (never cut short with «…»); with big text the score and the note go under it.
 */
function Row({d, me, st, rival, note, hot, tone, face = true}: {d: Duel; me: string; st: DuelState; rival: string | null; note: string; hot?: boolean; tone?: string; face?: boolean}) {
  const game = gameOf(d.g)!;
  const theirs = !!d.p[rivalOf(d, me)];
  return (
    <li className="@container">
      <Link href={`/games/duel/${d.id}`} className="flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-0.5 py-1.5 hover:bg-neutral-800/60" data-duel-row={d.id} title={game.title}>
        {face && (
          // (Large text on a small phone: the row's whole width is the name's.)
          <span className="shrink-0 @max-[10rem]:hidden">
            <Face uid={rivalOf(d, me)} name={rival} size={32} />
          </span>
        )}
        <span className="min-w-0 flex-1 basis-16 break-words @max-[10rem]:basis-full">
          {rival ?? <Pulse className="h-4 w-20" />}
          <GameIcon game={game.id} size={16} className="ml-1.5 inline-block align-[-0.2em] text-neutral-400" />
          <span className="sr-only"> · {game.title}</span>
        </span>
        {(st.played || theirs) && st.outcome !== 'off' && (
          <span className="shrink-0 font-semibold tabular-nums" aria-label={`Чи ${st.played ? st.mine : 'тоглоогүй'}, ${rival ?? 'ангийн сурагч'} ${theirs ? st.theirs : 'тоглоогүй'}`}>
            {st.played ? st.mine : '–'} : {theirs ? st.theirs : '–'}
          </span>
        )}
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${tone ?? (hot ? 'bg-blue-500/15 text-blue-200' : 'bg-neutral-800 text-neutral-300')}`}>{note}</span>
        <ChevronRight size={16} className="ml-auto shrink-0 text-neutral-500" aria-hidden />
      </Link>
    </li>
  );
}

/**
 * Picking a classmate and a game, then the duel's page (where the challenger can play first). `only`: the classmate is `to`, picked
 * already (their profile), so only a game is. With nobody chosen «Invite» looks
 * quiet (not greyed out) and, pressed, says what is missing; it is disabled only while the invitation is on its way.
 */
export function ChallengeSheet({me, roster, onClose, game: first, to, only}: {me: string; roster: Record<string, string> | null; onClose: () => void; game?: GameId; to?: string; only?: boolean}) {
  const [who, setWho] = useState<string | null>(to ?? null);
  const [g, setG] = useState<GameId>(first ?? 'sprint');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [need, setNeed] = useState(false);
  const list = Object.entries(roster ?? {})
    .filter(([u]) => u !== me)
    .sort((a, b) => a[1].localeCompare(b[1], 'mn'));
  const shown = list.filter(([, n]) => nameHas(q, n));
  const missing = roster === null ? 'Ангийн жагсаалт ачаалж байна.' : !list.length ? 'Урих хүн алга.' : 'Хэнийг урихаа сонгоорой.';
  const go = () => {
    if (busy) return;
    if (!who) return setNeed(true);
    setBusy(true);
    setErr('');
    challenge(who, g).then(
      (did) => navigate(`/games/duel/${did}`),
      () => {
        setErr('Урьж чадсангүй. Хагас минутын дараа дахин оролдоорой.');
        setBusy(false);
      },
    );
  };
  return (
    <Sheet title={only && to ? `Duel: ${nameIn(roster)(to)}` : 'Duel-д урих'} onClose={onClose}>
      <p className="text-sm font-medium text-neutral-300" id="duel-game">
        Тоглоом
      </p>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-2" role="radiogroup" aria-labelledby="duel-game">
        {GAMES.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={g === x.id}
            onClick={() => setG(x.id)}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-1.5 text-left text-sm ${g === x.id ? 'bg-blue-500/15 text-blue-200 ring-1 ring-blue-400/60' : 'bg-neutral-800/70 text-neutral-300 hover:bg-neutral-800'}`}
            data-duel-game={x.id}
          >
            <GameIcon game={x.id} size={18} className="shrink-0 text-blue-300" />
            <span className="min-w-0 flex-1 leading-tight">{x.title}</span>
          </button>
        ))}
      </div>
      {!only && (
        <p className="mt-4 text-sm font-medium text-neutral-300" id="duel-who">
          Хэнийг
        </p>
      )}
      {!only && list.length > 8 && (
        <label className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-800/70 px-3 ring-1 ring-transparent focus-within:ring-blue-500">
          <Search size={15} className="shrink-0 text-neutral-500" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Нэрээр хайх" aria-label="Нэрээр хайх" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
      )}
      {only ? null : roster === null ? (
        <p className="mt-2 text-sm text-neutral-400">Ачаалж байна…</p>
      ) : !list.length ? (
        <p className="mt-2 text-sm text-neutral-400">Ангид чинь өөр сурагч алга.</p>
      ) : (
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto" role="radiogroup" aria-labelledby="duel-who">
          {shown.map(([u, n]) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={who === u}
              onClick={() => setWho(u)}
              className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-sm ${who === u ? 'bg-blue-500/15 text-blue-200' : 'text-neutral-200 hover:bg-neutral-800'}`}
              data-duel-who={u}
            >
              <span className="min-w-0 flex-1 break-words">{n}</span>
              {who === u && <Check size={16} className="shrink-0 text-blue-300" aria-hidden />}
            </button>
          ))}
          {!shown.length && <p className="px-3 py-2 text-sm text-neutral-400">Олдсонгүй</p>}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      {need && !who && (
        <p role="status" className="mt-3 text-sm text-amber-300">
          {missing}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        aria-disabled={!who || undefined}
        onClick={go}
        className={`btn mt-4 w-full ${who ? 'btn-main' : 'btn-quiet'}`}
        data-duel-send
      >
        {busy ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <Swords size={18} />} <span lang="en">Invite</span>
      </button>
    </Sheet>
  );
}
