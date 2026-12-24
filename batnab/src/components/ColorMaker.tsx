import {ArrowLeftRight, Check, Dices, Plus, X} from 'lucide-react';
import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import {colorName, contrast, fromHsl, goWith, hueAt, parseHex, stepOf, toHsl, type Hsl} from '../lib/colorPick';
import {frameOf} from '../lib/frames';
import {bannerOf} from '../lib/bannerArt';
import {publicName} from '../lib/leaderboard';
import {lookOf, sameLook, type Look} from '../lib/looksets';
import {accentOf} from '../lib/looks';
import {DEFAULT_RING, ownId, parseOwn, RINGS} from '../lib/own';
import {DEFAULT_PATTERN, PATTERNS} from '../lib/ownBanner';
import {keepPair, PAIRS, pairsFrom, randomPair, recentPairs} from '../lib/ownPairs';
import {authError, shownName, type Profile} from '../lib/session';
import {useSettings} from '../lib/settings';
import {themeOf} from '../lib/themes';
import Avatar from './Avatar';
import {LooksName} from './Looks';
import ProfileBanner from './ProfileBanner';
import {ProfileCard} from './ProfileCard';
import {keepLook, SaveRow, useGate, wear, type Saved} from './ProfileParts';
import Sheet from './Sheet';

/** The two colours to start from: the profile's own ones, else ones near what it wears now, else a pair of its own by the
 * name (so two students don't open the same one). */
export function startPair(p: Pick<Profile, 'theme' | 'banner' | 'frame' | 'accent' | 'username'>): [string, string] {
  for (const id of [p.theme, p.banner, p.frame, p.accent]) {
    const o = parseOwn(id);
    if (o) return [o.a, o.b];
  }
  const near = accentOf(p.accent)?.color ?? null;
  if (near) return [near.slice(1), goWith(near.slice(1))[0]];
  let h = 0;
  for (const ch of p.username ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PAIRS[h % 6];
  return [a, b];
}

const pairBg = (a: string, b: string) => (a === b ? `#${a}` : `linear-gradient(135deg, #${a} 50%, #${b} 50%)`);
const pairName = (a: string, b: string) => (colorName(a) === colorName(b) ? colorName(a) : `${colorName(a)}, ${colorName(b)}`);

/** A pair to take with one tap: a round swatch, half and half. */
function Swatch({a, b, on, onClick, children}: {a: string; b: string; on?: boolean; onClick: () => void; children?: ReactNode}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={pairName(a, b)} className="hit flex h-10 items-center justify-center" data-pair={`${a}-${b}`}>
      <span className={`flex h-9 w-9 items-center justify-center rounded-full border border-white/15 ${on ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-neutral-900' : ''}`} style={{background: pairBg(a, b)}}>
        {children}
      </span>
    </button>
  );
}

const SPECTRUM = Array.from({length: 25}, (_, i) => `#${fromHsl(hueAt(Math.min(359.9, i * 15)), 100, 50)}`).join(', ');

/** One slider: its track painted with what it goes through, its handle in the colour it is on. */
function Slide({label, value, min, max, big, says, track, color, onChange}: {label: string; value: number; min: number; max: number; big: number; says: string; track: string; color: string; onChange: (v: number) => void}) {
  return (
    <label className="flex min-h-11 flex-wrap items-center gap-x-3">
      <span className="w-14 shrink-0 text-sm text-neutral-300">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={Math.round(value)}
        aria-valuetext={says}
        onChange={(e) => onChange(+e.target.value)}
        // A page of it at a time, as sliders do; the arrows go one by one.
        onKeyDown={(e) => {
          const d = e.key === 'PageUp' ? big : e.key === 'PageDown' ? -big : 0;
          if (!d) return;
          e.preventDefault();
          onChange(Math.min(max, Math.max(min, Math.round(value) + d)));
        }}
        className="color-range min-w-[8rem] flex-1"
        style={{'--track': `linear-gradient(to right, ${track})`, '--thumb': `#${color}`} as CSSProperties}
      />
    </label>
  );
}

/**
 * Two colours, or one: ready pairs first (easier to choose than a colour), then the one picked by hand with three sliders
 * (what hue, how strong, how light), the ones that go with it, and its code. `onChange` at once, as it is dragged: what is
 * above shows it.
 */
