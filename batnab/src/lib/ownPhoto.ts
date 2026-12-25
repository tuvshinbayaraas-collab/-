// The student's uploaded picture when another takes its place (a season's gift, a ready-made one): kept on this device, and
// «Зураг солих» offers it back. One taken off on purpose («Зураггүй болгох») isn't kept.
const key = (uid: string) => `batnab.photo.${uid}`;

export const isUploaded = (photo?: string | null): photo is string => !!photo?.startsWith('data:');

export function putAside(uid: string | undefined, was: string | null | undefined, now: string | null | undefined) {
  if (!uid || !isUploaded(was) || was === now) return;
  try {
    if (now) localStorage.setItem(key(uid), was);
    else localStorage.removeItem(key(uid));
  } catch {
    // blocked or full storage: it isn't offered then
  }
}

export function asidePhoto(uid: string | undefined) {
  try {
    return uid ? localStorage.getItem(key(uid)) : null;
  } catch {
    return null;
  }
}
