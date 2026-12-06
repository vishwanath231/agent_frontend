// Screen inventory (Ch 7.2, 12.1) -> route, permission. Single source for the sidebar, breadcrumbs, global search
// and route guards. Detail screens are nested routes and do not appear in the sidebar.
//
// Stage 3 consolidation (docs/screen-coverage.md, docs/route-migration.md): one sidebar item per work queue or record
// type. Every documented screen id is kept: either on a sidebar item (`id`) or on the view / tab that now hosts it
// (`hosts`), so traceability from the implementation document to the console is preserved.
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Database,
  FileText,
  Gauge,
  Inbox,
  Mail,
  LayoutDashboard,
  MailCheck,
  MailPlus,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Target,
  Users,
  Workflow,
} from "lucide-react";

/** A documented screen that is now a view, tab or dialog of a sidebar screen. `path` opens it directly. */
export interface HostedScreen {
  id: string;
  label: string;
  path: string;
  keywords?: string;
}

export interface ScreenDef {
  id: string; // documented screen id (UI-SA-xx, UI-PR-xx, UI-PL-xx)
  label: string;
  path: string;
  icon: LucideIcon;
  /** Any one of these permissions grants access (backend permission names). */
  perms: string[];
  /** Optional role restriction on top of permissions. */
  roles?: string[];
  keywords?: string;
  /** Shown in the sidebar only in development, test and demo builds (the server refuses the feature elsewhere). */
  devOnly?: boolean;
  /** Sidebar-only role restriction: the route stays reachable by permission (e.g. a "Simulate email" button). */
  navRoles?: string[];
  hosts?: HostedScreen[];
  /** Detail routes outside `path` that belong to this item (highlight it, and breadcrumb under it), with their crumb label. */
  also?: Record<string, string>;
}

export interface NavSection {
  id: "work" | "sales" | "procurement" | "masterdata" | "platform";
  /** No label: the section is a top-level shortcut (Approvals). */
  label?: string;
  screens: ScreenDef[];
}

