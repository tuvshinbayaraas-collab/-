import {useEffect, useMemo} from 'react';
import {loadKatex, useKatex} from './katexLoad';

// "\$" is a dollar sign, not the start or end of math: kept aside while the text is cut.
const DOLLAR = '\u0000';

/** Math that is hard to read small (a fraction, a limit, a sum, an integral, a system, a matrix): full size in text. */
const TALL = /\\(d?frac|lim|sum|int|iint|prod|binom|begin\{(cases|[pbvBV]?matrix|array)\})/;
/** A comma between digits is the decimal mark ("3,1"): no space after it, as KaTeX puts after a list's comma ("3, 1"). */
const decimals = (tex: string) => tex.replace(/(\d),(?=\d)/g, '$1{,}');

/**
 * Bad math is shown as it is written. A student's text comes here too: no size in it (a \rule, a \hspace) over 20em,
 * which would push everything else off the page of whoever reads it.
 */
const SAFE = {throwOnError: false, maxSize: 20, maxExpand: 300};

const isMath = (part: string) => part.length > 1 && part.startsWith('$') && part.endsWith('$');

/** A quiet box about as big as the formula, while KaTeX is on its way. */
function placeholder(tex: string, tall: boolean) {
  const marks = tex.replace(/\\[a-zA-Z]+|[{}^_\\\s]/g, '').length;
  const width = Math.min(12, Math.max(1, marks * 0.55));
  return `<span role="img" aria-label="Томьёо ачаалж байна" class="inline-block max-w-full animate-pulse rounded bg-neutral-500/25 align-middle motion-reduce:animate-none" style="width:${width.toFixed(1)}em;height:${tall ? 2.2 : 1}em"></span>`;
}

/**
 * Text with inline math between $…$ ("\$" for a dollar sign), typeset with KaTeX; `display` sets fractions full size
 * ('tall': only the math that is hard to read small). KaTeX is downloaded only for a text that has math (katexLoad).
 */
export default function MathText({text, className, display}: {text: string; className?: string; display?: boolean | 'tall'}) {
  const {katex, failed} = useKatex();
  const {html, math: hasMath} = useMemo(() => {
    const parts = text
      .replace(/\u0000/g, '')
      .replace(/\\\$/g, DOLLAR)
      .split(/(\$[^$]+\$)/g);
    const plain = (part: string) =>
      part
        .split(DOLLAR)
        .join('$')
        .replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]!);
    let html = '';
    let found = false;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!isMath(part)) {
        html += plain(part);
        continue;
      }
      found = true;
      const tex = decimals(part.slice(1, -1).split(DOLLAR).join('\\$'));
      const full = display === true || (display === 'tall' && TALL.test(tex));
      // Without KaTeX: a placeholder, or (it didn't come) the formula as written, so the problem can still be read.
      const math = katex
        ? katex.renderToString((full ? '\\displaystyle ' : '') + tex, SAFE)
        : failed
          ? plain(part.slice(1, -1))
          : placeholder(tex, full && TALL.test(tex));
      // A Mongolian ending on short math ("$x$-ийг", "$0$-ээс") stays on its line (a long formula may still wrap).
      const suffix = part.length <= 14 ? /^-\p{L}+/u.exec(parts[i + 1] ?? '') : null;
      if (suffix) {
        html += `<span style="white-space:nowrap">${math}${plain(suffix[0])}</span>`;
        parts[i + 1] = parts[i + 1].slice(suffix[0].length);
      } else html += math;
    }
    return {html, math: found};
  }, [text, display, katex, failed]);
  useEffect(() => {
    if (hasMath) void loadKatex();
  }, [hasMath]);
  return <span className={className} aria-busy={(hasMath && !katex && !failed) || undefined} dangerouslySetInnerHTML={{__html: html}} />;
}
