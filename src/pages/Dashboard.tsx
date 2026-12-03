import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { Badge, DataTable, Page, Section, d, dt, inr, useApi } from "../ui";

function Stat({ label, value, to }: { label: string; value: React.ReactNode; to?: string }) {
  const body = (
    <div className="bg-white border border-slate-200 rounded px-3 py-2 min-w-36">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-base font-semibold text-slate-900">{value}</div>
    </div>
  );
  return to ? (
    <Link to={to} className="no-underline hover:no-underline">
      {body}
    </Link>
  ) : (
    body
  );
}

export default function Dashboard() {
  const { can, user } = useAuth();
  const apr = useApi(can("approvals.read") ? "/api/v1/approvals?mine=true" : null);
  const notes = useApi("/api/v1/notifications");
  const met = useApi(can("agents.read") ? "/api/v1/metrics" : null);
  const enq = useApi(can("sales.read") ? "/api/v1/sales/enquiries" : null);
  const quo = useApi(can("sales.read") ? "/api/v1/sales/quotations" : null);
  const rfq = useApi(can("procurement.read") ? "/api/v1/procurement/rfqs" : null);
  const pos = useApi(can("procurement.read") ? "/api/v1/procurement/purchase-orders" : null);
  const sht = useApi(can("procurement.read") ? "/api/v1/procurement/shortages" : null);
  const items = (q: any) => (q.data?.items || []) as any[];

  return (
    <Page title={`Welcome, ${user?.name}`} sub="Work waiting for you, and what the agents are doing.">
      <div className="flex flex-wrap gap-2 mb-3">
        {can("approvals.read") && <Stat label="Approvals for me" value={items(apr).length} to="/approvals" />}
        <Stat label="Unread notifications" value={notes.data?.unread ?? "—"} to="/notifications" />
        {can("sales.read") && (
          <>
            <Stat label="Enquiries needing info" value={items(enq).filter((e) => e.status === "needs_info").length} to="/sales/enquiries" />
            <Stat label="Quotes pending approval" value={items(quo).filter((q) => q.status === "pending_approval").length} to="/sales/quotations" />
            <Stat label="Quotes sent (open)" value={items(quo).filter((q) => q.status === "sent").length} to="/sales/quotations" />
          </>
        )}
        {can("procurement.read") && (
          <>
            <Stat label="Open shortages" value={items(sht).filter((s) => s.status !== "closed").length} to="/procurement/shortages" />
            <Stat label="Open RFQs" value={items(rfq).filter((r) => ["draft", "open", "pending_approval"].includes(r.status)).length} to="/procurement/rfqs" />
            <Stat label="Delayed POs" value={items(pos).filter((p) => p.status === "delayed").length} to="/procurement/delays" />
          </>
        )}
        {met.data && (
          <>
            <Stat label="Agent queue depth" value={met.data.queue_depth} to="/tasks" />
            <Stat label="Tool errors" value={met.data.tool_errors} to="/agents" />
            <Stat label="LLM spend today" value={inr(met.data.llm_cost_inr)} to="/agents" />
          </>
        )}
      </div>

      {can("approvals.read") && (
        <Section title="Approvals waiting for my decision">
          <DataTable
            rows={items(apr)}
            empty="No approvals waiting for you."
            cols={[
              { key: "id", label: "Approval", render: (r) => <Link to={`/approvals/${r.id}`}>{r.id}</Link> },
              { key: "action", label: "Action" },
              { key: "artifact_id", label: "Document", render: (r) => `${r.artifact_id} v${r.artifact_version}` },
              { key: "amount", label: "Amount", render: (r) => inr(r.amount) },
              { key: "band", label: "Band", render: (r) => <Badge>{r.band}</Badge> },
              { key: "expires_at", label: "Expires", render: (r) => d(r.expires_at) },
            ]}
          />
        </Section>
      )}

      <Section title="Recent notifications">
        <DataTable
          rows={items(notes).slice(0, 10)}
          empty="No notifications."
          cols={[
            { key: "created_at", label: "When", render: (r) => dt(r.created_at) },
            { key: "kind", label: "Kind", render: (r) => <Badge>{r.kind}</Badge> },
            { key: "title", label: "Title", render: (r) => (r.link ? <Link to={r.link}>{r.title}</Link> : r.title) },
            { key: "body", label: "Detail" },
          ]}
        />
      </Section>
    </Page>
  );
}
