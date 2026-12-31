// The class's free books, added on their days (.github/workflows/batnab-books.yml): books/list.json says which and when
// («on», the day in Ulaanbaatar). Only books free to share: the authors and translators died over 50 years ago (Mongolia's
// term; or a translator gave their work to everyone), and the text is in the public domain in the United States, where the
// database is.
//   se: a Standard Ebooks repository (github.com/standardebooks, CC0), packed as an EPUB without its big cover drawing
//       only: one text of it («rapunzel»: epub/text/rapunzel.xhtml) as a book of its own; from: whose words they are
//   ws: pages of Wikisource, made into an EPUB
//   mn: books/mn/{mn}.md, our own Mongolian translation of a free work («# » starts a chapter, a blank line a paragraph;
//       «:: » what to know before reading it, set apart from the story);
//   pics: books/pics/{pics}.json, an album: pictures free to share, from where they are, and whose each is, with our words
//   comic: books/comic/{comic}.json, a comic free to share: the pages of its `episodes`, in Mongolian («mn-…») with our words in
//       their places on them (books/comic/let.py), «before»: what to know before reading it; front: the episode whose drawing goes on the cover
//   pic: the Standard Ebooks repository whose painting goes on its cover (none: the book's own); low: how far down the painting
//       what the cover shows begins, where that is not its top (the painting 540 wide: 0–390)
//   art: a drawing of ours for the cover (books/art/{art}.svg, 540x420)
//   aka: other names the class may already have it under
//   recover: when a new cover was asked for a book added before that: its picture alone is made and written again, once,
//       the one it had kept at bookCoverWas/{bid}
//   again: when the text of a book added before that was corrected: its file is made and written again, once (its kind too,
//       where the list names one), the book and the file as they were kept at bookWas/{bid}
//   moved: when a book added before that got another kind: its kind and its line about it are written again, once, its file
//       left as it is, what they were kept at bookKindWas/{bid}
// Written as the site itself does (src/lib/books.ts): the file in parts, then the book, so none shows half there. Only new
// books are written: one that is there, or was once added (bookShelf/{bid} = when; the teacher may have taken it off), is
// never touched (but for `recover`, `again` and `moved`); one the class has already under its own name is left out, with a warning. The log is public: names and sizes only.
//   node scripts/books.mjs            adds what is due («live» in the list; else as with --dry)
//   node scripts/books.mjs --dry      makes the books and says what it would add
//   node scripts/books.mjs --dry --all  the same for the whole list
//   node scripts/books.mjs --names    only looks whether every repository and page in the list is there
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync, existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, join} from 'node:path';

const PROJECT = 'rgtbn-bb94f';
const LIST = new URL('../books/list.json', import.meta.url);
const PART = 512 * 1024;
const MOST = 20 * 1024 * 1024;
/** All the books' files together, as the free database holds them (1 GB in all; base64 is a third more). */
const ROOM = 500 * 1024 * 1024;
const WIKI = 'https://wikisource.org/w/api.php';
const dry = process.argv.includes('--dry');
const all = dry && process.argv.includes('--all');
const names = process.argv.includes('--names');
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, {stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...o});
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const today = () => new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);

export function readList() {
  const list = JSON.parse(readFileSync(LIST, 'utf8'));
  const seen = new Set();
  for (const b of list.books) {
    const bad = (why) => {
      throw new Error(`list.json: ${b.id}: ${why}`);
    };
    if (!/^[a-z0-9-]{1,36}$/.test(b.id ?? '')) bad('id');
    if (seen.has(b.id)) bad('twice');
    seen.add(b.id);
    if (!/^20\d\d-\d\d-\d\d$/.test(b.on)) bad('on');
    if (!b.title || b.title.length > 200 || !b.author || b.author.length > 200) bad('title, author');
    // (A name that ends in a number is a series' volume to the site: as a comic's are.)
    if (/\d\s*$/.test(b.title) && !b.comic) bad('title ends in a number');
    if (!b.about || b.about.length > 200) bad('about');
    if (!/^(lit|comic|tale|horror|math|sci|hist|eng|other)$/.test(b.genre ?? 'eng')) bad('genre');
    if ([b.se, b.ws, b.mn, b.pics, b.comic].filter(Boolean).length !== 1) bad('one of se, ws, mn, pics, comic');
    for (const k of ['recover', 'again', 'moved']) if (b[k] && !(Date.parse(b[k]) <= Date.now())) bad(k);
    if (b.moved && !b.genre) bad('moved: genre');
    if (b.low !== undefined && !(b.low >= 0 && b.low <= 390)) bad('low');
    if (b.only && !(b.se && b.from)) bad('only: se, from');
    if (b.art && !existsSync(new URL(`../books/art/${b.art}.svg`, import.meta.url))) bad('art: no such file');
    if (b.mn && !existsSync(new URL(`../books/mn/${b.mn}.md`, import.meta.url))) bad('mn: no such file');
    if (b.pics && !existsSync(new URL(`../books/pics/${b.pics}.json`, import.meta.url))) bad('pics: no such file');
    if (b.comic && ![...(b.episodes ?? []), b.front].every((e) => comicOf(b).episodes[e])) bad('comic: episodes, front');
  }
  return list;
}