export const NAV: NavSection[] = [
  {
    id: "work",
    screens: [
      {
        id: "UI-PL-02", label: "Approvals", path: "/approvals", icon: ClipboardCheck, perms: ["approvals.read"], keywords: "approve decide waiting for me AP-",
        // The queue moved to /approvals (default landing page); approval detail pages keep /platform/approvals/:id. "" = no extra crumb.
        also: { "/platform/approvals": "" },
      },
    ],
  },
  {
    id: "sales",
    label: "Sales & CRM",
    screens: [
      { id: "UI-SA-01", label: "Overview", path: "/sales", icon: LayoutDashboard, perms: ["sales.read"], keywords: "dashboard D-SAL" },
      {
        id: "UI-SA-02", label: "Enquiries", path: "/sales/enquiries", icon: Inbox, perms: ["sales.read"], keywords: "inbox mail customer enquiry",
        hosts: [
          { id: "UI-SA-03", label: "Open customer RFQs", path: "/sales/enquiries?view=open_rfqs", keywords: "RFQ management quote pack 360" },
          { id: "UI-SA-07", label: "Inventory availability", path: "/sales/enquiries?view=open_rfqs", keywords: "stock available promise (panel on each enquiry and quotation)" },
        ],
      },
      {
        id: "UI-SA-06", label: "Quotations", path: "/sales/quotations", icon: FileText, perms: ["sales.read"], keywords: "quote builder",
        hosts: [
          { id: "UI-SA-08", label: "Quotation follow-ups", path: "/sales/quotations?view=followups", keywords: "communications drafts follow-up T+3 T+7 AP-FUP-SEND" },
        ],
      },
      { id: "UI-SA-05", label: "Pipeline", path: "/sales/opportunities", icon: Target, perms: ["sales.read"], keywords: "opportunities kanban stage won lost" },
      {
        id: "UI-SA-04", label: "Customers", path: "/sales/customers", icon: Building2, perms: ["sales.read"], keywords: "customer 360 history",
        hosts: [{ id: "UI-SA-09", label: "Activity history", path: "/sales/customers", keywords: "timeline audit (Activity tab of every enquiry, quotation and customer)" }],
      },
      { id: "UI-SA-10", label: "Reports", path: "/sales/reports", icon: BarChart3, perms: ["sales.read"], keywords: "pipeline pending lost daily activity" },
    ],
  },
  {
    id: "procurement",
    label: "Procurement",
    screens: [
      { id: "UI-PR-01", label: "Overview", path: "/procurement", icon: LayoutDashboard, perms: ["procurement.read"], keywords: "dashboard D-PRC" },
      {
        id: "UI-PR-03", label: "Requisitions", path: "/procurement/requisitions", icon: ClipboardList, perms: ["procurement.read"], keywords: "PR purchase requisition",
        hosts: [{ id: "UI-PR-02", label: "Material shortages", path: "/procurement/requisitions?tab=shortages", keywords: "shortage inventory demand" }],
      },
      {
        id: "UI-PR-06", label: "RFQs", path: "/procurement/rfqs", icon: MailPlus, perms: ["procurement.read"], keywords: "RFQ management supplier request",
        also: { "/procurement/quotations": "Supplier quotations", "/procurement/comparisons": "Comparisons" },
        hosts: [
          { id: "UI-PR-07", label: "Supplier quotations to review", path: "/procurement/rfqs?view=quotes_to_review", keywords: "extraction parse failure conflict review" },
          { id: "UI-PR-08", label: "Quotation comparisons", path: "/procurement/rfqs?view=comparisons", keywords: "landed cost score recommendation" },
          { id: "UI-PR-09", label: "Supplier selection", path: "/procurement/rfqs?view=comparisons", keywords: "AP-SUP-SELECT select supplier (dialog on the comparison)" },
          { id: "UI-PR-13", label: "Supplier communications", path: "/procurement/rfqs", keywords: "supplier mail thread reminders (Emails and Reminders tabs)" },
        ],
      },
      {
        id: "UI-PR-10", label: "Purchase orders", path: "/procurement/purchase-orders", icon: ShoppingCart, perms: ["procurement.read"], keywords: "PO",
        also: { "/procurement/delays": "Delays" },
        hosts: [
          { id: "UI-PR-12", label: "PO tracking and delays", path: "/procurement/purchase-orders?view=delays", keywords: "ETA delay late confirmation" },
        ],
      },
      { id: "UI-PR-04", label: "Suppliers", path: "/procurement/suppliers", icon: Users, perms: ["procurement.read"], keywords: "vendor directory scorecard 360 UI-PR-05" },
      { id: "UI-PR-01:reports", label: "Reports", path: "/procurement/reports", icon: BarChart3, perms: ["procurement.read"], keywords: "pending RFQ PO supplier performance price variation" },
    ],
  },
  {
    id: "masterdata",
    label: "Master data",
    screens: [
      {
        // Standalone operation (owner decision 05-Dec-2026: no ERP). Read follows the data's own permissions; changes need a
        // masterdata.*_write permission held by business owners (the server decides; the screen only reflects it).
        id: "PROPOSED-MDM", label: "Master data", path: "/master-data", icon: Database, perms: ["sales.read", "procurement.read"],
        keywords: "customers items materials suppliers stock inventory price list FX rates credit BOM routing import export template",
      },
    ],
  },
  {
    id: "platform",
    label: "Admin",
    screens: [
      {
        id: "UI-PL-04", label: "Agent monitor", path: "/platform/agents", icon: Bot, perms: ["agents.read"], keywords: "tasks workflows trace D-AGT events jobs daily summary",
        hosts: [
          { id: "UI-PR-14", label: "Procurement assistant history", path: "/platform/agents?agent=AG-04", keywords: "execution history runs" },
        ],
      },
      {
        // PROPOSED: read-only diagrams of the agents, skills, tools and workflows as implemented, and of one run's
        // execution from its persisted records (agent-backend /api/v1/flow).
        id: "PROPOSED-AGENT-FLOW", label: "Agent Flow", path: "/platform/agent-flow", icon: Workflow, perms: ["agents.read"],
        keywords: "diagram flow graph map skills tools workflow cross-agent handoff execution path visualisation",
      },
      {
        // Restored as its own screen (originally b700c33): aggregate operations, model usage and cost, gateway and health.
        id: "PROPOSED-OPS-COST", label: "Operations & cost", path: "/platform/operations", icon: Gauge, perms: ["agents.read"],
        keywords: "AI spend tokens model usage LLM budget gateway LiteLLM health operations cost",
      },
      {
        // The mailboxes the user may read (server-filtered). Sidebar item for platform admins only; other roles open mail
        // from the record's Emails tab, so their navigation is unchanged. Route access is by permission for everyone.
        id: "PROPOSED-MAILBOXES", label: "Mailboxes", path: "/platform/mail", icon: Mail, perms: ["mail.simulate", "sales.read", "procurement.read"],
        keywords: "mail inbox outbox threads sales purchase mailbox", navRoles: ["platform_admin"],
      },
      { id: "UI-PL-05", label: "Audit log", path: "/platform/audit", icon: ShieldCheck, perms: ["audit.read"], keywords: "hash chain" },
      { id: "UI-PL-06", label: "Settings", path: "/platform/admin", icon: Settings2, perms: ["policies.read"], keywords: "admin policies bands weights emergency stop skills" },
      {
        id: "UI-PL-08", label: "Mail simulator", path: "/platform/mail-simulator", icon: MailCheck, perms: ["mail.simulate"], keywords: "demo inject email",
        devOnly: true, navRoles: ["platform_admin", "agent_operator"],
      },
    ],
  },
];

