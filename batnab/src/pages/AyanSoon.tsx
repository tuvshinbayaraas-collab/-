// The season's page the week before it begins (pages/Ayan loads it only then): nothing of what is in it.
import {useCallback, useState} from 'react';
import {useEvents, type EventId} from '../components/EventMenu';
import {Secret} from '../components/Gift';
import WinterRoad from '../components/WinterRoad';
import {isBig, LEVELS, startsAt} from '../lib/ayan';
import type {Profile} from '../lib/session';
import {useNow} from '../lib/time';
import {DAY, Title} from './Ayan';

const pad = (n: number) => String(n).padStart(2, '0');
/** How long until it begins, on plates of ice over the scene's lower edge: days, hours, minutes; on the last day hours to seconds. */
function Countdown() {
  const [ms, setMs] = useState(1000);
  const left = Math.max(0, startsAt - useNow(ms));
  const [d, h, m, s] = [Math.floor(left / DAY), Math.floor(left / 3_600_000) % 24, Math.floor(left / 60_000) % 60, Math.floor(left / 1000) % 60];
  // (With days to go, the seconds aren't there to tick.)
  const every = d ? 10_000 : 1000;
  if (every !== ms) setMs(every);
  const plates: [string, string][] = d ? [[String(d), 'өдөр'], [pad(h), 'цаг'], [pad(m), 'минут']] : [[pad(h), 'цаг'], [pad(m), 'минут'], [pad(s), 'секунд']];
  return (
    <div className="relative z-10 -mt-6 flex flex-wrap justify-center gap-2 px-2" role="timer" aria-label={`Нээгдэхэд ${plates.map(([n, of]) => `${Number(n)} ${of}`).join(' ')}`} data-countdown>
      {plates.map(([n, of]) => (
        <span key={of} className="ay-plate" aria-hidden>
          <b key={n}>{n}</b>
          {of}
        </span>
      ))}
    </div>
  );
}

const RIDDLES: Record<EventId, string> = {
  sled: 'Уулнаас хурдан буудаг юм.',
  pal: 'Хоёулаа хийдэг зүйл.',
  town: 'Анги нийлж барьдаг юм.',
  cards: 'Дасгал хийсэн өдөр нэмэгддэг.',
  crown: 'Замын хамгийн төгсгөлд бий.',
};

export default function AyanSoon({me}: {me: Profile}) {
  const now = useNow(60_000);
  const [box, setBox] = useState(-1);
  const [riddle, setRiddle] = useState<EventId | null>(null);
  const items = useEvents(me);
  const press = useCallback((i: number) => setBox(i), []);
  return (
    <>
      <div className="-mx-gut -mt-4 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-2xl">
        <WinterRoad points={0} open={0} shut me={me} pick={box} onPick={press}>
          <Title p="soon" now={now} dates />
        </WinterRoad>
      </div>
      <Countdown />
      <p className="mt-4 text-balance text-center font-medium" aria-live="polite" data-soon-box={box + 1 || undefined}>
        {box < 0 ? `Дасгал хийхэд оноо цуглаж, ${LEVELS} бэлэг нээгдэнэ.` : `Level ${box + 1} болоход нээгдэнэ.${isBig(box) ? ' Энэ нь том бэлэг.' : ''}`}
      </p>
      <section className="mx-auto mt-6 max-w-lg rounded-2xl bg-neutral-900 px-2 pb-4 pt-4 text-center">
        <h2 className="type-section">{`Бас ${items.length} зүйл гарч ирнэ`}</h2>
        <ul className="ay-secrets mt-4" data-secrets={items.length}>
          {items.map((it, i) => (
            <li key={it.id}>
              <button type="button" onClick={() => setRiddle(it.id)} aria-pressed={riddle === it.id} aria-label={`Нууц ${i + 1}`} className="press rounded-full" data-riddle={it.id}>
                <Secret size={56} />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 min-h-6 text-sm text-neutral-300" aria-live="polite">
          {riddle ? `Таавар: ${RIDDLES[riddle]}` : 'Дарвал таавар гарна.'}
        </p>
      </section>
    </>
  );
}
