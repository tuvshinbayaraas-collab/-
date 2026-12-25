// «Ангийн мөсөн хотхон» (components/IceTown): the ice town a class puts up over the season, drawn building by building:
// what is not there yet as a dashed plan, the one being built as far as it has come, the ones done lit from inside. SVG
// text, 380 × 254. Every day a student practises is one more piece of ice (lib/classGoal has the class's days).
import {carved, LAMPS} from './iceFeast';

export const TOWN_W = 380;
export const TOWN_H = 254;
const n = (v: number) => +v.toFixed(1);

/** A light of one of the lamps (a number in LAMPS): what it paints on the ice, and what of it falls round the building. */
const glow = (x: number, y: number, rx: number, ry: number, i: number) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#it${i})"/>`;

/**
 * A wall of ice blocks between l and r, from the top to its foot: the lit edge on the left, the shaded side on the right,
 * the joints of the blocks, and (`light`: a lamp) lit from inside.
 */
function wall(l: number, r: number, top: number, foot: number, light?: number, row = 8) {
  const w = r - l;
  let joints = '';
  for (let y = foot - row, k = 0; y > top + 2; y -= row, k++) {
    joints += `M${n(l)} ${n(y)}H${n(r)}`;
    for (let x = l + (k % 2 ? row * 0.9 : row * 1.7); x < r - 3; x += row * 1.7) joints += `M${n(x)} ${n(y)}v${n(Math.min(row, foot - y))}`;
  }
  return (
    `<path d="M${n(l)} ${foot}V${top}H${n(r)}V${foot}Z" fill="${light === undefined ? '#a9e6f6' : `url(#iw${light})`}"/><path d="M${n(l + w * 0.68)} ${foot}V${top}H${n(r)}V${foot}Z" fill="${light === undefined ? '#57b4d8' : `url(#id${light})`}"/>` +
    `<path d="${joints}" stroke="#ffffff" stroke-width=".7" opacity=".5" fill="none"/><path d="M${n(l)} ${foot}V${top}h2V${foot}Z" fill="#f6feff"/>`
  );
}
/** Teeth along the top of a wall. */
function teeth(l: number, r: number, top: number, w = 5, h = 4) {
  let d = '';
  for (let x = l; x < r - 1; x += w * 1.9) d += `M${n(x)} ${top}v${-h}h${n(Math.min(w, r - x))}v${h}Z`;
  return `<path d="${d}" fill="#dff8ff"/>`;
}
/** A pointed roof, its shaded side, and a ball on it. */
const cone = (m: number, w: number, top: number, h: number) =>
  `<path d="M${n(m - w / 2 - 3)} ${top}L${m} ${top - h}L${n(m + w / 2 + 3)} ${top}Z" fill="#e6fbff"/><path d="M${m} ${top - h}L${n(m + w / 2 + 3)} ${top}H${n(m + w * 0.12)}Z" fill="#74cbe7"/><circle cx="${m}" cy="${top - h - 2}" r="2.4" fill="#ffffff"/>`;
/** An arched opening with the light inside. */
const arch = (m: number, foot: number, w: number, h: number, light: string) =>
  `<path d="M${n(m - w / 2 - 2)} ${foot}V${n(foot - h)}a${n(w / 2 + 2)} ${n(w / 2 + 2)} 0 0 1 ${n(w + 4)} 0V${foot}Z" fill="#1d6f9f"/><path d="M${n(m - w / 2)} ${foot}V${n(foot - h)}a${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(w)} 0V${foot}Z" fill="${light}"/>`;
const DARK = '#134e79';

/** One building: its name (in «… барьж байна»), the box it is in, and its drawing (`lit`: done, its lamps on). */
export interface Building {
  id: string;
  name: string;
  /** Its left, top, right and foot. */
  box: [number, number, number, number];
  /** Its outline on the plan. */
  plan: string;
  draw: (lit: boolean) => string;
  /** Its lamp. */
  lamp: number;
}

const tower = (id: string, name: string, m: number, foot: number, h: number, w: number, lamp: number, light: string): Building => ({
  id,
  name,
  lamp,
  box: [m - w / 2 - 4, foot - h - 27, m + w / 2 + 4, foot],
  plan: `M${m - w / 2} ${foot}V${foot - h}H${m + w / 2}V${foot}M${m - w / 2 - 3} ${foot - h}L${m} ${foot - h - 24}L${m + w / 2 + 3} ${foot - h}`,
  draw: (lit) =>
    `${wall(m - w / 2, m + w / 2, foot - h, foot, lit ? lamp : undefined)}${wall(m - w / 2 - 3, m + w / 2 + 3, foot - h, foot - h + 6, lit ? lamp : undefined)}${cone(m, w, foot - h, 24)}${[0.32, 0.66].map((t) => arch(m, n(foot - h + 6 + h * t), 5, 4, lit ? light : DARK)).join('')}`,
});

/** In the order they are built. */
export const TOWN: Building[] = [
  {
    id: 'gate',
    name: 'хаалга',
    lamp: 3,
    box: [156, 150, 224, 204],
    plan: 'M160 204V164H174V204M206 204V164H220V204M174 172Q190 152 206 172',
    draw: (lit) =>
      `<path d="M172 178V172Q190 148 208 172V178Q190 160 172 178Z" fill="#c9f2fc"/><path d="M190 160Q202 162 208 172V178Q202 168 190 166Z" fill="#6cc6e4"/>${wall(160, 174, 166, 204, lit ? 3 : undefined)}${wall(206, 220, 166, 204, lit ? 3 : undefined)}${[167, 213].map((m) => `<path d="M${m - 9} 166Q${m} 151 ${m + 9} 166Z" fill="#e6fbff"/><path d="M${m} 158.5Q${m + 6} 160 ${m + 9} 166H${m + 2}Z" fill="#74cbe7"/><circle cx="${m}" cy="157" r="2.2" fill="#ffffff"/>`).join('')}${
        lit ? `<path d="M176 178Q190 192 204 178" fill="none" stroke="#5a7fc4" stroke-width=".8"/>${[180, 185, 190, 195, 200].map((x, k) => `<circle cx="${x}" cy="${[181.4, 184, 185, 184, 181.4][k]}" r="1.7" fill="${LAMPS[k % 4]}"/>`).join('')}` : ''
      }`,
  },
  {
    id: 'hare',
    name: 'туулай',
    lamp: 0,
    box: [106, 172, 146, 218],
    plan: 'M108 206H144V217H104V206ZM114 206V178Q126 168 138 178V206',
    draw: (lit) => carved('rabbit', 126, 206, 36, lit ? 0 : -1),
  },
  {
    id: 'slide',
    name: 'гулгуур',
    lamp: 2,
    box: [268, 128, 366, 204],
    plan: 'M332 200V150H358V200M329 150L345 130L361 150M332 158Q314 164 304 184T268 202',
    draw: (lit) => {
      const c = lit ? 2 : undefined;
      // The chute comes down to the left with a rail on each side; the steps are behind the tower.
      return `<path d="M358 164L372 204H352Z" fill="#6cc0de"/><path d="M360 172h5M362 181h6M365 190h6" stroke="#e6fbff" stroke-width="1.6"/>${wall(332, 358, 150, 203, c)}${teeth(330, 360, 150, 5, 4)}${arch(345, 166, 8, 5, lit ? '#fef3c7' : DARK)}<path d="M334 166Q318 170 308 188T268 206H282Q306 206 318 191T338 178Z" fill="#7fd2ea"/><path d="M334 162Q316 166 306 185T266 203" fill="none" stroke="#f6feff" stroke-width="3.2" stroke-linecap="round"/><path d="M338 176Q324 178 314 191T282 206" fill="none" stroke="#c9f2fc" stroke-width="2.6" stroke-linecap="round"/>${lit ? '<path d="M334 162Q316 166 306 185T266 203" fill="none" stroke="#7dd3fc" stroke-width="1" stroke-dasharray="1 5" stroke-linecap="round"/>' : ''}<path d="M345 146V130" stroke="#e6fbff" stroke-width="1.6"/><path d="M345 130l13 4-13 5Z" fill="${lit ? '#f472b6' : '#bfe9f6'}"/>`;
    },
  },
  {
    id: 'ger',
    name: 'гэр',
    lamp: 3,
    box: [12, 154, 80, 200],
    plan: 'M16 200V180Q22 176 46 158Q70 176 76 180V200Z',
    draw: (lit) =>
      `${wall(16, 76, 180, 200, lit ? 3 : undefined, 7)}<path d="M12 181Q20 176 38 161H54Q72 176 80 181Z" fill="#def7ff"/><path d="M50 161H54Q72 176 80 181H58Z" fill="#74cbe7"/><path d="M38 161L28 181M43 161L38 181M49 161L54 181M53 161L66 181" stroke="#9fdcf0" stroke-width="1"/><path d="M38 161Q46 154 54 161Z" fill="#ffffff"/><path d="M12 181H80" stroke="#f6feff" stroke-width="2"/><path d="M38 200V183H54V200Z" fill="#1d6f9f"/><path d="M40 200V185H52V200Z" fill="${lit ? '#fde68a' : DARK}"/>${lit ? '<path d="M46 185V200M40 192H52" stroke="#d97706" stroke-width="1" opacity=".6"/>' : ''}`,
  },
  {
    id: 'spruce',
    name: 'гацуур',
    lamp: 1,
    box: [74, 98, 122, 180],
    plan: 'M98 104L80 136H88L76 158H86L72 178H124L110 158H120L108 136H116Z',
    draw: (lit) => {
      const tier = (y: number, w: number, h: number) => `<path d="M98 ${y - h}L${98 - w} ${y}Q98 ${y + 6} ${98 + w} ${y}Z" fill="${lit ? '#8ff0dc' : '#a9e6f6'}"/><path d="M98 ${y - h}L${98 + w} ${y}Q${98 + w * 0.6} ${y + 3} ${98 + w * 0.22} ${y + 3}Z" fill="${lit ? '#2fb5a4' : '#57b4d8'}"/><path d="M${98 - w} ${y}Q98 ${y + 6} ${98 + w} ${y}" fill="none" stroke="#f6feff" stroke-width="1.6"/>`;
      const bulbs = [[88, 176, 0], [101, 178, 3], [112, 175, 2], [84, 160, 3], [97, 163, 1], [109, 160, 0], [92, 143, 2], [104, 142, 3], [96, 124, 0]];
      return `<path d="M94 176h8v6h-8Z" fill="#57b4d8"/>${tier(176, 25, 32)}${tier(158, 20, 29)}${tier(139, 14, 27)}${lit ? bulbs.map(([x, y, i]) => `<circle cx="${x}" cy="${y}" r="2" fill="${LAMPS[i]}"/>`).join('') : ''}<path d="M98 101l2.7 6 6.5.7-4.9 4.3 1.4 6.4-5.7-3.3-5.7 3.3 1.4-6.4-4.9-4.3 6.5-.7Z" fill="${lit ? '#fde047' : '#e6fbff'}"/>`;
    },
  },
  tower('west', 'цамхаг', 136, 168, 56, 22, 2, '#bae6fd'),
  {
    id: 'horse',
    name: 'морь',
    lamp: 1,
    box: [234, 166, 280, 220],
    plan: 'M238 208H276V219H234V208ZM242 208V176Q257 164 272 176V208',
    draw: (lit) => carved('horse', 257, 208, 42, lit ? 1 : -1),
  },
  tower('east', 'хоёр дахь цамхаг', 244, 168, 56, 22, 0, '#fbcfe8'),
  {
    id: 'palace',
    name: 'ордон',
    lamp: 1,
    box: [146, 44, 234, 168],
    plan: 'M149 168V126H165V112H215V126H231V168M173 112V84H207V112M170 84Q176 64 190 56Q204 64 210 84ZM190 56V44',
    draw: (lit) => {
      const c = lit ? 1 : undefined;
      return `${wall(149, 231, 126, 168, c)}${teeth(149, 231, 126)}${wall(163, 217, 110, 168, c)}${teeth(163, 217, 110)}${wall(173, 207, 84, 110, c)}<path d="M168 85Q174 65 190 57Q206 65 212 85Z" fill="#def7ff"/><path d="M190 57Q206 65 212 85H196Q198 68 190 57Z" fill="#74cbe7"/><path d="M168 85H212" stroke="#f6feff" stroke-width="2.4"/><path d="M190 57V44" stroke="#e6fbff" stroke-width="1.8"/><path d="M190 44l14 4.5-14 5Z" fill="${lit ? '#fbbf24' : '#bfe9f6'}"/>${[181, 190, 199].map((x) => arch(x, 104, 4, 7, lit ? '#fef3c7' : DARK)).join('')}${[156, 224].map((x) => arch(x, 146, 5, 6, lit ? '#fbcfe8' : DARK)).join('')}${[171, 209].map((x) => arch(x, 132, 5, 7, lit ? '#ddd6fe' : DARK)).join('')}${arch(190, 134, 9, 7, lit ? '#fef3c7' : DARK)}${arch(190, 168, 15, 14, lit ? '#fde68a' : DARK)}`;
    },
  },
];
export type TownId = (typeof TOWN)[number]['id'];

/** What each is finished at, in days practised for every student of the class: the first soon, the palace at four times the class. */
const TIMES = [0.12, 0.35, 0.65, 1, 1.5, 2, 2.6, 3.3, 4];
/** The buildings that light a star: the ger, the first tower, the palace. */
const STARRED = [4, 6, 9];

/** How far a class of `size` has come with `count` pieces of ice. */
export function townAt(count: number, size: number) {
  const at: number[] = [];
  for (const t of TIMES) at.push(Math.max((at.at(-1) ?? 0) + 1, Math.ceil(t * size)));
  const done = at.filter((x) => count >= x).length;
  const from = done ? at[done - 1] : 0;
  const stars = STARRED.filter((k) => done >= k).length;
  return {
    /** Buildings finished, and how much of the next one is up (0–1). */
    done,
    part: done < at.length ? (count - from) / (at[done] - from) : 0,
    /** Pieces to the end of the building being built. */
    left: done < at.length ? at[done] - count : 0,
    stars,
    /** Pieces the next star takes (the last one's, once all are lit). */
    goal: at[STARRED[Math.min(stars, STARRED.length - 1)] - 1],
  };
}

/** From the back to the front, as they stand. */
const DEPTH = ['palace', 'west', 'east', 'spruce', 'ger', 'slide', 'gate', 'hare', 'horse'].map((id) => TOWN.findIndex((b) => b.id === id));

const SKY = `<rect width="380" height="150" fill="url(#its)"/><path d="M-10 92C40 40 90 88 150 52S270 18 390 62V20C300 -8 230 34 160 20S50 6 -10 44Z" fill="url(#ita)"/><path d="M120 86C180 60 230 84 390 44V24C300 40 220 44 120 86Z" fill="url(#itb)"/>${[[22, 22], [64, 48], [104, 16], [152, 34], [236, 14], [286, 36], [338, 16], [366, 50]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 0.9 : 1.4}" fill="#fff" opacity="${i % 2 ? 0.6 : 0.9}"/>`).join('')}<path d="M0 142V112L26 96 44 108 78 82 104 104 130 92 168 116 206 90 232 106 262 84 300 110 326 94 352 108 380 92V142Z" fill="#1e3a86"/><path d="M78 82l-16 13 9-1 6 6 5-7 11 3ZM262 84l-14 11 8-1 6 6 5-7 12 4ZM26 96l-10 7 7 0 4 4 5-5 5 1Z" fill="#7ea6e6" opacity=".7"/><path d="${Array.from({length: 42}, (_, i) => `M${i * 9.4 - 4} 146l${5 + (i % 3)} ${-(11 + ((i * 7) % 9))} ${5 + (i % 3)} ${11 + ((i * 7) % 9)}Z`).join('')}" fill="#132a66"/>`;
const ICE = `<rect y="142" width="380" height="96" fill="url(#iti)"/><path d="M0 142H380" stroke="#bfe6ff" stroke-width="1.4" opacity=".7"/><path d="M12 160l40 6 22-5 46 8M250 158l38 7 34-6 44 7M20 200l52-6 30 9M282 214l36-7 50 6M150 214l34 6 46-5" stroke="#d6f2ff" stroke-width=".8" fill="none" opacity=".4"/>`;
const SNOW = '<path d="M0 221Q46 211 96 218T190 221T290 217T380 221V254H0Z" fill="#cfe0fb"/><path d="M0 227Q60 218 130 225T260 226T380 224V254H0Z" fill="#eef5ff"/>';
const grad = (id: string, stops: [number, string, number][], more = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${more}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
/** What each lamp makes of the ice: of its lit face, and of its shaded side (from the top to the foot). */
const WARM = (
  [
    [['#e3f6ff', '#fbb6d9'], ['#8cc4e6', '#d46fb0']],
    [['#e3f3ff', '#c9b8fd'], ['#8fb9ea', '#8b74dd']],
    [['#dff6ff', '#7fd4fb'], ['#7fc3e8', '#2f93d1']],
    [['#fff6d9', '#fdd367'], ['#e8c98a', '#dd9a2f']],
  ] as const
).map((x) => x.map(([a, b]): [number, string, number][] => [[0, a, 1], [1, b, 1]]));
const DEFS = `<defs>${grad('its', [[0, '#0b1340', 1], [0.6, '#24408f', 1], [1, '#4a86c4', 1]])}${grad('ita', [[0, '#5eead4', 0], [0.55, '#5eead4', 0.5], [1, '#34d399', 0]])}${grad('itb', [[0, '#c4b5fd', 0], [0.5, '#a78bfa', 0.45], [1, '#a78bfa', 0]])}${grad('iti', [[0, '#5fa8d8', 1], [0.35, '#3a78bb', 1], [1, '#234f97', 1]])}${LAMPS.map((c, i) => grad(`iw${i}`, WARM[i][0]) + grad(`id${i}`, WARM[i][1]) + `<radialGradient id="it${i}"><stop offset="0" stop-color="${c}" stop-opacity=".6"/><stop offset=".5" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;

/** Fireworks over the finished town. */
const FIREWORKS = ([[62, 62, 17, 0], [312, 74, 20, 3], [262, 34, 13, 2], [116, 34, 12, 1]] as const)
  .map(([x, y, r, i]) => {
    const rays = Array.from({length: 12}, (_, k) => [Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6), k % 2 ? 0.72 : 1]);
    return `<g stroke="${LAMPS[i]}" fill="${LAMPS[i]}" stroke-width="1.5" stroke-linecap="round"><path d="${rays.map(([c, s, k]) => `M${n(x + c * r * 0.38)} ${n(y + s * r * 0.38)}L${n(x + c * r * 0.8 * k)} ${n(y + s * r * 0.8 * k)}`).join('')}"/>${rays.map(([c, s, k]) => `<circle cx="${n(x + c * r * k)}" cy="${n(y + s * r * k)}" r="1" stroke="none"/>`).join('')}</g>`;
  })
  .join('');

/** The town with `done` of its buildings up, and the next one `part` (0–1) of its height. Those after the first `seen` come in. */
export function town(done: number, part: number, seen = done) {
  let [plans, back, fronts, falls] = ['', '', '', ''];
  for (const i of DEPTH) {
    const b = TOWN[i];
    const [l, t, r, foot] = b.box;
    if (i < done) {
      back += glow((l + r) / 2, (t + foot) / 2, (r - l) * 0.85, (foot - t) * 0.72, b.lamp);
      falls += glow((l + r) / 2, foot + 5, (r - l) * 0.7, 9, b.lamp);
      fronts += i < seen ? b.draw(true) : `<g class="town-new">${b.draw(true)}</g>`;
      continue;
    }
    plans += `<path d="${b.plan}"/>`;
    if (i === done && part > 0) fronts += `<clipPath id="itc${i}"><rect x="${l - 8}" y="${n(foot + 12 - (foot + 12 - t) * part)}" width="${r - l + 16}" height="${foot - t + 14}"/></clipPath><g clip-path="url(#itc${i})">${b.draw(false)}</g>`;
  }
  return `${DEFS}${SKY}${done === TOWN.length ? FIREWORKS : ''}${back}${ICE}${falls}<g fill="#bfe0ff" fill-opacity=".07" stroke="#d6ecff" stroke-width="1.1" stroke-dasharray="3 3" stroke-linejoin="round" opacity=".75">${plans}</g>${fronts}${SNOW}`;
}
