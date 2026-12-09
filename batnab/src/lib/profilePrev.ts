// What the student had before their last change to each part of the profile, kept on this device so its sheet can
// offer it back («Өмнөх нь»). Per account; only the last change of each part. Storage off: nothing offered.
export type PrevPart = 'frame' | 'banner' | 'style' | 'looks' | 'nickname' | 'about';
export type PrevValues = Record<string, string | null>;
type Prev = Partial<Record<PrevPart, PrevValues>>;

const key = (uid: string) => `batnab.profile.prev.${uid}`;

export function loadPrev(uid: string): Prev {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) ?? '{}');
    return v && typeof v === 'object' ? (v as Prev) : {};
  } catch {
    return {};
  }
}

export function keepPrev(uid: string, part: PrevPart, was: PrevValues) {
  try {
    localStorage.setItem(key(uid), JSON.stringify({...loadPrev(uid), [part]: was}));
  } catch {
    // (Storage off: no «Өмнөх нь» next time.)
  }
}
