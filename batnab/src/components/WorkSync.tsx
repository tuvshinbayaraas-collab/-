import {get, ref, serverTimestamp, set, update} from 'firebase/database';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {extra} from '../lib/extra';
import {useAssignments} from '../lib/classroom';
import {keepPlace, keepPoints, levelOf, phase, placeNow, startsAt, useAyan, useMyPlace} from '../lib/ayan';
import {useDbConnected} from '../lib/connection';
import {openKeys} from '../lib/cosmetics';
import {db} from '../lib/firebase';
import {setMyWork, useMyWork, type Work} from '../lib/lead';
import {pubOf} from '../lib/leaderboard';
import {sigOf} from '../lib/keptLive';
import {useLive} from '../lib/live';
import {entryOf, fieldsOf, syncMine, usePerson} from '../lib/people';
import {flushKept} from '../lib/outbox';
import {useMyResults} from '../lib/results';
import {isStudent, useSession, type Profile} from '../lib/session';
import {useLocation} from '../lib/router';
import {forgetStudents} from '../lib/students';
import {serverNow, useNow} from '../lib/time';
import {keepTopicSigs, useProgress, useTopics} from '../lib/topics';
import {useEarned} from './Badges';
import {assignmentFor, assignmentState, useTaskHistory} from '../lib/tasks';

const DAY = 86_400_000;
// (What was just done, said at the top of the screen: only while the season is on.)
const AyanMoment = extra(() => import('./AyanMoment'));

/**
 * Kept from whatever page a student is on (nothing on screen): how far they are with each of their class's assignments
 * (lib/lead: started / done), so one who did it from a link straight to the topic or test isn't on the leader's
 * «not started» list; their own directory entry and picture for others (lib/people); the badges they have earned, and
 * the frames and banners those open. And what they sent without a connection and closed the app before it went
 * (lib/outbox): sent once the database is reachable again. From the teacher's pages: the topics' signatures, and that
 * the account is signed in here (lib/signins). And for the teacher's pages: whether this one's record has changed
 * (lib/students), and nothing of the students left here once it isn't a teacher's device.
 */
export default function WorkSync() {
  const session = useSession();
  // (Not the teacher, who has a profile too: they are not in the students' directory. Only with the profile as the
  // database has it now: this device's kept copy may be older.)
  const uid = session.live && isStudent(session) && !session.admin ? session.user!.uid : undefined;
  const cls = uid ? session.profile?.class : undefined;
  // The badges wait a moment after the page is up, and stay out of a test, an exam or a live quiz.
  const {path} = useLocation();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 3000);
    return () => clearTimeout(t);
  }, []);
  const busy = /^\/(test|live|print)(\/|$)/.test(path);
  // While the season is on, there is snow on the site's mark (components/Logo). (Also on a page left open since before it.)
  useNow(60_000);
  const winter = phase() === 'on';
  useEffect(() => void document.documentElement.toggleAttribute('data-winter', winter), [winter]);
  const teacher = session.live && session.admin;
  useEffect(() => (teacher ? keepTopicSigs() : undefined), [teacher]);
  useEffect(() => {
    if (teacher) void import('../lib/signins').then((m) => m.leaveSignIn()).catch(() => {});
  }, [teacher]);
  const notTeacher = session.ready && (!session.user || (session.live && !session.admin));
  useEffect(() => {
    if (notTeacher) void forgetStudents().catch(() => {});
  }, [notTeacher]);
  const signature = session.live && session.user && session.profile ? <Signature uid={session.user.uid} profile={session.profile} /> : null;
  if (!uid) return signature;
  return (
    <>
      {signature}
      <Unsent uid={uid} />
      {cls && <Marks uid={uid} cls={cls} />}
      <Mine uid={uid} profile={session.profile!} />
      {late && !busy && <Earned uid={uid} profile={session.profile!} />}
      {late && !busy && phase() && serverNow() >= startsAt && <Points uid={uid} cls={cls} away={!!(session.profile!.prefs?.profileHidden || session.profile!.prefs?.lbOff)} />}
    </>
  );
}

