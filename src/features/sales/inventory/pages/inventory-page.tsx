import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { api } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { AvailabilityData, EnquiryDetail, EnquiryLine, PeerEnvelope } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, SortableHeader } from "@/components/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatNumber, formatQty } from "@/utils/quantity";
import { formatDateTimeShort } from "@/utils/date";
import { useEnquiries } from "../../api/sales-queries";
import { AvailabilityPanel } from "../../components/availability-panel";

const MAX_ENQUIRIES = 25;
interface Row {
  key: string;
  enquiry_id: string;
  customer: string;
  line: EnquiryLine;
  env: PeerEnvelope<AvailabilityData> | null;
}
const envOf = (l: EnquiryLine) => ("status" in l.availability ? (l.availability as PeerEnvelope<AvailabilityData>) : null);

/**
 * UI-SA-07 Inventory availability. The specification defines this as a panel inside UI-SA-03/06 (the inventory system owns stock
 * screens). This page gathers the same inventory system results for open enquiries so sales can see what can be promised.
 */
export function InventoryPage() {
  const list = useEnquiries({ page_size: 100 });
  const open = useMemo(() => (list.data?.items ?? []).filter((e) => !["won", "lost", "closed_not_enquiry", "received"].includes(e.status)).slice(0, MAX_ENQUIRIES), [list.data]);
  const details = useQueries({
    queries: open.map((e) => ({
      queryKey: queryKeys.sales.enquiry(e.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.get<EnquiryDetail>(`/api/v1/sales/enquiries/${e.id}`, { signal }),
      staleTime: 30_000,
    })),
  });
  const rows = useMemo<Row[]>(
    () =>
      details.flatMap((d) =>
        d.data ? d.data.lines.map((l) => ({ key: `${d.data!.id}-${l.line_no}`, enquiry_id: d.data!.id, customer: d.data!.customer?.name ?? d.data!.customer_text ?? "—", line: l, env: envOf(l) })) : [],
      ),
    [details],
  );
  const [open1, setOpen1] = useState<Row | null>(null);
  const loading = list.isLoading || details.some((d) => d.isLoading);
  const columns = useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      { accessorKey: "enquiry_id", header: ({ column }) => <SortableHeader column={column} title="Enquiry" />, cell: ({ row }) => <Link onClick={(e) => e.stopPropagation()} className="font-medium text-primary hover:underline tabular" to={`/sales/enquiries/${row.original.enquiry_id}`}>{row.original.enquiry_id}</Link>, meta: { label: "Enquiry" } },
      { accessorKey: "customer", header: "Customer", cell: ({ getValue }) => <span className="block max-w-[200px] truncate">{String(getValue())}</span>, meta: { label: "Customer" } },
      { id: "item", accessorFn: (r) => r.line.item_id ?? "", header: "Item", cell: ({ row }) => row.original.line.item_id ?? <span className="text-warning">Not matched</span>, meta: { label: "Item" } },
      { id: "required", accessorFn: (r) => Number(r.env?.data?.required ?? r.line.qty ?? 0), header: ({ column }) => <SortableHeader column={column} title="Required" align="right" />, cell: ({ row }) => <span className="tabular">{formatQty(row.original.env?.data?.required ?? row.original.line.qty, row.original.env?.data?.uom ?? row.original.line.uom)}</span>, meta: { align: "right", label: "Required" } },
      { id: "available", accessorFn: (r) => Number(r.env?.data?.available ?? NaN), header: ({ column }) => <SortableHeader column={column} title="Available" align="right" />, cell: ({ row }) => <span className="tabular">{formatNumber(row.original.env?.data?.available)}</span>, meta: { align: "right", label: "Available" } },
      { id: "incoming", accessorFn: (r) => r.env?.data?.incoming_within_need_by ?? "", header: "Incoming by need-by", cell: ({ getValue }) => <span className="tabular">{formatNumber(getValue() as string)}</span>, meta: { align: "right", label: "Incoming" } },
      { id: "shortage", accessorFn: (r) => Number(r.env?.data?.shortage_qty ?? 0), header: ({ column }) => <SortableHeader column={column} title="Shortage" align="right" />, cell: ({ row }) => { const s = row.original.env?.data?.shortage_qty; return <span className={Number(s ?? 0) > 0 ? "font-medium text-danger tabular" : "tabular"}>{s == null ? "—" : formatQty(s, row.original.env?.data?.uom)}</span>; }, meta: { align: "right", label: "Shortage" } },
      { id: "status", accessorFn: (r) => r.env?.status ?? "no_result", header: "Stock check", cell: ({ row }) => row.original.env ? <span className="flex items-center gap-1.5"><StatusBadge status={row.original.env.status} /><SimulatedBadge mode={row.original.env.data_mode} /></span> : <StatusBadge status="pending" label="No result" />, meta: { label: "Result" } },
      { id: "as_of", accessorFn: (r) => r.env?.data?.as_of ?? "", header: "As of", cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() ? formatDateTimeShort(getValue() as string) : "—"}</span>, meta: { label: "As of" } },
    ],
    [],
  );
  return (
    <Page>
      <PageHeader title="Inventory availability" screenId="UI-SA-07" description="What can be promised per open enquiry line, from the inventory system. Open a row for the full formula breakdown and material supply risk." />
      <InlineWarning tone="info" className="mb-4">
        Formula from the inventory system: available = on hand − reserved − blocked − rejected; shortage = max(0, required − available − incoming confirmed by need-by). Figures are not recomputed in the browser.
      </InlineWarning>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.key}
        isLoading={loading && !rows.length}
        error={list.error}
        onRetry={() => void list.refetch()}
        onRowClick={setOpen1}
        urlKey="inv"
        searchPlaceholder="Search enquiry, customer or item…"
        initialSorting={[{ id: "shortage", desc: true }]}
        emptyTitle="No open enquiry lines"
        emptyDescription="Availability appears once the inventory system has answered for an enquiry's lines."
        caption="Availability per open enquiry line"
      />
      {open.length === MAX_ENQUIRIES && <p className="mt-2 text-support text-muted-foreground">Showing the {MAX_ENQUIRIES} most recent open enquiries.</p>}
      <Sheet open={!!open1} onOpenChange={(o) => !o && setOpen1(null)}>
        <SheetContent className="w-[560px] gap-0 p-0 sm:max-w-[560px]">
          {open1 && (
            <>
              <SheetHeader className="border-b px-5 py-4">
                <SheetTitle>{open1.enquiry_id} · line {open1.line.line_no}</SheetTitle>
                <SheetDescription>{open1.line.product_text}</SheetDescription>
              </SheetHeader>
              <div className="p-5"><AvailabilityPanel envelope={open1.line.availability} supply={open1.line.supply} compact /></div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </Page>
  );
}
