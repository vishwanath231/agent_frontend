// Screen inventory (Ch 7.2, 12.1) -> route, permission. Single source for the sidebar, breadcrumbs, global search
// and route guards. Detail screens are nested routes and do not appear in the sidebar.
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  FileText,
  GitCompareArrows,
  History,
  Inbox,
  LayoutDashboard,
  MailCheck,
  Mail,
  MailPlus,
  MessagesSquare,
  PackageSearch,
  ScrollText,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Target,
  Truck,
  Users,
  Award,
  Bot,
  Coins,
} from "lucide-react";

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
}

export interface NavSection {
  id: "sales" | "procurement" | "platform";
  label: string;
  screens: ScreenDef[];
}

export const NAV: NavSection[] = [
  {
    id: "sales",
    label: "Sales & CRM",
    screens: [
      { id: "UI-SA-01", label: "Overview", path: "/sales", icon: LayoutDashboard, perms: ["sales.read"] },
      { id: "UI-SA-02", label: "Customer enquiries", path: "/sales/enquiries", icon: Inbox, perms: ["sales.read"], keywords: "inbox mail" },
      { id: "UI-SA-03", label: "RFQ management", path: "/sales/rfqs", icon: ClipboardList, perms: ["sales.read"], keywords: "quote pack 360" },
      { id: "UI-SA-04", label: "Customers", path: "/sales/customers", icon: Building2, perms: ["sales.read"] },
      { id: "UI-SA-05", label: "Opportunities", path: "/sales/opportunities", icon: Target, perms: ["sales.read"], keywords: "pipeline kanban" },
      { id: "UI-SA-06", label: "Quotations", path: "/sales/quotations", icon: FileText, perms: ["sales.read"], keywords: "quote builder" },
      { id: "UI-SA-07", label: "Inventory availability", path: "/sales/inventory", icon: Boxes, perms: ["sales.read"], keywords: "stock" },
      { id: "UI-SA-08", label: "Communications", path: "/sales/communications", icon: MessagesSquare, perms: ["sales.read"], keywords: "drafts follow-up" },
      { id: "UI-SA-09", label: "Activity", path: "/sales/activity", icon: History, perms: ["sales.read"], keywords: "timeline history" },
      { id: "UI-SA-10", label: "Reports", path: "/sales/reports", icon: BarChart3, perms: ["sales.read"] },
    ],
  },
  {
    id: "procurement",
    label: "Procurement & Supplier",
    screens: [
      { id: "UI-PR-01", label: "Overview", path: "/procurement", icon: LayoutDashboard, perms: ["procurement.read"] },
      { id: "UI-PR-02", label: "Material shortages", path: "/procurement/shortages", icon: PackageSearch, perms: ["procurement.read"] },
      { id: "UI-PR-03", label: "Purchase requisitions", path: "/procurement/requisitions", icon: ClipboardList, perms: ["procurement.read"], keywords: "PR" },
      { id: "UI-PR-04", label: "Suppliers", path: "/procurement/suppliers", icon: Users, perms: ["procurement.read"], keywords: "vendor directory scorecard" },
      { id: "UI-PR-06", label: "RFQ management", path: "/procurement/rfqs", icon: MailPlus, perms: ["procurement.read"] },
      { id: "UI-PR-07", label: "Supplier quotations", path: "/procurement/quotations", icon: FileSearch, perms: ["procurement.read"], keywords: "extraction parse failure review" },
      { id: "UI-PR-08", label: "Quotation comparison", path: "/procurement/comparisons", icon: GitCompareArrows, perms: ["procurement.read"], keywords: "landed cost score" },
      { id: "UI-PR-09", label: "Recommendations & selection", path: "/procurement/selection", icon: Award, perms: ["procurement.read"], keywords: "AP-SUP-SELECT" },
      { id: "UI-PR-10", label: "Purchase orders", path: "/procurement/purchase-orders", icon: ShoppingCart, perms: ["procurement.read"], keywords: "PO" },
      { id: "UI-PR-12", label: "PO tracking", path: "/procurement/tracking", icon: Truck, perms: ["procurement.read"], keywords: "ETA delay" },
      { id: "UI-PR-13", label: "Communications", path: "/procurement/communications", icon: Mail, perms: ["procurement.read"], keywords: "supplier mail thread" },
      { id: "UI-PR-14", label: "Execution history", path: "/procurement/executions", icon: ScrollText, perms: ["agents.read"], roles: ["agent_operator", "platform_admin", "purchase_manager", "management", "auditor"], keywords: "procurement assistant runs" },
    ],
  },
  {
    id: "platform",
    label: "Platform",
    screens: [
      { id: "UI-PL-02", label: "Approvals", path: "/platform/approvals", icon: ClipboardCheck, perms: ["approvals.read"] },
      { id: "UI-PL-04", label: "Agent monitor", path: "/platform/agents", icon: Bot, perms: ["agents.read"], keywords: "tasks workflows trace D-AGT" },
      { id: "PROPOSED-OPS-COST", label: "Operations & cost", path: "/platform/operations", icon: Coins, perms: ["agents.read"], keywords: "AI spend tokens model usage LLM budget" },
      { id: "UI-PL-05", label: "Audit log", path: "/platform/audit", icon: ShieldCheck, perms: ["audit.read"] },
      { id: "UI-PL-07", label: "Notifications", path: "/platform/notifications", icon: Bell, perms: [] },
      { id: "UI-PL-06", label: "Admin & policies", path: "/platform/admin", icon: Settings2, perms: ["policies.read"], keywords: "bands weights emergency stop skills" },
      { id: "UI-PL-08", label: "Mail simulator", path: "/platform/mail-simulator", icon: MailCheck, perms: ["mail.simulate"], keywords: "demo inject email" },
    ],
  },
];

export const ALL_SCREENS = NAV.flatMap((s) => s.screens.map((sc) => ({ ...sc, section: s.label })));

export function canAccess(screen: Pick<ScreenDef, "perms" | "roles">, permissions: string[], roles: string[]): boolean {
  const permOk = screen.perms.length === 0 || screen.perms.some((p) => permissions.includes(p));
  const roleOk = !screen.roles || screen.roles.some((r) => roles.includes(r));
  return permOk && roleOk;
}
