import {Suspense, useState} from 'react';
import {avatarOf, letterOf} from '../lib/avatars';
import {extra} from '../lib/extra';
import {frameOf} from '../lib/frames';
import {useSettings} from '../lib/settings';

const AvatarArt = extra(() => import('./AvatarArt'));
const FrameOrnament = extra(() => import('./FrameOrnament'));

// Deep enough for the white letter on them (4.5:1 and up).
const AVATAR_COLORS = ['#dc2626', '#c2410c', '#b45309', '#15803d', '#0f766e', '#0369a1', '#7c3aed', '#db2777'];

function avatarColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/**
 * A round picture: the student's photo, a ready-made picture, or the first letter of the name (in the colour they
 * picked, else one from the name); in their frame, if they
 * took one (lib/frames), the whole still `size` across. Photos are hidden while the teacher has them off.
 */
export default function Avatar({name, photo, frame, size = 36}: {name: string; photo?: string | null; frame?: string | null; size?: number}) {
  const f = frameOf(frame);
  if (!f) return <Picture name={name} photo={photo} size={size} />;
  // A thin ring, then a thin dark gap so the picture stands apart from it; a special frame's ornament over it.
  const ring = f.double ? Math.max(3, Math.round(size * 0.08)) : Math.max(2, Math.round(size * 0.05));
  const gap = Math.max(1, Math.round(size * 0.03));
  const line = (to: number, color: string) => `inset 0 0 0 ${(ring * to).toFixed(1)}px ${color}`;
  const shadow = f.double
    ? `${line(0.4, f.double[0])}, ${line(0.62, 'var(--color-neutral-950)')}`
    : f.glow && size >= 40
      ? `0 0 ${Math.round(size * 0.05)}px ${f.glow[1]}, 0 0 ${Math.round(size * 0.15)}px ${f.glow[0]}`
      : undefined;
  return (
    <div className="relative shrink-0 rounded-full" style={{width: size, height: size, padding: ring, background: f.bg, boxShadow: shadow}} data-frame={f.id}>
      <div className="rounded-full bg-neutral-950" style={{padding: gap}}>
        <Picture name={name} photo={photo} size={size - 2 * ring - 2 * gap} />
      </div>
      {/* (Each special frame has one.) */}
      {f.earn && size >= 28 && (
        <Suspense fallback={null}>
          <FrameOrnament id={f.id} live={size >= 60} />
        </Suspense>
      )}
    </div>
  );
}

function Picture({name, photo, size}: {name: string; photo?: string | null; size: number}) {
  // The photo that failed to load, so a new one is tried again.
  const [broken, setBroken] = useState<string | null>(null);
  const photosOff = useSettings()?.photos === false;
  const preset = avatarOf(photo);
  if (preset)
    return (
      <div className="flex shrink-0 select-none items-center justify-center rounded-full leading-none" style={{width: size, height: size, background: preset.bg, fontSize: size * 0.56}} aria-hidden>
        {preset.art ? (
          <Suspense fallback={null}>
            <AvatarArt id={photo!.slice(7)} size={size} />
          </Suspense>
        ) : (
          preset.emoji
        )}
      </div>
    );
  if (photo?.startsWith('data:image/') && broken !== photo && !photosOff) {
    return (
      <img
        src={photo}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(photo)}
        className="shrink-0 rounded-full object-cover"
        style={{width: size, height: size}}
      />
    );
  }
  return (
    <div
      className="shrink-0 rounded-full flex items-center justify-center font-semibold text-white select-none"
      style={{width: size, height: size, background: letterOf(photo)?.bg ?? avatarColor(name), fontSize: size * 0.42}}
      aria-hidden
    >
      {(name.trim()[0] ?? '?').toUpperCase()}
    </div>
  );
}
