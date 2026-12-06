// Roles and permissions mirror app/core/security.py (Ch 19.2). The UI only hides what the API would refuse anyway;
// authorisation is always enforced by the backend.
import { ALL_SCREENS, canAccess, matchScreen } from "./screens";

export const ROLE_LABELS: Record<string, string> = {
  sales_exec: "Sales Executive",
  sales_head: "Sales Head",
  purchase_exec: "Purchase Executive",
  purchase_manager: "Purchase Manager",
  finance: "Finance",
  management: "Management",
  stores: "Stores",
  quality: "Quality",
  agent_operator: "Agent Operator",
  platform_admin: "Platform Admin",
  auditor: "Auditor",
};

export const roleLabel = (r: string) => ROLE_LABELS[r] ?? r.replace(/_/g, " ");

/** Demo identities from the seed data (app/seed.py). Shown only in development/demo mode. */
export const DEMO_IDENTITIES: { role: string; email: string; label: string }[] = [
  { role: "sales_exec", email: "sales.exec@company.example", label: "Sales Executive" },
  { role: "sales_head", email: "sales.head@company.example", label: "Sales Head" },
  { role: "purchase_exec", email: "purchase.exec@company.example", label: "Purchase Executive" },
  { role: "purchase_manager", email: "purchase.manager@company.example", label: "Purchase Manager" },
  { role: "finance", email: "finance@company.example", label: "Finance" },
  { role: "management", email: "md@company.example", label: "Management" },
  { role: "platform_admin", email: "admin@company.example", label: "Platform Admin" },
];

/**
 * Start page after sign-in and for "/" (owner decision 06-Dec-2026, replaces the per-role landing of P-05 §2): the
 * Approvals queue for everyone who may read approvals; otherwise the first sidebar page the user may open (Stores and
 * Quality: Procurement overview); Notifications as the last resort. Permissions come from the backend session.
 */
export function landingPath(roles: string[], permissions: string[]): string {
  if (permissions.includes("approvals.read")) return "/approvals";
  const first = ALL_SCREENS.find((s) => !s.devOnly && !s.navRoles && canAccess(s, permissions, roles));
  return first?.path ?? "/platform/notifications";
}

/** A `?next=` deep link is followed only to a same-site path the user may open (unknown paths fall through to 404). */
export function allowedNext(next: string | null, roles: string[], permissions: string[]): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith("/login")) return null;
  const m = matchScreen(next.split(/[?#]/)[0], ALL_SCREENS);
  return !m || canAccess(m.screen, permissions, roles) ? next : null;
}
