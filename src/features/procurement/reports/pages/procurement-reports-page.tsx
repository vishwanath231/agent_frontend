import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimpleTable } from "@/components/shared/simple-table";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { StageBarChart } from "@/components/charts/bar-charts";
import { ChartSkeleton, TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { formatInr, formatPercent, formatUnitPrice } from "@/utils/currency";
import { formatDate, formatDateTimeShort } from "@/utils/date";
import { exportCsv } from "@/utils/export";
import { cn } from "@/lib/utils";
import { useProcurementReport } from "../../api/procurement-queries";

const REPORTS = [
  { id: "pending", label: "Pending RFQs and POs", ref: "OUT-PR-09/10" },
  { id: "supplier_performance", label: "Supplier performance", ref: "OUT-PR-11" },
  { id: "price_variation", label: "Price variation", ref: "OUT-PR-12" },
  { id: "expected_deliveries", label: "Expected deliveries", ref: "OUT-PR-13" },
] as const;
type ReportId = (typeof REPORTS)[number]["id"];

/** Procurement reports. All figures come from /procurement/reports/{kind}; the browser only lays them out and exports CSV. */
export function ProcurementReportsPage() {
  const [sp, setSp] = useSearchParams();
  const current = (REPORTS.find((r) => r.id === sp.get("report"))?.id ?? "pending") as ReportId;
  return (
    <Page>
      <PageHeader title="Procurement reports" screenId="UI-PR-01" description="Pending supplier responses and open orders, supplier performance, price movement and expected deliveries." />
      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Reports" className="grid content-start gap-0.5">
          {REPORTS.map((r) => (
            <button key={r.id} type="button" onClick={() => setSp({ report: r.id }, { replace: true })} aria-current={current === r.id ? "page" : undefined}
              className={cn("flex flex-col rounded-md px-3 py-2 text-left text-[13px] hover:bg-surface-hover", current === r.id && "bg-primary-subtle text-primary")}>
              <span className="font-medium">{r.label}</span>
              <span className="text-support text-muted-foreground">{r.ref}</span>
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {current === "pending" && <PendingView />}
          {current === "supplier_performance" && <PerformanceView />}
          {current === "price_variation" && <PriceView />}
          {current === "expected_deliveries" && <DeliveriesView />}
        </div>
      </div>
    </Page>
  );
}

function Shell<T>({ q, children, chart }: { q: { isLoading: boolean; error: unknown; data: T | undefined; refetch: () => unknown }; children: (d: T) => ReactNode; chart?: boolean }) {
  if (q.isLoading) return <div className="grid gap-4">{chart && <ChartSkeleton />}<TableSkeleton rows={5} withToolbar={false} /></div>;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <>{children(q.data)}</>;
}
const ExportBtn = ({ onClick }: { onClick: () => void }) => <Button variant="outline" size="sm" onClick={onClick}><Download aria-hidden /> Export CSV</Button>;

function PendingView() {
  const q = useProcurementReport("pending");
  return (
    <Shell q={q}>
      {(d) => (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricCard label="Supplier replies awaited" value={d.rfqs_awaiting.length} />
            <MetricCard label="Overdue replies" value={d.rfqs_awaiting.filter((r) => r.overdue).length} emphasis={d.rfqs_awaiting.some((r) => r.overdue) ? "warning" : "default"} />
            <MetricCard label="Open POs" value={d.pos_open.length} />
            <MetricCard label="Quotes needing review" value={d.quotes_needing_review.length} to="/procurement/rfqs?view=quotes_to_review" />
          </div>
          <p className="text-support text-muted-foreground">As of <AsOfTimestamp at={d.as_of} /></p>
          <Panel flush title="Supplier responses awaited" actions={<ExportBtn onClick={() => exportCsv("rfqs-awaiting", ["RFQ", "Supplier", "Sent", "Due", "Age days", "Overdue"], d.rfqs_awaiting.map((r) => [r.rfq_id, r.supplier_id, r.sent_at, r.due_date, r.age_days, r.overdue]))} />}>
            <SimpleTable head={["RFQ", "Supplier", "Sent", "Due", "Age"]} align={[0, 0, 0, 0, 1]}
              rows={d.rfqs_awaiting.map((r) => [<RecordLink id={r.rfq_id} />, r.supplier_id, formatDateTimeShort(r.sent_at), <span className={r.overdue ? "font-medium text-danger" : undefined}>{formatDate(r.due_date)}{r.overdue && <Pill tone="danger" className="ml-2">Overdue</Pill>}</span>, r.age_days == null ? "—" : `${r.age_days} d`])}
              empty="No supplier response is pending." />
          </Panel>
          <Panel flush title="Open purchase orders" actions={<ExportBtn onClick={() => exportCsv("pos-open", ["PO", "Supplier", "Status", "Grand total", "Committed", "ETA", "Need by"], d.pos_open.map((p) => [p.po_id, p.supplier_id, p.status, p.grand_total, p.committed_date, p.eta, p.need_by]))} />}>
            <SimpleTable head={["PO", "Supplier", "Status", "Grand total", "Committed", "ETA", "Need by"]} align={[0, 0, 0, 1, 0, 0, 0]}
              rows={d.pos_open.map((p) => [<RecordLink id={p.po_id} />, p.supplier_id, <StatusBadge status={p.status} />, formatInr(p.grand_total), formatDate(p.committed_date), formatDate(p.eta), formatDate(p.need_by)])}
              empty="No open purchase orders." />
          </Panel>
          <Panel flush title="Quotations needing review">
            <SimpleTable head={["Quotation", "Supplier", "Status", "RFQ"]} rows={d.quotes_needing_review.map((x) => [<RecordLink id={x.supplier_quotation_id} />, x.supplier_id ?? "—", <StatusBadge status={x.status} />, <RecordLink id={x.rfq_id} />])} empty="Nothing waiting for review." />
          </Panel>
        </div>
      )}
    </Shell>
  );
}

function PerformanceView() {
  const q = useProcurementReport("supplier_performance");
  return (
    <Shell q={q} chart>
      {(d) => (
        <div className="grid gap-4">
          <Panel title="On-time delivery by supplier" description="Share of due deliveries that arrived on time, as reported by the server.">
            <StageBarChart ariaLabel="On-time delivery percentage by supplier" valueLabel="On-time %" data={d.items.filter((s) => s.otd_pct != null).map((s) => ({ key: s.supplier_id, label: s.name, value: Number(s.otd_pct), note: `${s.on_time} of ${s.due}` }))} />
          </Panel>
          <Panel flush title="Suppliers" actions={<ExportBtn onClick={() => exportCsv("supplier-performance", ["Supplier", "Name", "Approved", "OTD %", "On time", "Due", "Incidents 12m", "Open incidents"], d.items.map((s) => [s.supplier_id, s.name, s.approved, s.otd_pct, s.on_time, s.due, s.incidents_12m, s.open_incidents]))} />}>
            <SimpleTable head={["Supplier", "Approved", "On-time", "Deliveries", "Incidents (12 m)", "Open incidents"]} align={[0, 0, 1, 1, 1, 1]}
              rows={d.items.map((s) => [<span><RecordLink id={s.supplier_id} /> {s.name}</span>, s.approved ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Not approved</Pill>, s.otd_pct == null ? "No history" : formatPercent(s.otd_pct, 0), `${s.on_time} / ${s.due}`, s.incidents_12m, s.open_incidents])}
              empty="No suppliers." />
          </Panel>
        </div>
      )}
    </Shell>
  );
}

function PriceView() {
  const q = useProcurementReport("price_variation");
  return (
    <Shell q={q}>
      {(d) => (
        <Panel flush title="Price variation between the last two POs" actions={<ExportBtn onClick={() => exportCsv("price-variation", ["Supplier", "Item", "Previous", "Previous PO", "Latest", "Latest PO", "Variation %"], d.items.map((r) => [r.supplier_id, r.item_id, r.previous, r.previous_po, r.latest, r.latest_po, r.variation_pct]))} />}>
          <SimpleTable head={["Supplier", "Item", "Previous", "Latest", "Change"]} align={[0, 0, 1, 1, 1]}
            rows={d.items.map((r) => [<RecordLink id={r.supplier_id} />, r.item_id, <span>{formatUnitPrice(r.previous)} <span className="text-muted-foreground">({r.previous_po})</span></span>, <span>{formatUnitPrice(r.latest)} <span className="text-muted-foreground">({r.latest_po})</span></span>, <span className={Number(r.variation_pct) > 0 ? "font-medium text-danger" : Number(r.variation_pct) < 0 ? "font-medium text-success" : undefined}>{Number(r.variation_pct) > 0 ? "+" : ""}{formatPercent(r.variation_pct, 1)}</span>])}
            empty="Not enough PO history to compare prices." />
        </Panel>
      )}
    </Shell>
  );
}

function DeliveriesView() {
  const q = useProcurementReport("expected_deliveries");
  return (
    <Shell q={q}>
      {(d) => (
        <Panel flush title="Expected deliveries" actions={<ExportBtn onClick={() => exportCsv("expected-deliveries", ["PO", "Supplier", "ETA", "Need by", "Late vs need-by"], d.items.map((r) => [r.po_id, r.supplier_id, r.eta, r.need_by, r.late_vs_need_by]))} />}>
          <SimpleTable head={["PO", "Supplier", "ETA", "Need by", ""]}
            rows={d.items.map((r) => [<RecordLink id={r.po_id} />, r.supplier_id, formatDate(r.eta), formatDate(r.need_by), r.late_vs_need_by ? <Pill tone="danger">After need-by</Pill> : <Pill tone="success">In time</Pill>])}
            empty="No deliveries expected." />
        </Panel>
      )}
    </Shell>
  );
}
