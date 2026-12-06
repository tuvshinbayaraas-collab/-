import {Check, ChevronRight, Loader2, Search, Swords} from 'lucide-react';
import {useState} from 'react';
import {challenge, duelState, DUEL_OPEN, rivalOf, refuse, tally, useDuels, useMyDuelIds, type Duel, type DuelState} from '../lib/duels';
import {GAMES, gameOf, type GameId} from '../lib/games';
import {useRoster} from '../lib/lead';
import {Link, navigate} from '../lib/router';
import {useSession} from '../lib/session';
import {useNow} from '../lib/time';
import {until} from '../lib/week';
import Sheet from './Sheet';

/** How many of the student's duels the hub shows (the newest). */
const SHOWN = 20;

/** A classmate's name (from the class list), or a stand-in while it isn't there. */
export const nameIn = (roster: Record<string, string> | null) => (uid: string) => roster?.[uid] ?? 'Ангийн сурагч';

/** One word on how it ended, for the lists. */
export function outcomeWord(st: DuelState) {
  if (st.outcome === 'off') return st.off === 'declined' ? 'Татгалзсан' : st.off === 'cancelled' ? 'Цуцалсан' : 'Хугацаа дууссан';
  return st.outcome === 'win' ? 'Ялсан' : st.outcome === 'lose' ? 'Ялагдсан' : st.outcome === 'draw' ? 'Тэнцсэн' : '';
}
const TONE: Record<string, string> = {win: 'bg-green-500/15 text-green-300', lose: 'bg-red-500/15 text-red-300', draw: 'bg-neutral-700/60 text-neutral-200', off: 'bg-neutral-800 text-neutral-400'};

/**
 * On /games, for a student: duels with classmates. Invitations first (play or turn down), then the ones under way, then
 * the last results, with the wins and losses; «Урих» picks a classmate and a game.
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
  if (!student || !uid) return null;
  const name = nameIn(roster);
  const rows = (duels ?? []).map((d) => ({d, st: duelState(d, uid, now)}));
  const invites = rows.filter((r) => r.st.invited);
  const going = rows.filter((r) => !r.st.invited && !r.st.outcome);
  const over = rows.filter((r) => r.st.outcome).slice(0, 8);
  const t = tally(duels ?? [], uid, now);
  return (
    <section className="mt-4 rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/15 to-transparent p-4" data-duels>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300" aria-hidden>
          <Swords size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-tight">Тулаан</h2>
          <p className="text-sm text-neutral-300">Ангийнхаа нэгийг урь. Хоёулаа ижил бодлого бодож, өндөр оноотой нь ялна.</p>
        </div>
        <button type="button" onClick={() => setPicking(true)} className="shrink-0 rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-black hover:bg-rose-400" data-duel-new>
          Урих
        </button>
      </div>
      {t.win + t.lose + t.draw > 0 && (
        <p className="mt-3 text-sm text-neutral-300" data-duel-tally>
          <b className="text-green-300">{t.win}</b> ялалт · <b className="text-red-300">{t.lose}</b> ялагдал · <b className="text-neutral-100">{t.draw}</b> тэнцээ
        </p>
      )}
      {ids === null || duels === null ? (
        <p className="mt-3 text-sm text-neutral-400">Ачаалж байна…</p>
      ) : (
        <>
          {invites.length > 0 && (
            <ul className="mt-3 space-y-2">
              {invites.map(({d}) => (
                <Invite key={d.id} d={d} from={name(d.a)} now={now} />
              ))}
            </ul>
          )}
          {going.length > 0 && (
            <ul className="mt-3 divide-y divide-neutral-800/70 overflow-hidden rounded-xl bg-neutral-900/70">
              {going.map(({d, st}) => (
                <Row key={d.id} d={d} me={uid} st={st} rival={name(rivalOf(d, uid))} note={st.canPlay ? 'Таны ээлж' : d.p[rivalOf(d, uid)] ? 'Тоглож байна' : 'Хүлээж байна'} hot={st.canPlay} />
              ))}
            </ul>
          )}
          {over.length > 0 && (
            <>
              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-neutral-400">Сүүлийн тулаанууд</h3>
              <ul className="mt-1.5 divide-y divide-neutral-800/70 overflow-hidden rounded-xl bg-neutral-900/70">
                {over.map(({d, st}) => (
                  <Row key={d.id} d={d} me={uid} st={st} rival={name(rivalOf(d, uid))} note={outcomeWord(st)} tone={TONE[st.outcome!]} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {picking && <ChallengeSheet me={uid} roster={roster} onClose={() => setPicking(false)} />}
    </section>
  );
}

/** A classmate's invitation: play it, or turn it down. */
function Invite({d, from, now}: {d: Duel; from: string; now: number}) {
  const game = gameOf(d.g)!;
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-neutral-900/80 px-3 py-2.5" data-duel-invite={d.id}>
      <span className="text-2xl" aria-hidden>
        {game.sign}
      </span>
      <span className="min-w-[10rem] flex-1">
        <span className="block font-semibold">{from} таныг урилаа</span>
        <span className="block text-xs text-neutral-400">
          {game.title} · {until(d.at + DUEL_OPEN, now)} үлдлээ
        </span>
      </span>
      <span className="ml-auto flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!confirm(`${from}-ийн урилгаас татгалзах уу?`)) return;
            setBusy(true);
            refuse(d.id)
              .catch((e) => alert((e as Error).message))
              .finally(() => setBusy(false));
          }}
          className="rounded-full px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800 disabled:opacity-50"
          data-duel-decline
        >
          Татгалзах
        </button>
        <Link href={`/games/duel/${d.id}`} className="rounded-full bg-rose-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-rose-400" data-duel-play>
          Тоглох
        </Link>
      </span>
    </li>
  );
}