async function wiki(params) {
  const r = await fetch(`${WIKI}?${new URLSearchParams({format: 'json', formatversion: '2', ...params})}`, {headers: {'User-Agent': 'school-library-epub/1.0'}});
  if (!r.ok) throw new Error(`Wikisource: ${r.status}`);
  return r.json();
}
/** A Wikisource page's plain text. */
async function pageText(title) {
  const p = (await wiki({action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', titles: title})).query.pages[0];
  return p.missing ? null : (p.extract ?? '');
}

/** A free picture-less EPUB from Wikisource's pages: one chapter each; `verse`: its lines stay lines. */
async function fromWiki(b, dir) {
  const chapters = [];
  for (const c of b.ws) {
    const text = await pageText(c.page);
    if (!text?.trim()) throw new Error(`no text: ${c.page}`);
    const blocks = c.verse ? text.split(/\n\s*\n/) : text.split('\n');
    const body = blocks
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => (/^=+ .* =+$/.test(x) ? `<h2>${esc(x.replace(/^=+ | =+$/g, ''))}</h2>` : `<p>${x.split('\n').map((l) => esc(l.trim())).join('<br/>')}</p>`))
      .join('\n');
    chapters.push({title: c.title ?? c.page, body});
  }
  chapters.push({title: 'Эх сурвалж', body: `<p>Зохиогчийн эрхийн хугацаа дууссан зохиол. Бичвэр: Wikisource (wikisource.org), CC BY-SA 4.0.</p>`});
  return {src: pack(b, chapters, dir), picture: null};
}

/** Our own translation, one chapter for each «# ». */
function fromOurs(b, dir) {
  const text = readFileSync(new URL(`../books/mn/${b.mn}.md`, import.meta.url), 'utf8');
  const chapters = text
    .split(/^# /m)
    .filter((x) => x.trim())
    .map((x) => {
      const [title, ...rest] = x.split('\n');
      const body = rest.join('\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      return {title: title.trim(), body: body.map((p) => (p.startsWith(':: ') ? before(p.slice(3)) : p.startsWith('> ') ? `<blockquote><p>${esc(p.replace(/^> /gm, '')).replace(/\n/g, '<br/>')}</p></blockquote>` : `<p>${esc(p)}</p>`)).join('\n')};
    });
  return {src: pack(b, chapters, dir), picture: b.pic ? join(clone(b.pic), 'images/cover.jpg') : null};
}

/** One text of a Standard Ebooks collection as a book of its own: its words as they are, the notes' numbers taken out. */
function fromOne(b, dir) {
  const at = clone(b.se);
  const page = readFileSync(join(at, `src/epub/text/${b.only}.xhtml`), 'utf8');
  const body = page
    .slice(page.indexOf('>', page.indexOf('<body')) + 1, page.lastIndexOf('</body>'))
    .replace(/<a\b[^>]*epub:type="noteref"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, '$1')
    .replace(/<h[12]\b[^>]*epub:type="[^"]*title[^"]*"[^>]*>[\s\S]*?<\/h[12]>/, '')
    .replace(/<(\/?)(article|section)\b[^>]*>/g, '<$1div>');
  if (/<(img|svg|script)\b/.test(body)) throw new Error(`${b.only}: has pictures`);
  if (body.replace(/<[^>]*>/g, '').trim().length < 1000) throw new Error(`${b.only}: no text`);
  const chapters = [
    {title: b.title, body},
    {title: 'About this book', body: `<p>${esc(b.from)}</p><p>The text is in the public domain: anyone may read and share it. Prepared by Standard Ebooks (standardebooks.org).</p>`},
  ];
  return {src: pack(b, chapters, dir, 'en'), picture: b.pic ? join(clone(b.pic), 'images/cover.jpg') : join(at, 'images/cover.jpg')};
}

/** A file from the web, into `dir`. */
function get(url, dir, name) {
  const to = join(dir, name);
  sh('curl', ['-fsSL', '--retry', '3', '--max-time', '120', '-A', 'school-library-epub/1.0', '-o', to, url]);
  return to;
}
/** A picture as small as a phone shows it well (WebP: a tenth of what it was); `how`: what ImageMagick does to it first. */
function small(from, to, quality, ...how) {
  sh('convert', [from, ...how, '-strip', `${to}.png`]);
  sh('cwebp', ['-quiet', '-m', '6', '-q', String(quality), `${to}.png`, '-o', to]);
  rmSync(`${to}.png`);
  return to;
}
/** Pictures from one edge of the screen to the other (the site leaves these books no margins: «Picture book»), words not. */
/** What to know before reading it: who, where, when. Set apart from the story by a line at its side. */
const BEFORE = 'aside{margin:0 0 1.4em;padding-left:.9em;border-left:3px solid;opacity:.85}aside p{margin:0;font-size:.92em}';
const before = (x) => `<aside><p><b>Уншихын өмнө.</b> ${esc(x)}</p></aside>`;
export const WHOLE = 'h1{font-size:1.3em;margin:1em 6%}h2{font-size:1.15em;margin:0 6% .3em}p{margin:0 6% .6em}img{display:block;width:100%;margin:0}';

const albumOf = (b) => JSON.parse(readFileSync(new URL(`../books/pics/${b.pics}.json`, import.meta.url), 'utf8'));
/** An album: each picture, its name, the words on it and whose it is. */
function fromPics(b, dir) {
  const {lang, chapters, cover, about} = albumOf(b);
  const pictures = [];
  let picture;
  const made = chapters.map((c) => ({
    title: c.title,
    body: c.pics
      .map((p) => {
        const big = get(p.src, dir, 'big');
        if (pictures.length === cover) sh('cp', [big, (picture = join(dir, 'front'))]);
        pictures.push(small(big, join(dir, `p${pictures.length}.webp`), 64, '-resize', '1000x1250>'));
        return `<section><img src="${basename(pictures.at(-1))}" alt="${esc(p.title)}"/><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><p class="by">${lang === 'mn' ? 'Зураг' : 'Image'}: ${esc(p.by)}</p></section>`;
      })
      .join('\n'),
  }));
  made.push({title: lang === 'mn' ? 'Зургийн тухай' : 'About this book', body: about.map((x) => `<p>${esc(x)}</p>`).join('\n')});
  const css = `${WHOLE}section{margin:0 0 2.4em;break-before:column;break-inside:avoid}h1+section{break-before:auto}img{margin:0 0 .8em}.by{font-size:.78em;opacity:.75}`;
  return {src: pack(b, made, dir, lang, {css, pictures}), picture};
}

const comicOf = (b) => JSON.parse(readFileSync(new URL(`../books/comic/${b.comic}.json`, import.meta.url), 'utf8'));
const pageAt = (comic, e, kind, page) => `${comic.site}/${comic.episodes[e].from}/low-res/${kind === 'gfx' ? 'gfx-only/gfx' : 'en'}_Pepper-and-Carrot_by-David-Revoy_${page.includes('.') ? page : `${page}.jpg`}`;
/** The letters of our words (Shantell Sans, OFL: it has Ө and Ү), where the programs that draw look for letters. */
const LETTERS = {at: 'https://registry.npmjs.org/@expo-google-fonts/shantell-sans/-/shantell-sans-0.4.1.tgz', sum: 'Xt8cLcp2SPHiTMvtAQETebIBTqSKLmTzHrssik8LIsm0//49PC4o904ewysbh7oo9DQlfj3KTLPyXKg7hoK7fw=='};
let letters;
function withLetters() {
  if (letters) return letters;
  const dir = mkdtempSync(join(tmpdir(), 'letters-'));
  process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
  const file = get(LETTERS.at, dir, 'letters.tgz');
  if (createHash('sha512').update(readFileSync(file)).digest('base64') !== LETTERS.sum) throw new Error('the letters are not the ones we know');
  sh('tar', ['-xzf', file, '-C', dir, 'package/500Medium', 'package/800ExtraBold']);
  writeFileSync(join(dir, 'fonts.conf'), `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${dir}/package</dir><cachedir>${dir}/cache</cachedir></fontconfig>`);
  letters = {env: {...process.env, FONTCONFIG_FILE: join(dir, 'fonts.conf')}};
  if (!/Shantell/.test(String(sh('fc-match', ['Shantell Sans'], letters)))) throw new Error('no letters to write with');
  return letters;
}
/** One thing said on a page (books/comic/*.json): `t`, its lines parted by «|», `s` big, their middle at `x`, `y` (`m`: how turned and
 * leaning, `f`: its colour, `k`, `q`: its outline's colour and width, `b`: in heavy letters). */
function said({x, y, s, t, m, f, k, q, b}) {
  const lines = t.split('|');
  const put = (how) => lines.map((l, i) => `<text x="0" y="${((i - (lines.length - 1) / 2) * s * 1.12 + s * 0.33).toFixed(1)}" ${how}>${esc(l)}</text>`).join('');
  const under = k ? put(`fill="${k}" stroke="${k}" stroke-width="${(1.3 * (q || 2)).toFixed(1)}" stroke-linejoin="round"`) : '';
  return `<g transform="matrix(${(m ?? [1, 0, 0, 1]).join(' ')} ${x} ${y})" font-family="Shantell Sans" font-weight="${b ? 800 : 500}" font-size="${s}" text-anchor="middle">${under}${put(`fill="${f ?? '#111'}"`)}</g>`;
}
/** A page with the words it had taken out of its drawing and ours put in. */
function reworded(comic, e, page, dir) {
  const words = comic.words[page];
  const art = get(pageAt(comic, e, 'gfx', page), dir, 'art.jpg');
  if (!words) return art;
  const was = readFileSync(get(`${comic.site}/${comic.episodes[e].from}/lang/en/${page}.svg`, dir, 'was.svg'), 'utf8');
  const bare = was
    .replace(/<flowRoot\b[\s\S]*?<\/flowRoot>/g, '')
    .replace(/<flowRoot\b[^>]*\/>/g, '')
    .replace(/<text\b[\s\S]*?<\/text>/g, '')
    .replace(/(<image\b[^>]*?\b(?:xlink:)?href=")[^"]*(")/g, '$1art.jpg$2');
  if (bare === was || !/<\/svg>\s*$/.test(bare)) throw new Error(`${page}: not the drawing we know`);
  writeFileSync(join(dir, 'now.svg'), bare.replace(/<\/svg>\s*$/, `${words.map(said).join('')}</svg>`));
  const png = join(dir, 'now.png');
  sh('rsvg-convert', ['-w', '1200', '-o', png, join(dir, 'now.svg')], withLetters());
  return png;
}
/** Some episodes of a comic, their pages one under another. */
function fromComic(b, dir) {
  const comic = comicOf(b);
  const lang = b.id.startsWith('mn-') ? 'mn' : 'en';
  const pictures = [];
  const chapters = b.episodes.map((e) => {
    const {pages, [lang]: name} = comic.episodes[e];
    const title = lang === 'mn' ? `${e}-р анги: ${name}` : `Episode ${e}: ${name}`;
    const body = pages.map((page, i) => {
      // (A page that moves: as it is at its start.)
      const from = lang === 'mn' ? reworded(comic, e, page, dir) : get(pageAt(comic, e, 'en', page), dir, 'page');
      pictures.push(small(`${from}[0]`, join(dir, `p${pictures.length}.webp`), 58, '-shave', '8x8', '-fuzz', '4%', '-trim', '+repage', '-resize', '960x', '-bordercolor', 'white', '-border', '12x9'));
      const told = lang === 'mn' ? (comic.words[page] ?? []).map((w) => w.t.replace(/\|/g, ' ')).join(' / ') : '';
      return `<img src="${basename(pictures.at(-1))}" alt="${esc(`${title}, ${i + 1} / ${pages.length}${told ? `. ${told}` : ''}`)}"/>`;
    });
    return {title, body: body.join('\n')};
  });
  chapters[0].body = `${comic.before?.[lang] ? before(comic.before[lang]) : ''}<p class="turn">${lang === 'mn' ? 'Утсаа хөндлөн барьвал том харагдана.' : 'Turn your phone sideways to see it bigger.'}</p>\n${chapters[0].body}`;
  chapters.push({title: lang === 'mn' ? 'Орчуулгын тухай' : 'About this book', body: comic.about[lang].map((x) => `<p>${esc(x)}</p>`).join('\n')});
  const css = `${WHOLE}${BEFORE}aside{margin:0 6% 1em}.turn{font-size:.85em;opacity:.8}@media(min-width:560px){.turn{display:none}}`;
  return {src: pack(b, chapters, dir, lang, {css, pictures}), picture: get(pageAt(comic, b.front, 'gfx', `E0${b.front}`), dir, 'front')};
}

/** Chapters as an unpacked EPUB (`pictures`: files of its own, whole: a book of pictures, from edge to edge). */
export function pack(b, chapters, dir, lang = 'mn', {css = 'h1{font-size:1.5em;margin:1em 0}h2{font-size:1.2em}p{margin:0 0 .8em}blockquote{margin:0 0 .8em 1.2em}blockquote p{margin:0}' + BEFORE, pictures = []} = {}) {
  const src = join(dir, 'src');
  mkdirSync(join(src, 'META-INF'), {recursive: true});
  mkdirSync(join(src, 'epub'));
  const page = (title, body) => `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}"><head><title>${esc(title)}</title><link rel="stylesheet" href="book.css"/></head><body>${body}</body></html>`;
  writeFileSync(join(src, 'mimetype'), 'application/epub+zip');
  writeFileSync(join(src, 'META-INF/container.xml'), '<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="epub/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  writeFileSync(join(src, 'epub/book.css'), css);
  for (const p of pictures) cpSync(p, join(src, 'epub', basename(p)));
  chapters.forEach((c, i) => writeFileSync(join(src, `epub/c${i}.xhtml`), page(c.title, `<h1>${esc(c.title)}</h1>\n${c.body}`)));
  writeFileSync(join(src, 'epub/toc.xhtml'), page(b.title, `<nav epub:type="toc"><h1>${lang === 'mn' ? 'Гарчиг' : 'Contents'}</h1><ol>${chapters.map((c, i) => `<li><a href="c${i}.xhtml">${esc(c.title)}</a></li>`).join('')}</ol></nav>`));
  writeFileSync(
    join(src, 'epub/content.opf'),
    `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="${lang}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">batnab-${b.id}</dc:identifier><dc:title>${esc(b.title)}</dc:title><dc:creator>${esc(b.author)}</dc:creator><dc:language>${lang}</dc:language>${pictures.length ? '<dc:subject>Picture book</dc:subject>' : ''}<meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="toc" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="book.css" media-type="text/css"/>${chapters.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${pictures.map((p, i) => `<item id="p${i}" href="${basename(p)}" media-type="image/webp"/>`).join('')}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`,
  );
  return src;
}

/** A Standard Ebooks repository, downloaded once however many books are made from it; none is changed in place. */
const clones = new Map();
process.on('exit', () => clones.forEach((at) => rmSync(at, {recursive: true, force: true})));
function clone(repo) {
  if (!clones.has(repo)) {
    const at = mkdtempSync(join(tmpdir(), 'repo-'));
    sh('git', ['clone', '-q', '--depth', '1', `https://github.com/standardebooks/${repo}`, at]);
    clones.set(repo, at);
  }
  return clones.get(repo);
}

/** Drawings kept as big vector files (Alice's 42 came to 36 MB) made into small pictures on white: a phone opens them at once. */
function lighten(src) {
  const pics = join(src, 'epub/images');
  if (!existsSync(pics)) return;
  const big = readdirSync(pics).filter((f) => f.endsWith('.svg') && statSync(join(pics, f)).size > 100 * 1024);
  if (!big.length) return;
  for (const f of big) {
    const [svg, big, png] = [f, f.replace(/svg$/, 'tmp.png'), f.replace(/svg$/, 'png')].map((x) => join(pics, x));
    sh('rsvg-convert', ['-w', '700', '--keep-aspect-ratio', '-b', 'white', '-o', big, svg]);
    sh('convert', [big, '-colorspace', 'Gray', '-colors', '6', '-auto-level', '-depth', '4', '-strip', '-define', 'png:compression-level=9', png]);
    rmSync(big);
    rmSync(svg);
  }
  const texts = readdirSync(join(src, 'epub/text')).map((f) => join(src, 'epub/text', f));
  for (const at of [join(src, 'epub/content.opf'), ...texts]) {
    let t = readFileSync(at, 'utf8');
    for (const f of big) t = t.replaceAll(`images/${f}"`, `images/${f.replace(/svg$/, 'png')}"`);
    t = t.replace(/(<item\b[^>]*href="images\/[^"]+\.png"[^>]*media-type=")image\/svg\+xml"/g, '$1image/png"');
    writeFileSync(at, t);
  }
}

/** A Standard Ebooks repository's own source, which is an EPUB unpacked: its cover drawing (half its size, not shown when
 * reading) is taken out. */
function fromStandard(b, dir) {
  const at = clone(b.se);
  const src = join(dir, 'src');
  cpSync(join(at, 'src'), src, {recursive: true});
  const opf = join(src, 'epub/content.opf');
  const was = readFileSync(opf, 'utf8');
  const now = was.replace(/[ \t]*<item\b[^>]*\bproperties="cover-image"[^>]*\/>\n?/, '');
  if (now !== was) {
    writeFileSync(opf, now);
    rmSync(join(src, 'epub/images/cover.svg'), {force: true});
  }
  lighten(src);
  return {src, picture: join(b.pic ? clone(b.pic) : at, 'images/cover.jpg')};
}

/** The cover in the list: the book's painting (or a plain ground) with its Mongolian name under it. */
function cover(b, picture, dir) {
  const out = join(dir, 'cover.jpg');
  const [W, H] = [540, 720];
  const font = ['-font', process.env.BOOK_FONT || 'DejaVu-Sans-Bold'];
  const ground = picture ? [picture, '-resize', `${W}x${H}^`, '-gravity', 'north', '-extent', `${W}x${H}+0+${b.low ?? 0}`] : ['-size', `${W}x${H}`, 'gradient:#2b3f8f-#141a33'];
  const label = (text, size, color, h) => ['(', '-background', 'none', '-fill', color, ...font, '-size', `${W - 60}x${h}`, '-gravity', 'center', '-pointsize', String(size), `caption:${text}`, ')'];
  // The biggest letters that keep every word whole and the name clear of the painting.
  // (A last word of one to three letters stays with the one before it, where the two fit on a line in large letters.)
  const title = b.title.replace(/(\S+) (\S{1,3})$/, (both, a, z) => (both.length * 44 * 0.76 > W - 70 ? both : `${a}\u00a0${z}`));
  const words = title.split(' ');
  const lines = (size) => words.reduce(([n, at], w) => (at && (at + 1 + w.length) * size * 0.74 > W - 60 ? [n + 1, w.length] : [n, at + (at ? 1 : 0) + w.length]), [1, 0])[0];
  const longest = Math.max(...words.map((w) => w.length));
  let size = 62;
  while (size > 30 && (longest * size * 0.76 > W - 70 || lines(size) * size * 1.17 > 180)) size--;
  sh('convert', [...ground, '(', '-size', `${W}x300`, 'xc:#10131f', ')', '-gravity', 'south', '-composite', ...label(title, size, 'white', 210), '-gravity', 'south', '-geometry', '+0+80', '-composite', ...label(b.author, 26, '#c9d2ff', 60), '-gravity', 'south', '-geometry', '+0+18', '-composite', '-resize', '180x240', '-strip', '-interlace', 'Plane', '-quality', '74', out]);
  return out;
}

const plain = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/\b(the|a|an|of)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');
/** The class's own book that is this one under its Mongolian or English name (the English one is in the repository's). */
export function twin(b, books) {
  const known = [b.title, ...(b.aka ?? []), b.only ? null : b.se?.split('_')[1]?.replace(/-/g, ' ')].filter(Boolean).map(plain).filter((x) => x.length >= 5 && x !== 'shortfiction');
  return Object.keys(books).find((id) => known.some((k) => plain(books[id].title ?? '').includes(k)));
}

/** A book's file and cover, made in `dir`. */
export async function make(b, dir) {
  let {src, picture} = b.pics ? fromPics(b, dir) : b.comic ? fromComic(b, dir) : b.only ? fromOne(b, dir) : b.se ? fromStandard(b, dir) : b.mn ? fromOurs(b, dir) : await fromWiki(b, dir);
  if (b.art) {
    // Whole above the name: the cover's shape, its lower part left to the words.
    const art = join(dir, 'art.png');
    sh('rsvg-convert', ['-w', '540', '-o', art, new URL(`../books/art/${b.art}.svg`, import.meta.url).pathname]);
    sh('convert', [art, '-gravity', 'north', '-background', '#10131f', '-extent', '540x720', (picture = join(dir, 'art-cover.png'))]);
  } else if (b.pics || b.comic)
    // A wide picture: as much of it as goes above the name.
    sh('convert', [`${picture}[0]`, '-resize', '540x420^', '-gravity', 'center', '-extent', '540x420', '-gravity', 'north', '-background', '#10131f', '-extent', '540x720', (picture = join(dir, 'wide-cover.png'))]);
  const file = join(dir, `${b.id}.epub`);
  sh('zip', ['-q', '-X0', file, 'mimetype'], {cwd: src});
  sh('zip', ['-q', '-rX9', file, '.', '-x', 'mimetype'], {cwd: src});
  const size = statSync(file).size;
  if (size > MOST) throw new Error(`too big: ${size}`);
  return {file, size, cover: cover(b, picture, dir)};
}

/** A book as the page lists it (src/lib/books.ts): without its cover. */
const light = ({title, author, about, genre, format, size, parts, at, cover}) => Object.fromEntries(Object.entries({about, at, author, format, genre, parts, pic: cover ? true : undefined, size, title}).filter(([, v]) => v !== undefined));
/** `bookIndex` made the same as the books now are: only what differs is written, `books` itself never. */
export async function putRight(db, books) {
  const has = (await db.ref('bookIndex').get()).val() ?? {};
  const same = (a, b) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b).sort());
  const ops = {};
  for (const [id, b] of Object.entries(books)) if (!same(has[id], light(b))) ops[id] = light(b);
  for (const id of Object.keys(has)) if (!books[id]) ops[id] = null;
  if (Object.keys(ops).length) await db.ref('bookIndex').update(ops);
  console.log(`index: ${Object.keys(books).length} books, ${Object.keys(ops).length} put right`);
}

/** The parts, then the book; on a failure the parts are taken back out. */
async function add(db, b, made, now) {
  const bytes = readFileSync(made.file);
  const parts = Math.ceil(bytes.length / PART);
  try {
    for (let i = 0; i < parts; i++) await db.ref(`bookParts/${b.id}/${i}`).set(bytes.subarray(i * PART, (i + 1) * PART).toString('base64'));
    const pic = dataUrl(made.cover);
    const row = {title: b.title, author: b.author, about: b.about, genre: b.genre ?? 'eng', format: 'epub', size: bytes.length, parts, at: now, ...(pic.length <= 60000 ? {cover: pic} : {})};
    await db.ref().update({
      [`books/${b.id}`]: row,
      [`bookShelf/${b.id}`]: now,
    });
  } catch (e) {
    await db.ref(`bookParts/${b.id}`).remove().catch(() => {});
    throw e;
  }
}

const dataUrl = (file) => `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;

/** A book's new cover in place of the one it had (`was`), which is kept. */
async function newCover(db, b, made, was, now) {
  const pic = dataUrl(made.cover);
  if (pic.length > 60000) throw new Error('the new cover is too big');
  await db.ref().update({[`books/${b.id}/cover`]: pic, [`bookCoverWas/${b.id}`]: was, [`bookShelf/${b.id}`]: now});
  return pic;
}

/** A corrected book's file in place of the one it had, in one write; the book and its file as they were are kept. */
async function newFile(db, b, made, was, now) {
  const bytes = readFileSync(made.file);
  if (bytes.length === was.size) {
    if (!b.genre || b.genre === was.genre) throw new Error('the same size as before: phones would not see it is another file');
    await db.ref().update({[`books/${b.id}/genre`]: b.genre, [`bookWas/${b.id}`]: {at: now, book: was}, [`bookShelf/${b.id}`]: now});
    return {genre: b.genre};
  }
  const old = (await db.ref(`bookParts/${b.id}`).get()).val();
  if (!old || bytes.length > PART * 8 || was.size > PART * 8) throw new Error(old ? 'too big to write in one go' : 'its file is not there');
  const parts = Array.from({length: Math.ceil(bytes.length / PART)}, (_, i) => bytes.subarray(i * PART, (i + 1) * PART).toString('base64'));
  const change = {size: bytes.length, parts: parts.length, ...(b.genre ? {genre: b.genre} : {})};
  const row = Object.fromEntries(Object.entries(change).map(([k, v]) => [`books/${b.id}/${k}`, v]));
  await db.ref().update({...row, [`bookParts/${b.id}`]: parts, [`bookWas/${b.id}`]: {at: now, book: was, parts: old}, [`bookShelf/${b.id}`]: now});
  return change;
}

/** A book's other kind, and its line about it as the list has it now; what it had is kept. */
async function newKind(db, b, was, now) {
  const change = {genre: b.genre, about: b.about};
  await db.ref().update({[`books/${b.id}/genre`]: b.genre, [`books/${b.id}/about`]: b.about, [`bookKindWas/${b.id}`]: {at: now, genre: was.genre ?? null, about: was.about ?? null}, [`bookShelf/${b.id}`]: now});
  return change;
}

async function main() {
  const list = readList();
  if (names) {
    let gone = 0;
    for (const b of list.books) {
      let there = true;
      const repo = b.se ?? b.pic;
      if (b.pics || b.comic) {
        // (Until the day it is added: its pictures are needed only then.)
        if (b.on >= today())
          try {
            const comic = b.comic && comicOf(b);
            const at = comic ? b.episodes.flatMap((e) => comic.episodes[e].pages.map((p) => pageAt(comic, e, b.id.startsWith('mn-') ? 'gfx' : 'en', p))) : albumOf(b).chapters.flatMap((c) => c.pics.map((p) => p.src));
            sh('curl', ['-fsSI', '--parallel', '--parallel-max', '6', '--fail-early', '--retry', '2', '-A', 'school-library-epub/1.0', ...at.flatMap((u) => ['-o', '/dev/null', u])]);
          } catch {
            there = false;
          }
      } else if (repo)
        try {
          sh('git', ['ls-remote', '-q', `https://github.com/standardebooks/${repo}`, 'HEAD'], {env: {...process.env, GIT_TERMINAL_PROMPT: '0'}});
        } catch {
          there = false;
        }
      else for (const c of b.ws ?? []) there &&= !!(await pageText(c.page))?.trim();
      if (!there) gone++;
      console.log(there ? 'ok  ' : 'GONE', b.on, b.id, b.se ?? b.pics ?? b.comic ?? (b.mn ? `ours, ${b.pic ?? 'no painting'}` : 'wikisource'));
    }
    process.exitCode = gone ? 1 : 0;
    return;
  }
  const due = list.books.filter((b) => all || b.on <= today());
  const live = list.live && !dry;
  let db = null;
  let before = {};
  let todo = due;
  let again = [];
  let fixed = [];
  let moved = [];
  const redone = {};
  if (live) {
    const {applicationDefault, initializeApp} = await import('firebase-admin/app');
    const {getDatabase} = await import('firebase-admin/database');
    const emulated = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
    initializeApp({projectId: PROJECT, databaseURL: emulated ? `http://${emulated}?ns=${PROJECT}-default-rtdb` : `https://${PROJECT}-default-rtdb.firebaseio.com`, ...(emulated ? {} : {credential: applicationDefault()})});
    db = getDatabase();
    before = (await db.ref('books').get()).val() ?? {};
    const shelf = (await db.ref('bookShelf').get()).val() ?? {};
    const theirs = Object.fromEntries(Object.entries(before).filter(([id]) => !shelf[id]));
    const twins = list.books.filter((b) => twin(b, theirs));
    if (twins.length) console.log(`::warning::the class has these already, another should take their place: ${twins.map((b) => `${b.on} ${b.id}${before[b.id] ? ' (added)' : ''}`).join(', ')}`);
    todo = due.filter((b) => !before[b.id] && !shelf[b.id] && !twins.includes(b));
    again = due.filter((b) => b.recover && before[b.id]?.cover && shelf[b.id] < Date.parse(b.recover));
    fixed = due.filter((b) => b.again && before[b.id] && shelf[b.id] < Date.parse(b.again));
    moved = due.filter((b) => b.moved && before[b.id] && shelf[b.id] < Date.parse(b.moved));
  }
  console.log(`${today()}: ${due.length} due, ${todo.length} to add${again.length ? `, ${again.length} to get a new cover` : ''}${fixed.length ? `, ${fixed.length} corrected` : ''}${moved.length ? `, ${moved.length} of another kind` : ''}${live ? '' : ' (dry: nothing is written)'}`);
  let used = Object.values(before).reduce((n, b) => n + (b.size ?? 0), 0);
  let failed = 0;
  // (The list shows the newest first: the first of the day is written last.)
  for (const b of [...todo].reverse()) {
    const dir = mkdtempSync(join(tmpdir(), 'book-'));
    try {
      const made = await make(b, dir);
      if (used + made.size > ROOM) throw new Error('no room left for books in the database');
      if (live) await add(db, b, made, Date.now());
      used += made.size;
      console.log(`${live ? 'added' : 'made '} ${b.id}: ${b.title}: ${Math.round(made.size / 1024)} KB, cover ${Math.round(statSync(made.cover).size / 1024)} KB`);
      if (process.env.BOOKS_OUT) for (const f of [made.file, made.cover]) sh('cp', [f, join(process.env.BOOKS_OUT, `${b.id}${f.endsWith('.jpg') ? '.jpg' : '.epub'}`)]);
    } catch (e) {
      failed++;
      console.log(`::error::${b.id}: ${String(e.stderr || e.message).slice(0, 300)}`);
    } finally {
      rmSync(dir, {recursive: true, force: true});
    }
  }
  for (const b of fixed) {
    const dir = mkdtempSync(join(tmpdir(), 'book-'));
    try {
      redone[b.id] = await newFile(db, b, await make(b, dir), before[b.id], Date.now());
      console.log(`corrected ${b.id}: ${b.title}`);
    } catch (e) {
      failed++;
      console.log(`::error::${b.id}: ${String(e.stderr || e.message).slice(0, 300)}`);
    } finally {
      rmSync(dir, {recursive: true, force: true});
    }
  }
  for (const b of again) {
    const dir = mkdtempSync(join(tmpdir(), 'book-'));
    try {
      redone[b.id] = {...redone[b.id], cover: await newCover(db, b, await make(b, dir), before[b.id].cover, Date.now())};
      console.log(`cover ${b.id}: ${b.title}: made again`);
    } catch (e) {
      failed++;
      console.log(`::error::${b.id}: ${String(e.stderr || e.message).slice(0, 300)}`);
    } finally {
      rmSync(dir, {recursive: true, force: true});
    }
  }
  for (const b of moved)
    try {
      redone[b.id] = {...redone[b.id], ...(await newKind(db, b, before[b.id], Date.now()))};
      console.log(`kind ${b.id}: ${b.title}: ${b.genre}`);
    } catch (e) {
      failed++;
      console.log(`::error::${b.id}: ${String(e.message).slice(0, 300)}`);
    }
  if (live) {
    const after = (await db.ref('books').get()).val() ?? {};
    const sorted = (x) => JSON.stringify(Object.entries(x ?? {}).sort());
    const lost = Object.keys(before).filter((id) => sorted(after[id]) !== sorted({...before[id], ...redone[id]}));
    console.log(`books: ${Object.keys(before).length} before, ${Object.keys(after).length} now; changed among the old ones: ${lost.length}${again.length + fixed.length + moved.length ? `, asked for: ${Object.keys(redone).length}` : ''}`);
    const total = Object.values(after).reduce((n, b) => n + (b.size ?? 0), 0);
    console.log(`files: ${Math.round(total / 1048576)} MB of ${ROOM / 1048576} MB`);
    await putRight(db, after);
  }
  const left = list.books.filter((b) => b.on > today()).length;
  console.log(`${left} books still to come, the last on ${list.books.at(-1).on}`);
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main().finally(() => setTimeout(() => process.exit(), 500));
