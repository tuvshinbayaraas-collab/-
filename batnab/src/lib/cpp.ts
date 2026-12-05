// C++ run in the cloud, for /code («C++»): the code is sent to Compiler Explorer (godbolt.org: free, no account,
// open to pages on other sites), compiled with GCC (C++17, -O2) and run with the input given; when that can't be
// reached, Wandbox (wandbox.org) does the same. Nothing is kept there. The judge runs a problem's tests one by one
// and stops at the first one that fails, as contests do.

export type RunKind = 'ok' | 'compile' | 'runtime' | 'timeout' | 'network';

export interface RunResult {
  kind: RunKind;
  /** What the program wrote (stdout). */
  out: string;
  /** The compiler's messages, or what the program wrote to stderr / why it stopped. */
  err: string;
  /** How long it ran (ms), when known. */
  ms?: number;
  /** Its exit code (a signal: 128 + its number), when known. */
  code?: number;
}

/** The most kept of a program's output (a loop printing forever would be megabytes). */
const MAX_OUT = 64_000;
const cut = (s: string) => (s.length > MAX_OUT ? `${s.slice(0, MAX_OUT)}\n…` : s);
// The compiler's colours (ESC[01;31m…) out of its messages.
const plain = (s: string) => s.replace(/\x1b\[[0-9;]*[mK]/g, '');
const lines = (v: unknown) => (Array.isArray(v) ? v.map((l: {text?: unknown}) => (typeof l?.text === 'string' ? l.text : '')).join('\n') : '');

/** Why a program stopped, said plainly (the signal's number: SIGFPE 8, SIGSEGV 11, SIGABRT 6). */
export function stopReason(code: number | undefined, err: string) {
  const sig = /signal:? ?SIG([A-Z]+)/.exec(err)?.[1] ?? (code && code > 128 ? {8: 'FPE', 11: 'SEGV', 6: 'ABRT', 9: 'KILL'}[code - 128] : undefined);
  if (sig === 'FPE') return 'Програм алдаатай зогслоо: 0-д хуваасан байж магадгүй.';
  if (sig === 'SEGV') return 'Програм алдаатай зогслоо: массивын хязгаараас гарсан эсвэл хэт гүн рекурс байж магадгүй.';
  if (sig === 'ABRT') return 'Програм алдаатай зогслоо (abort): vector.at() хязгаараас гарсан эсвэл санах ой хүрээгүй байж магадгүй.';
  return code ? `Програм ${code} кодоор дууслаа (main 0 буцаах ёстой).` : 'Програм алдаатай зогслоо.';
}

async function godbolt(source: string, stdin: string, signal?: AbortSignal): Promise<RunResult> {
  const r = await fetch('https://godbolt.org/api/compiler/g132/compile', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Accept: 'application/json'},
    body: JSON.stringify({
      source,
      options: {userArguments: '-O2 -std=c++17', executeParameters: {args: [], stdin}, compilerOptions: {executorRequest: true}, filters: {execute: true}, tools: [], libraries: []},
      lang: 'c++',
      allowStoreCodeDebug: false,
    }),
    signal,
  });
  if (!r.ok) throw new Error(`godbolt ${r.status}`);
  const d = (await r.json()) as Record<string, unknown> & {buildResult?: Record<string, unknown>};
  const build = d.buildResult ?? {};
  if (typeof build.code === 'number' && build.code !== 0) return {kind: 'compile', out: '', err: plain([lines(build.stderr), lines(build.stdout)].filter(Boolean).join('\n'))};
  const out = cut(lines(d.stdout) + (lines(d.stdout) ? '\n' : ''));
  const err = plain(lines(d.stderr)).trim();
  const code = typeof d.code === 'number' ? d.code : undefined;
  const ms = typeof d.execTime === 'number' ? d.execTime : undefined;
  if (d.timedOut === true) return {kind: 'timeout', out, err, ms, code};
  if (d.didExecute === false) throw new Error('godbolt did not run it');
  return {kind: code ? 'runtime' : 'ok', out, err, ms, code};
}

