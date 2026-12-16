// Name search that finds a Cyrillic name from Latin typing, the way students write names in Latin letters ("bat",
// "munkh", "tsetseg", "nyamdavaa" find Бат, Мөнх, Цэцэг, Нямдаваа), and Cyrillic from Cyrillic as before. Both the
// name and the query are brought to one rough Latin form; loose on purpose (о/ө/у/ү are one letter, long vowels are
// short), since a few extra names in a short list cost less than a name that isn't found.

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: 'i', ы: 'i', ь: 'i', э: 'e', ю: 'yu', я: 'ya', ö: 'o', ü: 'u',
};

/** The rough Latin form of a name or a query (letters and digits only). */
export function nameKey(s: string): string {
  let t = '';
  for (const c of s.toLocaleLowerCase('mn')) t += CYR[c] ?? c;
  return t
    .replace(/[^a-z0-9]/g, '')
    .replace(/kh|x/g, 'h')
    .replace(/zh/g, 'j')
    .replace(/ch/g, 'C')
    .replace(/sh/g, 'S')
    .replace(/ts/g, 'c')
    .replace(/w/g, 'v')
    .replace(/q/g, 'o')
    .replace(/y/g, 'i')
    .replace(/u/g, 'o')
    .replace(/(.)\1+/g, '$1')
    .replace(/i(?=[aeo])/g, '');
}

const plain = (s: string) => s.toLocaleLowerCase('mn').replace(/ё/g, 'е');

/** Whether any of `texts` holds the query, as typed or in the rough form (an empty query holds everywhere). */
export function nameHas(query: string, ...texts: (string | undefined | null)[]): boolean {
  const q = plain(query.trim());
  if (!q) return true;
  const k = nameKey(q);
  return texts.some((x) => !!x && (plain(x).includes(q) || (!!k && nameKey(x).includes(k))));
}
