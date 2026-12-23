import type {Figure, Mark, Pt} from './angles';

const [W, H, PAD] = [280, 196, 22];

/** A figure of «Өнцөг ол», fitted to its box: what is given in grey, the angle asked for filled in blue. */
export default function AngleFigure({fig, note, small = false}: {fig: Figure; note?: string; small?: boolean}) {
  const ends: Pt[] = Object.values(fig.pts);
  if (fig.circle) {
    const [[x, y], r] = [fig.pts[fig.circle[0]], fig.circle[1]];
    ends.push([x - r, y - r], [x + r, y + r]);
  }
  const [xs, ys] = [ends.map((p) => p[0]), ends.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0));
  const S = ([x, y]: Pt): Pt => [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 - (y - (y0 + y1) / 2) * k];
  const p = (n: string) => S(fig.pts[n]);
  const mid: Pt = [W / 2, H / 2];
  const toward = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  /** A mark's arc (or square), and what is written in it: over the lines, with the paper showing round it. */
  const mark = (m: Mark, i: number, words: boolean) => {
    const v = p(m.v);
    const [u, w] = [toward(v, p(m.a)), toward(v, p(m.b))];
    const go = ([x, y]: Pt, r: number): Pt => [v[0] + x * r, v[1] + y * r];
    if (words && (m.right || m.half)) return null;
    if (m.right) {
      const s = 11;
      return <path key={i} d={`M${go(u, s)} L${v[0] + (u[0] + w[0]) * s},${v[1] + (u[1] + w[1]) * s} L${go(w, s)}`} fill="none" strokeWidth={1.4} />;
    }
    const sweep = u[0] * w[1] - u[1] * w[0] > 0 ? 1 : 0;
    const arc = (r: number) => `M${go(u, r)} A${r},${r} 0 0 ${sweep} ${go(w, r)}`;
    if (m.half) return <path key={i} d={Array.from({length: m.half}, (_, j) => arc(17 + j * 4)).join(' ')} fill="none" strokeWidth={1.2} />;
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1]))) / 2;
    // Along the middle of the angle, far enough for what is written (a box so wide and high) to clear both sides.
    const between = toward([0, 0], [u[0] + w[0], u[1] + w[1]]);
    const [bw, bh] = m.x ? [5, 5] : [String(m.deg).length * 4.2 + 3.5, 5.5];
    const far = Math.max(34, ...[u, w].map((r) => (Math.abs(r[1]) * bw + Math.abs(r[0]) * bh + 3.5) / Math.sin(half)));
    const [tx, ty] = go(between, far);
    const colour = m.x ? 'text-blue-400' : 'text-neutral-300';
    return words ? (
      <text key={i} x={tx} y={ty + 5} textAnchor="middle" fontSize={m.x ? 17 : 14} fontWeight={m.x ? 800 : 600} fill="currentColor" stroke="var(--color-neutral-900)" strokeWidth={4} paintOrder="stroke" className={colour}>
        {m.x ? 'x' : `${m.deg}°`}
      </text>
    ) : (
      <g key={i} className={colour} stroke="currentColor">
        <path d={`${arc(22)} L${v} Z`} fill="currentColor" fillOpacity={m.x ? 0.28 : 0.08} stroke="none" />
        <path d={arc(22)} fill="none" strokeWidth={m.x ? 2 : 1.4} />
      </g>
    );
  };
  const given = fig.marks.flatMap((m) => (m.deg ? [`${m.deg}°`] : m.right ? ['90°'] : []));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`block text-neutral-300 ${small ? 'w-60 max-w-full' : 'h-full max-h-56 w-full max-w-sm'}`} role="img" aria-label={`${note ? `${note}. ` : ''}${given.length ? `Өгсөн өнцөг: ${given.join(', ')}. ` : ''}x өнцгийг олно.`} data-angle-figure>
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {fig.circle && <circle cx={p(fig.circle[0])[0]} cy={p(fig.circle[0])[1]} r={fig.circle[1] * k} fill="none" strokeWidth={1.6} className="text-neutral-500" stroke="currentColor" />}
        {fig.marks.map((m, i) => mark(m, i, false))}
        {fig.lines.map(([a, b]) => (
          <line key={a + b} x1={p(a)[0]} y1={p(a)[1]} x2={p(b)[0]} y2={p(b)[1]} strokeWidth={2.2} />
        ))}
        {fig.circle && fig.names?.includes(fig.circle[0]) && <circle cx={p(fig.circle[0])[0]} cy={p(fig.circle[0])[1]} r={2.6} fill="currentColor" />}
        {fig.ticks?.map(([a, b]) => {
          const [A, B] = [p(a), p(b)];
          const u = toward(A, B);
          const c: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          return <line key={`t${a}${b}`} x1={c[0] - u[1] * 6} y1={c[1] + u[0] * 6} x2={c[0] + u[1] * 6} y2={c[1] - u[0] * 6} strokeWidth={2} />;
        })}
        {fig.arrows?.map(([a, b]) => {
          const [A, B] = [p(a), p(b)];
          const u = toward(A, B);
          const c: Pt = [A[0] + (B[0] - A[0]) * 0.12, A[1] + (B[1] - A[1]) * 0.12];
          return <path key={`a${a}${b}`} d={`M${c[0] - u[0] * 7 - u[1] * 5},${c[1] - u[1] * 7 + u[0] * 5} L${c} L${c[0] - u[0] * 7 + u[1] * 5},${c[1] - u[1] * 7 - u[0] * 5}`} fill="none" strokeWidth={1.8} />;
        })}
        {fig.marks.map((m, i) => mark(m, i, true))}
      </g>
      <g fill="currentColor" fontSize={13} fontWeight={600} className="text-neutral-400">
        {fig.names?.map((n) => {
          const q = p(n);
          // Outward from the middle; the circle's own centre, away from the angle written there.
          const m = fig.marks.find((x) => x.v === n);
          let away: Pt = n === 'O' && m ? toward([p(m.a)[0] + p(m.b)[0], p(m.a)[1] + p(m.b)[1]], [2 * q[0], 2 * q[1]]) : toward(mid, q);
          if (n === 'O' && fig.aside) away = [(away[0] - away[1]) * 0.71, (away[0] + away[1]) * 0.71];
          const d: Pt = Number.isFinite(away[0]) && (away[0] || away[1]) ? away : [0, 1];
          return (
            <text key={n} x={q[0] + d[0] * 13} y={q[1] + d[1] * 13 + 4.5} textAnchor="middle">
              {n}
            </text>
          );
        })}
      </g>
    </svg>
  );
}
