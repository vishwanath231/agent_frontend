import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { createBrowserRouter, Navigate, useParams, type RouteObject } from "react-router-dom";
import { AppLayout } from "@/app/layouts/app-layout";
import { NotFound, RouterErrorElement } from "@/app/errors/route-error-boundary";
import { LandingRedirect, ProtectedRoute, RequireAccess } from "./guards";
import { ALL_SCREENS, UNLISTED } from "@/constants/screens";
import {
  Redirect, SalesFollowupResolver, SupplierFollowupResolver, procurementCommunications, procurementTracking,
  salesActivity, salesCommunications, withQuery,
} from "./legacy-redirects";

// Route-level code splitting: each screen module is its own chunk.
function page<M extends Record<string, unknown>>(loader: () => Promise<M>, name: keyof M): LazyExoticComponent<ComponentType> {
  return lazy(() => loader().then((m) => ({ default: m[name] as ComponentType })));
}

const P = {
  login: page(() => import("@/features/auth/pages/login-page"), "LoginPage"),
  // Sales
  salesDashboard: page(() => import("@/features/sales/dashboard/pages/sales-dashboard-page"), "SalesDashboardPage"),
  enquiries: page(() => import("@/features/sales/enquiries/pages/enquiry-inbox-page"), "EnquiryInboxPage"),
  enquiry: page(() => import("@/features/sales/enquiries/pages/enquiry-360-page"), "Enquiry360Page"),
  customers: page(() => import("@/features/sales/customers/pages/customers-page"), "CustomersPage"),
  customer: page(() => import("@/features/sales/customers/pages/customer-detail-page"), "CustomerDetailPage"),
  opportunities: page(() => import("@/features/sales/opportunities/pages/pipeline-page"), "PipelinePage"),
  quotations: page(() => import("@/features/sales/quotations/pages/quotations-page"), "QuotationsPage"),
  quotation: page(() => import("@/features/sales/quotations/pages/quote-builder-page"), "QuoteBuilderPage"),
  salesReports: page(() => import("@/features/sales/reports/pages/sales-reports-page"), "SalesReportsPage"),
  // Procurement
  procDashboard: page(() => import("@/features/procurement/dashboard/pages/procurement-dashboard-page"), "ProcurementDashboardPage"),
  requisitions: page(() => import("@/features/procurement/requisitions/pages/requisitions-page"), "RequisitionsPage"),
  requisition: page(() => import("@/features/procurement/requisitions/pages/requisition-detail-page"), "RequisitionDetailPage"),
  suppliers: page(() => import("@/features/procurement/suppliers/pages/suppliers-page"), "SuppliersPage"),
  supplier: page(() => import("@/features/procurement/suppliers/pages/supplier-360-page"), "Supplier360Page"),
  procRfqs: page(() => import("@/features/procurement/rfqs/pages/rfqs-page"), "RfqsPage"),
  procRfq: page(() => import("@/features/procurement/rfqs/pages/rfq-detail-page"), "RfqDetailPage"),
  supplierQuotes: page(() => import("@/features/procurement/quotations/pages/quote-review-page"), "QuoteReviewPage"),
  comparison: page(() => import("@/features/procurement/comparison/pages/comparison-page"), "ComparisonPage"),
  purchaseOrders: page(() => import("@/features/procurement/purchase-orders/pages/purchase-orders-page"), "PurchaseOrdersPage"),
  purchaseOrder: page(() => import("@/features/procurement/purchase-orders/pages/purchase-order-detail-page"), "PurchaseOrderDetailPage"),
  delay: page(() => import("@/features/procurement/tracking/pages/delay-detail-page"), "DelayDetailPage"),
  procReports: page(() => import("@/features/procurement/reports/pages/procurement-reports-page"), "ProcurementReportsPage"),
  masterData: page(() => import("@/features/master-data/pages/master-data-page"), "MasterDataPage"),
  // Platform
  approvals: page(() => import("@/features/platform/approvals/pages/approval-queue-page"), "ApprovalQueuePage"),
  approval: page(() => import("@/features/platform/approvals/pages/approval-detail-page"), "ApprovalDetailPage"),
  agents: page(() => import("@/features/platform/agent-monitor/pages/agent-monitor-page"), "AgentMonitorPage"),
  task: page(() => import("@/features/platform/agent-monitor/pages/task-detail-page"), "TaskDetailPage"),
  workflow: page(() => import("@/features/platform/agent-monitor/pages/workflow-detail-page"), "WorkflowDetailPage"),
  trace: page(() => import("@/features/platform/agent-monitor/pages/trace-page"), "TracePage"),
  agentFlow: page(() => import("@/features/platform/agent-flow/pages/agent-flow-page"), "AgentFlowPage"),
  audit: page(() => import("@/features/platform/audit/pages/audit-log-page"), "AuditLogPage"),
  admin: page(() => import("@/features/platform/admin/pages/admin-page"), "AdminPage"),
  skill: page(() => import("@/features/platform/admin/pages/skill-detail-page"), "SkillDetailPage"),
  notifications: page(() => import("@/features/platform/notifications/pages/notifications-page"), "NotificationsPage"),
  mailSim: page(() => import("@/features/platform/mail-simulator/pages/mail-simulator-page"), "MailSimulatorPage"),
  mailboxes: page(() => import("@/features/platform/mail/pages/mailboxes-page"), "MailboxesPage"),
  operations: page(() => import("@/features/platform/operations/pages/operations-page"), "OperationsPage"),
  message: page(() => import("@/features/platform/mail/pages/message-detail-page"), "MessageDetailPage"),
  thread: page(() => import("@/features/platform/mail/pages/thread-page"), "ThreadPage"),
};

