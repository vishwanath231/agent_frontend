import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { createBrowserRouter, Navigate, useParams, type RouteObject } from "react-router-dom";
import { AppLayout } from "@/app/layouts/app-layout";
import { NotFound, RouterErrorElement } from "@/app/errors/route-error-boundary";
import { LandingRedirect, ProtectedRoute, RequireAccess } from "./guards";
import { ALL_SCREENS } from "@/constants/screens";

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
  salesRfqs: page(() => import("@/features/sales/rfqs/pages/rfq-management-page"), "RfqManagementPage"),
  customers: page(() => import("@/features/sales/customers/pages/customers-page"), "CustomersPage"),
  customer: page(() => import("@/features/sales/customers/pages/customer-detail-page"), "CustomerDetailPage"),
  opportunities: page(() => import("@/features/sales/opportunities/pages/pipeline-page"), "PipelinePage"),
  quotations: page(() => import("@/features/sales/quotations/pages/quotations-page"), "QuotationsPage"),
  quotation: page(() => import("@/features/sales/quotations/pages/quote-builder-page"), "QuoteBuilderPage"),
  inventory: page(() => import("@/features/sales/inventory/pages/inventory-page"), "InventoryPage"),
  salesComms: page(() => import("@/features/sales/communications/pages/communications-page"), "SalesCommunicationsPage"),
  activity: page(() => import("@/features/sales/activity/pages/activity-page"), "ActivityPage"),
  salesReports: page(() => import("@/features/sales/reports/pages/sales-reports-page"), "SalesReportsPage"),
  // Procurement
  procDashboard: page(() => import("@/features/procurement/dashboard/pages/procurement-dashboard-page"), "ProcurementDashboardPage"),
  shortages: page(() => import("@/features/procurement/shortages/pages/shortages-page"), "ShortagesPage"),
  requisitions: page(() => import("@/features/procurement/requisitions/pages/requisitions-page"), "RequisitionsPage"),
  requisition: page(() => import("@/features/procurement/requisitions/pages/requisition-detail-page"), "RequisitionDetailPage"),
  suppliers: page(() => import("@/features/procurement/suppliers/pages/suppliers-page"), "SuppliersPage"),
  supplier: page(() => import("@/features/procurement/suppliers/pages/supplier-360-page"), "Supplier360Page"),
  procRfqs: page(() => import("@/features/procurement/rfqs/pages/rfqs-page"), "RfqsPage"),
  procRfq: page(() => import("@/features/procurement/rfqs/pages/rfq-detail-page"), "RfqDetailPage"),
  supplierQuotes: page(() => import("@/features/procurement/quotations/pages/quote-review-page"), "QuoteReviewPage"),
  comparisons: page(() => import("@/features/procurement/comparison/pages/comparisons-page"), "ComparisonsPage"),
  comparison: page(() => import("@/features/procurement/comparison/pages/comparison-page"), "ComparisonPage"),
  selection: page(() => import("@/features/procurement/selection/pages/selection-page"), "SelectionPage"),
  purchaseOrders: page(() => import("@/features/procurement/purchase-orders/pages/purchase-orders-page"), "PurchaseOrdersPage"),
  purchaseOrder: page(() => import("@/features/procurement/purchase-orders/pages/purchase-order-detail-page"), "PurchaseOrderDetailPage"),
  tracking: page(() => import("@/features/procurement/tracking/pages/po-tracking-page"), "PoTrackingPage"),
  delay: page(() => import("@/features/procurement/tracking/pages/delay-detail-page"), "DelayDetailPage"),
  procComms: page(() => import("@/features/procurement/communications/pages/procurement-communications-page"), "ProcurementCommunicationsPage"),
  executions: page(() => import("@/features/procurement/execution-history/pages/execution-history-page"), "ExecutionHistoryPage"),
  procReports: page(() => import("@/features/procurement/reports/pages/procurement-reports-page"), "ProcurementReportsPage"),
  // Platform
  approvals: page(() => import("@/features/platform/approvals/pages/approval-queue-page"), "ApprovalQueuePage"),
  approval: page(() => import("@/features/platform/approvals/pages/approval-detail-page"), "ApprovalDetailPage"),
  agents: page(() => import("@/features/platform/agent-monitor/pages/agent-monitor-page"), "AgentMonitorPage"),
  task: page(() => import("@/features/platform/agent-monitor/pages/task-detail-page"), "TaskDetailPage"),
  workflow: page(() => import("@/features/platform/agent-monitor/pages/workflow-detail-page"), "WorkflowDetailPage"),
  trace: page(() => import("@/features/platform/agent-monitor/pages/trace-page"), "TracePage"),
  audit: page(() => import("@/features/platform/audit/pages/audit-log-page"), "AuditLogPage"),
  admin: page(() => import("@/features/platform/admin/pages/admin-page"), "AdminPage"),
  skill: page(() => import("@/features/platform/admin/pages/skill-detail-page"), "SkillDetailPage"),
  notifications: page(() => import("@/features/platform/notifications/pages/notifications-page"), "NotificationsPage"),
  operations: page(() => import("@/features/platform/operations/pages/operations-page"), "OperationsPage"),
  mailSim: page(() => import("@/features/platform/mail-simulator/pages/mail-simulator-page"), "MailSimulatorPage"),
  mailboxes: page(() => import("@/features/platform/mail/pages/mailboxes-page"), "MailboxesPage"),
  message: page(() => import("@/features/platform/mail/pages/message-detail-page"), "MessageDetailPage"),
  thread: page(() => import("@/features/platform/mail/pages/thread-page"), "ThreadPage"),
};

