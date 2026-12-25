import {Check, Gift} from 'lucide-react';
import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {isDone, nextGift, nextStep, POINTS, reachedOf, season, starsOf, todayIndex, towardNext, type Ayan} from '../lib/ayan';
import {Link, useLocation} from '../lib/router';
import {came} from './Ayan';
import Stars from './Stars';

/** One thing just done: its name as the quests have it, its stars (a long quest's), and what it is worth. */
interface Line {
  text: string;
  stars?: number;
  points: number;
}
interface News {
  lines: Line[];
  /** The points before all of it, before the last of it, and now. */
  from: number;
  before: number;
  points: number;
  text: string;
  gift: boolean;
}

/** How each quest, homework and star stood when last looked at: what has grown since is news. (Kept over a test, where nothing is shown.) */
let last: {uid: string; points: number; of: Record<string, number>} | null = null;
const questKey = (id: string) => `${todayIndex()}:${id}`;
const standing = (a: Ayan): Record<string, number> => ({
  ...Object.fromEntries(a.today.map((q) => [questKey(q.id), isDone(q) ? 1 : 0])),
  ...Object.fromEntries(a.tasks.map((t) => [`t:${t.id}`, t.done ? 1 : 0])),
  ...Object.fromEntries(a.long.map((q) => [`s:${q.id}`, starsOf(q)])),
});

/**
 * What is new since `was`, but for what the page itself says already: the day's practice, and a homework topic on its own
 * page (AyanNote). `shown`: what is still up, which it is added to.
 */
function newsOf(a: Ayan, was: NonNullable<typeof last>, path: string, shown: News | null): News | null {
  const now = standing(a);
  const grew = (key: string) => (key in was.of ? now[key] - was.of[key] : 0);
  const lines: Line[] = [
    ...a.today.filter((q) => q.id !== 'day' && grew(questKey(q.id)) > 0).map((q) => ({text: q.title, points: q.points})),
    ...a.tasks.filter((t) => t.href !== path && grew(`t:${t.id}`) > 0).map((t) => ({text: `Даалгавар: ${t.title}`, points: POINTS.task})),
    ...a.long.filter((q) => grew(`s:${q.id}`) > 0).map((q) => ({text: q.title, stars: starsOf(q), points: POINTS.star * grew(`s:${q.id}`)})),
  ];
  // (A homework undone and done again brings nothing: only points there really are.)
  const more = Math.min(a.points - was.points, lines.reduce((n, l) => n + l.points, 0));
  if (more <= 0) return null;
  const before = a.points - more;
  const from = shown?.from ?? before;
  const gift = reachedOf(a.points) > reachedOf(from);
  const next = nextStep(a.points);
  const text = gift
    ? came(a)
    : a.today.length > 0 && a.today.every(isDone)
      ? 'Өнөөдрийн quest бүгд боллоо.'
      : next
        ? `${nextGift(a.points)} хүртэл ${next.at - a.points} оноо.`
        : 'Титэм бүтэн боллоо.';
  return {lines: [...(shown?.lines.filter((l) => !lines.some((x) => x.text === l.text)) ?? []), ...lines], from, before, points: a.points, text, gift};
}

/** How long it stays; a level reached stays longer. It waits while it is touched or looked at with the keyboard. */
const STAYS = 5000;

/**
 * What a student has just done, brought to the season at once, wherever on the site it was: a quest, a star or homework,
 * with its points and how far the next gift is, at the top of the screen (on a computer under the menu) for a few seconds: low enough to leave what is under the menu in sight. Pressed, it goes to the season
 * (a level reached: straight to its gift); pushed up, it leaves. Not on the season's own page, which shows it all.
 */
export default function AyanMoment({uid, a}: {uid: string; a: Ayan | null}) {
  const {path} = useLocation();
  const [news, setNews] = useState<News | null>(null);
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const from = useRef(0);
  const here = path === '/ayan';
  const sig = a?.full ? `${a.points}|${JSON.stringify(standing(a))}` : null;
  useEffect(() => {
    if (!sig || !a) return;
    const fresh = last?.uid === uid && !here ? newsOf(a, last, path, leaving ? null : news) : null;
    last = {uid, points: a.points, of: {...(last?.uid === uid ? last.of : {}), ...standing(a)}};
    if (!fresh) return;
    setLeaving(false);
    setNews(fresh);
    // `sig` stands for all that is counted (a new object each time it is).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, uid, here]);
  useEffect(() => {
    if (here) setNews(null);
  }, [here]);
  useEffect(() => {
    if (!news || held || leaving) return;
    const t = setTimeout(() => setLeaving(true), news.gift ? STAYS + 3000 : STAYS);
    return () => clearTimeout(t);
  }, [news, held, leaving]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => (setNews(null), setLeaving(false)), 200);
    return () => clearTimeout(t);
  }, [leaving]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-2 pt-[max(0.25rem,env(safe-area-inset-top))] sm:justify-end sm:px-4 sm:pt-[4.25rem] print:hidden" data-ayan-watch={sig ? 'on' : undefined}>
      {news && !here && (
        <Link
          href={news.gift ? '/ayan?gift=1' : '/ayan'}
          onClick={() => setNews(null)}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onTouchStart={(e) => (from.current = e.touches[0].clientY)}
          onTouchMove={(e) => from.current - e.touches[0].clientY > 18 && setLeaving(true)}
          className={`@container pointer-events-auto block w-full max-w-[26rem] touch-none overflow-hidden rounded-2xl px-3.5 pb-2.5 pt-2 shadow-2xl ring-1 ring-white/15 ${leaving ? 'moment-out' : 'moment-in'}`}
          style={{background: '#101a4a', color: '#ffffff'}}
          data-ayan-moment={news.points - news.from}
        >
          {/* (With large text on a small phone the words go under the sign and the points, as wide as the card, the newest line only.) */}
          <span className="flex items-start gap-3 @max-[14rem]:flex-wrap">
            <span className="mt-1 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full" style={{background: news.gift ? '#ffc53d' : 'rgba(255,255,255,0.16)', color: news.gift ? '#101a4a' : '#ffd873'}}>
              {news.gift ? <Gift size={18} /> : <Check size={18} strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1 @max-[14rem]:order-last @max-[14rem]:basis-full">
              {news.lines.slice(-3).map((l) => (
                <span key={l.text} className="flex flex-wrap items-center gap-x-2 text-[0.9375rem] font-semibold leading-tight @max-[14rem]:nth-last-[n+3]:hidden">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{l.text}</span>
                  {l.stars !== undefined && <Stars n={l.stars} />}
                </span>
              ))}
              <span className="block text-[0.8125rem] leading-snug" style={{color: '#dbeafe'}}>
                <span className="sr-only">{season.name}: </span>
                {news.text}
              </span>
            </span>
            <span className="ml-auto shrink-0 text-lg font-bold tabular-nums leading-tight" style={{color: '#ffd873'}}>
              +{news.points - news.from}
            </span>
          </span>
          <span className="mt-1.5 block h-1 overflow-hidden rounded-full" style={{background: 'rgba(255,255,255,0.24)'}} aria-hidden>
            <span
              key={news.points}
              className="ayan-fill block h-full rounded-full"
              style={{background: '#ffc53d', '--from': `${(reachedOf(news.points) > reachedOf(news.before) ? 0 : towardNext(news.before)) * 100 - 100}%`, transform: `translateX(${towardNext(news.points) * 100 - 100}%)`} as CSSProperties}
            />
          </span>
        </Link>
      )}
    </div>
  );
}
