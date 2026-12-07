// Numbers whose digits roll when they change (number-flow: github.com/barvian/number-flow, MIT). The digits move by
// transform alone and stand still when less motion is asked for. number-flow draws them in its own shadow DOM, where
// copying and the page's text can't see them, so a copy of the number sits beside it, zero-wide and unseen (screen
// readers hear number-flow's own label, not the copy).
import NumberFlow from '@number-flow/react';
import {useEffect, useState} from 'react';

/** A number that rolls to each new value (a game's score). */
export function Rolling({value, shown = value}: {value: number; shown?: number}) {
  return (
    <>
      <span className="inline-block w-0 overflow-hidden whitespace-nowrap align-top" aria-hidden>
        {value}
      </span>
      <NumberFlow value={shown} />
    </>
  );
}

/** A number that rolls up from 0 when it first shows (a score at the end). */
export default function RollUp({to}: {to: number}) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const f = requestAnimationFrame(() => setV(to));
    return () => cancelAnimationFrame(f);
  }, [to]);
  return <Rolling value={to} shown={v} />;
}