const screen = (id: string) => {
  const s = ALL_SCREENS.find((x) => x.id === id);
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
          r("sales/enquiries/:id", "UI-SA-03", P.enquiry),
          r("sales/rfqs", "UI-SA-03", P.salesRfqs),
          r("sales/customers", "UI-SA-04", P.customers),
          r("sales/customers/:id", "UI-SA-04", P.customer),
          r("sales/opportunities", "UI-SA-05", P.opportunities),
          r("sales/quotations", "UI-SA-06", P.quotations),
          r("sales/quotations/:id", "UI-SA-06", P.quotation),
          r("sales/inventory", "UI-SA-07", P.inventory),
          r("sales/communications", "UI-SA-08", P.salesComms),
          r("sales/activity", "UI-SA-09", P.activity),
          r("sales/reports", "UI-SA-10", P.salesReports),
          // Procurement & Supplier
          r("procurement", "UI-PR-01", P.procDashboard),
          r("procurement/shortages", "UI-PR-02", P.shortages),
          r("procurement/requisitions", "UI-PR-03", P.requisitions),
          r("procurement/requisitions/:id", "UI-PR-03", P.requisition),
          r("procurement/suppliers", "UI-PR-04", P.suppliers),
          r("procurement/suppliers/:id", "UI-PR-04", P.supplier),
          r("procurement/rfqs", "UI-PR-06", P.procRfqs),
          r("procurement/rfqs/:id", "UI-PR-06", P.procRfq),
          r("procurement/quotations", "UI-PR-07", P.supplierQuotes),
          r("procurement/quotations/:id", "UI-PR-07", P.supplierQuotes),
          r("procurement/comparisons", "UI-PR-08", P.comparisons),
          r("procurement/comparisons/:id", "UI-PR-08", P.comparison),
          r("procurement/selection", "UI-PR-09", P.selection),
          r("procurement/selection/:id", "UI-PR-09", P.selection),
          r("procurement/purchase-orders", "UI-PR-10", P.purchaseOrders),
          r("procurement/purchase-orders/:id", "UI-PR-10", P.purchaseOrder),
          r("procurement/tracking", "UI-PR-12", P.tracking),
          r("procurement/delays/:id", "UI-PR-12", P.delay),
          r("procurement/communications", "UI-PR-13", P.procComms),
          r("procurement/executions", "UI-PR-14", P.executions),
          g("procurement/reports", ["procurement.read"], "Procurement reports", P.procReports),
          // Platform
          r("platform/approvals", "UI-PL-02", P.approvals),
          r("platform/approvals/:id", "UI-PL-02", P.approval),
          r("platform/agents", "UI-PL-04", P.agents),
          g("platform/agents/tasks/:id", ["agents.read"], "Task detail", P.task),
          g("platform/agents/workflows/:id", ["agents.read"], "Workflow detail", P.workflow),
          g("platform/agents/traces/:id", ["agents.read"], "Trace", P.trace),
          r("platform/operations", "PROPOSED-OPS-COST", P.operations),
          r("platform/audit", "UI-PL-05", P.audit),
          r("platform/admin", "UI-PL-06", P.admin),
          g("platform/admin/skills/:id", ["agents.read", "policies.read"], "Skill detail", P.skill),
          r("platform/notifications", "UI-PL-07", P.notifications),
          r("platform/mail-simulator", "UI-PL-08", P.mailSim),
          g("platform/mail", ["mail.simulate", "sales.read", "procurement.read"], "Mailboxes", P.mailboxes),
          g("platform/mail/threads/:id", ["mail.simulate", "sales.read", "procurement.read"], "Thread", P.thread),
          g("platform/mail/:id", ["mail.simulate", "sales.read", "procurement.read"], "Message", P.message),
          // Backend link compatibility
          { path: "approvals/:id", element: <Legacy to={(id) => `/platform/approvals/${id}`} /> },
          { path: "approvals", element: <Navigate to="/platform/approvals" replace /> },
          { path: "agents/tasks/:id", element: <Legacy to={(id) => `/platform/agents/tasks/${id}`} /> },
          { path: "sales/inbox/:id", element: <Legacy to={(id) => `/platform/mail/${id}`} /> },
          { path: "procurement/mail/:id", element: <Legacy to={(id) => `/platform/mail/${id}`} /> },
          { path: "procurement/quotes/:id", element: <Legacy to={(id) => `/procurement/quotations/${id}`} /> },
          { path: "sales/followups", element: <Navigate to="/sales/communications" replace /> },
          { path: "notifications", element: <Navigate to="/platform/notifications" replace /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
