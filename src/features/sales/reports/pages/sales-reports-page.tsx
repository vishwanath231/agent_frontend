import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge, humanize, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimpleTable } from "@/components/shared/simple-table";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { StageBarChart } from "@/components/charts/bar-charts";
import { ChartSkeleton, TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { formatInr } from "@/utils/currency";
import { formatDate, formatDateTimeShort } from "@/utils/date";
import { exportCsv } from "@/utils/export";
import { cn } from "@/lib/utils";
import { useSalesReport } from "../../api/sales-queries";

const REPORTS = [
  { id: "pipeline", label: "Pipeline by stage", ref: "OUT-SA-07" },
  { id: "pending_quotes", label: "Pending quotations", ref: "OUT-SA-08" },
  { id: "lost_analysis", label: "Lost analysis", ref: "OUT-SA-10" },
  { id: "repeat_customers", label: "Customer orders", ref: "OUT-SA-09" },
  { id: "activity", label: "Daily activity", ref: "OUT-SA-11" },
] as const;
type ReportId = (typeof REPORTS)[number]["id"];

/** UI-SA-10 Sales reports. Figures come from the report endpoints; the browser only lays them out. */
export function SalesReportsPage() {
  const [sp, setSp] = useSearchParams();
  const current = (REPORTS.find((r) => r.id === sp.get("report"))?.id ?? "pipeline") as ReportId;
  return (
    <Page>
      <PageHeader title="Sales reports" screenId="UI-SA-10" description="Pipeline, pending quotations, customer orders, lost analysis and daily activity." />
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
          {current === "pipeline" && <PipelineReportView />}
          {current === "pending_quotes" && <PendingView />}
          {current === "lost_analysis" && <LostView />}
          {current === "repeat_customers" && <RepeatView />}
          {current === "activity" && <ActivityView />}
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

function PipelineReportView() {
  const q = useSalesReport("pipeline");
  return (
    <Shell q={q} chart>
      {(d) => {
        const stages = Object.entries(d.by_stage);
        return (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <MetricCard label="Open opportunities" value={d.totals.open_count} />
              <MetricCard label="Conversion" value={d.totals.conversion_pct != null ? `${d.totals.conversion_pct}%` : "—"} context="Won ÷ closed" />
              <MetricCard label="As of" value={<span className="text-[16px]"><AsOfTimestamp at={d.as_of} /></span>} />
            </div>
            <Panel title="Opportunities by stage" actions={<ExportBtn onClick={() => exportCsv("pipeline-by-stage", ["Stage", "Count", "Value INR"], stages.map(([s, v]) => [s, v.count, v.value]))} />}>
              <StageBarChart data={stages.map(([s, v]) => ({ key: s, label: humanize(s), value: v.count, note: formatInr(v.value, 0) }))} ariaLabel="Opportunities by stage" valueLabel="Opportunities" />
              <SimpleTable head={["Stage", "Count", "Value"]} align={[0, 1, 1]} empty="No opportunities" rows={stages.map(([s, v]) => [humanize(s), v.count, formatInr(v.value)])} />
            </Panel>
            <Panel title="Open opportunity ageing" flush actions={<ExportBtn onClick={() => exportCsv("pipeline-ageing", ["Opportunity", "Enquiry", "Stage", "Age days", "Value INR"], d.ageing.map((a) => [a.opportunity_id, a.enquiry_id, a.stage, a.age_days, a.value]))} />}>
              <SimpleTable head={["Opportunity", "Enquiry", "Stage", "Age (days)", "Value"]} align={[0, 0, 0, 1, 1]} empty="No open opportunities" rows={d.ageing.map((a) => [a.opportunity_id, <RecordLink key="e" id={a.enquiry_id} />, <StatusBadge key="s" status={a.stage} />, a.age_days, formatInr(a.value)])} />
            </Panel>
          </div>
        );
      }}
    </Shell>
  );
}

function PendingView() {
  const q = useSalesReport("pending_quotes");
  return (
    <Shell q={q}>
      {(d) => (
        <Panel flush title="Pending quotations" description="Waiting on approval, the customer, or sales" actions={<ExportBtn onClick={() => exportCsv("pending-quotations", ["Quotation", "Version", "Status", "Waiting on", "Customer", "Grand total INR", "Valid until", "Sent at"], d.items.map((i) => [i.quotation_id, i.version, i.status, i.waiting_on, i.customer_id, i.grand_total, i.valid_until, i.sent_at]))} />}>
          <SimpleTable head={["Quotation", "Status", "Waiting on", "Customer", "Grand total", "Valid until", "Sent"]} align={[0, 0, 0, 0, 1, 0, 0]} empty="No pending quotations" rows={d.items.map((i) => [<RecordLink key="q" id={i.quotation_id}>{`${i.quotation_id} v${i.version}`}</RecordLink>, <StatusBadge key="s" status={i.status} />, <Pill key="w" tone={i.waiting_on === "approval" ? "warning" : "info"}>{humanize(i.waiting_on)}</Pill>, i.customer_id ?? "—", formatInr(i.grand_total), formatDate(i.valid_until), i.sent_at ? formatDateTimeShort(i.sent_at) : "—"])} />
        </Panel>
      )}
    </Shell>
  );
}

function LostView() {
  const q = useSalesReport("lost_analysis");
  return (
    <Shell q={q} chart>
      {(d) => (
        <div className="grid gap-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title={`Lost by reason (${d.count})`}>
              <StageBarChart data={Object.entries(d.by_reason).map(([k, v]) => ({ key: k, label: humanize(k || "unspecified"), value: v }))} ariaLabel="Lost opportunities by reason" valueLabel="Lost" height={200} />
            </Panel>
            <Panel title="Competitors">
              <SimpleTable head={["Competitor", "Lost to"]} align={[0, 1]} empty="No competitor recorded" rows={Object.entries(d.competitors).map(([k, v]) => [k, v])} />
            </Panel>
          </div>
          <Panel flush title="Lost opportunities" actions={<ExportBtn onClick={() => exportCsv("lost-analysis", ["Opportunity", "Reason", "Detail", "Competitor", "Value INR"], d.items.map((i) => [i.opportunity_id, i.reason, i.detail, i.competitor, i.value]))} />}>
            <SimpleTable head={["Opportunity", "Reason", "Detail", "Competitor", "Value"]} align={[0, 0, 0, 0, 1]} empty="No lost opportunities" rows={d.items.map((i) => [i.opportunity_id, humanize(i.reason ?? "—"), i.detail ?? "—", i.competitor ?? "—", formatInr(i.value)])} />
          </Panel>
        </div>
      )}
    </Shell>
  );
}

function RepeatView() {
  const q = useSalesReport("repeat_customers");
  return (
    <Shell q={q}>
      {(d) => (
        <Panel flush title="Customer order summary" actions={<ExportBtn onClick={() => exportCsv("customer-orders", ["Customer", "Name", "Enquiries", "Won", "Value won INR", "Repeat"], d.items.map((i) => [i.customer_id, i.name, i.enquiries, i.won, i.value_won, i.repeat]))} />}>
          <SimpleTable head={["Customer", "Enquiries", "Won", "Value won", "Repeat"]} align={[0, 1, 1, 1, 0]} empty="No customer activity" rows={d.items.map((i) => [<RecordLink key="c" id={i.customer_id}>{i.name}</RecordLink>, i.enquiries, i.won, formatInr(i.value_won), i.repeat ? <Pill key="r" tone="brand">Repeat</Pill> : "—"])} />
        </Panel>
      )}
    </Shell>
  );
}

function ActivityView() {
  const q = useSalesReport("activity");
  return (
    <Shell q={q}>
      {(d) => (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <MetricCard label={`Enquiries received ${formatDate(d.date)}`} value={d.enquiries_received} />
            <MetricCard label={`Quotations sent ${formatDate(d.date)}`} value={d.quotations_sent} />
          </div>
          <Panel title="Records">
            <div className="grid gap-3 text-[13px] md:grid-cols-2">
              <div><div className="mb-1 text-label text-subtle-foreground">Enquiries</div><div className="flex flex-wrap gap-2">{d.enquiry_ids.length ? d.enquiry_ids.map((id) => <RecordLink key={id} id={id} />) : "None"}</div></div>
              <div><div className="mb-1 text-label text-subtle-foreground">Quotations</div><div className="flex flex-wrap gap-2">{d.quotation_ids.length ? d.quotation_ids.map((id) => <RecordLink key={id} id={id} />) : "None"}</div></div>
            </div>
          </Panel>
        </div>
      )}
    </Shell>
  );
}
