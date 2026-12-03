import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api } from "./api";
import { useAuth } from "./auth";
import { Badge, Loading } from "./ui";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import * as S from "./pages/sales";
import * as P from "./pages/procurement";
import * as A from "./pages/approvals";
import * as X from "./pages/platform";
import * as K from "./pages/skills";

type NavItem = [path: string, label: string, perm: string];
const NAV: [string, NavItem[]][] = [
  ["", [["/", "Dashboard", ""], ["/notifications", "Notifications", ""], ["/approvals", "Approvals", "approvals.read"]]],
  ["Sales (AG-02)", [
    ["/sales/enquiries", "Enquiries", "sales.read"], ["/sales/quotations", "Quotations", "sales.read"],
    ["/sales/opportunities", "Pipeline", "sales.read"], ["/sales/followups", "Follow-ups", "sales.read"],
    ["/sales/customers", "Customers", "sales.read"], ["/sales/reports", "Sales reports", "sales.read"],
  ]],
  ["Procurement (AG-04)", [
    ["/procurement/shortages", "Shortages", "procurement.read"], ["/procurement/requisitions", "Requisitions", "procurement.read"],
    ["/procurement/rfqs", "RFQs", "procurement.read"], ["/procurement/quotes", "Supplier quotes", "procurement.read"],
    ["/procurement/purchase-orders", "Purchase orders", "procurement.read"], ["/procurement/delays", "Delays", "procurement.read"],
    ["/procurement/suppliers", "Suppliers", "procurement.read"], ["/procurement/reports", "Procurement reports", "procurement.read"],
  ]],
  ["Platform", [
    ["/mail", "Mailboxes", "mail.simulate"], ["/mail/simulate", "Mail simulator", "mail.simulate"],
    ["/agents", "Agent monitor", "agents.read"], ["/skills", "Skills", "agents.read"], ["/workflows", "Workflows", "agents.read"], ["/tasks", "Tasks", "agents.read"],
    ["/events", "Events", "agents.read"], ["/policies", "Policies", "policies.read"], ["/audit", "Audit log", "audit.read"],
  ]],
];

