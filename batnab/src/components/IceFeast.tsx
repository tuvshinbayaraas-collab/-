import {useMemo} from 'react';
import type {IceStage} from '../lib/ayan';
import {building, bulbs, GLINTS, LAMPS, sculptures} from '../lib/iceFeast';
import {H, W} from '../lib/winterScene';

const DRAW: Record<IceStage, () => string> = {soon: building, on: () => bulbs() + sculptures(), after: sculptures};
/** The ice feast on the season's road (lib/iceFeast). `stage`: being built, all lit up, or only its sculptures left. */
export default function IceFeast({stage}: {stage: IceStage}) {
  const html = useMemo(DRAW[stage], [stage]);
  return (
    <div className="pointer-events-none absolute left-0 top-0" data-ice={stage} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} dangerouslySetInnerHTML={{__html: html}} />
      {stage !== 'soon' && GLINTS.map(([x, y], i) => <i key={x} className="wr-glint" style={{left: x, top: y, animationDelay: `${-((i * 1.7) % 5)}s`}} />)}
    </div>
  );
}

/** Its beams of light, up from behind the mountains. */
export const Beams = () => (
  <div className="wr-beams" aria-hidden>
    {[14, 36, 60, 84].map((left, i) => (
      <i key={left} style={{left: `${left}%`, background: `linear-gradient(to top, ${LAMPS[i]}b0, ${LAMPS[i]}00 92%)`, animationDelay: `${-i * 2.3}s`, animationDirection: i % 2 ? 'alternate-reverse' : 'alternate'}} />
    ))}
  </div>
);
