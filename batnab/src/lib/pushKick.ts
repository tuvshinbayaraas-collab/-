// The teacher's writes that make a notification (an assignment, a note, a poll, an exam, a reply, a check) start the
// agent's run at once (lib/agents: the teacher's GitHub key), whose first step sends what is new to the phones
// (scripts/push.mjs): not GitHub's schedule, which is often hours late. Several in a row: one run. No key: quiet.
import {startAgent} from './agents';

const GAP = 40_000;
let timer: ReturnType<typeof setTimeout> | undefined;
let last = 0;

export function kickPush() {
  if (timer) return;
  timer = setTimeout(
    () => {
      timer = undefined;
      last = Date.now();
      startAgent().catch(() => {});
    },
    Math.max(5_000, last + GAP - Date.now()),
  );
}

/** The write, then the kick (only when it went through). */
export const kicked = <T>(p: Promise<T>) =>
  p.then((r) => {
    kickPush();
    return r;
  });

/** The teacher's page opened: what is waiting (due-soon reminders, the leaders' and classmates' notes) goes out
 * then too, at most once in 10 minutes. */
export function kickOnOpen() {
  try {
    const was = Number(localStorage.getItem('batnab.push.kick'));
    if (Date.now() - was < 600_000) return;
    localStorage.setItem('batnab.push.kick', String(Date.now()));
  } catch {
    return;
  }
  kickPush();
}
