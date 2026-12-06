import { createContext, useContext } from "react";
import type { SessionUser } from "@/api/types";

export interface AuthContextValue {
  user: SessionUser | null;
  status: "loading" | "authenticated" | "anonymous" | "error";
  error: Error | null;
  login: (email: string, password: string) => Promise<SessionUser>;
  /** Demo sign-in to the server's configured demo account (no password); the same session as `login`. */
  demoLogin: (email: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  /** True after the user chose Sign out (as opposed to a session that expired or was never there). */
  signedOut: boolean;
  can: (perm: string) => boolean;
  hasRole: (...roles: string[]) => boolean;
  retry: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