/** Routed screens without a sidebar item (reached from the top bar or from records). */
export const UNLISTED: (ScreenDef & { section: string })[] = [
  { id: "UI-PL-07", label: "Notifications", path: "/platform/notifications", icon: Bell, perms: [], section: "Admin", keywords: "bell alerts" },
];

export const ALL_SCREENS = NAV.flatMap((s) => s.screens.map((sc) => ({ ...sc, section: s.label ?? "Work" })));

/** Everything global search can open: sidebar screens, unlisted screens and the views / tabs that host retired screens. */
export const SEARCH_SCREENS = [
  ...ALL_SCREENS.map((s) => ({ id: s.id, label: s.label, path: s.path, icon: s.icon, perms: s.perms, roles: s.roles, keywords: s.keywords, section: s.section })),
  ...UNLISTED.map((s) => ({ id: s.id, label: s.label, path: s.path, icon: s.icon, perms: s.perms, roles: s.roles, keywords: s.keywords, section: s.section })),
  ...ALL_SCREENS.flatMap((s) => (s.hosts ?? []).map((h) => ({ ...h, icon: s.icon, perms: s.perms, roles: s.roles, section: s.section }))),
];

/** The sidebar item a path belongs to (longest prefix wins), and the prefix that matched (`path` or an `also` key). */
export function matchScreen<T extends Pick<ScreenDef, "path" | "also">>(pathname: string, screens: T[]): { screen: T; prefix: string } | null {
  let best: { screen: T; prefix: string } | null = null;
  for (const s of screens) {
    for (const prefix of [s.path, ...Object.keys(s.also ?? {})]) {
      const match = pathname === prefix || pathname.startsWith(`${prefix}/`);
      if (match && (!best || prefix.length > best.prefix.length)) best = { screen: s, prefix };
    }
  }
  return best;
}

export function canAccess(screen: Pick<ScreenDef, "perms" | "roles">, permissions: string[], roles: string[]): boolean {
  const permOk = screen.perms.length === 0 || screen.perms.some((p) => permissions.includes(p));
  const roleOk = !screen.roles || screen.roles.some((r) => roles.includes(r));
  return permOk && roleOk;
}

/** Sidebar visibility: route access plus the sidebar-only rules (dev-only items, navRoles). */
export function showInNav(screen: ScreenDef, permissions: string[], roles: string[], env: string | null | undefined): boolean {
  if (!canAccess(screen, permissions, roles)) return false;
  if (screen.devOnly && !["development", "test", "demo"].includes(env ?? "")) return false;
  return !screen.navRoles || screen.navRoles.some((r) => roles.includes(r));
}
