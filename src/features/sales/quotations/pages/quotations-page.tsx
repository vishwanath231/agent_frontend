import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Quotation } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { formatInr } from "@/utils/currency";
import { formatDate, formatDateTimeShort, isPastDate } from "@/utils/date";
import { useQuotations } from "../../api/sales-queries";

const STATUSES = ["draft", "blocked", "pending_approval", "approved", "changes_requested", "rejected", "sent", "revised", "won", "lost", "expired"];

/** UI-SA-06 quotation list: every draft and sent quotation with its approval state and validity. */
export function QuotationsPage() {
  const nav = useNavigate();
  const q = useQuotations({});
  const columns = useMemo<ColumnDef<Quotation, unknown>[]>(
    () => [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Quotation" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "Quotation" } },
      { id: "customer", accessorFn: (r) => r.customer_name ?? r.customer_id ?? "", header: "Customer", cell: ({ getValue }) => <span className="block max-w-[220px] truncate">{String(getValue()) || "—"}</span>, meta: { label: "Customer" } },
      { accessorKey: "enquiry_id", header: "Enquiry", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "Enquiry" } },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <span className="flex items-center gap-1.5"><StatusBadge status={row.original.status} />{row.original.partial && <Pill tone="warning">Partial</Pill>}</span>, filterFn: "equalsString", meta: { label: "Status" } },
      { accessorKey: "grand_total", header: ({ column }) => <SortableHeader column={column} title="Grand total" align="right" />, sortingFn: (a, b) => Number(a.original.grand_total) - Number(b.original.grand_total), cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, meta: { align: "right", label: "Grand total" } },
      { id: "gaps", accessorFn: (r) => r.gaps.length, header: ({ column }) => <SortableHeader column={column} title="Gaps" align="right" />, cell: ({ getValue }) => <span className={Number(getValue()) ? "text-warning tabular" : "text-muted-foreground tabular"}>{String(getValue())}</span>, meta: { align: "right", label: "Gaps" } },
      { accessorKey: "approval_id", header: "Approval", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Approval" } },
      { accessorKey: "valid_until", header: ({ column }) => <SortableHeader column={column} title="Valid until" />, cell: ({ getValue }) => <span className={isPastDate(getValue() as string) ? "text-danger tabular" : "tabular"}>{formatDate(getValue() as string)}</span>, meta: { label: "Valid until" } },
      { accessorKey: "sent_at", header: ({ column }) => <SortableHeader column={column} title="Sent" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() ? formatDateTimeShort(getValue() as string) : "—"}</span>, meta: { label: "Sent" } },
      { accessorKey: "updated_at", header: ({ column }) => <SortableHeader column={column} title="Updated" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Updated" } },
    ],
    [],
  );
  return (
    <Page>
      <PageHeader title="Quotations" screenId="UI-SA-06" description="Agent drafts and sent quotations. Open one to review lines, terms, policy checks and the PDF before submitting for approval." />
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/sales/quotations/${r.id}`)}
        urlKey="quo"
        searchPlaceholder="Search quotation, customer or enquiry…"
        initialSorting={[{ id: "updated_at", desc: true }]}
        filters={[{ columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]}
        emptyTitle="No quotations yet"
        emptyDescription="The agent drafts a quotation once an enquiry's quote pack is complete."
        caption="Quotations"
      />
    </Page>
  );
}
