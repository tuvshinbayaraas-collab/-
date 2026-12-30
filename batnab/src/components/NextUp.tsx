import {ChevronRight} from 'lucide-react';
import type {ReactNode} from 'react';
import {Link} from '../lib/router';
import {dailyLeft} from '../lib/daily';
import {useSession} from '../lib/session';
import {doneToday, useStats} from '../lib/stats';
import {dueLeft, nextTask, useTasks} from '../lib/tasks';
import {useNow} from '../lib/time';
import {forClassOf, useProgress, useTopics, type Topic} from '../lib/topics';

/**
 * What to do after what was just finished: the homework due first, else today's practice, else the next topic (one
 * under way before one not begun, the newest first). Nothing left: nothing. `not`: the page it stands on.
 */
export default function NextUp({uid, not, className}: {uid: string; not: string; className?: string}) {
  const classId = useSession().profile?.class;
  const now = useNow(60_000);
  const tasks = useTasks(uid, classId);
  const stats = useStats(uid);
  const topics = useTopics();
  const progress = useProgress(uid);
  if (!tasks || !stats || !topics || !progress) return null;
  const task = nextTask(tasks, now, not);
  if (task)
    return (
      <Row className={className} href={task.href} title={task.title} begun={task.count > 0}>
        Дараагийн даалгавар: <span className={task.over ? 'text-red-400' : ''}>{dueLeft(task.due, now).toLowerCase()}</span>
      </Row>
    );
  if (not !== '/daily' && !doneToday(stats)) {
    const n = dailyLeft(uid);
    return (
      <Row className={className} href="/daily" title="Өдрийн дасгал" begun={n > 0}>
        {n > 0 ? `${n} бодлого үлдсэн` : 'Өнөөдөр хийгээгүй'}
      </Row>
    );
  }
  const left = (t: Topic) => t.problems.filter((p) => !progress[t.id]?.[p.id]).length;
  const open = topics.filter((t) => forClassOf(t, classId) && `/topics/${t.id}` !== not && left(t) > 0).reverse();
  const topic = open.find((t) => left(t) < t.problems.length) ?? open[0];
  if (!topic) return null;
  return (
    <Row className={className} href={`/topics/${topic.id}`} title={topic.title} begun={left(topic) < topic.problems.length}>
      Дараагийн сэдэв
    </Row>
  );
}

/** What it is, its name, and the button: beside a short name, under a long one. All of it is the link. */
function Row({href, title, begun, className = '', children}: {href: string; title: string; begun?: boolean; className?: string; children: ReactNode}) {
  return (
    <Link href={href} className={`card-main flex flex-wrap items-center gap-3 ${className}`} data-next-up>
      <span className="max-w-full flex-auto">
        <span className="type-sub block">{children}</span>
        <span className="type-section block leading-snug [overflow-wrap:anywhere]">{title}</span>
      </span>
      <span className="btn btn-main ml-auto">
        {begun ? 'Үргэлжлүүлэх' : 'Эхлэх'} <ChevronRight size={18} />
      </span>
    </Link>
  );
}
