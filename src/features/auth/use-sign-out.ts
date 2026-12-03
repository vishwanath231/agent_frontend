import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./auth-context";

/**
 * Signs out and opens the login page. Plain /login (no ?next=): the next person to sign in lands on their own start
 * page, not on the page the previous user had open. `replace` keeps Back from returning to the private page (and
 * ProtectedRoute would send it to /login anyway).
 */
export function useSignOut() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    await logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);
}
