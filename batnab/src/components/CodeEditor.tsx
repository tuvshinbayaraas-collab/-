import {useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode} from 'react';
import {activePair, bracketPairs, indents, tokenize} from '../lib/cppHighlight';

/** The keys a phone's keyboard hides away, put above it (⇥ is four spaces): on touch screens (not with a mouse). */
const SYMBOLS = ['⇥', '{', '}', '(', ')', '[', ']', ';', '<', '>', '=', '"', "'", '+', '-', '*', '/', '%', '&', '|', '!', '#', ':', ',', '.'];
const INDENT = '    ';
/** One line's height (px): leading-6. */
const LINE = 24;
/** The box's padding above the first line (px): py-2. */
const TOP = 8;
// The same letters in the box and in the colours under it: no joined-up signs (→ for ->) in either.
const noLigatures = {fontVariantLigatures: 'none' as const, tabSize: 4};

/**
 * The code coloured (lib/cppHighlight, .code-hl in index.css), a line a row: indent guides at each 4 columns (blank lines
 * take their block's), the bracket pair `pair` boxed, and the guide of the block it holds (`active`) lit.
 */
function colour(code: string, pair: [number, number] | null) {
  const lines = tokenize(code);
  const depth = indents(code);
  const rows = code.split('\n');
  const lineOf = (at: number) => code.slice(0, at).split('\n').length - 1;
  // The lit guide: the column of the line the block opens on, on the lines inside it.
  const lit = pair && code[pair[0]] === '{' ? {col: depth[lineOf(pair[0])], from: lineOf(pair[0]) + 1, to: lineOf(pair[1]) - 1} : null;
  return lines.map((toks, L) => {
    const raw = rows[L];
    const lead = /^[ \t]*/.exec(raw)![0];
    const out: ReactNode[] = [];
    // The indent, a piece per 4 columns, each with its guide (blank lines padded to their block's depth).
    let col = 0;
    let piece = '';
    const chars = [...lead];
    while (col < depth[L]) {
      const c = chars.shift() ?? ' ';
      piece += c;
      col += c === '\t' ? 4 - (col % 4) : 1;
      if (col % 4 === 0) {
        const at = col - 4;
        out.push(
          <span key={`g${at}`} className={lit && at === lit.col && L >= lit.from && L <= lit.to ? 't-guide-on' : 't-guide'}>
            {piece}
          </span>,
        );
        piece = '';
      }
    }
    out.push(piece + chars.join(''));
    let skip = lead.length;
    for (const t of toks) {
      let text = t.text;
      if (skip) {
        const cut = Math.min(skip, text.length);
        text = text.slice(cut);
        skip -= cut;
        if (!text) continue;
      }
      const match = pair && (t.at === pair[0] || t.at === pair[1]);
      out.push(
        <span key={t.at} className={`t-${t.kind}${match ? ' t-match' : ''}`}>
          {text}
        </span>,
      );
    }
    return (
      <div key={L} className="h-6">
        {out}
      </div>
    );
  });
}

/**
 * Code to read (a lesson's example, a student's program): coloured as in the editor; a long line slides sideways
 * inside the box (a finger's swipe), the page itself staying where it is.
 */
export function CodeView({code, className = ''}: {code: string; className?: string}) {
  const rows = useMemo(() => colour(code.replace(/\n$/, ''), null), [code]);
  return (
    <pre tabIndex={0} className={`code-hl max-w-full overflow-x-auto overscroll-x-contain whitespace-pre font-mono text-[13px] leading-6 ${className}`} style={noLigatures} data-code-view>
      {rows}
    </pre>
  );
}

/**
 * A box to write C++ in, coloured as VSCodium does (the letters typed are see-through, the colours lie under them):
 * line numbers, the caret's line marked, the bracket pair by the caret (or the braces of the block it is in) boxed with
 * its indent guide lit. Tab indents (Shift+Tab takes it back; Esc then Tab leaves the box), a new line keeps the line's
 * indent (one more after «{»), «}» on an empty line steps back. On a phone a row of the symbols its keyboard hides.
 * `onRun`: Ctrl+Enter.
 */
