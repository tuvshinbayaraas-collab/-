import {Star} from 'lucide-react';

/** A long quest's three stars, `n` of them lit. */
export default function Stars({n}: {n: number}) {
  return (
    <span className="flex" aria-label={`3 одноос ${n}`} role="img">
      {[0, 1, 2].map((i) => (
        <Star key={i} size={20} className={i < n ? '' : 'text-neutral-600'} style={i < n ? {color: '#f59e0b', fill: '#f59e0b'} : undefined} />
      ))}
    </span>
  );
}
