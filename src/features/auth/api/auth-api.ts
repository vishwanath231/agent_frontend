import { api, setCsrfToken } from "@/api/client";
import { ApiError } from "@/api/error-mapper";
import type { DemoAccount, SessionResponse, SessionUser, SystemInfo } from "@/api/types";

/** API-02. Returns null when there is no valid session (401). */
export async function fetchSession(signal?: AbortSignal): Promise<SessionUser | null> {
  try {
    const r = await api.get<SessionResponse>("/api/v1/auth/me", { signal });
    setCsrfToken(r.csrf_token);
    return r.user;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

/** API-01 demo login (local users). */
export async function login(email: string, password: string): Promise<SessionUser> {
  const r = await api.post<SessionResponse>("/api/v1/auth/login", { email, password });
  setCsrfToken(r.csrf_token);
  return r.user;
}

/** Whether the server offers demo sign-in and for which account. The server checks the account in its database. */
export const fetchDemoAccount = (signal?: AbortSignal) => api.get<DemoAccount>("/api/v1/auth/demo", { signal });

/**
 * Demo sign-in: the server opens an ordinary session (cookie + CSRF token) for its configured demo account. Sends only
 * the e-mail the server reported; no password exists in the browser for it.
 */
export async function demoLogin(email: string): Promise<SessionUser> {
  const r = await api.post<SessionResponse>("/api/v1/auth/demo-login", { email });
  setCsrfToken(r.csrf_token);
  return r.user;
}

export async function logout(): Promise<void> {
  try {
    await api.post("/api/v1/auth/logout");
  } finally {
    setCsrfToken(null);
  }
}

/** Self-service password change: the current password plus a new one that meets the server's rules. */
export const changePassword = (current_password: string, new_password: string) =>
  api.post<{ ok: boolean; other_sessions_revoked: number }>("/api/v1/auth/password", { current_password, new_password });

export const fetchSystemInfo = (signal?: AbortSignal) => api.get<SystemInfo>("/api/v1/system/info", { signal });
