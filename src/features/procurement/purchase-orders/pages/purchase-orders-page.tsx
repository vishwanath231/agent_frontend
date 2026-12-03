import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { PurchaseOrder } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { formatInr } from "@/utils/currency";
import { formatDate } from "@/utils/date";
import { usePurchaseOrders } from "../../api/procurement-queries";

const STATUSES = ["draft", "pending_approval", "approved", "sent", "confirmed", "unconfirmed", "delayed", "received", "closed", "cancelled"];

/** UI-PR-10 purchase orders: every PO drafted from an approved selection. */
export function PurchaseOrdersPage() {
  const nav = useNavigate();
  const q = usePurchaseOrders();
  const columns = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="PO" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "PO" } },
    { id: "supplier", accessorFn: (r) => `${r.supplier_name ?? ""} ${r.supplier_id}`, header: "Supplier", cell: ({ row }) => <span>{row.original.supplier_name ?? row.original.supplier_id} <span className="text-muted-foreground">{row.original.supplier_id}</span></span>, meta: { label: "Supplier" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "grand_total", header: "Grand total", cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, sortingFn: (a, b) => Number(a.original.grand_total) - Number(b.original.grand_total), meta: { align: "right", label: "Grand total" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "committed_date", header: "Committed", cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Committed" } },
    { accessorKey: "eta", header: "ETA", cell: ({ row }) => <span className={row.original.eta && row.original.committed_date && row.original.eta > row.original.committed_date ? "font-medium text-danger tabular" : "tabular"}>{formatDate(row.original.eta)}</span>, meta: { label: "ETA" } },
    { accessorKey: "approval_id", header: "Approval", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Approval" } },
    { accessorKey: "pr_id", header: "PR", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PR" } },
  ], []);
  return (
    <Page>
      <PageHeader title="Purchase orders" screenId="UI-PR-10" description="Drafted by the procurement assistant after selection approval. A PO is sent to the supplier only after AP-PO-ISSUE is approved." />
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/procurement/purchase-orders/${r.id}`)}
        urlKey="po"
        searchPlaceholder="Search PO or supplier…"
        initialSorting={[{ id: "id", desc: true }]}
        filters={[{ columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]}
        emptyTitle="No purchase orders"
        emptyDescription="POs are drafted once a supplier selection is approved."
        caption="Purchase orders"
      />
    </Page>
  );
}
