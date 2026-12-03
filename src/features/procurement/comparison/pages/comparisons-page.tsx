import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Rfq } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { InlineWarning } from "@/components/shared/data-gaps";
import { DataTable, SortableHeader } from "@/components/data-table";
import { formatAge, formatDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useRfqs } from "../../api/procurement-queries";

/**
 * UI-PR-08 comparisons list. The API has no list endpoint for comparisons, so the list is the RFQs that already have
 * one (rfq.comparison_id). Opening a row loads the comparison itself.
 */
export function ComparisonsPage() {
  const nav = useNavigate();
  const q = useRfqs();
  const data = useMemo(() => q.data?.items.filter((r) => r.comparison_id), [q.data]);
  const columns = useMemo<ColumnDef<Rfq, unknown>[]>(() => [
    { accessorKey: "comparison_id", header: "Comparison", cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>, meta: { label: "Comparison" } },
    { accessorKey: "id", header: "RFQ", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "RFQ" } },
    { accessorKey: "pr_id", header: "PR", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PR" } },
    { accessorKey: "item_id", header: "Item", meta: { label: "Item" } },
    { accessorKey: "qty", header: "Qty", cell: ({ row }) => <span className="tabular">{formatQty(row.original.qty, row.original.uom)}</span>, meta: { align: "right", label: "Qty" } },
    { id: "quotes", accessorFn: (r) => r.quotations.length, header: "Quotes", cell: ({ row }) => <span className="tabular">{row.original.quotations.length} of {row.original.suppliers.length}</span>, meta: { align: "right", label: "Quotes" } },
    { accessorKey: "status", header: "RFQ status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, meta: { label: "RFQ status" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "updated_at", header: ({ column }) => <SortableHeader column={column} title="Updated" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Updated" } },
  ], []);
  return (
    <Page>
      <PageHeader title="Quotation comparisons" screenId="UI-PR-08" description="Side-by-side comparisons the procurement assistant built once replies were collected. The agent recommends; a person selects." />
      <InlineWarning tone="info" className="mb-4">Listed from RFQs that have a comparison; the API does not offer a separate comparisons list.</InlineWarning>
      <DataTable
        columns={columns}
        data={data}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/procurement/comparisons/${r.comparison_id}`)}
        urlKey="cmp"
        searchPlaceholder="Search comparison, RFQ or item…"
        initialSorting={[{ id: "updated_at", desc: true }]}
        emptyTitle="No comparisons yet"
        emptyDescription="A comparison is built when an RFQ's response window closes."
        caption="Comparisons"
      />
    </Page>
  );
}
