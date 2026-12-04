import { Link } from "react-router-dom";
import { ExternalLink, FileDown } from "lucide-react";
import type { Approval } from "@/api/types";
import { Panel, KeyValueList } from "@/components/shared/section";
import { InlineWarning } from "@/components/shared/data-gaps";
import { RecordLink } from "@/components/shared/record-link";
import { Bone } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/utils/date";
import { usePurchaseOrder } from "../../api/procurement-queries";
import { PoLinesTable } from "./po-lines";

/**
 * UI-PR-11 PO approval panel, shown inside the approval detail for AP-PO-ISSUE. It shows the live PO so the approver
 * sees lines, totals and dates; the decision itself stays in the approval decision bar (hash-checked by the server).
 */
export function PoApprovalPanel({ poId, approval }: { poId: string; approval: Approval }) {
  const q = usePurchaseOrder(poId);
  return (
    <Panel
      title={<span className="flex items-center gap-2">Purchase order <RecordLink id={poId} /></span>}
      description="UI-PR-11 · the PO as it is now. Compare its hash with the approved version below."
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild><a href={`/api/v1/procurement/purchase-orders/${poId}/pdf`} target="_blank" rel="noopener noreferrer"><FileDown aria-hidden /> PO PDF</a></Button>
          <Button variant="ghost" size="sm" asChild><Link to={`/procurement/purchase-orders/${poId}`}><ExternalLink aria-hidden /> Open</Link></Button>
        </div>
      }
    >
      {q.isLoading ? <div className="grid gap-2"><Bone className="h-4 w-1/2" /><Bone className="h-24 w-full" /></div> : q.error || !q.data ? <ErrorState compact error={q.error} onRetry={() => void q.refetch()} /> : (
        <div className="grid gap-4">
          {q.data.content_hash && q.data.content_hash !== approval.artifact_hash && <InlineWarning tone="danger">The PO changed after this approval was requested. The server will refuse an approval of the old version.</InlineWarning>}
          <KeyValueList columns={3} items={[
            ["Supplier", <span>{q.data.supplier_name ?? q.data.supplier_id} <span className="text-muted-foreground">({q.data.supplier_id})</span></span>],
            ["Comparison", <RecordLink id={q.data.comparison_id} />],
            ["Supplier quotation", <RecordLink id={q.data.supplier_quotation_id} />],
            ["Need by", formatDate(q.data.need_by)],
            ["Committed delivery", formatDate(q.data.committed_date)],
            ["Payment terms", q.data.payment_terms ?? "—"],
            ["Delivery place", q.data.delivery_place ?? "—"],
            ["PR", <RecordLink id={q.data.pr_id} />],
            ["Version", `v${q.data.version}`],
          ]} />
          <div className="rounded-md border border-hairline"><PoLinesTable po={q.data} /></div>
        </div>
      )}
    </Panel>
  );
}
