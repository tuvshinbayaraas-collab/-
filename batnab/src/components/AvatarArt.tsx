import {useId} from 'react';
import {ANIMALS} from '../lib/winterArt';

// The winter season's drawn pictures (lib/avatars `art`), 100×100 behind a round edge: an animal of each part of the road
// in its own light. Loaded only where one is shown (Avatar).
// (`box`: where the animal stands, x y and how wide; `paint`: its colours changed; `wears`: drawn over it, on its 32×32.)
type Place = {animal: keyof typeof ANIMALS; box: string; flip?: boolean; back: string; paint?: [string, string][]; wears?: string};
const star = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".9"/>`;
const fir = (x: number, y: number, h: number, leaf: string, snow: string) =>
  `<path d="M${x} ${y - h}l${h * 0.28} ${h}h${-h * 0.56}Z" fill="${leaf}"/><path d="M${x} ${y - h}l${h * 0.12} ${h * 0.42}l${-h * 0.08} ${-h * 0.06}l${-h * 0.05} ${h * 0.12}l${-h * 0.06} ${-h * 0.1}l${-h * 0.08} ${h * 0.08}Z" fill="${snow}"/>`;
const flake = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const PLACES: Record<string, Place> = {
  // A snowy morning at the edge of the taiga.
  hare: {
    animal: 'rabbit', box: '15 20 68 68',
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#2f6fd6"/><stop offset=".72" stop-color="#a9d3ff"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/><circle cx="78" cy="24" r="17" fill="#fff" opacity=".22"/><circle cx="78" cy="24" r="10" fill="#fffbe8"/><path d="M0 70Q22 52 48 64T100 56V100H0Z" fill="#6ea3ea"/>${fir(9, 80, 38, '#1f4fa3', '#f4f9ff')}${fir(27, 78, 24, '#2a5cb4', '#f4f9ff')}${fir(93, 82, 44, '#1f4fa3', '#f4f9ff')}<path d="M0 80Q34 70 100 79V100H0Z" fill="#f4f8ff"/>${flake(14, 18, 1.8)}${flake(36, 10, 1.3)}${flake(52, 22, 1.6)}${flake(90, 44, 1.6)}${flake(8, 42, 1.4)}${flake(62, 9, 1.2)}`,
    wears: '<path d="M12.9 18.9l4 6.6l-3.3 1.9l-3.5-7z" fill="#b91c1c"/><path d="M16.1 24.2l.8 1.3l-3.3 1.9l-.7-1.4z" fill="#fff"/><path d="M6.6 17.4c2.9 1.9 6.3 1.2 8.6-1.7l2 2.5c-2.9 3.7-7.9 4.6-11.4 2.2z" fill="#ef4444"/><path d="M9.6 18.5l-.5 2.8l1.7.1l.4-2.9z M13.4 17.4l1.3 2.6l1.4-1.1l-1.4-2.4z" fill="#fff"/>',
  },
  // The lake's ice by night, violet lights over it.
  snowfox: {
    animal: 'fox', box: '15 12 70 70',
    paint: [['#ff822d', '#d9e5fb'], ['#ff6723', '#f3b6cb'], ['#ffdea7', '#ffffff'], ['#212121', '#232c56']],
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#0a0b2a"/><stop offset=".7" stop-color="#3b2a86"/></linearGradient><linearGradient id="K1" y1="1" x2="0" y2="0"><stop stop-color="#f472b6" stop-opacity=".95"/><stop offset=".5" stop-color="#a78bfa" stop-opacity=".55"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient><linearGradient id="K2" x2="0" y2="1"><stop stop-color="#7dd3fc"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/>${star(10, 16, 1.2)}${star(50, 6, 1)}${star(90, 20, 1.3)}${star(30, 8, 0.8)}<path d="M-4 60Q16 40 44 50T104 36V0Q72 22 44 12T-4 26Z" fill="url(#K1)"/><path d="M0 74L16 56L28 66L44 52L62 68L80 50L100 66V80H0Z" fill="#2b2f7a"/><rect y="76" width="100" height="24" fill="url(#K2)"/><path d="M4 88l18-6l10 8l22-7l14 9l28-8" fill="none" stroke="#e0f2fe" stroke-width="1.2" opacity=".7"/>`,
    wears: '<path d="M5.6 25.2c5.2 6.4 14.8 6.4 20 0l2.2 3.9c-6.6 7.4-17.8 7.4-24.4 0z" fill="#14b8a6"/><path d="M9.4 28.5l-1.9 3.4l2.4 1.4l1.7-3.6z M15 30v4h2.4v-4z M21.6 28.5l1.9 3.4l-2.4 1.4l-1.7-3.6z" fill="#ccfbf1"/><path d="M21.6 28.8l5.6 1.2l-1 7.2l-5.2-1.2z" fill="#0f766e"/>',
  },
  // High over the Altai, a clear morning.
  goldeneagle: {
    animal: 'eagle', box: '9 13 82 82',
    paint: [['#d3d3d3', '#f6d38b'], ['#a56953', '#a8622d'], ['#6d4534', '#6a3a1c'], ['#1c1c1c', '#1c1c1c']],
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#1e4fb8"/><stop offset=".62" stop-color="#7ec8ff"/><stop offset=".85" stop-color="#ffe3b8"/></linearGradient><radialGradient id="K1"><stop stop-color="#fffbe6"/><stop offset=".34" stop-color="#ffe9a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#K0)"/><circle cx="76" cy="24" r="38" fill="url(#K1)"/><circle cx="76" cy="24" r="11" fill="#fffdf2"/><path d="M-2 92L16 68L28 80L46 62L66 86L84 70L102 84V100H-2Z" fill="#4f6cc6"/><path d="M46 62l10 12l-8-2l-6 4l-6-4Z M16 68l7 7l-7 1l-6-1Z M84 70l8 6l-9 1l-5-2Z" fill="#fff"/><path d="M0 95Q24 86 50 92T100 90V100H0Z" fill="#eef4ff"/><path d="M8 30q5-6 11-2q7-3 9 3h-21q-3 0 1-1Z M2 56q3-3 6-1q4-2 6 2h-12Z" fill="#fff" opacity=".85"/>`,
  },
  // Dusk in the taiga.
  reindeer: {
    animal: 'deer', box: '14 10 82 82',
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#17225f"/><stop offset=".55" stop-color="#5f6bc4"/><stop offset=".78" stop-color="#f2a98f"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/>${star(16, 24, 1.3)}${star(34, 12, 1)}${star(84, 18, 1.2)}${star(66, 9, 0.9)}<circle cx="24" cy="38" r="9" fill="#fff3d6"/><path d="M0 74Q26 58 50 68T100 62V100H0Z" fill="#4653a8"/>${fir(10, 82, 34, '#26357c', '#b9c7f4')}${fir(26, 84, 24, '#26357c', '#b9c7f4')}${fir(92, 82, 40, '#26357c', '#b9c7f4')}${fir(76, 84, 26, '#26357c', '#b9c7f4')}<path d="M0 84Q40 74 100 82V100H0Z" fill="#dfe8ff"/>`,
  },
  // The lake under the northern lights.
  icehorse: {
    animal: 'horse', box: '6 11 86 86', flip: true,
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#050a1f"/><stop offset=".6" stop-color="#0f3566"/></linearGradient><linearGradient id="K1" y1="1" x2="0" y2="0"><stop stop-color="#5eead4" stop-opacity=".95"/><stop offset=".5" stop-color="#34d399" stop-opacity=".4"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient><linearGradient id="K2" x2="0" y2="1"><stop stop-color="#8fe3ea"/><stop offset="1" stop-color="#1d5f93"/></linearGradient></defs><rect width="100" height="100" fill="url(#K0)"/>${star(12, 14, 1.1)}${star(48, 8, 0.9)}${star(88, 12, 1.2)}<path d="M-4 52Q18 34 42 44T104 32V2Q74 18 46 10T-4 20Z" fill="url(#K1)"/><path d="M0 76L22 50L38 64L62 42L84 62L100 52V80H0Z" fill="#1d4a86"/><path d="M22 50l9 8l-7 0l-5 2l-6 0Z M62 42l11 9l-7 0l-5 3l-7 -4Z" fill="#d5ebfb"/><rect y="78" width="100" height="22" fill="url(#K2)"/><path d="M6 90l20 -5l16 7l26 -5l24 6" fill="none" stroke="#eafcff" stroke-width="1" opacity=".8"/>`,
  },
  // First light in the Altai.
  snowleopard: {
    animal: 'leopard', box: '8 17 81 81',
    back: `<defs><linearGradient id="K0" x2="0" y2="1"><stop stop-color="#33408f"/><stop offset=".5" stop-color="#a86aa8"/><stop offset=".78" stop-color="#ffb58a"/></linearGradient><radialGradient id="K1"><stop stop-color="#fff1c9"/><stop offset=".3" stop-color="#ffdf9e" stop-opacity=".7"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#K0)"/><circle cx="72" cy="40" r="34" fill="url(#K1)"/><circle cx="72" cy="42" r="9" fill="#fff6da"/><path d="M0 72L20 36L36 54L52 30L74 60L100 46V100H0Z" fill="#8d6db0"/><path d="M20 36l9 10l-8 1l-6 3l-4 -1Z M52 30l11 14l-9 -1l-7 5l-6 -5Z" fill="#ffe6da"/><path d="M0 82Q30 70 60 80T100 76V100H0Z" fill="#f3e4f2"/>`,
  },
};

export default function AvatarArt({id, size}: {id: string; size: number}) {
  const key = useId().replace(/\W/g, '');
  const p = PLACES[id];
  if (!p) return null;
  const [x, y, w] = p.box.split(' ').map(Number);
  // (The ids inside are the page's: each picture's own.)
  const back = p.back.replace(/\bK(\d)\b/g, `av-${key}-$1`);
  const body = (p.paint ?? []).reduce((a, [from, to]) => a.replaceAll(from, to), ANIMALS[p.animal]);
  const k = w / 32;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="block rounded-full"
      aria-hidden
      dangerouslySetInnerHTML={{__html: `${back}<g transform="translate(${p.flip ? x + w : x} ${y}) scale(${p.flip ? -k : k} ${k})">${body}${p.wears ?? ''}</g>`}}
    />
  );
}
