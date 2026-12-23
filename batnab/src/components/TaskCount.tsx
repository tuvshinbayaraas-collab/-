import {useSession} from '../lib/session';
import {toDo, useTasks} from '../lib/tasks';

/**
 * How many assignments are left, by «Даалгавар» in the menus. Loaded after the page (as the bell is, which reads the same
 * things: nothing more is downloaded for it); nothing to do, nothing shown.
 */
export default function TaskCount({className = ''}: {className?: string}) {
  const {user, profile} = useSession();
  const tasks = useTasks(user?.uid, profile?.class);
  const n = tasks ? toDo(tasks).length : 0;
  if (!n) return null;
  return (
    <span className={`min-w-4.5 rounded-full bg-blue-500 px-1 text-center text-[11px] font-bold leading-4.5 text-black ${className}`} data-task-count={n}>
      {n}
      <span className="sr-only"> хийх</span>
    </span>
  );
}
