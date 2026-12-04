import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Rfq } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { ViewTabs, useView, type ViewDef } from "@/components/shared/view-tabs";
import { formatAge, formatDate, isPastDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useRfqs } from "../../api/procurement-queries";

const STATUSES = ["draft", "pending_approval", "approved", "sent", "open", "closed", "cancelled"];
/** Same set as the quotation review queue (UI-PR-07). */
const NEEDS_REVIEW = new Set(["conflict", "needs_info", "parse_failed"]);
const firstToReview = (r: Rfq) => r.quotations.find((x) => NEEDS_REVIEW.has(x.status));

type View = "all" | "open" | "quotes_to_review" | "comparisons" | "closed";
/**
 * Stage 3 views. "Quotes to review" replaces the supplier quotation list (UI-PR-07, /procurement/quotations) and opens the
 * review workspace; "Comparisons" replaces the comparison list (UI-PR-08, /procurement/comparisons). The RFQ list API
 * carries no comparison status, so the view lists every RFQ with a comparison rather than claiming "ready to select".
 */
const VIEWS: readonly ViewDef<View>[] = [
  { value: "all", label: "All", screenId: "UI-PR-06" },
  { value: "open", label: "Open", screenId: "UI-PR-06", description: "Drafts, awaiting send approval, or collecting replies" },
  { value: "quotes_to_review", label: "Quotes to review", screenId: "UI-PR-07", description: "A supplier reply has a conflict, a missing value or a parse failure" },
  { value: "comparisons", label: "Comparisons", screenId: "UI-PR-08", description: "Replies compared; the recommendation and selection are on the comparison" },
  { value: "closed", label: "Closed", screenId: "UI-PR-06" },
];
const IN_VIEW: Record<View, (r: Rfq) => boolean> = {
  all: () => true,
  open: (r) => ["draft", "pending_approval", "approved", "sent", "open"].includes(r.status) && !r.comparison_id,
  quotes_to_review: (r) => !!firstToReview(r),
  comparisons: (r) => !!r.comparison_id,
  closed: (r) => ["closed", "cancelled"].includes(r.status),
};

/** UI-PR-06 RFQ management: every RFQ with supplier response progress and ageing, in work-queue views. */
export function RfqsPage() {
  const nav = useNavigate();
  const q = useRfqs();
  const [view, setView] = useView(VIEWS);
  const data = useMemo(() => q.data?.items.filter(IN_VIEW[view.value]), [q.data, view.value]);
  const open = (r: Rfq) => {
    const sq = view.value === "quotes_to_review" ? firstToReview(r) : undefined;
    if (sq) nav(`/procurement/quotations/${sq.id}?queue=review`);
    else if (view.value === "comparisons" && r.comparison_id) nav(`/procurement/comparisons/${r.comparison_id}`);
    else nav(`/procurement/rfqs/${r.id}`);
  };
  const columns = useMemo<ColumnDef<Rfq, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="RFQ" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "RFQ" } },
    { accessorKey: "pr_id", header: "PR", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PR" } },
    { accessorKey: "item_id", header: "Item", meta: { label: "Item" } },
    { accessorKey: "qty", header: "Qty", cell: ({ row }) => <span className="tabular">{formatQty(row.original.qty, row.original.uom)}</span>, meta: { align: "right", label: "Qty" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { id: "review", accessorFn: (r) => r.quotations.filter((x) => NEEDS_REVIEW.has(x.status)).length, header: "To review", cell: ({ getValue }) => <span className={Number(getValue()) ? "font-medium text-warning tabular" : "text-muted-foreground tabular"}>{String(getValue())}</span>, meta: { align: "right", label: "To review" } },
    { id: "responses", accessorFn: (r) => r.quotations.length, header: "Responses", cell: ({ row }) => <span className="tabular">{row.original.quotations.length} / {row.original.suppliers.length}</span>, meta: { align: "right", label: "Responses" } },
    { accessorKey: "due_date", header: ({ column }) => <SortableHeader column={column} title="Reply due" />, cell: ({ row }) => <span className={row.original.due_date && isPastDate(row.original.due_date) && ["sent", "open"].includes(row.original.status) ? "font-medium text-danger tabular" : "tabular"}>{formatDate(row.original.due_date)}</span>, meta: { label: "Reply due" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "comparison_id", header: "Comparison", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Comparison" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Age" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Age" } },
  ], []);
  return (
    <Page>
      <PageHeader title="RFQs" screenId="UI-PR-06" description="RFQs drafted by the procurement assistant from checked requisitions: suppliers and send approval, replies to review, and the comparison." />
      <ViewTabs label="RFQ views" views={VIEWS} value={view.value} onChange={setView} />
      <DataTable
        key={view.value}
        columns={columns}
        data={data}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={open}
        urlKey="rfq"
        searchPlaceholder="Search RFQ, PR or item…"
        initialSorting={[{ id: "created_at", desc: true }]}
        filters={[{ columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]}
        initialHidden={view.value === "quotes_to_review" ? [] : ["review"]}
        emptyTitle={view.value === "all" ? "No RFQs yet" : "No RFQs in this view"}
        emptyDescription="The procurement assistant drafts an RFQ once a requisition is checked."
        caption="RFQs"
      />
    </Page>
  );
}