function SystemBanner() {
  const [info, setInfo] = useState<any>(null);
  useEffect(() => {
    const load = () => api.get("/api/v1/system/info").then(setInfo).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);
  if (!info) return null;
  return (
    <div className="flex flex-wrap gap-2 items-center text-xs px-4 py-1.5 border-b border-slate-200 bg-white">
      <span className="text-slate-500">Environment</span> <Badge>{info.env}</Badge>
      <span className="text-slate-500">Mail</span> <Badge tone={info.mail_mode === "smtp" ? "green" : "purple"}>{info.mail_mode}</Badge>
      <span className="text-slate-500">ERP</span> <Badge tone={info.erp_mode === "fixture" ? "purple" : "green"}>{info.erp_mode}</Badge>
      <span className="text-slate-500">LLM</span> <Badge tone={info.llm_provider === "fixture" ? "purple" : "green"}>{info.llm_provider}</Badge>
      {info.emergency_stop && <Badge tone="red">EMERGENCY STOP ACTIVE — no agent work or sends</Badge>}
      {info.data_notice && <span className="text-violet-800">{info.data_notice}</span>}
    </div>
  );
}

export default function App() {
  const { user, loading, logout, can } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Login />;
  return (
    <div className="flex min-h-screen">
      <nav className="w-52 shrink-0 bg-white border-r border-slate-200 text-sm">
        <div className="px-3 py-3 border-b border-slate-200">
          <div className="font-semibold text-slate-900">Agent Console</div>
          <div className="text-xs text-slate-500">AG-02 Sales · AG-04 Procurement</div>
        </div>
        {NAV.map(([group, items]) => {
          const shown = items.filter(([, , p]) => !p || can(p));
          if (!shown.length) return null;
          return (
            <div key={group} className="py-2">
              {group && <div className="px-3 pb-1 text-[11px] uppercase tracking-wide text-slate-400">{group}</div>}
              {shown.map(([path, label]) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === "/" || path === "/mail"}
                  className={({ isActive }) =>
                    `block px-3 py-1 no-underline hover:no-underline ${isActive ? "bg-blue-50 text-blue-800 border-r-2 border-blue-700" : "text-slate-700 hover:bg-slate-50"}`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </div>
          );
        })}
        <div className="px-3 py-3 border-t border-slate-200 text-xs">
          <div className="font-medium">{user.name}</div>
          <div className="text-slate-500">{user.roles.join(", ")}</div>
          <button className="mt-2 text-blue-700 hover:underline" onClick={logout}>
            Sign out
          </button>
        </div>
      </nav>
      <main className="flex-1 min-w-0">
        <SystemBanner />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/notifications" element={<X.Notifications />} />
          <Route path="/approvals" element={<A.Approvals />} />
          <Route path="/approvals/:id" element={<A.ApprovalDetail />} />
          <Route path="/sales/enquiries" element={<S.Enquiries />} />
          <Route path="/sales/enquiries/:id" element={<S.EnquiryDetail />} />
          <Route path="/sales/quotations" element={<S.Quotations />} />
          <Route path="/sales/quotations/:id" element={<S.QuotationDetail />} />
          <Route path="/sales/opportunities" element={<S.Opportunities />} />
          <Route path="/sales/followups" element={<S.Followups />} />
          <Route path="/sales/customers" element={<S.Customers />} />
          <Route path="/sales/customers/:id" element={<S.CustomerDetail />} />
          <Route path="/sales/reports" element={<S.SalesReports />} />
          <Route path="/sales/inbox/:id" element={<X.MessageDetail />} />
          <Route path="/procurement/shortages" element={<P.Shortages />} />
          <Route path="/procurement/requisitions" element={<P.Requisitions />} />
          <Route path="/procurement/requisitions/:id" element={<P.RequisitionDetail />} />
          <Route path="/procurement/rfqs" element={<P.Rfqs />} />
          <Route path="/procurement/rfqs/:id" element={<P.RfqDetail />} />
          <Route path="/procurement/quotes" element={<P.SupplierQuotes />} />
          <Route path="/procurement/quotes/:id" element={<P.SupplierQuoteDetail />} />
          <Route path="/procurement/comparisons/:id" element={<P.ComparisonView />} />
          <Route path="/procurement/purchase-orders" element={<P.PurchaseOrders />} />
          <Route path="/procurement/purchase-orders/:id" element={<P.PoDetail />} />
          <Route path="/procurement/delays" element={<P.Delays />} />
          <Route path="/procurement/delays/:id" element={<P.DelayDetail />} />
          <Route path="/procurement/suppliers" element={<P.Suppliers />} />
          <Route path="/procurement/suppliers/:id" element={<P.SupplierDetail />} />
          <Route path="/procurement/reports" element={<P.ProcReports />} />
          <Route path="/mail" element={<X.Mailboxes />} />
          <Route path="/mail/simulate" element={<X.MailSimulator />} />
          <Route path="/mail/:id" element={<X.MessageDetail />} />
          <Route path="/agents" element={<X.Agents />} />
          <Route path="/skills" element={<K.Skills />} />
          <Route path="/skills/:id" element={<K.SkillDetail />} />
          <Route path="/workflows" element={<X.Workflows />} />
          <Route path="/workflows/:id" element={<X.WorkflowDetail />} />
          <Route path="/traces/:id" element={<X.Trace />} />
          <Route path="/tasks" element={<X.Tasks />} />
          <Route path="/tasks/:id" element={<X.TaskDetail />} />
          <Route path="/events" element={<X.Events />} />
          <Route path="/policies" element={<X.Policies />} />
          <Route path="/audit" element={<X.Audit />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