export function ColorPanel({a, b, uid, photo, onChange}: {a: string; b: string; uid: string; photo?: string | null; onChange: (a: string, b: string) => void}) {
  const [at, setAt] = useState<0 | 1>(0);
  const single = a === b;
  const now = at === 1 && !single ? b : a;
  // The sliders' own place: a grey has no hue in its code, the slider keeps the one it had.
  const [hsl, setHsl] = useState<Hsl>(() => toHsl(now));
  if (fromHsl(...hsl) !== now) setHsl(toHsl(now));
  const [code, setCode] = useState<string | null>(null);
  const [turns, setTurns] = useState(0);
  const [recent] = useState(() => recentPairs(uid));
  const photos = useSettings()?.photos !== false;
  const [mine, setMine] = useState<[string, string][]>([]);
  useEffect(() => {
    if (!photos || !photo?.startsWith('data:image/')) return;
    let on = true;
    pairsFrom(photo).then((p) => on && setMine(p), () => {});
    return () => void (on = false);
  }, [photo, photos]);

  const put = (hex: string) => (single ? onChange(hex, hex) : at ? onChange(a, hex) : onChange(hex, b));
  const slide = (next: Hsl) => {
    setHsl(next);
    setCode(null);
    put(fromHsl(...next));
  };
  const take = (x: string, y: string) => {
    setCode(null);
    onChange(x, y);
  };
  const [h, s, l] = hsl;
  const at100 = (step: number) => fromHsl(hueAt(step), s, l);
  const well = (i: 0 | 1, hex: string) => {
    const on = single || at === i;
    return (
      <button
        type="button"
        onClick={() => (setAt(i), setCode(null))}
        aria-pressed={on}
        aria-label={`${i + 1}-р өнгө: ${colorName(hex)}`}
        className={`flex h-12 min-w-[5rem] flex-1 items-center justify-center rounded-xl border border-white/15 text-sm font-semibold ${on ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-neutral-900' : ''}`}
        style={{background: `#${hex}`, color: contrast(hex, 'ffffff') >= 4.5 ? '#fff' : '#0a0a0a'}}
        data-well={i + 1}
      >
        <span className="px-1 leading-tight">{colorName(hex)}</span>
      </button>
    );
  };
  const round = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-neutral-800';
  const label = 'w-[5.5rem] shrink-0 text-sm text-neutral-300';
  const bad = code !== null && !parseHex(code);

  return (
    <div className="space-y-2" data-color-panel>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1" role="group" aria-label="Хослол">
        <button
          type="button"
          onClick={() => {
            setTurns(turns + 1);
            take(...randomPair());
          }}
          aria-label="Санамсаргүй өнгө"
          className="hit flex h-10 items-center justify-center"
          data-dice
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-800 text-neutral-100">
            <Dices size={20} className="transition-transform duration-300 motion-reduce:transition-none" style={{transform: `rotate(${turns * 180}deg)`}} aria-hidden />
          </span>
        </button>
        {PAIRS.map(([x, y]) => (
          <Swatch key={x + y} a={x} b={y} on={x === a && y === b} onClick={() => take(x, y)} />
        ))}
      </div>
      {(mine.length > 0 || recent.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {mine.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2" role="group" aria-label="Зургаас" data-from-photo>
              <span className="text-sm text-neutral-300">Зургаас</span>
              {mine.map(([x, y]) => (
                <Swatch key={x + y} a={x} b={y} on={x === a && y === b} onClick={() => take(x, y)} />
              ))}
            </div>
          )}
          {recent.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2" role="group" aria-label="Саяхны" data-recent>
              <span className="text-sm text-neutral-300">Саяхны</span>
              {recent.slice(0, mine.length ? 3 : 6).map(([x, y]) => (
                <Swatch key={x + y} a={x} b={y} on={x === a && y === b} onClick={() => take(x, y)} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {well(0, a)}
        {single ? (
          <button
            type="button"
            onClick={() => {
              setAt(1);
              take(a, goWith(a)[0]);
            }}
            className="flex h-12 min-w-[5rem] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-600 text-sm font-semibold text-neutral-300"
            data-add-color
          >
            <Plus size={16} aria-hidden /> 2-р өнгө
          </button>
        ) : (
          <>
            <button type="button" onClick={() => take(b, a)} aria-label="Хоёр өнгийг сэлгэх" className={round}>
              <ArrowLeftRight size={18} aria-hidden />
            </button>
            {well(1, b)}
            <button
              type="button"
              onClick={() => {
                setAt(0);
                take(a, a);
              }}
              aria-label="2-р өнгийг авах"
              className={round}
              data-one-color
            >
              <X size={18} aria-hidden />
            </button>
          </>
        )}
      </div>

      <div>
        <Slide label="Өнгө" value={stepOf(h)} min={0} max={359} big={24} says={colorName(now)} track={SPECTRUM} color={fromHsl(h, 100, 50)} onChange={(v) => slide([hueAt(v), s < 8 ? 80 : s, l < 12 || l > 92 ? 55 : l])} />
        <Slide label="Тод" value={s} min={0} max={100} big={10} says={`${Math.round(s)}%`} track={`#${fromHsl(h, 0, l)}, #${fromHsl(h, 50, l)}, #${fromHsl(h, 100, l)}`} color={now} onChange={(v) => slide([h, v, l])} />
        <Slide
          label="Цайвар"
          value={l}
          min={6}
          max={96}
          big={10}
          says={`${Math.round(l)}%`}
          track={[6, 28, 51, 74, 96].map((x) => `#${fromHsl(h, s, x)}`).join(', ')}
          color={now}
          onChange={(v) => slide([h, s, v])}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1" role="group" aria-label="Тохирох өнгө">
        <span className={label}>Тохирох</span>
        {goWith(single || at ? a : b).map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => {
              setCode(null);
              if (single) {
                setAt(1);
                onChange(a, x);
              } else put(x);
            }}
            aria-label={colorName(x)}
            className="hit flex h-10 w-10 items-center justify-center"
            data-match={x}
          >
            <span className={`h-8 w-8 rounded-full border border-white/15 ${x === now ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-neutral-900' : ''}`} style={{background: `#${x}`}} />
          </button>
        ))}
      </div>

      <label className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className={label}>Код</span>
        <input
          value={code ?? `#${now}`}
          onChange={(e) => {
            setCode(e.target.value);
            const hex = parseHex(e.target.value);
            // (Three digits may be the start of six: they wait for Enter or for leaving the field.)
            if (hex && e.target.value.replace('#', '').trim().length === 6) put(hex);
          }}
          onBlur={() => {
            const hex = code && parseHex(code);
            if (hex) {
              put(hex);
              setCode(null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          maxLength={9}
          aria-invalid={bad || undefined}
          className="min-h-11 w-32 rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-base tabular-nums outline-none focus:border-blue-500"
          data-code
        />
        {bad && (
          <span role="status" className="w-full text-sm text-amber-300">
            # тэмдэг, 6 орон: 0–9, a–f. Жишээ нь #38bdf8.
          </span>
        )}
      </label>
    </div>
  );
}

/** A tile picked among others: the look itself, its tick when it is on. */
function Pick({on, name, onClick, children, id}: {on: boolean; name: string; onClick: () => void; children: ReactNode; id: string}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={name} className={`relative rounded-xl border-2 p-0.5 ${on ? 'border-blue-400' : 'border-transparent hover:border-neutral-700'}`} data-style={id}>
      {children}
      {on && (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-black">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/** The banner's patterns, each in the two colours. */
export function PatternGrid({a, b, value, onChange}: {a: string; b: string; value: string; onChange: (id: string) => void}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1.5" role="group" aria-label="Banner-ийн хээ" data-patterns>
      {PATTERNS.map((p) => (
        <Pick key={p.id} id={p.id} on={value === p.id} name={p.name} onClick={() => onChange(p.id)}>
          <span className="block h-11 rounded-lg" style={{background: bannerOf(ownId(a, b, p.id))!.bg}} />
        </Pick>
      ))}
    </div>
  );
}

/** The ring around the picture, each way it can go round. */
export function RingGrid({a, b, value, name, photo, onChange}: {a: string; b: string; value: string; name: string; photo?: string; onChange: (id: string) => void}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(3.4rem,1fr))] gap-1" role="group" aria-label="Frame-ийн хэлбэр" data-rings>
      {RINGS.map((r) => (
        <Pick key={r.id} id={r.id} on={value === r.id} name={r.name} onClick={() => onChange(r.id)}>
          <span className="flex justify-center py-2">
            <Avatar name={name} photo={photo} frame={ownId(a, b, r.id)} size={48} />
          </span>
        </Pick>
      ))}
    </div>
  );
}

const PARTS = [
  ['theme', 'Карт'],
  ['banner', 'Banner'],
  ['accent', 'Нэр'],
  ['frame', 'Frame'],
] as const;
type Part = (typeof PARTS)[number][0];

/**
 * «Өөрийн өнгө»: two colours of the student's own on the whole profile at once, or on the parts of it they choose; the
 * profile on top as it will look (it stays there while the rest scrolls; on a computer it is beside). A frame or a banner
 * that was earned stays as it is until its part is switched on.
 */
export function ColorSheet({uid, profile, onClose, onSaved}: {uid: string; profile: Profile; onClose: () => void; onSaved: Saved}) {
  const gate = useGate();
  const was = lookOf(profile);
  const [[a, b], setPair] = useState(() => startPair(profile));
  const [pattern, setPattern] = useState(parseOwn(was.banner)?.style ?? DEFAULT_PATTERN);
  const [ring, setRing] = useState(parseOwn(was.frame)?.style ?? DEFAULT_RING);
  const [on, setOn] = useState<Record<Part, boolean>>(() => {
    const own = PARTS.filter(([k]) => {
      const o = parseOwn(was[k]);
      return o && o.a === a && o.b === b;
    }).map(([k]) => k);
    const earned = {frame: !!frameOf(was.frame)?.earn, banner: !!bannerOf(was.banner)?.earn, theme: !!themeOf(was.theme)?.earn, accent: false};
    return Object.fromEntries(PARTS.map(([k]) => [k, own.length ? own.includes(k) : !earned[k]])) as Record<Part, boolean>;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const made: Record<Part, string> = {theme: ownId(a, b), banner: ownId(a, b, pattern), accent: ownId(a, b), frame: ownId(a, b, ring)};
  const look: Look = {...was, ...Object.fromEntries(PARTS.filter(([k]) => on[k]).map(([k]) => [k, made[k]]))};
  const name = shownName(profile);
  const none = PARTS.every(([k]) => !on[k]);
  const save = async () => {
    if (none) return setError('Юунд тавихаа сонго: карт, banner, нэр, frame.');
    if (!gate.go()) return;
    setBusy(true);
    setError('');
    try {
      await wear(profile, look);
      keepLook(uid, profile, was);
      keepPair(uid, a, b);
      onSaved('Өөрийн өнгө хадгаллаа.', async () => {
        await wear(profile, was);
        keepLook(uid, profile, look);
      });
      onClose();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title="Өөрийн өнгө" onClose={onClose} wide stay>
      {/* On a computer in two columns: the profile and the banner's patterns, the colours and the rings. */}
      <div className="sm:grid sm:grid-cols-2 sm:grid-rows-[auto_auto_1fr] sm:items-start sm:gap-x-6">
        <div className="sheet-top sm:!static sm:mx-0 sm:px-0" data-color-preview>
          <ProfileCard as="div" theme={look.theme} effect={look.effect} className="rounded-2xl" banner={<ProfileBanner id={look.banner} seed={publicName(profile)} className="aspect-[4/1] w-full" />}>
            <div className="relative flex flex-wrap items-end gap-x-3 px-4 pb-3">
              <span className="profile-ring -mt-8 inline-block shrink-0 rounded-full p-1">
                <Avatar name={name} photo={profile.photo} frame={look.frame} size={64} />
              </span>
              <span className="min-w-[7rem] flex-1 pt-1">
                <span className="block text-lg font-bold leading-tight [overflow-wrap:anywhere]">
                  <LooksName name={name} accent={look.accent} mood={profile.mood} />
                </span>
                <span className="block text-sm text-neutral-400 [overflow-wrap:anywhere]">@{profile.username}</span>
              </span>
            </div>
          </ProfileCard>
          <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-1.5" role="group" aria-label="Юунд тавих вэ?">
            {PARTS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => (setOn({...on, [k]: !on[k]}), setError(''))}
                aria-pressed={on[k]}
                className={`flex min-h-11 items-center justify-center gap-1 rounded-xl border px-1 text-sm font-medium ${on[k] ? 'border-blue-400 bg-blue-500/15 text-neutral-50' : 'border-neutral-700 text-neutral-300'}`}
                data-part={k}
              >
                {on[k] ? <Check size={15} strokeWidth={3} className="shrink-0 text-blue-300" aria-hidden /> : <Plus size={15} className="shrink-0 text-neutral-400" aria-hidden />}
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <ColorPanel a={a} b={b} uid={uid} photo={profile.photo} onChange={(x, y) => setPair([x, y])} />
        </div>
        {on.banner && (
          <div className="sm:col-start-1 sm:row-span-2 sm:row-start-2">
            <h3 className="mb-2 mt-4 text-sm font-semibold">Banner-ийн хээ</h3>
            <PatternGrid a={a} b={b} value={pattern} onChange={setPattern} />
          </div>
        )}
        {on.frame && (
          <div className="sm:col-start-2 sm:row-start-3">
            <h3 className="mb-2 mt-4 text-sm font-semibold">Frame</h3>
            <RingGrid a={a} b={b} value={ring} name={name} photo={profile.photo} onChange={setRing} />
          </div>
        )}
      </div>
      <SaveRow stay busy={busy} same={!none && sameLook(look, was)} gate={gate} onCancel={onClose} onSave={save} error={error} />
    </Sheet>
  );
}
