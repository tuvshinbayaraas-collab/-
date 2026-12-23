import {get, ref, update} from 'firebase/database';
import {useEffect} from 'react';
import {assignmentState, beforeReset} from '../../lib/tasks';
import {useAssignments, type Assignment} from '../../lib/classroom';
import {db} from '../../lib/firebase';
import type {Work} from '../../lib/lead';
import {forClass} from '../../lib/live';
import {useNow} from '../../lib/time';
import {useAllProgress, useTopics, type Progress, type Topic} from '../../lib/topics';
import type {AdminData} from './data';

const DAY = 86_400_000;

type Have = Record<string, Record<string, Record<string, unknown> | undefined> | undefined>;

/**
 * The class leaders' «started / done» (classWork, lib/lead) put right from the teacher's page, which has everyone's
 * answers: each student's own page keeps theirs only when it is opened, so one who did the work and hasn't been on the
 * site since (or is on an old app version) was missing, and one moved out of the class or switched off still counted.
 * Recent assignments only (as the students' pages); the writes that differ, uid → 'started' | 'done' | null.
 */
export function workFixes(
  assignments: Assignment[],
  topics: Topic[],
  students: {uid: string; profile: {class?: string; disabled?: boolean}}[],
  progress: Record<string, Progress>,
  results: {uid: string; test: string; at: number}[],
  have: Have,
  now: number,
): Record<string, Work | null> {
  const ops: Record<string, Work | null> = {};
  const inClass = new Map<string, Set<string>>();
  for (const s of students) if (s.profile.class && !s.profile.disabled) (inClass.get(s.profile.class) ?? inClass.set(s.profile.class, new Set()).get(s.profile.class)!).add(s.uid);
  for (const a of assignments) {
    if (a.due <= now - 3 * DAY) continue;
    for (const s of students) {
      const cls = s.profile.class;
      if (!cls || s.profile.disabled || !forClass(a.classes, cls)) continue;
      const st = assignmentState(
        a,
        topics,
        progress[s.uid],
        results.filter((r) => r.uid === s.uid),
      );
      const want: Work | null = st.done ? 'done' : st.count > 0 ? 'started' : null;
      const is = have[cls]?.[a.id]?.[s.uid];
      // A test done before the weekly reset isn't among the results any more: the «done» kept stays.
      if (!want && is === 'done' && beforeReset(a, now)) continue;
      if ((is === 'started' || is === 'done' ? is : null) !== want) ops[`classWork/${cls}/${a.id}/${s.uid}`] = want;
    }
    // Left from one no longer in that class, or switched off.
    for (const [cls, byA] of Object.entries(have))
      for (const uid of Object.keys(byA?.[a.id] ?? {}))
        if (!inClass.get(cls)?.has(uid) || !forClass(a.classes, cls)) ops[`classWork/${cls}/${a.id}/${uid}`] = null;
  }
  return ops;
}

// What was put right last (the assignments, the students, the 10 minutes): once each on this visit.
let fixed = '';

/**
 * On the teacher's page (every class's students, `all`): the class leaders' «started / done» worked out from the real
 * answers (the leaders can't read them) and the differences written, on opening and every 10 minutes after. The
 * students' pages keep it in between.
 */
export function useClassWorkFix(all: AdminData | null) {
  const assignments = useAssignments();
  const topics = useTopics();
  const answers = useAllProgress();
  const now = useNow(600_000);
  useEffect(() => {
    if (!all || !assignments || !topics || !answers) return;
    const recent = assignments.filter((a) => a.due > now - 3 * DAY);
    const sig = `${recent.map((a) => a.id).join(',')}|${all.students.map((s) => `${s.uid}:${s.profile.class ?? ''}:${s.profile.disabled ? 1 : 0}`).join(',')}|${all.results.length}|${Math.floor(now / 600_000)}`;
    if (!recent.length || sig === fixed) return;
    fixed = sig;
    const pairs = [
      ...new Set(
        recent.flatMap((a) =>
          a.kind === 'topic' ? all.students.filter((s) => s.profile.class && !s.profile.disabled && forClass(a.classes, s.profile.class)).map((s) => `${s.uid}/${a.ref}`) : [],
        ),
      ),
    ];
    get(ref(db, 'classWork'))
      .then((have) => {
        const progress: Record<string, Progress> = {};
        pairs.forEach((p) => {
          const [uid, tid] = p.split('/');
          (progress[uid] ??= {})[tid] = answers[uid]?.[tid] ?? {};
        });
        const ops = workFixes(recent, topics, all.students, progress, all.results, (have.val() ?? {}) as Have, Date.now());
        if (Object.keys(ops).length) return update(ref(db), ops);
      })
      .catch(() => (fixed = ''));
  }, [all, assignments, topics, answers, now]);
}
