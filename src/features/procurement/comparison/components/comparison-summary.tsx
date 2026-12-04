import { Link } from "react-router-dom";
import { Award, CheckCircle2, ExternalLink } from "lucide-react";
import { Panel } from "@/components/shared/section";
import { Pill, StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth";
import { useComparison } from "../../api/procurement-queries";
import { ComparisonGrid } from "./comparison-grid";

/**
 * UI-PR-08 inside the RFQ (Stage 3): the comparison grid and recommendation for this RFQ. Recompute, weights and the
 * selection dialog (UI-PR-09) stay on the comparison page, which this links to.
 */
export function ComparisonSummary({ comparisonId }: { comparisonId: string | null }) {
  const { can } = useAuth();
  const q = useComparison(comparisonId);
  if (!comparisonId) return <Panel><EmptyState title="No comparison yet" description="The procurement assistant compares the replies when the response window closes." /></Panel>;
  if (q.isLoading) return <Panel><TableSkeleton rows={3} columns={5} withToolbar={false} /></Panel>;
  if (q.error || !q.data) return <Panel><ErrorState compact error={q.error} onRetry={() => void q.refetch()} /></Panel>;
  const c = q.data;
  const rec = c.rows.find((r) => r.recommended);
  const canSelect = can("procurement.select") && !["pending_selection", "selected"].includes(c.status) && c.rows.length > 0;
  return (
    <Panel
      flush
      title={<span className="flex flex-wrap items-center gap-2">{c.id} <StatusBadge status={c.status} /></span>}
      description={rec ? <span className="inline-flex items-center gap-1"><Award aria-hidden className="size-3.5 text-primary" /> Recommended: {rec.columns.supplier ?? rec.supplier_id} (rank {rec.rank}). A suggestion, not a decision.</span> : "No eligible quotation to recommend yet."}
      actions={
        <div className="flex gap-2">
          {canSelect && <Button size="sm" asChild><Link to={`/procurement/comparisons/${c.id}?select=1`}><CheckCircle2 aria-hidden /> Select supplier</Link></Button>}
          <Button size="sm" variant="outline" asChild><Link to={`/procurement/comparisons/${c.id}`}><ExternalLink aria-hidden /> Open comparison</Link></Button>
        </div>
      }
    >
      {c.rows.length ? <ComparisonGrid c={c} selectedSq={c.selected_quotation_id} /> : <p className="px-4 py-8 text-center text-[0.8125rem] text-muted-foreground">No quotations accepted for comparison yet.</p>}
      {c.selected_supplier_id && <p className="border-t px-4 py-2.5 text-[0.8125rem]"><Pill tone="success">Selected</Pill> {c.selected_supplier_id} ({c.selected_quotation_id})</p>}
    </Panel>
  );
}
