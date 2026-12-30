// «Яагаад алдсан бэ?»: the student's own word on a mistake, one tap of four (lib/mistakes WHYS). Asked under a topic
// problem just got wrong (TopicParts), and in the notebook once a problem is solved right (Practice).
import {useState} from 'react';
import {auth} from '../lib/firebase';
import {mistakeId, setWhy, useMistakes, WHYS, type Why} from '../lib/mistakes';

// Those it was put to in this sitting (by student and mistake id): three problems at most, so it doesn't tire. The same
// one shown again takes no new place.
const askedNow = new Set<string>();
const ASKS = 3;
export function takeAsk(uid: string | undefined, id: string) {
  const key = `${uid}/${id}`;
  if (!askedNow.has(key) && [...askedNow].filter((k) => k.startsWith(`${uid}/`)).length >= ASKS) return false;
  askedNow.add(key);
  return true;
}

/** The question, the four to pick from, and what helps against the one picked. */
export function WhyAsk({why, onPick, className = ''}: {why?: Why; onPick: (id: Why) => void; className?: string}) {
  return (
    <div className={`space-y-2 ${className}`} role="group" aria-label="Яагаад алдсан бэ?" data-why-ask>
      <p className="text-sm font-medium text-neutral-200">Яагаад алдсан бэ?</p>
      <div className="flex flex-wrap gap-2">
        {WHYS.map(([id, name]) => (
          // (The chosen one again keeps it: `setWhy` with the same reason would take it off.)
          <button key={id} type="button" aria-pressed={why === id} onClick={() => id !== why && onPick(id)} className="chip">
            {name}
          </button>
        ))}
      </div>
      <p role="status" className="text-sm text-neutral-300">
        {WHYS.find((w) => w[0] === why)?.[2]}
      </p>
    </div>
  );
}

/** Under a topic problem just got wrong, once it is in the notebook. */
export function WhyWrong({tid, pid}: {tid: string; pid: string}) {
  const uid = auth.currentUser?.uid;
  const id = mistakeId('p', tid, pid);
  const m = useMistakes(uid)?.find((x) => x.id === id);
  const [on] = useState(() => takeAsk(uid, id));
  const [error, setError] = useState('');
  if (!on || !m) return null;
  return (
    <>
      <WhyAsk why={m.why} onPick={(why) => void setWhy(m, why).catch(() => setError('Хадгалж чадсангүй. Интернэтээ шалгаад дахин дараарай.'))} />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </>
  );
}