/** The record's signature, written a moment after it changes (and put right on opening): the teacher's pages read it again. */
function Signature({uid, profile}: {uid: string; profile: Profile}) {
  const sig = useMemo(() => sigOf(profile), [profile]);
  useEffect(() => {
    const t = setTimeout(() => {
      const at = ref(db, `fresh/${uid}/u`);
      get(at)
        .then((s) => (s.val() === sig ? undefined : set(at, sig)))
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [uid, sig]);
  return null;
}

/** What was left unsent on this phone (lib/outbox), sent each time the database is reachable. */
function Unsent({uid}: {uid: string}) {
  const up = useDbConnected();
  useEffect(() => {
    if (up) void flushKept(uid);
  }, [up, uid]);
  return null;
}

/**
 * The badges the student has earned, published on their profile (lib/people); and each special frame or banner that
 * has just opened to them noted with the time (lib/cosmetics), for the bell to say so.
 */
function Earned({uid, profile}: {uid: string; profile: Profile}) {
  const earned = useEarned(uid);
  const person = usePerson(uid);
  const sig = earned ? earned.all.join(',') : null;
  const published = person === null ? null : (person?.badges.join(',') ?? '');
  const hidden = !!profile.prefs?.profileHidden;
  useEffect(() => {
    if (sig === null || published === null || hidden || published === sig) return;
    syncMine(profile, sig ? sig.split(',') : []).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, published, hidden]);
  const noted = profile.prefs?.unlocked ?? {};
  const fresh = earned
    ? openKeys(earned.open, !!profile.lead)
        .filter((k) => !noted[k])
        .join(',')
    : '';
  useEffect(() => {
    if (!fresh) return;
    update(ref(db, `users/${uid}/prefs/unlocked`), Object.fromEntries(fresh.split(',').map((k) => [k, serverTimestamp()]))).catch(() => {});
  }, [fresh, uid]);
  return null;
}

/**
 * The season's points (lib/ayan), kept whenever there are more of them: what they open stays open. And the student's
 * place on their class's road, once a day and at each new level (`away`: taken off it). What was just done is said at the
 * top of the screen (components/AyanMoment).
 */
function Points({uid, cls, away}: {uid: string; cls?: string; away: boolean}) {
  const a = useAyan(uid, cls);
  const place = useMyPlace(uid, cls);
  // (By the points the database has: the rules compare them.)
  const should = away ? 0 : a ? placeNow(levelOf(a.saved)) : null;
  const move = place !== null && should !== null && place !== should && (away || should > 0) ? should : null;
  useEffect(() => {
    if (cls && move !== null) keepPlace(uid, cls, move).catch(() => {});
  }, [uid, cls, move]);
  const more = a?.full && a.points > a.saved ? a.points : 0;
  useEffect(() => {
    if (more) keepPoints(uid, more).catch(() => {});
  }, [uid, more]);
  if (phase() !== 'on') return null;
  return (
    <Suspense fallback={null}>
      <AyanMoment uid={uid} a={a} />
    </Suspense>
  );
}

/**
 * The student's own directory entry and picture for others (lib/people), kept as their profile is (the teacher's page
 * does it for everyone too, but only when it is opened).
 */
function Mine({uid, profile}: {uid: string; profile: Profile}) {
  const person = usePerson(uid);
  const pic = useLive(`pub/${uid}`, (v) => (v ?? {}) as {photo?: string; frame?: string});
  const hidden = !!profile.prefs?.profileHidden;
  const want = hidden ? null : entryOf(profile);
  const entry = want && JSON.stringify(want);
  const have = person === null ? null : person ? JSON.stringify(fieldsOf(person)) : '';
  useEffect(() => {
    if (have === null || (entry ?? '') === have) return;
    syncMine(profile).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, have]);
  // Their picture: while the profile is open (the podium's, for one hiding it, is the leaderboard's to keep).
  const wantPic = hidden ? undefined : pubOf(profile.photo, profile.frame);
  const picSig = JSON.stringify(wantPic ?? null);
  const havePic = pic === null ? null : JSON.stringify(pic.photo || pic.frame ? {...(pic.photo ? {photo: pic.photo} : {}), ...(pic.frame ? {frame: pic.frame} : {})} : null);
  useEffect(() => {
    if (wantPic === undefined || havePic === null || havePic === picSig) return;
    set(ref(db, `pub/${uid}`), wantPic).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picSig, havePic, uid]);
  return null;
}

function Marks({uid, cls}: {uid: string; cls: string}) {
  const now = useNow(60_000);
  const assignments = useAssignments();
  const topics = useTopics();
  const progress = useProgress(uid);
  const results = useMyResults();
  // (A test done before the weekly reset stays «done».)
  const history = useTaskHistory(uid, assignments);
  if (!assignments || !topics || !progress || !results || !history) return null;
  return (
    <>
      {assignments
        .filter((a) => a.due > now - 3 * DAY && assignmentFor(a, topics, cls))
        .map((a) => {
          const s = assignmentState(a, topics, progress, results, history);
          return <Mark key={a.id} cls={cls} aid={a.id} uid={uid} want={s.done ? 'done' : s.count > 0 ? 'started' : null} />;
        })}
    </>
  );
}

/** Keeps the student's own «started / done» of one assignment as it is. */
function Mark({cls, aid, uid, want}: {cls: string; aid: string; uid: string; want: Work | null}) {
  const have = useMyWork(cls, aid, uid);
  useEffect(() => {
    if (have === null || have === (want ?? '')) return;
    setMyWork(cls, aid, want).catch(() => {});
  }, [cls, aid, have, want]);
  return null;
}
