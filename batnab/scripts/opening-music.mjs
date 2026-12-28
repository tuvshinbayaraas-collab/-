// Plays the opening's music (src/opening/score.ts) into src/opening/opening.mp3. Run it after changing the score or the
// film's times (src/opening/film.ts); it needs Playwright's Chromium and ffmpeg.
//   node scripts/opening-music.mjs [a folder to leave the unpressed music.wav in]
import {spawnSync} from 'node:child_process';
import {mkdtempSync, statSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const {chromium} = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const RATE = 44100;
const LONG = 21.5;

const server = await createServer({root, server: {port: 5317, strictPort: true}, logLevel: 'error'});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:5317/robots.txt');
  const played = await page.evaluate(
    async ([rate, long]) => {
      const {orchestra, score} = await import('/src/opening/score.ts');
      const c = new OfflineAudioContext(2, Math.round(rate * long), rate);
      score(orchestra(c, c.destination), 0);
      const b = await c.startRendering();
      const bytes = new Uint8Array(new Float32Array([...Array(b.length * 2).keys()].map((i) => b.getChannelData(i % 2)[i >> 1])).buffer);
      let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    },
    [RATE, LONG],
  );
  const dir = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'opening-'));
  const [raw, wav, mp3] = [join(dir, 'music.f32'), join(dir, 'music.wav'), join(root, 'src/opening/opening.mp3')];
  writeFileSync(raw, Buffer.from(played, 'base64'));
  const ffmpeg = (...args) => {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {encoding: 'utf8'});
    if (r.status !== 0) throw new Error(r.stderr);
  };
  // No rumble below what a speaker has; a little more air; as loud as other music is, its peaks held; the end faded out.
  const master = [
    'highpass=f=30',
    'equalizer=f=260:t=q:w=0.9:g=-1.5',
    'treble=g=2:f=7500',
    'acompressor=threshold=-18dB:ratio=2:attack=20:release=220:makeup=1.5',
    'volume=2.5dB',
    'alimiter=limit=0.84:attack=4:release=60:level=false',
    `afade=t=out:st=${LONG - 1.8}:d=1.8`,
  ].join(',');
  ffmpeg('-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', raw, '-af', master, wav);
  ffmpeg('-i', wav, '-c:a', 'libmp3lame', '-b:a', '80k', '-joint_stereo', '1', '-map_metadata', '-1', '-write_xing', '1', '-id3v2_version', '0', mp3);
  console.log(`${mp3}: ${Math.round(statSync(mp3).size / 1024)} KB`);
} finally {
  await browser.close();
  await server.close();
}
