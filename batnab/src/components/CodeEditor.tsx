import {useRef, type KeyboardEvent} from 'react';

/** The keys a phone's keyboard hides away, put above it (⇥ is four spaces). */
const SYMBOLS = ['⇥', '{', '}', '(', ')', '[', ']', ';', '<', '>', '=', '"', "'", '+', '-', '*', '/', '%', '&', '|', '!', '#', ':', ',', '.'];
const INDENT = '    ';

/**
 * A box to write C++ in: line numbers, Tab indents (Shift+Tab takes it back; Esc then Tab leaves the box), a new line
 * keeps the line's indent (one more after «{»), «}» on an empty line steps back. On a phone a row of the symbols its
 * keyboard hides. `onRun`: Ctrl+Enter.
 */
export default function CodeEditor({value, onChange, onRun, rows = 14, label = 'C++ код', readOnly}: {value: string; onChange: (v: string) => void; onRun?: () => void; rows?: number; label?: string; readOnly?: boolean}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const escaped = useRef(false);
  const count = value.split('\n').length;

  /** Text put in place of the selection, as typing would (so Ctrl+Z takes it back). */
  const insert = (text: string, from?: number, to?: number) => {
    const el = ta.current;
    if (!el) return;
    el.focus();
    if (from !== undefined) el.setSelectionRange(from, to ?? from);
    if (!document.execCommand?.('insertText', false, text)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
      onChange(el.value);
    }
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
        const block = v.slice(lineStart, end);
        insert(block.replace(/^/gm, INDENT), lineStart, end);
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
      const before = v.slice(lineStart, a).trimEnd();
      const opens = before.endsWith('{');
      const closesNext = v.slice(b).match(/^[ \t]*\}/);
      if (opens && closesNext) insert(`\n${indent}${INDENT}\n${indent}`, a, b + (closesNext[0].length - 1));
      else insert(`\n${indent}${opens ? INDENT : ''}`, a, b);
      if (opens && closesNext) {
        const at = a + 1 + indent.length + INDENT.length;
        el.setSelectionRange(at, at);
      }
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
    <div className="overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 focus-within:border-blue-500" data-code-editor>
      <div className="flex">
        <div ref={gutter} aria-hidden className="select-none overflow-hidden border-r border-neutral-800 bg-neutral-900/60 py-2 pl-2 pr-2 text-right font-mono text-[13px] leading-6 text-neutral-500" style={{height: `${rows * 1.5 + 1}rem`}}>
          {Array.from({length: count}, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          ref={ta}
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={keys}
          onScroll={(e) => {
            if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
          }}
          aria-label={label}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          className="min-w-0 flex-1 resize-none bg-transparent px-3 py-2 font-mono text-[13px] leading-6 text-neutral-100 outline-none"
          style={{height: `${rows * 1.5 + 1}rem`, tabSize: 4}}
        />
      </div>
      {!readOnly && (
        <div className="flex gap-1 overflow-x-auto border-t border-neutral-800 bg-neutral-900/60 p-1.5 sm:hidden" role="toolbar" aria-label="Тэмдэгт оруулах">
          {SYMBOLS.map((s) => (
            <button
              key={s}
              type="button"
              // Not taking the focus from the box (the phone's keyboard stays up).
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(s === '⇥' ? INDENT : s)}
              aria-label={s === '⇥' ? 'Догол мөр (4 зай)' : s}
              className="h-9 min-w-9 shrink-0 rounded-lg bg-neutral-800 px-2 font-mono text-base text-neutral-100 active:bg-neutral-600"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
