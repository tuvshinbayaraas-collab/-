import {memo, useMemo, type CSSProperties} from 'react';
import {NUMBERS} from '../lib/numberArt';

// The part of the season's road it is from: the taiga, the lake, the mountain (lib/ayan CHAPTERS), seven cards each.
const SKIES = ['linear-gradient(165deg, #4353b8, #1c2768)', 'linear-gradient(165deg, #1391a6, #0b3f69)', 'linear-gradient(165deg, #cf6b8c, #4b2a7e)'];
const Art = memo(function Art({n}: {n: number}) {
  const html = useMemo(() => NUMBERS[n - 1].art(), [n]);
  return <g transform="translate(10 50)" dangerouslySetInnerHTML={{__html: html}} />;
});

/** A «Тооны карт» (lib/numberArt): the number and its drawing, as wide as its place. `shut`: not opened yet. */
export default function NumberCard({n, shut, className = '', style}: {n: number; shut?: boolean; className?: string; style?: CSSProperties}) {
  return (
    <span className={`relative block aspect-[3/4] overflow-hidden rounded-[9%/7%] ${className}`} style={{background: shut ? undefined : SKIES[Math.floor((n - 1) / 7)], ...style}} data-number={n}>
      <svg viewBox="0 0 120 160" className="block h-full w-full" aria-hidden>
        {shut ? (
          <text x="60" y="94" textAnchor="middle" fontSize="44" fontWeight="800" fill="currentColor">
            {n}
          </text>
        ) : (
          <>
            {/* (Squared paper.) */}
            <path d="M0 20H120M0 40H120M0 60H120M0 80H120M0 100H120M0 120H120M0 140H120M20 0V160M40 0V160M60 0V160M80 0V160M100 0V160" stroke="#ffffff" strokeWidth=".6" opacity=".1" />
            <text x="12" y="38" fontSize="34" fontWeight="800" fill="#ffffff">
              {n}
            </text>
            <Art n={n} />
          </>
        )}
      </svg>
    </span>
  );
}