const screen = (id: string) => {
  const s = [...ALL_SCREENS, ...UNLISTED].find((x) => x.id === id);
  if (!s) throw new Error(`Unknown screen ${id}`);
  return s;
};

/** Guarded route for a documented screen (permissions from constants/screens.ts). */
function r(path: string, screenId: string, Comp: ComponentType): RouteObject {
  const s = screen(screenId);
  return { path, element: <RequireAccess perms={s.perms} roles={s.roles} label={s.label}><Comp /></RequireAccess> };
}
function g(path: string, perms: string[], label: string, Comp: ComponentType): RouteObject {
  return { path, element: <RequireAccess perms={perms} label={label}><Comp /></RequireAccess> };
}

/** Redirects for links stored by the backend under older route names. */
function Legacy({ to }: { to: (id: string) => string }) {
  const { id = "" } = useParams();
  return <Navigate to={to(id)} replace />;
}

export const routes: RouteObject[] = [
  { path: "/login", element: <P.login />, errorElement: <RouterErrorElement /> },
  {
    element: <ProtectedRoute />,
    errorElement: <RouterErrorElement />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <LandingRedirect /> },
          // Sales & CRM
          r("sales", "UI-SA-01", P.salesDashboard),
          r("sales/enquiries", "UI-SA-02", P.enquiries),
          r("sales/enquiries/:id", "UI-SA-02", P.enquiry),
          r("sales/customers", "UI-SA-04", P.customers),
          r("sales/customers/:id", "UI-SA-04", P.customer),
          r("sales/opportunities", "UI-SA-05", P.opportunities),
          r("sales/quotations", "UI-SA-06", P.quotations),
          r("sales/quotations/:id", "UI-SA-06", P.quotation),
          r("sales/reports", "UI-SA-10", P.salesReports),
          r("sales/followups/:id", "UI-SA-06", SalesFollowupResolver),
          // Procurement & Supplier
          r("procurement", "UI-PR-01", P.procDashboard),
          r("procurement/requisitions", "UI-PR-03", P.requisitions),
          r("procurement/requisitions/:id", "UI-PR-03", P.requisition),
          r("procurement/suppliers", "UI-PR-04", P.suppliers),
          r("procurement/suppliers/:id", "UI-PR-04", P.supplier),
          r("procurement/rfqs", "UI-PR-06", P.procRfqs),
          r("procurement/rfqs/:id", "UI-PR-06", P.procRfq),
          r("procurement/quotations/:id", "UI-PR-06", P.supplierQuotes),
          r("procurement/comparisons/:id", "UI-PR-06", P.comparison),
          r("procurement/purchase-orders", "UI-PR-10", P.purchaseOrders),
          r("procurement/purchase-orders/:id", "UI-PR-10", P.purchaseOrder),
          r("procurement/delays/:id", "UI-PR-10", P.delay),
          r("procurement/reports", "UI-PR-01:reports", P.procReports),
          r("procurement/supplier-followups/:id", "UI-PR-06", SupplierFollowupResolver),
          // Master data (standalone, no ERP)
          r("master-data", "PROPOSED-MDM", P.masterData),
          r("master-data/:type", "PROPOSED-MDM", P.masterData),
          // Platform
          r("approvals", "UI-PL-02", P.approvals), // the approval queue: default landing page after sign-in
          r("platform/approvals/:id", "UI-PL-02", P.approval),
          { path: "platform/approvals", element: <Redirect to={(_, sp) => withQuery("/approvals", sp)} /> }, // former queue path
          r("platform/agents", "UI-PL-04", P.agents),
          r("platform/agent-flow", "PROPOSED-AGENT-FLOW", P.agentFlow),
          r("platform/operations", "PROPOSED-OPS-COST", P.operations),
          g("platform/agents/tasks/:id", ["agents.read"], "Task detail", P.task),
          g("platform/agents/workflows/:id", ["agents.read"], "Workflow detail", P.workflow),
          g("platform/agents/traces/:id", ["agents.read"], "Trace", P.trace),
          r("platform/audit", "UI-PL-05", P.audit),
          r("platform/admin", "UI-PL-06", P.admin),
          g("platform/admin/skills/:id", ["agents.read", "policies.read"], "Skill detail", P.skill),
          r("platform/notifications", "UI-PL-07", P.notifications),
          r("platform/mail-simulator", "UI-PL-08", P.mailSim),
          g("platform/mail", ["mail.simulate", "sales.read", "procurement.read"], "Mailboxes", P.mailboxes),
          g("platform/mail/threads/:id", ["mail.simulate", "sales.read", "procurement.read"], "Thread", P.thread),
          g("platform/mail/:id", ["mail.simulate", "sales.read", "procurement.read"], "Message", P.message),
          // Stage 3: retired screens (docs/route-migration.md). Targets keep their own guards.
          { path: "sales/rfqs", element: <Redirect to={(_, sp) => withQuery("/sales/enquiries?view=open_rfqs", sp)} /> },
          { path: "sales/inventory", element: <Redirect to={(_, sp) => withQuery("/sales/enquiries?view=open_rfqs", sp)} /> },
          { path: "sales/communications", element: <Redirect to={(_, sp) => salesCommunications(sp)} /> },
          { path: "sales/activity", element: <Redirect to={(_, sp) => salesActivity(sp)} /> },
          { path: "sales/followups", element: <Redirect to={(_, sp) => withQuery("/sales/quotations?view=followups", sp)} /> },
          { path: "procurement/shortages", element: <Redirect to={(_, sp) => withQuery("/procurement/requisitions?tab=shortages", sp)} /> },
          { path: "procurement/quotations", element: <Redirect to={(_, sp) => withQuery("/procurement/rfqs?view=quotes_to_review", sp, {}, ["queue"])} /> },
          { path: "procurement/comparisons", element: <Redirect to={(_, sp) => withQuery("/procurement/rfqs?view=comparisons", sp)} /> },
          { path: "procurement/selection", element: <Redirect to={(_, sp) => withQuery("/procurement/rfqs?view=comparisons", sp)} /> },
          { path: "procurement/selection/:id", element: <Redirect to={(p, sp) => withQuery(`/procurement/comparisons/${p.id}?select=1`, sp)} /> },
          { path: "procurement/tracking", element: <Redirect to={(_, sp) => procurementTracking(sp)} /> },
          { path: "procurement/communications", element: <Redirect to={(_, sp) => procurementCommunications(sp)} /> },
          { path: "procurement/executions", element: <Redirect to={(_, sp) => withQuery("/platform/agents?agent=AG-04", sp)} /> },
          // Backend link compatibility (links stored in notifications before the platform/ prefix)
          { path: "approvals/:id", element: <Legacy to={(id) => `/platform/approvals/${id}`} /> },
          { path: "agents/tasks/:id", element: <Legacy to={(id) => `/platform/agents/tasks/${id}`} /> },
          { path: "sales/inbox/:id", element: <Legacy to={(id) => `/platform/mail/${id}`} /> },
          { path: "procurement/mail/:id", element: <Legacy to={(id) => `/platform/mail/${id}`} /> },
          { path: "procurement/quotes/:id", element: <Legacy to={(id) => `/procurement/quotations/${id}`} /> },
          { path: "notifications", element: <Navigate to="/platform/notifications" replace /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
