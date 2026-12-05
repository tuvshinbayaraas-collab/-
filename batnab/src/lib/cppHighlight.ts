// C++ coloured as an editor does (VSCodium's dark look): what each piece of the code is, line by line, and which
// brackets go together. Simple and quick (no parser): good for school programs.

/** The kinds of piece, each a colour (index.css, .code-hl). */
export type TokKind = 'pp' | 'hdr' | 'kw' | 'type' | 'std' | 'fn' | 'id' | 'num' | 'str' | 'com' | 'op' | 'br' | 'ws';
export interface Tok {
  text: string;
  kind: TokKind;
  /** Where it starts in the whole code. */
  at: number;
}

const TYPES = new Set(
  'int long short double float char bool void auto unsigned signed size_t string vector map set unordered_map unordered_set pair queue stack deque priority_queue array bitset tuple list multiset multimap istringstream ostringstream stringstream int64_t uint64_t int32_t uint32_t wchar_t'.split(' '),
);
const KEYWORDS = new Set(
  'using namespace return if else for while do switch case break continue default struct class const constexpr static inline new delete template typename public private protected true false nullptr sizeof typedef enum this operator throw try catch goto virtual override friend mutable register volatile extern noexcept'.split(' '),
);
const STD = new Set(
  'std cin cout cerr endl getline sort reverse min max swap abs sqrt pow accumulate min_element max_element lower_bound upper_bound binary_search unique fill memset gcd lcm to_string stoi stoll greater less make_pair push_back pop_back begin end size freopen printf scanf puts setprecision fixed ios_base tie sync_with_stdio iota next_permutation count find'.split(' '),
);
const OPEN = '([{';
const CLOSE = ')]}';

/** The code's pieces, line by line (a comment running over lines carried on). */
export function tokenize(code: string): Tok[][] {
  const out: Tok[][] = [];
  let inComment = false;
  let lineAt = 0;
  for (const line of code.split('\n')) {
    const toks: Tok[] = [];
    const lead = /^\s*/.exec(line)![0].length;
    let i = 0;
    const take = (len: number, kind: TokKind) => {
      if (len <= 0) return;
      toks.push({text: line.slice(i, i + len), kind, at: lineAt + i});
      i += len;
    };
    while (i < line.length) {
      const rest = line.slice(i);
      let m: RegExpExecArray | null;
      if (inComment) {
        const end = rest.indexOf('*/');
        inComment = end < 0;
        take(end < 0 ? rest.length : end + 2, 'com');
      } else if ((m = /^\s+/.exec(rest))) take(m[0].length, 'ws');
      else if (rest.startsWith('//')) take(rest.length, 'com');
      else if (rest.startsWith('/*')) {
        const end = rest.indexOf('*/', 2);
        inComment = end < 0;
        take(end < 0 ? rest.length : end + 2, 'com');
      } else if (i === lead && (m = /^#\s*\w+/.exec(rest))) {
        take(m[0].length, 'pp');
        const h = /^(\s*)(<[^>]*>|"[^"]*")/.exec(line.slice(i));
        if (h) {
          take(h[1].length, 'ws');
          take(h[2].length, 'hdr');
        }
      } else if ((m = /^"(?:[^"\\]|\\.)*"?/.exec(rest)) || (m = /^'(?:[^'\\]|\\.)*'?/.exec(rest))) take(m[0].length, 'str');
      else if ((m = /^(?:0[xX][0-9a-fA-F']+|\d[\d']*(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)[uUlLfF]*/.exec(rest))) take(m[0].length, 'num');
      else if ((m = /^[A-Za-z_]\w*/.exec(rest))) {
        const w = m[0];
        const next = /^\s*(.)/.exec(rest.slice(w.length))?.[1];
        take(w.length, TYPES.has(w) ? 'type' : KEYWORDS.has(w) ? 'kw' : STD.has(w) ? 'std' : next === '(' ? 'fn' : 'id');
      } else if (OPEN.includes(rest[0]) || CLOSE.includes(rest[0])) take(1, 'br');
      else if ((m = /^(?:<<=?|>>=?|\+\+|--|->|::|&&|\|\||[<>=!+\-*/%&|^]=?|[?:;,.~])/.exec(rest))) take(m[0].length, 'op');
      else take(1, 'op');
    }
    out.push(toks);
    lineAt += line.length + 1;
  }
  return out;
}

/** Every bracket's partner (outside strings and comments): where it is → where its partner is. */
export function bracketPairs(lines: Tok[][]) {
  const pairs = new Map<number, number>();
  const stack: {at: number; ch: string}[] = [];
  for (const toks of lines)
    for (const t of toks) {
      if (t.kind !== 'br') continue;
      if (OPEN.includes(t.text)) stack.push({at: t.at, ch: t.text});
      else {
        const want = OPEN[CLOSE.indexOf(t.text)];
        // An unmatched closer is left alone (the code is being written).
        const k = stack.map((s) => s.ch).lastIndexOf(want);
        if (k < 0) continue;
        const open = stack[k];
        stack.length = k;
        pairs.set(open.at, t.at);
        pairs.set(t.at, open.at);
      }
    }
  return pairs;
}

/**
 * The bracket pair to show around the caret: the one next to it, else the braces of the block it is in; with the
 * block's lines (for its indent guide).
 */
export function activePair(code: string, pairs: Map<number, number>, caret: number) {
  for (const at of [caret - 1, caret]) if (pairs.has(at)) return [at, pairs.get(at)!].sort((a, b) => a - b) as [number, number];
  let best: [number, number] | null = null;
  for (const [a, b] of pairs) if (a < b && code[a] === '{' && a < caret && caret <= b && (!best || a > best[0])) best = [a, b];
  return best;
}

/** How far each line is indented (a tab is 4), blank lines taking their block's (as editors draw the guides). */
export function indents(code: string) {
  const lines = code.split('\n');
  const width = (l: string) => {
    let w = 0;
    for (const c of l) {
      if (c === ' ') w++;
      else if (c === '\t') w += 4 - (w % 4);
      else break;
    }
    return w;
  };
  const real = lines.map((l) => (l.trim() ? width(l) : -1));
  return real.map((w, i) => {
    if (w >= 0) return w;
    let p = i - 1;
    while (p >= 0 && real[p] < 0) p--;
    let n = i + 1;
    while (n < real.length && real[n] < 0) n++;
    const above = p >= 0 ? real[p] + (lines[p].trimEnd().endsWith('{') ? 4 : 0) : 0;
    const below = n < real.length ? real[n] : 0;
    return Math.max(above, below);
  });
}
