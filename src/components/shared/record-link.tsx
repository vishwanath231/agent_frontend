import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Routes for business identifiers so every reference is clickable (P-05 §8 traceability). */
export function hrefFor(id: string | null | undefined, type?: string | null): string | null {
  if (!id) return null;
  const t = type ?? "";
  const p = id.split("-")[0];
  if (t === "quotation" || p === "QUO") return `/sales/quotations/${id}`;
  if (t === "enquiry" || p === "ENQ") return `/sales/enquiries/${id}`;
  if (t === "customer" || p === "CUST") return `/sales/customers/${id}`;
  if (t === "purchase_requisition" || p === "PR") return `/procurement/requisitions/${id}`;
  if (t === "rfq" || p === "RFQ") return `/procurement/rfqs/${id}`;
  if (t === "supplier_quotation" || p === "SQ") return `/procurement/quotations/${id}`;
  if (t === "comparison" || p === "CMP") return `/procurement/comparisons/${id}`;
  if (t === "purchase_order" || p === "PO") return `/procurement/purchase-orders/${id}`;
  if (t === "supplier" || p === "SUP") return `/procurement/suppliers/${id}`;
  if (p === "DLY" || t === "delay") return `/procurement/delays/${id}`;
  if (t === "approval" || p === "APR") return `/platform/approvals/${id}`;
  if (p === "TSK" || t === "task") return `/platform/agents/tasks/${id}`;
  if (p === "WF" || t === "workflow") return `/platform/agents/workflows/${id}`;
  if (p === "MSG" || t === "mail_message") return `/platform/mail/${id}`;
  if (p === "THR" || t === "thread") return `/platform/mail/threads/${id}`;
  if (p === "OPP" || t === "opportunity") return `/sales/opportunities?focus=${id}`;
  if (p === "SHT" || t === "shortage") return `/procurement/requisitions?tab=shortages&focus=${id}`;
  if (p === "FUP" || t === "followup") return `/sales/followups/${id}`;
  if (p === "SFU" || t === "supplier_followup") return `/procurement/supplier-followups/${id}`;
  return null;
}

export function RecordLink({ id, type, className, children }: { id: string | null | undefined; type?: string | null; className?: string; children?: React.ReactNode }) {
  if (!id) return <span className="text-muted-foreground">—</span>;
  const href = hrefFor(id, type);
  const content = children ?? id;
  if (!href) return <span className={cn("font-medium whitespace-nowrap tabular", className)}>{content}</span>;
  return (
    <Link to={href} className={cn("font-medium whitespace-nowrap text-primary tabular underline-offset-2 hover:underline focus-visible:underline", className)}>
      {content}
    </Link>
  );
}
