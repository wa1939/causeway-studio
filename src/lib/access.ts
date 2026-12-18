/** Pure access decisions for route guards — mirrored 1:1 by components/auth/ProtectedRoute.tsx and covered by scripts/test-roles.mjs. */

export interface AccessState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  isCoordinator: boolean;
  isTaskLead: boolean;
  hasMemberRecord: boolean;
  termsAccepted: boolean;
  profileCompleted: boolean;
  currentPath: string;
}

export interface AccessNeeds {
  requireAdmin?: boolean;
  requireTaskLead?: boolean;
  requireMember?: boolean;
  requireTerms?: boolean;
  requireProfile?: boolean;
}

export type AccessDecision = { allowed: true } | { allowed: false; redirectTo: string };

/**
 * Order matters and is deliberate:
 *  1. unauthenticated → /login
 *  2. workspace admins and coordinators may open every route (member pages in preview mode;
 *     admin pages with coordinator-scoped data). This does NOT make a coordinator a task lead:
 *     task-lead-only routes stay open here only because they are admin-shell routes, never because
 *     the coordinator role was widened — see the matrix in scripts/test-roles.mjs.
 *  3. task-lead routes need the task_lead role (unless privileged above)
 *  4. admin routes otherwise → /member
 *  5. member routes need a member record → /login
 *  6. onboarding gates: terms → /member/terms, then profile → /member/profile
 */
export function decideAccess(s: AccessState, n: AccessNeeds = {}): AccessDecision {
  if (!s.isAuthenticated) return { allowed: false, redirectTo: '/login' };
  if (s.isAdmin || s.isCoordinator) return { allowed: true };
  if (n.requireTaskLead && !s.isTaskLead) return { allowed: false, redirectTo: '/login' };
  if (n.requireAdmin) return { allowed: false, redirectTo: '/member' };
  if (n.requireMember && !s.hasMemberRecord) return { allowed: false, redirectTo: '/login' };
  if (n.requireMember) {
    if (n.requireTerms && !s.termsAccepted && s.currentPath !== '/member/terms') return { allowed: false, redirectTo: '/member/terms' };
    if (n.requireProfile && s.termsAccepted && !s.profileCompleted && s.currentPath !== '/member/profile') return { allowed: false, redirectTo: '/member/profile' };
  }
  return { allowed: true };
}

/** Where a user lands after sign-in, by role. Coordinators get their assigned-group view, not the whole program. */
export function postLoginPath(s: Pick<AccessState, 'isAdmin' | 'isCoordinator' | 'isTaskLead' | 'termsAccepted'> & { hasMemberRecord: boolean }): string {
  if (s.isAdmin) return '/admin';
  if (s.isCoordinator) return '/coordinator';
  if (s.isTaskLead) return '/task-lead';
  if (s.hasMemberRecord && !s.termsAccepted) return '/member/terms';
  return '/member';
}

/**
 * Data scope for member queries. `all` = admins; `assigned` = coordinators (only members whose
 * coordinator_ids contains them); `own` = everyone else (the member themself, enforced by RLS).
 */
export function memberScope(s: Pick<AccessState, 'isAdmin' | 'isCoordinator'>): 'all' | 'assigned' | 'own' {
  if (s.isAdmin) return 'all';
  if (s.isCoordinator) return 'assigned';
  return 'own';
}
