import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import { decideAccess } from '@/lib/access';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireTaskLead?: boolean;
  requireMember?: boolean;
  requireTerms?: boolean;
  requireProfile?: boolean;
}

/**
 * Route guard. All decisions live in `decideAccess` (src/lib/access.ts) so the role matrix is unit-tested:
 * workspace admins see everything; coordinators open admin routes with coordinator-scoped data and member
 * pages in preview mode; task leads open task-lead routes; members pass the terms → profile onboarding gates.
 */
export function ProtectedRoute({
  children,
  requireAdmin = false,
  requireTaskLead = false,
  requireMember = false,
  requireTerms = false,
  requireProfile = false,
}: ProtectedRouteProps) {
  const { user, isLoading, isAdmin, isTaskLead, isCoordinator, memberId, memberInfo } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  const decision = decideAccess(
    {
      isAuthenticated: !!user,
      isAdmin,
      isCoordinator,
      isTaskLead,
      hasMemberRecord: !!memberId,
      termsAccepted: !!memberInfo?.terms_accepted,
      profileCompleted: !!memberInfo?.profile_completed,
      currentPath: location.pathname,
    },
    { requireAdmin, requireTaskLead, requireMember, requireTerms, requireProfile },
  );

  if (decision.allowed === false) {
    return <Navigate to={decision.redirectTo} state={user ? undefined : { from: location }} replace />;
  }

  return <>{children}</>;
}
