// A comic's pages, got ready for let.py, and looked at with our words on them. In a folder outside the repo:
//   node page.mjs get E07P01 …     each page's svg and picture, the finished English page, and the page without its words
//                                  (its episode has to be in pepper-carrot.json already)
//   node page.mjs see mn-pepper-3  that book of list.json made as the job makes it, all its pages on see.jpg
// Needs rsvg-convert, ImageMagick, webp, zip.
import {execFileSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {make, readList} from '../../scripts/books.mjs';

const {site, episodes} = JSON.parse(readFileSync(new URL('./pepper-carrot.json', import.meta.url), 'utf8'));
const [what, ...which] = process.argv.slice(2);
const sh = (cmd, ...args) => execFileSync(cmd, args, {stdio: ['ignore', 'pipe', 'inherit']});
const get = (url, to) => sh('curl', '-fsSL', '--retry', '3', '-A', 'school-library-epub/1.0', '-o', to, url);
if (what === 'get') {
  for (const d of ['pc', 'en', 'base', 'fonts/shantell-sans']) mkdirSync(d, {recursive: true});
  if (!existsSync('fonts/shantell-sans/package')) {
    const [{filename}] = JSON.parse(sh('npm', 'pack', '--json', '@expo-google-fonts/shantell-sans@0.4.1'));
    sh('tar', '-xzf', filename, '-C', 'fonts/shantell-sans');
  }
  for (const p of which) {
    const at = `${site}/${episodes[Number(p.slice(1, 3))].from}`;
    get(`${at}/lang/en/${p}.svg`, `pc/${p}.svg`);
    get(`${at}/low-res/gfx-only/gfx_Pepper-and-Carrot_by-David-Revoy_${p}.jpg`, `pc/${p}.jpg`);
    get(`${at}/low-res/en_Pepper-and-Carrot_by-David-Revoy_${p}.jpg`, `en/${p}.jpg`);
    const bare = readFileSync(`pc/${p}.svg`, 'utf8')
      .replace(/<flowRoot\b[\s\S]*?<\/flowRoot>|<flowRoot\b[^>]*\/>|<text\b[\s\S]*?<\/text>/g, '')
      .replace(/(<image\b[^>]*?\b(?:xlink:)?href=")[^"]*(")/g, `$1${p}.jpg$2`);
    writeFileSync(`base/${p}.svg`, bare);
    copyFileSync(`pc/${p}.jpg`, `base/${p}.jpg`);
    sh('rsvg-convert', '-w', '1200', '-o', `base/${p}.png`, `base/${p}.svg`);
    console.log(p);
  }
} else if (what === 'see') {
  const book = readList().books.find((b) => b.id === which[0]);
  const dir = mkdtempSync(join(tmpdir(), 'see-'));
  const {file, size} = await make(book, dir);
  sh('unzip', '-oq', file, '-d', join(dir, 'x'));
  const pages = String(sh('find', join(dir, 'x'), '-name', '*.webp')).trim().split('\n').sort((a, b) => a.localeCompare(b, 'en', {numeric: true}));
  sh('montage', ...pages, '-resize', '640x', '-geometry', '+6+6', '-tile', '4x', '-background', '#333', 'see.jpg');
  console.log(`${pages.length} pictures, ${Math.round(size / 1024)} KB`);
}
