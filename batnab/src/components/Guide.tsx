import {Suspense, useEffect} from 'react';
import {extra} from '../lib/extra';
import {guideHidden, openGuide, useGuideOpen, type GuideRole} from '../lib/guide';
import {useLocation} from '../lib/router';
import {isStudent, useSession} from '../lib/session';

const GuideDialog = extra(() => import('./GuideDialog'));

/** Who the guide is for right now (null for an account that can't use the site). */
export function useGuideRole(): GuideRole | null {
  const session = useSession();
  if (!session.ready) return null;
  if (session.admin) return 'teacher';
  if (isStudent(session)) return 'student';
  return session.user ? null : 'guest';
}

/** Opens the welcome guide on the front page the first time (never in the middle of a test), and shows it when asked. */
export default function GuideHost() {
  const role = useGuideRole();
  const {path} = useLocation();
  const open = useGuideOpen();

  useEffect(() => {
    if (!role || role === 'guest') return;
    if ((path === '/' || path === '/admin') && !guideHidden(role)) openGuide();
  }, [role, path]);

  if (!open || !role) return null;
  return (
    <Suspense fallback={null}>
      <GuideDialog key={role} role={role} />
    </Suspense>
  );
}
