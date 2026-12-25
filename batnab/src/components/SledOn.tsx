import Avatar from './Avatar';
import {shownName, type Profile} from '../lib/session';

/** How wide and tall the sled is with a face of this size on it. */
export const sledSize = (face: number) => ({w: face * 1.7, h: face * 1.55});

/** A student on their sled, going right («Чарга»): it fills the box it is in, its runners at the foot. */
export default function SledOn({me, face}: {me: Profile | null; face: number}) {
  const {w, h} = sledSize(face);
  return (
    <>
      <svg viewBox="0 0 51 46.5" className="absolute inset-0 h-full w-full">
        <path className="sled-scarf" d="M11 24Q5 20-1 23L-3 29Q4 26 12 30Z" fill="#fb7185" />
        <path d="M15 43V35M34 43V35" stroke="#92400e" strokeWidth="3" />
        <path d="M4 44.5H36Q47.5 44.5 47.5 34.5" fill="none" stroke="#fbbf24" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M47.5 34.5L38 32" stroke="#92400e" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="5" y="30.5" width="35" height="6" rx="3" fill="#dc2626" />
        <path d="M8 32.3H37" stroke="#fca5a5" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <span className="absolute rounded-full" style={{left: (w * 22) / 51 - face / 2, bottom: (h * 14.5) / 46.5, boxShadow: '0 0 0 1.5px #fff'}}>
        <Avatar name={me ? shownName(me) : 'Багш'} photo={me?.photo} size={Math.round(face)} />
      </span>
    </>
  );
}
