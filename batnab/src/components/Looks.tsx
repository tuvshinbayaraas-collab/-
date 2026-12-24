import type {CSSProperties} from 'react';
import {accentOf, moodOf, titleOf, type Accent} from '../lib/looks';

/** What the name's colour puts on it (index.css .accent-name, .accent-two, .accent-swatch). */
export const accentVars = (a: Accent) =>
  ({
    '--accent': a.color,
    '--accent-light': a.light,
    ...(a.stops && a.lightStops ? {'--accents': a.stops.join(', '), '--accents-light': a.lightStops.join(', ')} : {}),
  }) as CSSProperties;

// An emoji in a name keeps its own colours where the letters are painted with two.
const EMOJI = /(\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]*)/u;

/** A name in the colour its owner picked, with their sign after it (lib/looks). */
export function LooksName({name, accent, mood}: {name: string; accent?: string | null; mood?: string | null}) {
  const a = accentOf(accent);
  const sign = moodOf(mood);
  return (
    <>
      <span className={a ? (a.stops ? `accent-two ${a.earn ? 'accent-live' : ''}` : 'accent-name') : undefined} style={a ? accentVars(a) : undefined}>
        {a?.stops && EMOJI.test(name)
          ? name.split(EMOJI).map((t, i) =>
              i % 2 ? (
                <span key={i} className="accent-emoji">
                  {t}
                </span>
              ) : (
                t
              ),
            )
          : name}
      </span>
      {sign && (
        <span className="ml-1.5" aria-hidden>
          {sign}
        </span>
      )}
    </>
  );
}

/** The title under a name: a badge the student earned, as a small chip. */
export function TitleChip({id, className = ''}: {id?: string | null; className?: string}) {
  const t = titleOf(id);
  if (!t) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200 ${className}`}>
      <span aria-hidden>{t.icon}</span> {t.name}
    </span>
  );
}
