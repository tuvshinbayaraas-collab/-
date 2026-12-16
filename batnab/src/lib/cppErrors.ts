// The compiler's (GCC's) error messages said shortly in Mongolian: what is wrong and what to do, on which line. The
// message itself is kept (shown on asking) for what isn't recognised.

export interface CodeError {
  line: number;
  /** What to do, in a sentence (`code` between backticks). */
  text: string;
  /** The compiler's own words. */
  raw: string;
}

/** Names that mean `#include <…>` or `using namespace std;` is missing when the compiler doesn't know them. */
const STD_NAMES = new Set('cout cin endl string vector sort max min swap abs sqrt pow getline map set pair reverse'.split(' '));

/** One error message said plainly. */
export function explain(msg: string): string {
  let m: RegExpExecArray | null;
  if ((m = /no match for 'operator(<|>|<<|>>)' \(operand types are '(?:std::)?(\w+)/.exec(msg))) {
    const [, op, left] = m;
    const out = /ostream/.test(left);
    const inp = /istream/.test(left);
    if (out && op !== '<<') return `\`cout\`-ийн ард \`<<\` бичнэ (\`${op}\` биш).`;
    if (inp && op !== '>>') return `\`cin\`-ий ард \`>>\` бичнэ (\`${op}\` биш).`;
    if (out || inp) return 'Энэ утгыг ингэж хэвлэх, унших боломжгүй (жишээ нь vector-ийг шууд `cout`-д өгч болохгүй, давталтаар хэвлэнэ).';
  }
  if ((m = /no match for 'operator(\S+)'/.exec(msg))) return `\`${m[1]}\` үйлдэл эдгээр утга дээр хийгдэхгүй: төрөл нь таарахгүй байна.`;
  if ((m = /'(\w+)' was not declared in this scope(?:; did you mean '([^']+)'\?)?/.exec(msg))) {
    const [, name, mean] = m;
    if (STD_NAMES.has(name)) return `\`${name}\` танигдахгүй: дээр нь \`#include <bits/stdc++.h>\`, \`using namespace std;\` бичсэн эсэхээ шалга.`;
    return `\`${name}\` гэсэн нэр зарлагдаагүй: хувьсагчаа зарлахаа мартсан эсвэл нэрээ буруу бичсэн.${mean ? ` \`${mean}\` гэж бичих гэсэн үү?` : ''}`;
  }
  if (/expected (?:',' or )?';' (?:before|at end)/.test(msg)) return 'Мөрийн төгсгөлд `;` дутуу байна (энэ эсвэл өмнөх мөрийн төгсгөлд).';
  if (/expected '}' at end of input/.test(msg)) return 'Хаах `}` дутуу: нээсэн `{` бүрд `}` байх ёстой.';
  if (/expected '\)'/.test(msg)) return 'Хаах `)` дутуу байна.';
  if (/expected '\]'/.test(msg)) return 'Хаах `]` дутуу байна.';
  if (/expected '\(' before/.test(msg)) return '`(` дутуу: `if (…)`, `for (…)`, `while (…)`-д хаалт хэрэгтэй.';
  if ((m = /expected primary-expression before '([^']+)'/.exec(msg))) return `\`${m[1]}\`-ийн өмнө утга дутуу байна (жишээ нь \`x = ;\` эсвэл илүү тэмдэг).`;
  if (/expected declaration before '}'/.test(msg)) return 'Илүү `}` байна.';
  if (/expected unqualified-id before/.test(msg)) return 'Энд ийм зүйл бичиж болохгүй: илүү `}` эсвэл `;` байж магадгүй.';
  if (/expected initializer before/.test(msg)) return 'Өмнөх мөрөнд `;` дутуу эсвэл зарлалт буруу байна.';
  if (/stray '.*' in program|extended character .* is not valid in an identifier/.test(msg)) return 'Кодонд илүү тэмдэгт орсон (монгол үсэг, “ ” эсвэл ‘ ’ хашилт). Энгийн `"`, `\'` хашилт, латин үсэг ашигла.';
  if (/missing terminating ["'] character/.test(msg)) return 'Хашилт хаагдаагүй: `"…"` гэж хоёр талд нь тавина.';
  if (/'else' without a previous 'if'/.test(msg)) return '`else`-ийн өмнө `if` алга: `if (…)`-ийн ард `;` тавьсан эсвэл `{ }` буруу байж магадгүй.';
  if ((m = /(?:redeclaration of|conflicting declaration) '(?:[^']*?\s)?(\w+)'/.exec(msg))) return `\`${m[1]}\` хоёр удаа зарлагдсан: нэг нэрийг нэг л удаа зарлана.`;
  if ((m = /invalid operands of types '([^']+)' and '([^']+)' to binary 'operator(\S+)'/.exec(msg)))
    return `\`${m[1]}\`, \`${m[2]}\` утга дээр \`${m[3]}\` хийгдэхгүй${m[3] === '%' ? ' (`%` зөвхөн бүхэл тоонд)' : ''}.`;
  if ((m = /(?:invalid conversion|cannot convert) from '([^']+)' to '([^']+)'/.exec(msg)) || (m = /cannot convert '([^']+)' to '([^']+)'/.exec(msg)))
    return `Төрөл таарахгүй: \`${m[1]}\`-ийг \`${m[2]}\` болгож болохгүй.`;
  if (/lvalue required as left operand of assignment/.test(msg)) return '`=`-ийн зүүн талд хувьсагч байх ёстой. Харьцуулах бол `==` бичнэ.';
  if (/too few arguments to function/.test(msg)) return 'Функцэд өгөх утга дутуу байна.';
  if (/too many arguments to function/.test(msg)) return 'Функцэд илүү утга өгсөн байна.';
  if (/'::main' must return 'int'/.test(msg)) return '`main`-ийг `int main()` гэж бичнэ.';
  if (/break statement not within loop or switch/.test(msg)) return '`break` зөвхөн давталт эсвэл `switch` дотор байна.';
  if (/continue statement not within a loop/.test(msg)) return '`continue` зөвхөн давталт дотор байна.';
  if ((m = /([\w./+-]+): No such file or directory/.exec(msg))) return `\`${m[1]}\` гэсэн сан олдсонгүй: \`#include\`-ийн нэрийг шалга.`;
  if ((m = /'(\w+)' does not name a type/.exec(msg))) return `\`${m[1]}\` гэсэн төрөл алга: нэрээ шалга эсвэл \`#include\` дутуу.`;
  if ((m = /'(\w+)' is not a member of 'std'/.exec(msg))) return `\`std::${m[1]}\` гэж байхгүй: нэрээ шалга.`;
  if ((m = /request for member '(\w+)' in '([^']+)', which is of non-class type/.exec(msg))) return `\`${m[2]}\`-д \`.${m[1]}\` байхгүй (жишээ нь тоонд \`.size()\` гэж байхгүй).`;
  if (/invalid types '[^']+\[[^']+\]' for array subscript/.test(msg)) return '`[ ]` зөвхөн массив, vector, string-д хэрэглэнэ.';
  if (/return-statement with a value, in function returning 'void'/.test(msg)) return '`void` функц утга буцаахгүй.';
  if (/return-statement with no value, in function returning/.test(msg)) return '`return`-ийн ард утга бичнэ.';
  // Not known: the compiler's words, the long type names shortened.
  return msg
    .replace(/std::__cxx11::basic_string<char>/g, 'string')
    .replace(/std::basic_(o|i)stream<char>/g, 'std::$1stream')
    .replace(/\s*\{aka '[^']*'\}/g, '')
    .slice(0, 160);
}

/**
 * The errors in a compiler's output, each with its line and what to do (notes, warnings and the code it quotes left
 * out); a line's first error only.
 */
export function compileErrors(err: string): CodeError[] {
  const out: CodeError[] = [];
  for (const l of err.split('\n')) {
    const m = /^(?:<source>|[^:\s]*\.cpp|prog\.cc):(\d+):\d+: (?:fatal )?error: (.*)$/.exec(l.trim());
    if (!m) continue;
    // One per line: the first says what's wrong there, the rest follow from it.
    const e = {line: Number(m[1]), text: explain(m[2]), raw: m[2]};
    if (!out.some((x) => x.line === e.line)) out.push(e);
  }
  return out;
}
