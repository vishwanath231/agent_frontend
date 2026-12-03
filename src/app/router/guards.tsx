import { useCallback, type ReactNode } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { canAccess } from "@/constants/screens";
import { landingPath } from "@/constants/roles";
import { AppLoader } from "@/components/feedback/app-loader";
import { ErrorState } from "@/components/feedback/states";
import { Forbidden } from "@/app/errors/route-error-boundary";
import { SseBridge } from "@/app/providers/sse-bridge";

/** Requires a session. The backend remains the authority: every API call is checked server-side as well. */
export function ProtectedRoute() {
  const { status, error, retry, signedOut } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  const go = useCallback((to: string) => navigate(to), [navigate]);
  if (status === "loading") return <AppLoader />;
  if (status === "error")
    return (
      <div className="grid min-h-svh place-items-center p-6">
        <ErrorState error={error} onRetry={retry} />
      </div>
    );
  if (status === "anonymous") {
    // After Sign out: plain /login, so the next person lands on their own start page. Otherwise (expired session, a
    // bookmarked link): come back to the page after signing in. LoginPage only accepts same-site paths for `next`.
    const back = !signedOut && loc.pathname !== "/" ? `?next=${encodeURIComponent(loc.pathname + loc.search)}` : "";
    return <Navigate to={`/login${back}`} replace />;
  }
  return (
    <>
      <SseBridge onNavigate={go} />
      <Outlet />
    </>
  );
}

/** Hides screens the role cannot use. Not a security boundary on its own (the API enforces RBAC). */
export function RequireAccess({ perms, roles, label, children }: { perms: string[]; roles?: string[]; label?: string; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return null;
  if (!canAccess({ perms, roles }, user.permissions, user.roles)) return <Forbidden what={label} />;
  return <>{children}</>;
}

export function LandingRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={landingPath(user.roles, user.permissions)} replace />;
}
