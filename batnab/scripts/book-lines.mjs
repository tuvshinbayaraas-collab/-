// What «Ном сонгох» (/books?tab=pick, src/components/PickBook.tsx) shows of the books in books/list.json: each one's topics
// (from the list), its first lines and how many minutes it takes to read, into src/data/picks.json, which the page
// downloads when it is opened. Run it after the list, or a text in books/mn, changes.
//   node scripts/book-lines.mjs        the books that aren't there yet, and every Mongolian one (their texts are here)
//   node scripts/book-lines.mjs --all  the English ones anew too (their texts come from github.com/standardebooks)
// In the list: `topics`; `first`, where a book's own first lines say too little, the words from which on to show it; `many`, a
// book of stories: how many there are is said, and how long one takes; `lines`, what is shown of a comic (its words are on its pictures).
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const OUT = new URL('../src/data/picks.json', import.meta.url);
/** How long the lines are, about the same for each book: the buttons under them then stay in their place. */
const [LEAST, MOST] = [280, 400];
/** Words a minute: in one's own language, and in English, learnt at school. */
const SPEED = {mn: 140, en: 120};
const list = JSON.parse(readFileSync(new URL('../books/list.json', import.meta.url), 'utf8')).books;
const was = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const anew = process.argv.includes('--all');
const kept = process.env.BOOK_REPOS;
const temp = kept ?? mkdtempSync(join(tmpdir(), 'lines-'));
mkdirSync(temp, {recursive: true});
if (!kept) process.on('exit', () => rmSync(temp, {recursive: true, force: true}));

/** A Standard Ebooks repository's texts, without its pictures. */
function texts(repo) {
  const at = join(temp, repo);
  if (!existsSync(at)) {
    execFileSync('git', ['clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', `https://github.com/standardebooks/${repo}`, at], {stdio: 'ignore'});
    execFileSync('git', ['-C', at, 'sparse-checkout', 'set', 'src/epub/text'], {stdio: 'ignore'});
  }
  return join(at, 'src/epub');
}
const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};
const plain = (x) =>
  x
    .replace(/<a\b[^>]*epub:type="noteref"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
    .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
    .replace(/[\u2060\ufeff\u200b]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
// How many chapters, or stories, the book read last has.
let stories = 0;
/** A book's paragraphs, those of the story itself: no title page, foreword, motto or notes. */
function paragraphs(b) {
  stories = 0;
  if (b.pics) return JSON.parse(readFileSync(new URL(`../books/pics/${b.pics}.json`, import.meta.url), 'utf8')).chapters.flatMap((c) => c.pics.map((p) => p.text));
  if (b.mn) {
    const text = readFileSync(new URL(`../books/mn/${b.mn}.md`, import.meta.url), 'utf8');
    return text
      .split(/^# /m)
      .filter((x) => x.trim() && !/^(Орчуулгын тухай|Төгсгөлийн тайлбар)/.test(x))
      .flatMap((x) => x.split('\n').slice(1).join('\n').split(/\n\s*\n/))
      .map((p) => p.replace(/^> ?/gm, '').replace(/\s+/g, ' ').trim())
      .filter((p) => p && !p.startsWith(':: '));
  }
  const at = texts(b.se);
  const opf = readFileSync(join(at, 'content.opf'), 'utf8');
  const hrefs = new Map([...opf.matchAll(/<item\b[^>]*>/g)].map(([x]) => [/\bid="([^"]+)"/.exec(x)?.[1], /\bhref="([^"]+)"/.exec(x)?.[1]]));
  const spine = b.only ? [`text/${b.only}.xhtml`] : [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)].map(([, id]) => hrefs.get(id));
  return spine.flatMap((f) => {
    const x = readFileSync(join(at, f), 'utf8');
    const body = x.slice(x.indexOf('<body'), x.lastIndexOf('</body>'));
    if (!b.only && !/<body\b[^>]*epub:type="[^"]*bodymatter/.test(body)) return [];
    const own = body.replace(/<(header|hgroup)\b[\s\S]*?<\/\1>/g, '').replace(/<(blockquote|section)\b[^>]*epub:type="[^"]*epigraph[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '');
    // (A play: who says what.)
    const said = [...own.matchAll(/<td\b[^>]*epub:type="[^"]*persona[^"]*"[^>]*>([\s\S]*?)<\/td>\s*<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(([, who, what]) => `${plain(who)}: ${plain(what.replace(/<i\b[^>]*stage-direction[^>]*>[\s\S]*?<\/i>/g, ''))}`);
    const ps = said.length ? said : [...own.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(([, p]) => plain(p)).filter(Boolean);
    if (ps.length) stories++;
    return ps;
  });
}
/** The first lines: whole paragraphs while they fit, the last cut at the end of a sentence (or of a word). */
function firstOf(ps, from) {
  let i = 0;
  let head = ps[0];
  if (from) {
    i = ps.findIndex((p) => p.includes(from));
    if (i < 0) throw new Error(`no such words: ${from}`);
    head = ps[i].slice(ps[i].indexOf(from));
  }
  const out = [];
  let n = 0;
  for (let p = head; p && n < LEAST; p = ps[++i]) {
    const room = MOST - n;
    if (p.length <= room) {
      out.push(p);
      n += p.length;
      continue;
    }
    // (Not in the middle of «Ирлээ! гэж тэр хэлэв», nor after «Mr.».)
    const ends = [...p.slice(0, room + 1).matchAll(/[.!?…][”’»"]?(?=\s+[\p{Lu}«“"—\d])/gu)].map((m) => m.index + m[0].length).filter((e) => !/\b(Mr|Mrs|Dr|St|M|No|Esq)\.$/.test(p.slice(0, e)));
    const end = ends.at(-1) ?? 0;
    if (n + end < LEAST - 60) out.push(`${p.slice(0, p.lastIndexOf(' ', room - 10)).replace(/[\s,;:—–-]+$/, '')}…`);
    else if (end) out.push(p.slice(0, end));
    break;
  }
  return out;
}
const out = {};
for (const b of list) {
  if (!b.topics?.length) throw new Error(`${b.id}: no topics in the list`);
  if (!b.mn && was[b.id] && !anew) {
    out[b.id] = {...was[b.id], t: b.topics};
    continue;
  }
  if (b.comic) {
    const {episodes} = JSON.parse(readFileSync(new URL(`../books/comic/${b.comic}.json`, import.meta.url), 'utf8'));
    // (About a page a minute.)
    out[b.id] = {t: b.topics, m: b.episodes.reduce((n, e) => n + episodes[e].pages.length, 0), f: b.lines};
    continue;
  }
  const ps = paragraphs(b);
  const words = ps.reduce((n, p) => n + p.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length, 0);
  const many = b.many ? stories : 0;
  out[b.id] = {t: b.topics, m: Math.max(1, Math.round(words / (many || 1) / SPEED[b.id.startsWith('mn-') ? 'mn' : 'en'])), ...(many ? {n: many} : {}), f: firstOf(ps, b.first)};
  console.log(`${b.id}: ${many ? `${many} x ` : ''}${out[b.id].m} min, ${out[b.id].f.join(' ').length}`);
}
writeFileSync(OUT, `{\n${Object.entries(out).map(([id, x]) => `${JSON.stringify(id)}: ${JSON.stringify(x)}`).join(',\n')}\n}\n`);
console.log(`${Object.keys(out).length} books, ${Math.round(readFileSync(OUT).length / 1024)} KB${kept ? `, ${readdirSync(temp).length} repositories kept` : ''}`);
