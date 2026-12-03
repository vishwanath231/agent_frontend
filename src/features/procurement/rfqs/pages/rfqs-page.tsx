import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Rfq } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { formatAge, formatDate, isPastDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useRfqs } from "../../api/procurement-queries";

const STATUSES = ["draft", "pending_approval", "approved", "sent", "open", "closed", "cancelled"];

/** UI-PR-06 RFQ management: every RFQ with supplier response progress and ageing. */
export function RfqsPage() {
  const nav = useNavigate();
  const q = useRfqs();
  const columns = useMemo<ColumnDef<Rfq, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="RFQ" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "RFQ" } },
    { accessorKey: "pr_id", header: "PR", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PR" } },
    { accessorKey: "item_id", header: "Item", meta: { label: "Item" } },
    { accessorKey: "qty", header: "Qty", cell: ({ row }) => <span className="tabular">{formatQty(row.original.qty, row.original.uom)}</span>, meta: { align: "right", label: "Qty" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { id: "responses", accessorFn: (r) => r.quotations.length, header: "Responses", cell: ({ row }) => <span className="tabular">{row.original.quotations.length} / {row.original.suppliers.length}</span>, meta: { align: "right", label: "Responses" } },
    { accessorKey: "due_date", header: ({ column }) => <SortableHeader column={column} title="Reply due" />, cell: ({ row }) => <span className={row.original.due_date && isPastDate(row.original.due_date) && ["sent", "open"].includes(row.original.status) ? "font-medium text-danger tabular" : "tabular"}>{formatDate(row.original.due_date)}</span>, meta: { label: "Reply due" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "comparison_id", header: "Comparison", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Comparison" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Age" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Age" } },
  ], []);
  return (
    <Page>
      <PageHeader title="RFQ management" screenId="UI-PR-06" description="RFQs drafted by the procurement assistant from checked requisitions. Confirm suppliers and submit for send approval; watch replies arrive." />
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/procurement/rfqs/${r.id}`)}
        urlKey="rfq"
        searchPlaceholder="Search RFQ, PR or item…"
        initialSorting={[{ id: "created_at", desc: true }]}
        filters={[{ columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]}
        emptyTitle="No RFQs yet"
        emptyDescription="The procurement assistant drafts an RFQ once a requisition is checked."
        caption="RFQs"
      />
    </Page>
  );
}