async function wandbox(source: string, stdin: string, signal?: AbortSignal): Promise<RunResult> {
  const r = await fetch('https://wandbox.org/api/compile.json', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({compiler: 'gcc-13.2.0', code: source, stdin, options: 'warning', 'compiler-option-raw': '-O2\n-std=c++17', save: false}),
    signal,
  });
  if (!r.ok) throw new Error(`wandbox ${r.status}`);
  const d = (await r.json()) as Record<string, string | undefined>;
  const status = Number(d.status ?? 0);
  if (d.compiler_error && !d.program_output && !d.program_error && status !== 0) return {kind: 'compile', out: '', err: plain(d.compiler_error)};
  const out = cut(d.program_output ?? '');
  const err = [d.program_error, d.signal ? `signal: SIG${/Floating/i.test(d.signal) ? 'FPE' : /Segment/i.test(d.signal) ? 'SEGV' : /Abort/i.test(d.signal) ? 'ABRT' : 'KILL'}` : ''].filter(Boolean).join('\n');
  if (/Killed|time/i.test(d.signal ?? '')) return {kind: 'timeout', out, err};
  return {kind: status || d.signal ? 'runtime' : 'ok', out, err, code: status || undefined};
}

/** A C++ program compiled and run with `stdin`: Compiler Explorer, else Wandbox. */
export async function runCpp(source: string, stdin: string, signal?: AbortSignal): Promise<RunResult> {
  try {
    return await godbolt(source, stdin, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    try {
      return await wandbox(source, stdin, signal);
    } catch (e2) {
      if (signal?.aborted) throw e2;
      return {kind: 'network', out: '', err: 'Кодыг ажиллуулах сервертэй холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.'};
    }
  }
}

/** An output as judges see it: its words, one space between (the spaces and line ends between don't count). */
export const words = (s: string) => s.split(/\s+/).filter(Boolean).join(' ');
/** Two outputs the same, as judges compare them: word by word, whatever the spaces and line ends between. */
export const sameOutput = (got: string, want: string) => words(got) === words(want);

/**
 * A hidden test's right output kept from students: its words' SHA-256 (with the test's own `salt`, so the same answer
 * isn't the same code in two tests). Their program's output is turned the same way and the two codes compared.
 */
export async function outputHash(salt: string, out: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}\n${words(out)}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface JudgeTest {
  in: string;
  /** The right output (an example's); a hidden test has only its hash. */
  out?: string;
  hash?: string;
  /** The hash's salt (the problem and test ids). */
  salt?: string;
  sample?: boolean;
}
export type Verdict = 'ok' | 'wrong' | 'compile' | 'runtime' | 'timeout' | 'network';
export interface TestResult {
  verdict: Verdict;
  ms?: number;
  got: string;
  err: string;
}

/**
 * A problem's tests run one by one (samples first, as given); stops at the first that fails. `limit` (ms) is the
 * problem's time limit: a run longer than it is too slow. `onTest` hears of each one as it ends.
 */
export async function judge(source: string, tests: JudgeTest[], limit: number, onTest: (i: number, r: TestResult) => void, signal?: AbortSignal) {
  let passed = 0;
  for (let i = 0; i < tests.length; i++) {
    const r = await runCpp(source, tests[i].in, signal);
    const t = tests[i];
    const right = r.kind !== 'ok' ? false : t.out !== undefined ? sameOutput(r.out, t.out) : !!t.hash && (await outputHash(t.salt ?? '', r.out)) === t.hash;
    const verdict: Verdict = r.kind === 'ok' ? (r.ms !== undefined && r.ms > limit ? 'timeout' : right ? 'ok' : 'wrong') : r.kind;
    onTest(i, {verdict, ms: r.ms, got: r.out, err: r.kind === 'runtime' ? stopReason(r.code, r.err) : r.err});
    if (verdict !== 'ok') break;
    passed++;
  }
  return passed;
}

export const VERDICT: Record<Verdict, string> = {
  ok: 'Зөв',
  wrong: 'Буруу хариу',
  compile: 'Хөрвүүлэлтийн алдаа',
  runtime: 'Ажиллах үеийн алдаа',
  timeout: 'Хугацаа хэтэрсэн',
  network: 'Холболтын алдаа',
};

/** What a new program starts as. */
export const TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {

    return 0;
}
`;
