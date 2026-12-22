/**
 * Progress as a number line: ticks from 0 to `total` (every 5th, 10th… when there would be more than `ticks` of them),
 * the first `value` steps filled. With a `label` it is a progress bar to a screen reader; without one it is hidden from
 * it (for where the numbers beside it already say the same).
 */
export default function Track({value, total, tone = 'blue', label, ticks = 20, className = ''}: {value: number; total: number; tone?: 'blue' | 'orange' | (string & {}); label?: string; ticks?: number; className?: string}) {
  const steps = Math.max(1, total);
  const now = Math.min(steps, Math.max(0, value));
  const every = [1, 5, 10, 25, 50].find((n) => steps / n <= ticks) ?? 100;
  const color = tone === 'blue' ? 'var(--color-blue-500)' : tone === 'orange' ? 'var(--color-orange-500)' : tone;
  const tick = 'linear-gradient(to right, var(--color-neutral-600) 2px, transparent 2px)';
  return (
    <span
      className={`track ${className}`}
      {...(label ? {role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': now} : {'aria-hidden': true})}
    >
      {/* One gradient repeated along the line, not a node for each tick; a second one for the tick at the end. */}
      <span aria-hidden className="track-ticks" style={{backgroundImage: `${tick}, ${tick}`, backgroundSize: `calc((100% - 2px) * ${every / steps}) 100%, 2px 100%`}} />
      <span aria-hidden className="track-clip">
        <span className="track-fill" style={{background: color, transform: `translateX(${(now / steps) * 100 - 100}%)`}} />
      </span>
    </span>
  );
}