function Row({d, me, st, rival, note, hot, tone}: {d: Duel; me: string; st: DuelState; rival: string; note: string; hot?: boolean; tone?: string}) {
  const game = gameOf(d.g)!;
  const theirs = !!d.p[rivalOf(d, me)];
  return (
    <li>
      <Link href={`/games/duel/${d.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-neutral-800/60" data-duel-row={d.id}>
        <span className="text-xl" aria-hidden>
          {game.sign}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{rival}</span>
          <span className="block truncate text-xs text-neutral-400">{game.title}</span>
        </span>
        {(st.played || theirs) && st.outcome !== 'off' && (
          <span className="shrink-0 font-semibold tabular-nums" aria-label={`Та ${st.played ? st.mine : 'тоглоогүй'}, ${rival} ${theirs ? st.theirs : 'тоглоогүй'}`}>
            {st.played ? st.mine : '–'} : {theirs ? st.theirs : '–'}
          </span>
        )}
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${tone ?? (hot ? 'bg-amber-500/15 text-amber-300' : 'bg-neutral-800 text-neutral-300')}`}>{note}</span>
        <ChevronRight size={16} className="shrink-0 text-neutral-500" />
      </Link>
    </li>
  );
}

/** Picking a classmate and a game, then the duel's page (where the challenger can play first). */
export function ChallengeSheet({me, roster, onClose, game: first, to}: {me: string; roster: Record<string, string> | null; onClose: () => void; game?: GameId; to?: string}) {
  const [who, setWho] = useState<string | null>(to ?? null);
  const [g, setG] = useState<GameId>(first ?? 'sprint');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = Object.entries(roster ?? {})
    .filter(([u]) => u !== me)
    .sort((a, b) => a[1].localeCompare(b[1], 'mn'));
  const find = q.trim().toLowerCase();
  const shown = find ? list.filter(([, n]) => n.toLowerCase().includes(find)) : list;
  const go = () => {
    if (!who) return;
    setBusy(true);
    setErr('');
    challenge(who, g).then(
      (did) => navigate(`/games/duel/${did}`),
      () => {
        setErr('Урьж чадсангүй. Хагас минут хүлээгээд дахин оролдоно уу.');
        setBusy(false);
      },
    );
  };
  return (
    <Sheet title="Тулаанд урих" sub="Ангийнхаа нэгийг, тоглоомоо сонго." onClose={onClose}>
      <p className="text-sm font-medium text-neutral-300" id="duel-game">
        Тоглоом
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-labelledby="duel-game">
        {GAMES.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={g === x.id}
            onClick={() => setG(x.id)}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${g === x.id ? 'bg-rose-500/20 text-rose-100 ring-1 ring-rose-400/60' : 'bg-neutral-800/70 text-neutral-300 hover:bg-neutral-800'}`}
            data-duel-game={x.id}
          >
            <span aria-hidden>{x.sign}</span>
            <span className="min-w-0 flex-1 leading-tight">{x.title}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm font-medium text-neutral-300" id="duel-who">
        Хэнийг
      </p>
      {list.length > 8 && (
        <label className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-800/70 px-3 py-2">
          <Search size={15} className="text-neutral-500" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Нэрээр хайх" aria-label="Нэрээр хайх" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
      )}
      {roster === null ? (
        <p className="mt-2 text-sm text-neutral-400">Ачаалж байна…</p>
      ) : !list.length ? (
        <p className="mt-2 text-sm text-neutral-400">Ангид тань өөр сурагч бүртгэгдээгүй байна.</p>
      ) : (
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto" role="radiogroup" aria-labelledby="duel-who">
          {shown.map(([u, n]) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={who === u}
              onClick={() => setWho(u)}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${who === u ? 'bg-rose-500/20 text-rose-100' : 'text-neutral-200 hover:bg-neutral-800'}`}
              data-duel-who={u}
            >
              <span className="min-w-0 flex-1 truncate">{n}</span>
              {who === u && <Check size={16} className="shrink-0 text-rose-300" aria-hidden />}
            </button>
          ))}
          {!shown.length && <p className="px-3 py-2 text-sm text-neutral-400">Олдсонгүй</p>}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      <button
        type="button"
        disabled={!who || busy}
        onClick={go}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-rose-500 px-5 py-3 font-semibold text-black hover:bg-rose-400 disabled:opacity-50"
        data-duel-send
      >
        {busy ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <Swords size={18} />} Урих
      </button>
    </Sheet>
  );
}
