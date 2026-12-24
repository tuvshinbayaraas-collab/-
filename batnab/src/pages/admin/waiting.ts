import {verdict, type Marks, type Progress, type Topic} from '../../lib/topics';
import type {Student} from './data';

/** How many answers wait for the teacher in this topic, among these students. */
export function waitingIn(topic: Topic, students: Student[], progress: Record<string, Progress>, marks: Record<string, Marks>, keys: Record<string, string>) {
  let n = 0;
  for (const s of students)
    for (const p of topic.problems) {
      const a = progress[s.uid]?.[topic.id]?.[p.id];
      if (a && verdict(a.a, keys[p.id], marks[s.uid]?.[topic.id]?.[p.id]) === null) n++;
    }
  return n;
}
