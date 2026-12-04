import { useNow } from "@/hooks/use-now";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { PackageSearch, RotateCw } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { Panel } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { DataTable } from "@/components/data-table";
import { ColumnChart } from "@/components/charts/bar-charts";
import { ChartSkeleton, DashboardSkeleton, KpiSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { WORKSPACE_NAME } from "@/app/config/env";
import { roleLabel } from "@/constants/roles";
import { useApprovals } from "@/features/platform/approvals/api/approval-queries";
import { formatInr } from "@/utils/currency";
import { formatAge, formatDate, todayIst } from "@/utils/date";
import { useDelays, useProcurementReport, useProcurementSummary, usePurchaseOrders, useShortages, useSupplierQuotes } from "../../api/procurement-queries";
import { metricValue } from "@/components/shared/metric-card";

interface Attention { id: string; kind: string; ref: string; reason: string; status: string; at: string | null; to: string }

const BUCKETS: [string, number, number][] = [["0–2 d", 0, 2], ["3–5 d", 3, 5], ["6–10 d", 6, 10], [">10 d", 11, Infinity]];

/** UI-PR-01 Procurement dashboard (D-PRC). All figures from the API; tiles count rows the API returned. */
export function ProcurementDashboardPage() {
  const { user, can } = useAuth();
  const nav = useNavigate();
  const shortages = useShortages();
  const summary = useProcurementSummary();
  const sqs = useSupplierQuotes();
  const pos = usePurchaseOrders();
  const delays = useDelays();
  const pending = useProcurementReport("pending");
  const deliveries = useProcurementReport("expected_deliveries");
  const approvals = useApprovals("pending", can("approvals.read"));

  const openShort = (shortages.data?.items ?? []).filter((s) => s.status === "open");
  const review = (sqs.data?.items ?? []).filter((q) => ["needs_info", "conflict", "parse_failed", "received"].includes(q.status));
  const poApprovals = (approvals.data?.items ?? []).filter((a) => a.action === "AP-PO-ISSUE" || a.action === "AP-SUP-SELECT" || a.action === "AP-RFQ-SEND");
  const openDelays = (delays.data?.items ?? []).filter((d) => d.status !== "closed");
  const rfqsAwaiting = pending.data?.rfqs_awaiting ?? [];
  const overdueRfq = rfqsAwaiting.filter((r) => r.overdue);
  const now = useNow(60_000);
  const today = todayIst();
  const in14 = new Date(now.getTime() + 14 * 86400_000).toISOString().slice(0, 10);
  const next14 = (deliveries.data?.items ?? []).filter((d) => d.eta >= today && d.eta <= in14).sort((a, b) => a.eta.localeCompare(b.eta));

  const attention = useMemo<Attention[]>(() => {
    const out: Attention[] = [];
    for (const q of review) out.push({ id: `q${q.id}`, kind: "Supplier quote", ref: q.id, reason: q.status === "conflict" ? `Footing / value conflict${q.conflicts.length ? ` (${q.conflicts.length})` : ""}` : q.status === "parse_failed" ? "Could not be parsed: key values manually" : `Missing: ${q.missing_fields.join(", ") || "values"}`, status: q.status, at: q.created_at, to: `/procurement/quotations/${q.id}` });
    for (const a of poApprovals) out.push({ id: `a${a.id}`, kind: "Approval", ref: a.id, reason: `${a.action} for ${a.artifact_id}`, status: a.status, at: a.created_at, to: `/platform/approvals/${a.id}` });
    for (const r of overdueRfq) out.push({ id: `r${r.rfq_id}${r.supplier_id}`, kind: "RFQ", ref: r.rfq_id, reason: `${r.supplier_id} has not replied (due ${formatDate(r.due_date)})`, status: "no_response", at: r.sent_at, to: `/procurement/rfqs/${r.rfq_id}` });
    for (const d of openDelays) out.push({ id: `d${d.id}`, kind: "Delay", ref: d.id, reason: `${d.po_id} ETA slipped ${d.slip_days} day(s)`, status: d.severity, at: d.created_at, to: `/procurement/delays/${d.id}` });
    for (const s of openShort.filter((s) => !s.pr_id)) out.push({ id: `s${s.id}`, kind: "Shortage", ref: s.id, reason: `${s.item_id} short ${s.shortage_qty} ${s.uom}, no PR yet`, status: s.demand_status, at: s.created_at, to: `/procurement/requisitions?tab=shortages&focus=${s.id}` });
    return out.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sqs.data, approvals.data, pending.data, delays.data, shortages.data]);

  const columns = useMemo<ColumnDef<Attention, unknown>[]>(() => [
    { accessorKey: "kind", header: "Type" },
    { accessorKey: "ref", header: "Reference", cell: ({ getValue }) => <RecordLink id={getValue() as string} /> },
    { accessorKey: "reason", header: "Why it needs attention", cell: ({ getValue }) => <span className="block max-w-[26.25rem] truncate">{String(getValue())}</span> },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: "at", header: "Age", cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { align: "right" } },
  ], []);

  const ageing = BUCKETS.map(([label, lo, hi]) => ({ key: label, label, value: rfqsAwaiting.filter((r) => (r.age_days ?? 0) >= lo && (r.age_days ?? 0) <= hi).length }));
  const loading = summary.isLoading;
  if (loading && pending.isLoading) return <Page><DashboardSkeleton /></Page>;
  const err = summary.error;
  const refetchAll = () => { void summary.refetch(); void shortages.refetch(); void sqs.refetch(); void pos.refetch(); void delays.refetch(); void pending.refetch(); void deliveries.refetch(); };
  const m = summary.data?.metrics;
  const v = (k: keyof NonNullable<typeof m>) => metricValue(m?.[k], summary.data?.unavailable[k]);
  const n = (k: keyof NonNullable<typeof m>) => Number(m?.[k] ?? 0);

  return (
    <Page>
      <PageHeader
        title="Procurement overview"
        screenId="UI-PR-01"
        description="What must be bought, what is waiting on suppliers and what is late."
        meta={<><span>{user?.roles.map(roleLabel).join(", ")}</span><span aria-hidden>·</span>{WORKSPACE_NAME && <><span>{WORKSPACE_NAME}</span><span aria-hidden>·</span></>}<AsOfTimestamp at={summary.data?.as_of ?? pending.data?.as_of ?? null} /></>}
        actions={
          <>
            <Button variant="outline" onClick={refetchAll}><RotateCw aria-hidden /> Refresh</Button>
            <Button asChild><Link to="/procurement/requisitions?tab=shortages"><PackageSearch aria-hidden /> Shortages</Link></Button>
          </>
        }
      />
      {err ? <ErrorState error={err} onRetry={refetchAll} compact className="mb-4" /> : null}
      {loading ? <KpiSkeleton count={6} /> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <MetricCard label="Open shortages" value={v("open_shortages")} context={m ? `${m.shortages_without_pr} without a PR` : undefined} to="/procurement/requisitions?tab=shortages" />
          <MetricCard label="Open PRs" value={v("open_prs")} to="/procurement/requisitions" />
          <MetricCard label="RFQs awaiting reply" value={v("rfq_replies_outstanding")} emphasis={n("rfq_replies_overdue") ? "warning" : "default"} context={n("rfq_replies_overdue") ? `${m?.rfq_replies_overdue} overdue` : "None overdue"} to="/procurement/rfqs" />
          <MetricCard label="Quotes to review" value={v("quotes_to_review")} emphasis={n("quotes_to_review") ? "warning" : "default"} context="Conflicts, gaps, parse failures" to="/procurement/rfqs?view=quotes_to_review" />
          <MetricCard label="Approvals pending" value={v("approvals_pending")} context={m?.approvals_sla_overdue == null ? "RFQ send, selection, PO issue, reminders" : `${m.approvals_sla_overdue} past SLA`} to="/platform/approvals" />
          <MetricCard label="POs unconfirmed" value={v("pos_unconfirmed")} emphasis={n("open_delays") ? "danger" : "default"} context={m ? `${m.open_delays} open delay(s) · open PO value ${formatInr(String(m.open_po_value ?? "0"), 0)}` : undefined} to="/procurement/purchase-orders?view=open" />
        </div>
      )}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Needs attention" description="Quote conflicts, approvals, overdue RFQs, ETA slips and unplanned shortages, oldest first" flush actions={<span className="text-support text-muted-foreground tabular">{attention.length} items</span>}>
          <DataTable columns={columns} data={attention} isLoading={loading} onRowClick={(r) => nav(r.to)} minimal pageSize={10} emptyTitle="Nothing needs attention" caption="Procurement items needing attention" className="border-0" />
        </Panel>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="RFQ response ageing" description={rfqsAwaiting.length ? `${rfqsAwaiting.length} supplier replies outstanding` : "Days since the RFQ was sent"}>
            {pending.isLoading ? <ChartSkeleton height={180} /> : pending.error ? <ErrorState error={pending.error} compact onRetry={() => void pending.refetch()} /> : <ColumnChart data={ageing} height={180} ariaLabel="Outstanding RFQ replies by age" valueLabel="Replies" />}
          </Panel>
          <Panel title="Expected deliveries · next 14 days" flush>
            {deliveries.isLoading ? <div className="p-4"><ChartSkeleton height={120} /></div> : next14.length ? (
              <ul className="divide-y divide-hairline text-[0.8125rem]">
                {next14.slice(0, 8).map((d) => (
                  <li key={d.po_id} className="flex items-center gap-3 px-4 py-2">
                    <span className="w-20 tabular text-subtle-foreground">{formatDate(d.eta)}</span>
                    <RecordLink id={d.po_id} />
                    <span className="text-muted-foreground">{d.supplier_id}</span>
                    {d.late_vs_need_by && <StatusBadge status="delayed" label="After need-by" className="ml-auto" />}
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-6 text-center text-[0.8125rem] text-muted-foreground">No deliveries expected in the next 14 days.</p>}
          </Panel>
          {pending.data && pending.data.pos_open.length > 0 && (
            <Panel title="Open PO value" description="Server totals per open PO">
              <ul className="grid gap-1 text-[0.8125rem]">
                {pending.data.pos_open.slice(0, 6).map((p) => <li key={p.po_id} className="flex justify-between gap-2"><RecordLink id={p.po_id} /><span className="tabular">{formatInr(p.grand_total)}</span></li>)}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </Page>
  );
}
