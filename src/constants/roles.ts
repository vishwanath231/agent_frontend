// Roles and permissions mirror app/core/security.py (Ch 19.2). The UI only hides what the API would refuse anyway;
// authorisation is always enforced by the backend.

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
 * Role landing (P-05 §2, UI-PL-01): sales roles and management -> Sales dashboard; purchase roles -> Procurement
 * dashboard; approval-focused roles (finance) -> Approval queue; admin/operator -> Agent monitor.
 */
export function landingPath(roles: string[], permissions: string[]): string {
  const has = (r: string) => roles.includes(r);
  if (has("platform_admin") || has("agent_operator")) return "/platform/agents";
  if (has("sales_exec") || has("sales_head") || has("management")) return "/sales";
  if (has("purchase_exec") || has("purchase_manager") || has("stores") || has("quality")) return "/procurement";
  if (has("finance")) return "/platform/approvals";
  if (has("auditor")) return "/platform/audit";
  if (permissions.includes("approvals.read")) return "/platform/approvals";
  return "/platform/notifications";
}
