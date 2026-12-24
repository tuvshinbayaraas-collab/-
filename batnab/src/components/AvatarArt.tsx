import {ANIMALS} from '../lib/winterArt';

// The winter season's drawn pictures (lib/avatars `art`), 100×100 behind a round edge: an animal of each part of the road
// in its own light. Loaded only where one is shown (Avatar).
type Place = {animal: keyof typeof ANIMALS; box: string; flip?: boolean; back: string};
const star = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".9"/>`;
const fir = (x: number, y: number, h: number, leaf: string, snow: string) =>
  `<path d="M${x} ${y - h}l${h * 0.28} ${h}h${-h * 0.56}Z" fill="${leaf}"/><path d="M${x} ${y - h}l${h * 0.12} ${h * 0.42}l${-h * 0.08} ${-h * 0.06}l${-h * 0.05} ${h * 0.12}l${-h * 0.06} ${-h * 0.1}l${-h * 0.08} ${h * 0.08}Z" fill="${snow}"/>`;
const PLACES: Record<string, Place> = {
  // Dusk in the taiga.
  reindeer: {
    animal: 'deer', box: '20 13 74 74',
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#17225f"/><stop offset=".55" stop-color="#5f6bc4"/><stop offset=".78" stop-color="#f2a98f"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/>${star(16, 24, 1.3)}${star(34, 12, 1)}${star(84, 18, 1.2)}${star(66, 9, 0.9)}<circle cx="24" cy="38" r="9" fill="#fff3d6"/><path d="M0 74Q26 58 50 68T100 62V100H0Z" fill="#4653a8"/>${fir(10, 82, 34, '#26357c', '#b9c7f4')}${fir(26, 84, 24, '#26357c', '#b9c7f4')}${fir(92, 82, 40, '#26357c', '#b9c7f4')}${fir(76, 84, 26, '#26357c', '#b9c7f4')}<path d="M0 84Q40 74 100 82V100H0Z" fill="#dfe8ff"/>`,
  },
  // The lake under the northern lights.
  icehorse: {
    animal: 'horse', box: '10 18 78 78', flip: true,
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#050a1f"/><stop offset=".6" stop-color="#0f3566"/></linearGradient><linearGradient id="K1" y1="1" x2="0" y2="0"><stop stop-color="#5eead4" stop-opacity=".95"/><stop offset=".5" stop-color="#34d399" stop-opacity=".4"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient><linearGradient id="K2" x2="0" y2="1"><stop stop-color="#8fe3ea"/><stop offset="1" stop-color="#1d5f93"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/>${star(12, 14, 1.1)}${star(48, 8, 0.9)}${star(88, 12, 1.2)}<path d="M-4 52Q18 34 42 44T104 32V2Q74 18 46 10T-4 20Z" fill="url(#K1)"/><path d="M0 76L22 50L38 64L62 42L84 62L100 52V80H0Z" fill="#1d4a86"/><path d="M22 50l9 8l-7 0l-5 2l-6 0Z M62 42l11 9l-7 0l-5 3l-7 -4Z" fill="#d5ebfb"/><rect y="78" width="100" height="22" fill="url(#K2)"/><path d="M6 90l20 -5l16 7l26 -5l24 6" fill="none" stroke="#eafcff" stroke-width="1" opacity=".8"/>`,
  },
  // First light in the Altai.
  snowleopard: {
    animal: 'leopard', box: '6 24 72 72',
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#33408f"/><stop offset=".5" stop-color="#a86aa8"/><stop offset=".78" stop-color="#ffb58a"/></linearGradient><radialGradient id="K1"><stop stop-color="#fff1c9"/><stop offset=".3" stop-color="#ffdf9e" stop-opacity=".7"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#K0)"/><circle cx="72" cy="40" r="34" fill="url(#K1)"/><circle cx="72" cy="42" r="9" fill="#fff6da"/><path d="M0 72L20 36L36 54L52 30L74 60L100 46V100H0Z" fill="#8d6db0"/><path d="M20 36l9 10l-8 1l-6 3l-4 -1Z M52 30l11 14l-9 -1l-7 5l-6 -5Z" fill="#ffe6da"/><path d="M0 82Q30 70 60 80T100 76V100H0Z" fill="#f3e4f2"/>`,
  },
};

export default function AvatarArt({id, size}: {id: string; size: number}) {
  const p = PLACES[id];
  if (!p) return null;
  const [x, y, w] = p.box.split(' ').map(Number);
  // (The ids inside are the page's: each picture's own, by its name. The same picture twice has the same colours.)
  const back = p.back.replace(/\bK(\d)\b/g, `av-${id}-$1`);
  const k = w / 32;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="block rounded-full"
      aria-hidden
      dangerouslySetInnerHTML={{__html: `${back}<g transform="translate(${p.flip ? x + w : x} ${y}) scale(${p.flip ? -k : k} ${k})">${ANIMALS[p.animal]}</g>`}}
    />
  );
}
