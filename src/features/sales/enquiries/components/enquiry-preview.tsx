import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { KeyValueList } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataGaps } from "@/components/shared/data-gaps";
import { ConfidenceIndicator } from "@/components/shared/confidence-indicator";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { formatDate, formatDateTime } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useEnquiry } from "../../api/sales-queries";

export function EnquiryPreview({ id }: { id: string }) {
  const q = useEnquiry(id);
  if (q.isLoading) return <div className="p-5"><DetailSkeleton /></div>;
  if (q.error || !q.data) return <div className="p-5"><ErrorState error={q.error} onRetry={() => void q.refetch()} compact /></div>;
  const e = q.data;
  return (
    <ScrollArea className="h-[calc(100svh-5.0625rem)]">
      <div className="grid gap-5 p-5">
        <div className="flex items-center gap-2">
          <StatusBadge status={e.status} />
          <ConfidenceIndicator value={e.confidence} />
          <Button size="sm" className="ml-auto" asChild>
            <Link to={`/sales/enquiries/${e.id}`}>Open 360 <ArrowRight aria-hidden /></Link>
          </Button>
        </div>
        <KeyValueList
          items={[
            ["Customer", e.customer?.name ?? e.customer_text ?? "Not matched"],
            ["Contact", [e.contact_name, e.contact_email].filter(Boolean).join(" · ") || "—"],
            ["Received", formatDateTime(e.created_at)],
            ["Need by", formatDate(e.need_by)],
            ["Quote by", formatDate(e.quote_by)],
            ["Quotation", e.quotation ? `${e.quotation.id} v${e.quotation.version} (${e.quotation.status.replace(/_/g, " ")})` : "Not drafted"],
          ]}
        />
        <DataGaps missing={e.missing_fields} conflicts={e.conflicts} />
        <div>
          <h3 className="mb-2 text-panel">Lines</h3>
          <ul className="divide-y divide-hairline rounded-md border border-hairline text-[0.8125rem]">
            {e.lines.map((l) => (
              <li key={l.id} className="flex gap-3 px-3 py-2">
                <span className="text-muted-foreground tabular">{l.line_no}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.item_id ?? "Item not matched"}</span>
                  <span className="block truncate text-support text-muted-foreground">{l.product_text}</span>
                </span>
                <span className="tabular">{formatQty(l.qty, l.uom)}</span>
              </li>
            ))}
          </ul>
        </div>
        {e.source_message && (
          <div>
            <h3 className="mb-2 text-panel">Original email</h3>
            <UntrustedText text={e.source_message.body_text ?? e.source_message.snippet} maxHeight="16rem" />
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
