// A graph for «Алхамт хичээл»: a grid from −6 to 6, the curve in blue and, to aim at, another in amber dashes. Drawn in
// the page's colours (dark or light look); larger on a computer (--fig-scale), never wider than its place.
import {useId} from 'react';
import {valueAt} from '../games/graphs';
import {curveOf, type Shape} from '../lib/lessons';

const R = 6;
const S = 22;
const PAD = 12;
const W = 2 * R * S + 2 * PAD;
const sx = (x: number) => PAD + (x + R) * S;
const sy = (y: number) => PAD + (R - y) * S;

function path(s: Shape) {
  const c = curveOf(s);
  // The corner of |x| and the top of a parabola are drawn exactly, between evenly spread points.
  const xs = [...Array.from({length: 241}, (_, i) => -R + (2 * R * i) / 240), s.h].sort((a, b) => a - b);
  let d = '';
  let pen = false;
  // Drawn a little past the grid and cut at its edge (the clip below): a steep line ends on the edge, not short of it.
  for (const x of xs) {
    const y = valueAt(c, x);
    if (!Number.isFinite(y) || Math.abs(y) > 4 * R) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** The point to look at: where a line crosses the y axis, the top or bottom of a parabola or of |x|. */
const keyOf = (s: Shape): [number, number] => (s.kind === 'line' ? [0, s.h] : [s.h, s.k]);

/** Text with $math$ as plain words and signs (for a screen reader: KaTeX's own reading is not a button's name). */
export const spoken = (tex: string) =>
  tex
    .replace(/\$/g, '')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\lvert |\\rvert/g, '|')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\pm/g, '±')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\le\b/g, '≤')
    .replace(/\\ge\b/g, '≥')
    .replace(/\\ne\b/g, '≠')
    .replace(/\^\{?\\circ\}?/g, '°')
    .replace(/\\infty/g, '∞')
    .replace(/\\cup/g, '∪')
    .replace(/\\alpha/g, 'α')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\(sin|cos|tg|ctg|log|ln)\b/g, '$1 ')
    .replace(/\\l?dots/g, '…')
    .replace(/\\[ ,;:!]/g, ' ')
    .replace(/\^2/g, '²')
    .replace(/\^3/g, '³')
    .replace(/\{,\}/g, ',')
    .replace(/\\[a-zA-Z]+/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export default function LessonGraph({shape, ghost, label}: {shape?: Shape; ghost?: Shape; label: string}) {
  const ticks = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
  const [kx, ky] = shape ? keyOf(shape) : [0, 0];
  const clip = `grid-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox={`0 0 ${W} ${W}`} width={W} height={W} role="img" aria-label={label} className="mx-auto block h-auto max-w-full" style={{width: `calc(${W}px * var(--fig-scale, 1))`}} data-lesson-graph>
      <g stroke="currentColor" className="text-neutral-700" strokeWidth={1}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={sx(t)} y1={sy(R)} x2={sx(t)} y2={sy(-R)} opacity={0.5} />
            <line x1={sx(-R)} y1={sy(t)} x2={sx(R)} y2={sy(t)} opacity={0.5} />
          </g>
        ))}
      </g>
      <g stroke="currentColor" className="text-neutral-400" strokeWidth={1.4}>
        <line x1={sx(-R)} y1={sy(0)} x2={sx(R)} y2={sy(0)} />
        <line x1={sx(0)} y1={sy(-R)} x2={sx(0)} y2={sy(R)} />
      </g>
      <g fill="currentColor" className="text-neutral-400" fontSize={11} textAnchor="middle">
        {[-4, -2, 2, 4].map((t) => (
          <g key={t}>
            <text x={sx(t)} y={sy(0) + 14}>
              {t < 0 ? `−${-t}` : t}
            </text>
            <text x={sx(0) - 10} y={sy(t) + 4}>
              {t < 0 ? `−${-t}` : t}
            </text>
          </g>
        ))}
        <text x={sx(R) - 4} y={sy(0) - 6} fontStyle="italic">
          x
        </text>
        <text x={sx(0) + 10} y={sy(R) + 10} fontStyle="italic">
          y
        </text>
      </g>
      <clipPath id={clip}>
        <rect x={sx(-R)} y={sy(R)} width={2 * R * S} height={2 * R * S} />
      </clipPath>
      {ghost && <path clipPath={`url(#${clip})`} d={path(ghost)} fill="none" stroke="currentColor" className="text-amber-400" strokeWidth={2.5} strokeDasharray="7 6" strokeLinecap="round" data-goal />}
      {shape && (
        <>
          <path clipPath={`url(#${clip})`} d={path(shape)} fill="none" stroke="currentColor" className="text-blue-400" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" data-curve />
          {Math.abs(kx) <= R && Math.abs(ky) <= R && <circle cx={sx(kx)} cy={sy(ky)} r={4.5} fill="currentColor" className="text-blue-300" />}
        </>
      )}
    </svg>
  );
}
