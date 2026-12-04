import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Inbox, RotateCw } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { Panel } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { DataTable } from "@/components/data-table";
import { StageBarChart, ColumnChart } from "@/components/charts/bar-charts";
import { ChartSkeleton, DashboardSkeleton, KpiSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { WORKSPACE_NAME } from "@/app/config/env";
import { roleLabel } from "@/constants/roles";
import { formatInr } from "@/utils/currency";
import { formatAge, formatDate, isPastDate, todayIst } from "@/utils/date";
import { useApprovals } from "@/features/platform/approvals/api/approval-queries";
import { useEnquiries, useFollowups, useQuotations, useSalesReport, useSalesSummary } from "../../api/sales-queries";
import { metricValue } from "@/components/shared/metric-card";

interface AttentionRow {
  id: string;
  kind: string;
  ref: string;
  customer: string;
  reason: string;
  status: string;
  at: string | null;
  to: string;
}

const STAGES = ["new", "qualified", "quoted", "negotiation", "won", "lost"] as const;
const BUCKETS: [string, number, number][] = [
  ["0–2 d", 0, 2],
  ["3–7 d", 3, 7],
  ["8–15 d", 8, 15],
  [">15 d", 16, Infinity],
];

/** UI-SA-01 Sales dashboard (D-SAL). Counts and values come from the API; the browser only counts rows for tiles. */
export function SalesDashboardPage() {
  const { user, can } = useAuth();
  const nav = useNavigate();
  const enquiries = useEnquiries({ page_size: 100 });
  const quotations = useQuotations({});
  const followups = useFollowups();
  const pipeline = useSalesReport("pipeline");
  const summary = useSalesSummary();
  const approvals = useApprovals("mine", can("approvals.read"));

  const today = todayIst();
  const enqItems = enquiries.data?.items ?? [];
  const m = summary.data?.metrics;
  const v = (k: keyof NonNullable<typeof m>) => metricValue(m?.[k], summary.data?.unavailable[k]);
  const n = (k: keyof NonNullable<typeof m>) => Number(m?.[k] ?? 0);
  const slaOverdue = n("enquiries_sla_overdue") + n("approvals_sla_overdue");
  const fupDue = (followups.data?.items ?? []).filter((f) => ["drafted", "scheduled"].includes(f.status) && f.due_date <= today);

  const attention = useMemo<AttentionRow[]>(() => {
    const rows: AttentionRow[] = [];
    for (const e of enqItems) {
      if (e.status === "needs_info" || e.missing_fields.length || e.conflicts.length)
        rows.push({
          id: `e-${e.id}`,
          kind: "Enquiry",
          ref: e.id,
          customer: e.customer_name ?? e.customer_text ?? "Unmatched customer",
          reason: [e.missing_fields.length ? `${e.missing_fields.length} gap${e.missing_fields.length > 1 ? "s" : ""}` : null, e.conflicts.length ? `${e.conflicts.length} conflict(s)` : null, e.status === "needs_info" ? "needs info" : null].filter(Boolean).join(" · "),
          status: e.status,
          at: e.created_at,
          to: `/sales/enquiries/${e.id}`,
        });
      else if (e.quote_by && isPastDate(e.quote_by) && !["quoted", "won", "lost", "closed_not_enquiry"].includes(e.status))
        rows.push({ id: `e-${e.id}`, kind: "Enquiry", ref: e.id, customer: e.customer_name ?? e.customer_text ?? "—", reason: `Quote-by ${formatDate(e.quote_by)} passed`, status: e.status, at: e.created_at, to: `/sales/enquiries/${e.id}` });
    }
    for (const q of quotations.data?.items ?? []) {
      if (["blocked", "failed", "changes_requested"].includes(q.status) || q.gaps.length)
        rows.push({ id: `q-${q.id}`, kind: "Quotation", ref: `${q.id}`, customer: q.customer_name ?? q.customer_id ?? "—", reason: q.gaps.length ? `${q.gaps.length} gap(s) in draft` : `Quotation ${q.status.replace(/_/g, " ")}`, status: q.status, at: q.updated_at ?? q.created_at, to: `/sales/quotations/${q.id}` });
    }
    for (const f of fupDue) rows.push({ id: `f-${f.id}`, kind: "Follow-up", ref: f.quotation_id, customer: "—", reason: `Follow-up due ${formatDate(f.due_date)}`, status: f.status, at: f.due_date, to: `/sales/quotations/${f.quotation_id}?tab=followups&fup=${f.id}` });
    return rows.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enquiries.data, quotations.data, followups.data]);

  const columns = useMemo<ColumnDef<AttentionRow, unknown>[]>(
    () => [
      { accessorKey: "kind", header: "Type", meta: { label: "Type" } },
      { accessorKey: "ref", header: "Reference", cell: ({ row }) => <RecordLink id={row.original.ref} /> },
      { accessorKey: "customer", header: "Customer", cell: ({ getValue }) => <span className="block max-w-[13.75rem] truncate">{String(getValue())}</span> },
      { accessorKey: "reason", header: "Why it needs attention" },
      { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      { accessorKey: "at", header: "Age", cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { align: "right" } },
    ],
    [],
  );

  const stageData = STAGES.map((s) => ({
    key: s,
    label: s[0].toUpperCase() + s.slice(1),
    value: pipeline.data?.by_stage[s]?.count ?? 0,
    note: pipeline.data?.by_stage[s] ? formatInr(pipeline.data.by_stage[s].value, 0) : undefined,
  }));
  const ageing = BUCKETS.map(([label, lo, hi]) => ({
    key: label,
    label,
    value: (pipeline.data?.ageing ?? []).filter((a) => a.age_days >= lo && a.age_days <= hi).length,
  }));
  const oldest = (pipeline.data?.ageing ?? []).reduce<null | { id: string; d: number }>((m, a) => (!m || a.age_days > m.d ? { id: a.opportunity_id, d: a.age_days } : m), null);

  const kpiLoading = summary.isLoading;
  if (kpiLoading && pipeline.isLoading) return <Page><DashboardSkeleton /></Page>;

  const kpiError = summary.error;
  return (
    <Page>
      <PageHeader
        title="Sales overview"
        screenId="UI-SA-01"
        description="Today's workload and pipeline. Click a tile to open the filtered list."
        meta={
          <>
            <span>{user?.roles.map(roleLabel).join(", ")}</span>
            <span aria-hidden>·</span>
            {WORKSPACE_NAME && (
              <>
                <span>{WORKSPACE_NAME}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <AsOfTimestamp at={summary.data?.as_of ?? pipeline.data?.as_of ?? null} />
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => { void summary.refetch(); void enquiries.refetch(); void quotations.refetch(); void pipeline.refetch(); void followups.refetch(); }}>
              <RotateCw aria-hidden /> Refresh
            </Button>
            <Button asChild>
              <Link to="/sales/enquiries"><Inbox aria-hidden /> Open inbox</Link>
            </Button>
          </>
        }
      />

      {kpiError ? <ErrorState error={kpiError} onRetry={() => void summary.refetch()} compact className="mb-4" /> : null}

      {kpiLoading ? (
        <KpiSkeleton count={6} />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="Enquiries today" value={v("enquiries_today")} context={m ? `${m.quotations_sent_today} quotations sent today` : undefined} to="/sales/enquiries" />
          <MetricCard label="Needs info" value={v("needs_info")} emphasis={n("needs_info") ? "warning" : "default"} context="Enquiries with gaps to resolve" to="/sales/enquiries?enq_f=%5B%7B%22id%22%3A%22status%22%2C%22value%22%3A%22needs_info%22%7D%5D" />
          <MetricCard label="Awaiting approval" value={v("awaiting_approval")} context="Quotations in the approval queue" to="/platform/approvals" />
          <MetricCard label="Awaiting customer" value={v("awaiting_customer")} context="Sent, no reply yet" to="/sales/reports?report=pending_quotes" />
          <MetricCard label="Follow-ups due" value={v("followups_due")} emphasis={n("followups_due") ? "warning" : "default"} context="Due today or overdue" to="/sales/quotations?view=followups" />
          <MetricCard label="SLA overdue" value={m ? slaOverdue : "—"} emphasis={slaOverdue ? "danger" : "default"} context={m ? `${v("enquiries_sla_overdue")} enquiries · ${v("approvals_sla_overdue")} approvals` : undefined} to="/platform/approvals" />
        </div>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="grid content-start gap-4 xl:col-span-2">
          <Panel
            title="Needs attention"
            description="Gaps, conflicts, blocked quotations and due follow-ups, oldest first"
            flush
            actions={<span className="text-support text-muted-foreground tabular">{attention.length} items</span>}
          >
            <DataTable
              columns={columns}
              data={attention}
              isLoading={enquiries.isLoading || quotations.isLoading}
              error={enquiries.error ?? quotations.error}
              onRetry={() => { void enquiries.refetch(); void quotations.refetch(); }}
              onRowClick={(r) => nav(r.to)}
              minimal
              pageSize={10}
              emptyTitle="Nothing needs attention"
              emptyDescription="No gaps, conflicts, blocked quotations or due follow-ups right now."
              caption="Items that need attention"
              className="border-0"
            />
          </Panel>
          {can("approvals.read") && (
            <Panel title="Waiting for my decision" flush actions={<Button variant="ghost" size="sm" asChild><Link to="/platform/approvals">Approval queue</Link></Button>}>
              {approvals.isLoading ? (
                <div className="p-4"><KpiSkeleton count={2} /></div>
              ) : approvals.data?.items.length ? (
                <ul className="divide-y divide-hairline">
                  {approvals.data.items.slice(0, 5).map((a) => (
                    <li key={a.id}>
                      <Link to={`/platform/approvals/${a.id}`} className="flex items-center gap-3 px-4 py-2.5 text-[0.8125rem] hover:bg-surface-hover">
                        <span className="font-medium tabular">{a.id}</span>
                        <span className="rounded bg-surface-secondary px-1.5 font-mono text-[0.6875rem] text-subtle-foreground">{a.action}</span>
                        <span className="text-subtle-foreground">{a.artifact_id} v{a.artifact_version}</span>
                        <span className="ml-auto tabular">{a.amount ? formatInr(a.amount) : "—"}</span>
                        <span className="w-20 text-right text-muted-foreground tabular">{formatAge(a.created_at)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-6 text-center text-[0.8125rem] text-muted-foreground">No approvals are waiting for you.</p>
              )}
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel
            title="Pipeline by stage"
            description={pipeline.data ? `${pipeline.data.totals.open_count} open · conversion ${pipeline.data.totals.conversion_pct ?? "—"}%` : "Opportunities per stage"}
          >
            {pipeline.isLoading ? <ChartSkeleton height={220} /> : pipeline.error ? <ErrorState error={pipeline.error} onRetry={() => void pipeline.refetch()} compact /> : (
              <>
                <StageBarChart data={stageData} ariaLabel="Opportunities by stage" valueLabel="Opportunities" />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[0.75rem]">
                  {stageData.filter((s) => s.note).map((s) => (
                    <div key={s.key} className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">{s.label}</dt>
                      <dd className="tabular">{s.note}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Panel>
          <Panel title="Open opportunity ageing" description={oldest ? `Oldest: ${oldest.id}, ${oldest.d} days` : "Days since the opportunity opened"}>
            {pipeline.isLoading ? <ChartSkeleton height={180} /> : <ColumnChart data={ageing} height={180} ariaLabel="Open opportunities by age bucket" valueLabel="Opportunities" />}
          </Panel>
        </div>
      </div>
      <p className="mt-4 text-support text-muted-foreground">
        Tile counts and values in INR are computed by the server over all records{summary.data?.scope === "own" ? " you can see (yours and unassigned)" : ""}. Ageing buckets: 0–2, 3–7, 8–15 and over 15 days.
      </p>
    </Page>
  );
}
