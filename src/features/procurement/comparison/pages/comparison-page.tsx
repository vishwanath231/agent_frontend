import { useState } from "react";
import { useParams } from "react-router-dom";
import { Award, CheckCircle2, RefreshCw } from "lucide-react";
import type { Comparison } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { HashDisplay } from "@/components/shared/hash-display";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { InlineWarning } from "@/components/shared/data-gaps";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { useUrlState } from "@/hooks/use-url-state";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useComparison, useRecompute } from "../../api/procurement-queries";
import { ComparisonGrid, WeightsList } from "../components/comparison-grid";
import { SelectSupplierSheet } from "../components/select-supplier-sheet";

const FROZEN = new Set(["pending_selection", "selected"]);
const KEYS = ["select"] as const;

/**
 * UI-PR-08 Quotation comparison: grid, weights, recommendation and the suppliers that did not reply. UI-PR-09 supplier
 * selection is a side sheet here (`?select=1`; formerly /procurement/selection/:id).
 */
export function ComparisonPage() {
  const { id = "" } = useParams();
  const q = useComparison(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <ComparisonView c={q.data} />;
}

function ComparisonView({ c }: { c: Comparison }) {
  const { can } = useAuth();
  const recompute = useRecompute(c.id);
  const [confirm, setConfirm] = useState(false);
  const [u, setU] = useUrlState(KEYS);
  const rec = c.rows.find((r) => r.recommended);
  const frozen = FROZEN.has(c.status);
  const canSelect = can("procurement.select") && !frozen && c.rows.length > 0;
  return (
    <Page wide>
      <PageHeader
        title={c.id}
        screenId="UI-PR-08"
        meta={<><StatusBadge status={c.status} /><span>RFQ <RecordLink id={c.rfq_id} /></span><span>PR <RecordLink id={c.pr.id} /></span>{c.selection_approval_id && <span>Selection approval <RecordLink id={c.selection_approval_id} /></span>}<HashDisplay hash={c.content_hash} /><AsOfTimestamp at={c.as_of} /></>}
        actions={
          <>
            {can("procurement.write") && <Button variant="outline" disabled={frozen || recompute.isPending} title={frozen ? "Selection is in progress; the comparison is frozen" : undefined} onClick={() => setConfirm(true)}><RefreshCw aria-hidden /> Recompute</Button>}
            {canSelect && <Button onClick={() => setU({ select: "1" })}><CheckCircle2 aria-hidden /> Select supplier</Button>}
          </>
        }
      />
      {c.pr.demand_status !== "confirmed" && <InlineWarning className="mb-4">Demand for {c.pr.id} is {c.pr.demand_status}{c.pr.demand_ref ? ` (${c.pr.demand_ref})` : ""}. Selection and the PO wait until the customer order is confirmed (OQ-12) unless the PR was raised manually.</InlineWarning>}
      {frozen && <InlineWarning tone="info" className="mb-4">{c.status === "selected" ? "A supplier has been selected and approved." : "A selection is waiting for approval."} The comparison is frozen and cannot be recomputed.</InlineWarning>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Recommendation" description="Prepared by the procurement assistant from the weighted score. It is a suggestion, not a decision.">
            {rec ? (
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center gap-2"><Award aria-hidden className="size-5 text-primary" /><span className="text-section">{rec.columns.supplier ?? rec.supplier_id}</span><Pill tone="brand">Rank {rec.rank}</Pill>{!rec.eligible && <Pill tone="danger">Not eligible</Pill>}</div>
                {c.recommendation_reasons.length > 0 ? <ul className="list-disc space-y-1 pl-5 text-[0.8125rem]">{c.recommendation_reasons.map((r, i) => <li key={i}>{r}</li>)}</ul> : <p className="text-[0.8125rem] text-muted-foreground">No reasons recorded.</p>}
              </div>
            ) : c.recommendation_reasons.length > 0 ? (
              <div className="grid gap-1.5 text-[0.8125rem]">
                <p className="font-medium">No recommendation</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">{c.recommendation_reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </div>
            ) : <p className="text-[0.8125rem] text-muted-foreground">No recommendation: no quotation is eligible yet. Resolve quotations in the review queue, then recompute.</p>}
            {c.selected_supplier_id && <div className="mt-4 rounded-md border border-hairline bg-surface-secondary px-3 py-2.5 text-[0.8125rem]"><span className="font-medium">Selected: {c.selected_supplier_id}</span> ({c.selected_quotation_id}){c.selection_reason && <div className="mt-1 text-muted-foreground">{c.selection_reason}</div>}</div>}
          </Panel>
          <Panel flush title={`Comparison (${c.rows.length} quotation${c.rows.length === 1 ? "" : "s"})`}>
            {c.rows.length ? <ComparisonGrid c={c} selectedSq={c.selected_quotation_id} /> : <p className="px-4 py-8 text-center text-[0.8125rem] text-muted-foreground">No quotations accepted for comparison yet.</p>}
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Request"><KeyValueList items={[["Item", c.rfq.item_id ?? "—"], ["Quantity", formatQty(c.rfq.qty, c.rfq.uom)], ["Need by", formatDate(c.rfq.need_by)], ["Demand", <StatusBadge status={c.pr.demand_status} />]]} /></Panel>
          <Panel title="Scoring weights" description="From the procurement policy. Change them in Admin."><WeightsList weights={c.weights} /></Panel>
          <Panel title={`No response (${c.no_response.length})`}>
            {c.no_response.length ? <ul className="grid gap-2 text-[0.8125rem]">{c.no_response.map((n) => <li key={n.supplier_id} className="flex items-center gap-2"><span className="font-medium">{n.supplier_id}</span><StatusBadge status={n.status} /><span className="ml-auto text-muted-foreground">{n.reminders_sent} reminder{n.reminders_sent === 1 ? "" : "s"}</span></li>)}</ul> : <p className="text-[0.8125rem] text-muted-foreground">Every invited supplier replied.</p>}
          </Panel>
          <Panel title="Activity"><EntityHistory entityIds={[c.id, c.selection_approval_id]} /></Panel>
        </div>
      </div>
      {u.select === "1" && !can("procurement.select") && <InlineWarning tone="info" className="mt-4">Selecting a supplier needs the procurement.select permission. You can review the comparison.</InlineWarning>}
      <SelectSupplierSheet c={c} open={u.select === "1" && can("procurement.select")} onOpenChange={(o) => setU({ select: o ? "1" : null })} />
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Recompute this comparison?" description="The server rebuilds rows and scores from the quotations accepted so far, using the current policy weights." confirmLabel="Recompute" pending={recompute.isPending} onConfirm={() => recompute.mutateAsync()} />
    </Page>
  );
}
