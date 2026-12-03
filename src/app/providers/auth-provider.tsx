import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { onUnauthorized } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import { sseClient } from "@/api/sse-client";
import { AuthContext, type AuthContextValue } from "@/features/auth/auth-context";
import { fetchSession, login as apiLogin, logout as apiLogout } from "@/features/auth/api/auth-api";
import type { SessionUser } from "@/api/types";

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const session = useQuery({
    queryKey: queryKeys.session,
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: Infinity,
    retry: 1,
  });

  useEffect(
    () =>
      onUnauthorized(() => {
        sseClient.stop();
        qc.setQueryData(queryKeys.session, null);
      }),
    [qc],
  );

  const user = session.data ?? null;

  const login = useCallback(
    async (email: string, password: string) => {
      const u = await apiLogin(email, password);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
      qc.setQueryData<SessionUser | null>(queryKeys.session, u);
      return u;
    },
    [qc],
  );

  const logout = useCallback(async () => {
    sseClient.stop();
    try {
      await apiLogout();
    } finally {
      qc.clear();
      qc.setQueryData(queryKeys.session, null);
    }
  }, [qc]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status: session.isPending ? "loading" : session.isError ? "error" : user ? "authenticated" : "anonymous",
      error: session.error,
      login,
      logout,
      can: (p) => !!user?.permissions.includes(p),
      hasRole: (...roles) => !!user && roles.some((r) => user.roles.includes(r)),
      retry: () => void session.refetch(),
    }),
    [user, session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