export default function CodeEditor({
  value,
  onChange,
  onRun,
  rows = 14,
  label = 'C++ код',
  readOnly,
  fill,
  marks = [],
  goto,
}: {
  value: string;
  onChange: (v: string) => void;
  onRun?: () => void;
  rows?: number;
  label?: string;
  readOnly?: boolean;
  /** As tall as its place (the full-screen view), not `rows` lines. */
  fill?: boolean;
  /** Lines with an error (from 1): marked red. */
  marks?: number[];
  /** A line to go to (from 1; `n` changes each time it is asked). */
  goto?: {line: number; n: number};
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLPreElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const marksLayer = useRef<HTMLDivElement>(null);
  const escaped = useRef(false);
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const count = value.split('\n').length;
  const pairs = useMemo(() => bracketPairs(tokenize(value)), [value]);
  const pair = focused ? activePair(value, pairs, caret) : null;
  const coloured = useMemo(() => colour(value, pair), [value, pair?.[0], pair?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const line = value.slice(0, caret).split('\n').length - 1;
  const height = fill ? '100%' : `${rows * 1.5 + 1}rem`;
  const box = useRef<HTMLDivElement>(null);

  // The error marks placed for where the box is scrolled to, as they come.
  useEffect(() => {
    const el = ta.current;
    if (el && marksLayer.current) marksLayer.current.style.transform = `translateY(${-el.scrollTop}px)`;
  }, [marks.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Asked to go to a line (an error's): the caret at its start, the line in sight.
  useEffect(() => {
    const el = ta.current;
    if (!goto || !el) return;
    const lines = el.value.split('\n');
    const L = Math.min(Math.max(goto.line, 1), lines.length) - 1;
    const at = lines.slice(0, L).reduce((n, l) => n + l.length + 1, 0) + (/^\s*/.exec(lines[L])?.[0].length ?? 0);
    el.focus({preventScroll: true});
    el.setSelectionRange(at, at);
    el.scrollTop = Math.max(0, L * LINE - el.clientHeight / 3);
    box.current?.scrollIntoView({block: 'center'});
    follow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goto?.n]);

  const follow = () => {
    const el = ta.current;
    if (!el) return;
    setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : -1);
    if (layer.current) layer.current.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`;
    if (band.current) band.current.style.transform = `translateY(${-el.scrollTop}px)`;
    if (marksLayer.current) marksLayer.current.style.transform = `translateY(${-el.scrollTop}px)`;
    if (gutter.current) gutter.current.scrollTop = el.scrollTop;
  };

  // On a phone, while writing: the symbols row kept right above the keyboard (the part of the page still seen).
  const [dock, setDock] = useState<{top: number; left: number; width: number} | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    // Any touch screen, upright or turned on its side (a phone turned for the full-screen view is wide): not by width.
    // In the full-screen view (`fill`) the row needn't move: the view itself ends right above the keyboard.
    if (!focused || readOnly || fill || !v || !matchMedia('(pointer: coarse)').matches) return setDock(null);
    const place = () => setDock({top: v.offsetTop + v.height, left: v.offsetLeft, width: v.width});
    place();
    v.addEventListener('resize', place);
    v.addEventListener('scroll', place);
    return () => {
      v.removeEventListener('resize', place);
      v.removeEventListener('scroll', place);
    };
  }, [focused, readOnly, fill]);

  /** Text put in place of the selection, as typing would (so Ctrl+Z takes it back); the page not moved. */
  const insert = (text: string, from?: number, to?: number) => {
    const el = ta.current;
    if (!el) return;
    if (document.activeElement !== el) el.focus({preventScroll: true});
    if (from !== undefined) el.setSelectionRange(from, to ?? from);
    if (!document.execCommand?.('insertText', false, text)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
      onChange(el.value);
    }
    follow();
  };

  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const {selectionStart: a, selectionEnd: b, value: v} = el;
    if (e.key === 'Escape') {
      escaped.current = true;
      return;
    }
    if (e.key === 'Tab' && !escaped.current) {
      e.preventDefault();
      const lineStart = v.lastIndexOf('\n', a - 1) + 1;
      if (e.shiftKey) {
        const n = v.slice(lineStart).match(/^ {1,4}/)?.[0].length ?? 0;
        if (n) insert('', lineStart, lineStart + n);
      } else if (a !== b && v.slice(a, b).includes('\n')) {
        // Several lines chosen: each one indented.
        const end = v.indexOf('\n', b - 1) === -1 ? v.length : v.indexOf('\n', b - 1);
        insert(v.slice(lineStart, end).replace(/^/gm, INDENT), lineStart, end);
      } else insert(INDENT);
      return;
    }
    escaped.current = false;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onRun?.();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const lineStart = v.lastIndexOf('\n', a - 1) + 1;
      const indent = v.slice(lineStart).match(/^[ \t]*/)![0];
      const opens = v.slice(lineStart, a).trimEnd().endsWith('{');
      const closesNext = v.slice(b).match(/^[ \t]*\}/);
      if (opens && closesNext) {
        insert(`\n${indent}${INDENT}\n${indent}`, a, b + (closesNext[0].length - 1));
        const at = a + 1 + indent.length + INDENT.length;
        el.setSelectionRange(at, at);
        follow();
      } else insert(`\n${indent}${opens ? INDENT : ''}`, a, b);
      return;
    }
    if (e.key === '}' && a === b) {
      const lineStart = v.lastIndexOf('\n', a - 1) + 1;
      const head = v.slice(lineStart, a);
      if (/^ +$/.test(head) && head.length >= 4) {
        e.preventDefault();
        insert('}', a - 4, a);
      }
    }
  };

  return (
    <div ref={box} className={`overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 focus-within:border-blue-500 ${fill ? 'flex h-full flex-col' : ''}`} data-code-editor>
      <div className={`flex ${fill ? 'min-h-0 flex-1' : ''}`}>
        <div ref={gutter} aria-hidden className="select-none overflow-hidden border-r border-neutral-800 bg-neutral-900/60 py-2 pl-2 pr-2 text-right font-mono text-[13px] leading-6 text-neutral-500" style={{height}}>
          {Array.from({length: count}, (_, i) => (
            <div key={i} className={marks.includes(i + 1) ? 'font-bold text-red-400' : focused && i === line ? 'text-neutral-200' : undefined}>
              {i + 1}
            </div>
          ))}
        </div>
        <div className="relative min-w-0 flex-1 overflow-hidden" style={{height}}>
          {marks.length > 0 && (
            <div ref={marksLayer} aria-hidden className="pointer-events-none absolute inset-x-0 top-0">
              {marks.map((m) => (
                <div key={m} className="absolute inset-x-0 h-6 bg-red-500/15" style={{top: TOP + (m - 1) * LINE}} data-error-line={m} />
              ))}
            </div>
          )}
          {focused && caret >= 0 && (
            <div ref={band} aria-hidden className="pointer-events-none absolute inset-x-0 h-6" style={{top: TOP + line * LINE, background: 'var(--tok-line)'}} data-caret-line={line} />
          )}
          <pre ref={layer} aria-hidden className="code-hl pointer-events-none absolute left-0 top-0 m-0 min-w-full px-3 py-2 font-mono text-[13px] leading-6" style={noLigatures} data-code-colours>
            {coloured}
          </pre>
          <textarea
            ref={ta}
            value={value}
            readOnly={readOnly}
            onChange={(e) => {
              onChange(e.target.value);
              requestAnimationFrame(follow);
            }}
            onKeyDown={keys}
            onKeyUp={follow}
            onSelect={follow}
            onClick={follow}
            onScroll={follow}
            onFocus={() => {
              setFocused(true);
              requestAnimationFrame(follow);
            }}
            onBlur={() => setFocused(false)}
            aria-label={label}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            className="relative block h-full w-full resize-none bg-transparent px-3 py-2 font-mono text-[13px] leading-6 text-transparent caret-neutral-100 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-blue-500 selection:bg-blue-500/30"
            style={{...noLigatures, WebkitTextFillColor: 'transparent'}}
          />
        </div>
      </div>
      {!readOnly && (
        <div
          className={`flex shrink-0 gap-1 overflow-x-auto border-t border-neutral-800 p-1.5 [@media(pointer:fine)]:hidden ${dock ? 'fixed z-[70] bg-neutral-900 shadow-[0_-4px_12px_rgb(0_0_0/0.3)]' : 'bg-neutral-900/60'}`}
          style={dock ? {top: dock.top - 48, left: dock.left, width: dock.width, height: 48} : undefined}
          role="toolbar"
          aria-label="Тэмдэгт оруулах"
          data-symbols={dock ? 'docked' : 'inline'}
          // Not taking the focus from the box (the phone's keyboard stays up, the page stays where it is).
          onMouseDown={(e) => e.preventDefault()}
        >
          {SYMBOLS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => insert(s === '⇥' ? INDENT : s)}
              aria-label={s === '⇥' ? 'Догол мөр (4 зай)' : s}
              className="h-11 min-w-11 shrink-0 rounded-lg bg-neutral-800 px-2 font-mono text-base text-neutral-100 active:bg-neutral-600"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {/* The row's place kept while it sits above the keyboard (nothing under it moves). */}
      {dock && <div aria-hidden className="h-[49px] shrink-0 [@media(pointer:fine)]:hidden" />}
    </div>
  );
}
