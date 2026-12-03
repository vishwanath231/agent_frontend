import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Enquiry } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { DataTable, SortableHeader } from "@/components/data-table";
import { MetricCard } from "@/components/shared/metric-card";
import { KpiSkeleton } from "@/components/feedback/skeletons";
import { formatDate, formatDateTimeShort, isPastDate } from "@/utils/date";
import { useEnquiries } from "../../api/sales-queries";

const STAGE_ORDER = ["received", "needs_info", "extracted", "pack_building", "quote_draft", "quoted"];

/**
 * UI-SA-03 RFQ management. Customer RFQs are enquiries with lines (spec 7.2), so this is the working list of open
 * RFQs by quote-pack stage; each row opens the Enquiry / RFQ 360 page.
 */
export function RfqManagementPage() {
  const nav = useNavigate();
  const q = useEnquiries({ page_size: 100 });
  const open = useMemo(() => (q.data?.items ?? []).filter((e) => !["won", "lost", "closed_not_enquiry"].includes(e.status)), [q.data]);
  const count = (s: string) => open.filter((e) => e.status === s).length;
  const dueSoon = open.filter((e) => e.quote_by && !isPastDate(e.quote_by) && e.status !== "quoted").length;
  const overdue = open.filter((e) => e.quote_by && isPastDate(e.quote_by) && e.status !== "quoted").length;

  const columns = useMemo<ColumnDef<Enquiry, unknown>[]>(
    () => [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="RFQ / enquiry" />, cell: ({ row }) => <Link className="font-medium text-primary hover:underline tabular" to={`/sales/enquiries/${row.original.id}`} onClick={(e) => e.stopPropagation()}>{row.original.id}</Link>, meta: { label: "RFQ" } },
      { id: "customer", accessorFn: (r) => r.customer_name ?? r.customer_text ?? "", header: "Customer", cell: ({ getValue }) => <span className="block max-w-[240px] truncate">{String(getValue()) || "—"}</span>, meta: { label: "Customer" } },
      { accessorKey: "products", header: "Products", cell: ({ getValue }) => <span className="block max-w-[280px] truncate text-subtle-foreground">{(getValue() as string) || "—"}</span>, meta: { label: "Products" } },
      { accessorKey: "status", header: "Quote-pack stage", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Stage" } },
      { id: "gaps", accessorFn: (r) => r.missing_fields.length + r.conflicts.length, header: ({ column }) => <SortableHeader column={column} title="Gaps" align="right" />, cell: ({ getValue }) => <span className={Number(getValue()) ? "text-warning tabular" : "text-muted-foreground tabular"}>{String(getValue())}</span>, meta: { align: "right", label: "Gaps" } },
      { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
      { accessorKey: "quote_by", header: ({ column }) => <SortableHeader column={column} title="Quote by" />, cell: ({ row }) => <span className={row.original.quote_by && isPastDate(row.original.quote_by) && row.original.status !== "quoted" ? "font-medium text-danger tabular" : "tabular"}>{formatDate(row.original.quote_by)}</span>, meta: { label: "Quote by" } },
      { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Received" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Received" } },
    ],
    [],
  );

  return (
    <Page>
      <PageHeader title="RFQ management" screenId="UI-SA-03" description="Open customer RFQs by quote-pack stage. Open a row to review extraction, resolve gaps and run the quote pack." />
      {q.isLoading ? <KpiSkeleton count={5} /> : (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          <MetricCard label="Open RFQs" value={open.length} />
          <MetricCard label="Needs info" value={count("needs_info")} emphasis={count("needs_info") ? "warning" : "default"} />
          <MetricCard label="Pack building" value={count("pack_building")} />
          <MetricCard label="Quote due (not passed)" value={dueSoon} />
          <MetricCard label="Quote-by passed" value={overdue} emphasis={overdue ? "danger" : "default"} />
        </div>
      )}
      <DataTable
        columns={columns}
        data={open}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/sales/enquiries/${r.id}`)}
        urlKey="srfq"
        searchPlaceholder="Search RFQ, customer or product…"
        initialSorting={[{ id: "quote_by", desc: false }]}
        filters={[{ columnId: "status", label: "Stage", options: STAGE_ORDER.map((s) => ({ value: s, label: humanize(s) })) }]}
        emptyTitle="No open RFQs"
        emptyDescription="Customer RFQs appear here once captured from the sales mailbox."
        caption="Open customer RFQs"
      />
    </Page>
  );
}
