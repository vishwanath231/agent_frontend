import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Pencil, XCircle } from "lucide-react";
import type { PurchaseRequisition } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataGaps } from "@/components/shared/data-gaps";
import { ValueView } from "@/components/shared/value-view";
import { SimpleTable } from "@/components/shared/simple-table";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { WorkflowSteps } from "@/features/platform/agent-monitor/components/workflow-steps";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatDate, formatDateTime } from "@/utils/date";
import { formatNumber, formatQty } from "@/utils/quantity";
import { useRequisition, useSupplierLookup } from "../../api/procurement-queries";
import { EditPrDialog } from "../components/edit-pr-dialog";
import { agentName } from "@/lib/agents";

type Check = { check: string; ok: boolean; detail?: string };
const checksOf = (v: PurchaseRequisition["validation"]["checks"]): Check[] =>
  !v ? [] : Array.isArray(v) ? v : Object.entries(v).map(([check, ok]) => ({ check, ok: !!ok }));

/** UI-PR-03 PR detail: lines, visible sizing formula, validation checklist, suggested suppliers, RFQs and timeline. */
export function RequisitionDetailPage() {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const q = useRequisition(id);
  const [edit, setEdit] = useState(false);
  const item = q.data?.lines[0]?.item_id;
  const lookup = useSupplierLookup(item);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  const pr = q.data;
  const sizing = pr.calculation.sizing;
  const checks = checksOf(pr.validation.checks);
  const editable = can("procurement.write") && ["draft", "needs_info", "validated"].includes(pr.status);
  return (
    <Page>
      <PageHeader
        title={pr.id}
        screenId="UI-PR-03"
        description={pr.reason ?? undefined}
        meta={<><StatusBadge status={pr.status} /><Pill tone={pr.demand_status === "confirmed" ? "success" : "warning"}>Demand {pr.demand_status}</Pill><span>Source: {humanize(pr.source)}</span>{pr.shortage_id && <span>Shortage <RecordLink id={pr.shortage_id} type="shortage" /></span>}{pr.demand_ref && <span>Demand <RecordLink id={pr.demand_ref} /></span>}<span>Plant {pr.plant}</span></>}
        actions={editable ? <Button variant="outline" onClick={() => setEdit(true)}><Pencil aria-hidden /> Edit</Button> : undefined}
      />
      {pr.demand_status === "provisional" && <p className="mb-4 rounded-md border border-warning/25 bg-warning-subtle px-4 py-2.5 text-[0.8125rem] text-warning">Demand is provisional: RFQs may go out, but supplier selection and the PO wait until the customer order is confirmed (OQ-12).</p>}
      <DataGaps className="mb-4" missing={pr.missing_fields} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Lines" flush>
            <SimpleTable head={["Item", "Specification", "Shortage", "PR quantity", "Need by"]} align={[0, 0, 1, 1, 0]} empty="No lines" rows={pr.lines.map((l) => [l.item_id ?? l.item_text ?? "—", l.spec ?? "—", formatNumber(l.shortage_qty), formatQty(l.qty, l.uom), formatDate(l.need_by)])} />
          </Panel>
          <Panel title="Quantity sizing" description="Worked out by the procurement assistant from the shortage, the minimum order quantity and the pack size">
            {sizing ? (
              <div className="grid gap-3">
                <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {([["Shortage", sizing.shortage], ["MOQ", sizing.moq], ["Lot size", sizing.lot_size], ["PR quantity", sizing.pr_qty]] as const).map(([k, v]) => (
                    <div key={k} className={k === "PR quantity" ? "rounded-md bg-primary-subtle px-3 py-2" : "rounded-md bg-surface-secondary px-3 py-2"}>
                      <dt className="text-support text-muted-foreground">{k}</dt>
                      <dd className="text-[1rem] font-semibold tabular">{formatQty(v, pr.lines[0]?.uom)}</dd>
                    </div>
                  ))}
                </dl>
                {sizing.formula && <code className="rounded-md bg-surface-secondary px-3 py-2 text-[0.75rem] text-subtle-foreground">{sizing.formula}</code>}
              </div>
            ) : pr.calculation.manual ? <p className="text-[0.8125rem] text-muted-foreground">Manual requisition: quantity entered by the requester.</p> : <ValueView value={pr.calculation} />}
          </Panel>
          <Panel title="Suggested suppliers" description={lookup.data?.list_flags.length ? `Flags: ${lookup.data.list_flags.map(humanize).join(", ")}` : "Approved list for this item"} flush>
            {lookup.isLoading ? <div className="p-4"><DetailSkeleton /></div> : (
              <SimpleTable head={["Supplier", "Approved", "Lead time", "MOQ", "Last price", "OTD", "Risk flags"]} align={[0, 0, 1, 1, 1, 1, 0]} empty="No supplier is set up for this item" rows={(lookup.data?.suppliers ?? []).map((s) => [<RecordLink key="s" id={s.supplier_id}>{s.name}</RecordLink>, s.approved ? <Pill key="a" tone="success">Approved</Pill> : <Pill key="a" tone="danger">Not approved</Pill>, s.lead_time_days != null ? `${s.lead_time_days} d` : "—", formatNumber(s.moq), s.last_price ? `₹${s.last_price}` : "—", s.otd_pct != null ? `${s.otd_pct}% (${s.otd_basis})` : "—", s.risk_flags.length ? s.risk_flags.map(humanize).join(", ") : "—"])} />
            )}
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Validation" description={pr.validation.at ? `Checked ${formatDateTime(pr.validation.at)}` : undefined}>
            {checks.length ? (
              <ul className="grid gap-1.5 text-[0.8125rem]">
                {checks.map((c) => (
                  <li key={c.check} className="flex items-center gap-2">
                    {c.ok ? <CheckCircle2 aria-hidden className="size-4 text-success" /> : <XCircle aria-hidden className="size-4 text-danger" />}
                    <span className="font-medium">{humanize(c.check)}</span>
                    <span className="text-muted-foreground">{c.ok ? "passed" : "failed"}{c.detail ? ` · ${c.detail}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[0.8125rem] text-muted-foreground">Not validated yet.</p>}
          </Panel>
          <Panel title="RFQs">
            {pr.rfqs.length ? (
              <ul className="grid gap-1.5 text-[0.8125rem]">{pr.rfqs.map((r) => <li key={r.id} className="flex items-center gap-2"><Link className="font-medium text-primary hover:underline" to={`/procurement/rfqs/${r.id}`}>{r.id}</Link><span className="text-muted-foreground">v{r.version}</span><StatusBadge status={r.status} /></li>)}</ul>
            ) : <p className="text-[0.8125rem] text-muted-foreground">No RFQ yet. The procurement assistant drafts one once the requisition is checked.</p>}
          </Panel>
          <Panel title="Details">
            <KeyValueList items={[["Requested by", agentName(pr.requested_by)], ["Requirement", pr.requirement_id ?? "—"], ["Created", formatDateTime(pr.created_at)], ["Trace", pr.trace_id && can("agents.read") ? <Link key="t" className="text-primary hover:underline" to={`/platform/agents/traces/${pr.trace_id}`}>{pr.trace_id.slice(0, 12)}…</Link> : "—"]]} />
          </Panel>
          <Panel title="Sourcing workflow (WF-02)"><WorkflowSteps workflow={pr.workflow} /></Panel>
          <Panel title="Activity"><EntityHistory entityIds={[pr.id, ...pr.rfqs.map((r) => r.id)]} /></Panel>
        </div>
      </div>
      <EditPrDialog pr={pr} open={edit} onOpenChange={setEdit} />
    </Page>
  );
}
