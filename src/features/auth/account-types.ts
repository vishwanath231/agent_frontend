import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Bot, Building2, FileSearch, Handshake, Landmark, PackageCheck, ShieldCheck, ShoppingCart, TrendingUp, Warehouse } from "lucide-react";

/**
 * Account types on the sign-in page: the roles configured in agent-backend (app/core/security.py, ROLES), described
 * publicly. Role information only, never account records or credentials. Choosing one grants nothing: permissions
 * always come from the signed-in account's backend session. The summaries restate the backend permission matrix.
 */
export interface AccountType {
  role: string;
  name: string;
  description: string;
  permissions: string;
  icon: LucideIcon;
  /** The administrator card: first, selected by default, visually primary. */
  featured?: boolean;
}

export const ACCOUNT_TYPES: AccountType[] = [
  {
    role: "platform_admin",
    name: "Administrator",
    description: "Complete application management and business approval authority.",
    permissions: "Every module and action · any approval at every stage · all master data · settings · audit log",
    icon: ShieldCheck,
    featured: true,
  },
  {
    role: "sales_head",
    name: "Sales Head",
    description: "Leads sales and approves quotations.",
    permissions: "All sales records, costs and margins · quotation approvals · customer and item data",
    icon: TrendingUp,
  },
  {
    role: "sales_exec",
    name: "Sales Executive",
    description: "Handles enquiries, quotations and follow-ups.",
    permissions: "Own enquiries and quotations · approvals assigned to the role",
    icon: Handshake,
  },
  {
    role: "purchase_manager",
    name: "Purchase Manager",
    description: "Runs procurement and approves supplier decisions.",
    permissions: "All procurement · supplier and PO approvals · goods receipts · supplier, item and stock data",
    icon: PackageCheck,
  },
  {
    role: "purchase_exec",
    name: "Purchase Executive",
    description: "Raises RFQs, compares quotations, tracks orders.",
    permissions: "Requisitions, RFQs and purchase orders · approvals assigned to the role",
    icon: ShoppingCart,
  },
  {
    role: "finance",
    name: "Finance",
    description: "Credit, prices and financial approvals.",
    permissions: "Sales and procurement (read) · financial approvals and overrides · credit, price and FX data",
    icon: Landmark,
  },
  {
    role: "management",
    name: "Management",
    description: "Business oversight with approval authority.",
    permissions: "Sales and procurement (read) · approvals · financial policies · emergency stop · audit log",
    icon: Building2,
  },
  {
    role: "stores",
    name: "Stores",
    description: "Receives goods and keeps stock current.",
    permissions: "Procurement (read) · goods receipts · stock data",
    icon: Warehouse,
  },
  {
    role: "quality",
    name: "Quality",
    description: "Reviews procurement records.",
    permissions: "Procurement (read only)",
    icon: BadgeCheck,
  },
  {
    role: "agent_operator",
    name: "Agent Operator",
    description: "Monitors and controls the agents.",
    permissions: "Agent monitor and controls · emergency stop · business data and approvals (view only)",
    icon: Bot,
  },
  {
    role: "auditor",
    name: "Auditor",
    description: "Independent read-only review.",
    permissions: "Read-only across modules · audit log and chain verification",
    icon: FileSearch,
  },
];

export const DEFAULT_ACCOUNT_TYPE = "platform_admin";

/**
 * "Remember my email on this device": the user's own email addresses only, never a password. `email`/`role` are the
 * last sign-in; `accounts` maps each account type the signed-in user really holds (backend session) to that email, so
 * choosing the card fills it again.
 */
const REMEMBER_KEY = "login.remembered";
export interface Remembered {
  email: string;
  role: string;
  accounts: Record<string, string>;
}

const isType = (r: unknown): r is string => typeof r === "string" && ACCOUNT_TYPES.some((t) => t.role === r);

export function readRemembered(): Remembered | null {
  try {
    const v = JSON.parse(localStorage.getItem(REMEMBER_KEY) ?? "null") as { email?: unknown; role?: unknown; accounts?: unknown } | null;
    if (!v || typeof v.email !== "string" || !v.email) return null;
    const accounts: Record<string, string> = {};
    if (v.accounts && typeof v.accounts === "object")
      for (const [r, e] of Object.entries(v.accounts as Record<string, unknown>)) if (isType(r) && typeof e === "string" && e) accounts[r] = e;
    return { email: v.email, role: isType(v.role) ? v.role : DEFAULT_ACCOUNT_TYPE, accounts };
  } catch {
    return null;
  }
}

/** After a successful sign-in with "Remember" ticked: the email, for every account type the user holds. */
export function rememberSignIn(email: string, role: string, heldRoles: string[]) {
  const accounts = { ...(readRemembered()?.accounts ?? {}) };
  for (const r of heldRoles) if (isType(r)) accounts[r] = email;
  writeRemembered({ email, role, accounts });
}

export function writeRemembered(value: Remembered | null) {
  try {
    if (value) localStorage.setItem(REMEMBER_KEY, JSON.stringify(value));
    else localStorage.removeItem(REMEMBER_KEY);
  } catch {
    // storage unavailable (private mode): nothing is remembered
  }
}

/**
 * A sign-in saved privately in the browser's password manager (Credential Management API; Chrome and Edge). The browser
 * returns it, or shows its own account chooser, or nothing when none is saved or the user cancels. Never stored here.
 */
export async function savedSignIn(): Promise<{ id: string; password: string } | null> {
  if (!("PasswordCredential" in window) || !window.isSecureContext || !navigator.credentials?.get) return null;
  try {
    const c = (await navigator.credentials.get({ password: true, mediation: "optional" } as CredentialRequestOptions)) as { id?: unknown; password?: unknown } | null;
    return c && typeof c.id === "string" && typeof c.password === "string" && c.password ? { id: c.id, password: c.password } : null;
  } catch {
    return null;
  }
}

/** After a successful sign-in: offer the credentials to the browser's password manager (the browser asks the user). */
export function offerToPasswordManager(email: string, password: string, name?: string) {
  const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string; name?: string }) => Credential }).PasswordCredential;
  if (!PC || !window.isSecureContext || !navigator.credentials?.store) return;
  try {
    void navigator.credentials.store(new PC({ id: email, password, name })).catch(() => undefined);
  } catch {
    // unsupported or refused: the browser's own save prompt still applies
  }
}
