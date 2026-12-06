import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { onUnauthorized } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import { sseClient } from "@/api/sse-client";
import { AuthContext, type AuthContextValue } from "@/features/auth/auth-context";
import { demoLogin as apiDemoLogin, fetchSession, login as apiLogin, logout as apiLogout } from "@/features/auth/api/auth-api";
import { pauseDemoAutoSignIn, resumeDemoAutoSignIn } from "@/features/auth/demo-sign-in";
import type { SessionUser } from "@/api/types";

const SIGN_OUT_KEY = "auth.signedOutAt";

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [signedOut, setSignedOut] = useState(false);
  const session = useQuery({
    queryKey: queryKeys.session,
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: Infinity,
    retry: 1,
  });

  // Signed out: stop the stream, mark the session as gone, then drop every other cached response so the next person
  // to sign in never sees the previous user's data. The session query is updated in place, never removed, because
  // removing it would leave useQuery watching a query that no longer exists and the app would not re-render
  // (that was the "sign out does nothing" bug).
  const endSession = useCallback(() => {
    sseClient.stop();
    void qc.cancelQueries({ predicate: (q) => q.queryKey[0] !== "session" });
    qc.setQueryData<SessionUser | null>(queryKeys.session, null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
  }, [qc]);

  // A 401 from any call (expired or revoked session) ends the session here too; ProtectedRoute then sends the user
  // to /login with a link back.
  useEffect(() => onUnauthorized(endSession), [endSession]);

  // Signing out in one tab signs out the others: they re-check the session with the server.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SIGN_OUT_KEY) void qc.invalidateQueries({ queryKey: queryKeys.session });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [qc]);

  const user = session.data ?? null;

  // Every sign-in method starts from a clean cache: the previous user's responses never reach the next one.
  const startSession = useCallback(
    (u: SessionUser) => {
      setSignedOut(false);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
      qc.setQueryData<SessionUser | null>(queryKeys.session, u);
      return u;
    },
    [qc],
  );

  const login = useCallback(async (email: string, password: string) => startSession(await apiLogin(email, password)), [startSession]);

  const demoLogin = useCallback(
    async (email: string) => {
      const u = await apiDemoLogin(email);
      resumeDemoAutoSignIn();
      return startSession(u);
    },
    [startSession],
  );

  // The local session ends even if the server call fails (network error, session already expired).
  const logout = useCallback(async () => {
    // First, so neither this tab's login page nor another tab (told below) signs the demo account straight back in.
    pauseDemoAutoSignIn();
    sseClient.stop();
    try {
      await apiLogout();
    } catch {
      // Already signed out on the server, or unreachable: the cookie is HttpOnly, so ending the local session is all
      // the browser can do. Every later API call is still checked by the server.
    } finally {
      setSignedOut(true);
      endSession();
      try {
        localStorage.setItem(SIGN_OUT_KEY, String(Date.now()));
      } catch {
        // storage unavailable (private mode): other tabs find out at their next API call (401)
      }
    }
  }, [endSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status: session.isPending ? "loading" : session.isError ? "error" : user ? "authenticated" : "anonymous",
      error: session.error,
      login,
      demoLogin,
      logout,
      signedOut,
      can: (p) => !!user?.permissions.includes(p),
      hasRole: (...roles) => !!user && roles.some((r) => user.roles.includes(r)),
      retry: () => void session.refetch(),
    }),
    [user, session, login, demoLogin, logout, signedOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
