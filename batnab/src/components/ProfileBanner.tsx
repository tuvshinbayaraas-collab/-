import type {ReactNode} from 'react';
import {bannerOf, bannerParts, NO_BANNER, ownBanner} from '../lib/bannerArt';

/** A banner's shape, as on Discord: the card's full width, a little under three times as wide as it is tall. */
export const BANNER_SHAPE = 'aspect-[17/6] w-full';

/** The banner across the top of a profile (lib/banners): drawn, nothing to download; shown whole, edge to edge. */
export default function ProfileBanner({id, seed, className = '', children}: {id?: string | null; seed?: string; className?: string; children?: ReactNode}) {
  const b = bannerOf(id);
  // None picked: a soft one in a colour of the student's own (from `seed`, their name), so the profile isn't bare.
  const plain = seed ? ownBanner(seed) : NO_BANNER;
  const parts = b ? bannerParts(b) : null;
  return (
    <div className={`relative overflow-hidden ${className}`} style={{background: parts?.base ?? plain}} data-banner={b?.id ?? ''}>
      {/* What moves, on a layer of its own (index.css): the pattern drifting, the light sweeping, the glow. */}
      {b?.fx && <div aria-hidden className={`banner-${b.fx}-layer pointer-events-none`} style={parts?.moving ? {backgroundImage: parts.moving} : undefined} />}
      {children}
    </div>
  );
}
