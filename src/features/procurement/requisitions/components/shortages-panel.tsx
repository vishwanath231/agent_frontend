import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { FilePlus2 } from "lucide-react";
import type { Shortage } from "@/api/types";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { RecordLink } from "@/components/shared/record-link";
import { KeyValueList } from "@/components/shared/section";
import { ValueView } from "@/components/shared/value-view";
import { DataTable, SortableHeader } from "@/components/data-table";
import { RowActions } from "@/components/data-table/row-actions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/features/auth";
import { formatDate, formatDateTime } from "@/utils/date";
import { formatNumber, formatQty } from "@/utils/quantity";
import { useShortages } from "../../api/procurement-queries";
import { CreatePrDialog } from "./create-pr-dialog";

/**
 * UI-PR-02 Shortage overview: every shortage with the inventory system's calculation, demand source and procurement status.
 * Stage 3: the Shortages tab of Requisitions (`/procurement/requisitions?tab=shortages`, formerly /procurement/shortages).
 */
export function ShortagesPanel() {
  const { can } = useAuth();
  const q = useShortages();
  const [sp, setSp] = useSearchParams();
  const focus = sp.get("focus");
  const [prFor, setPrFor] = useState<Shortage | null>(null);
  const items = q.data?.items ?? [];
  const selected = items.find((s) => s.id === focus) ?? null;
  const setFocus = (id: string | null) => setSp((p) => { const n = new URLSearchParams(p); if (id) n.set("focus", id); else n.delete("focus"); return n; }, { replace: true });

  const columns = useMemo<ColumnDef<Shortage, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Shortage" />, cell: ({ getValue }) => <span className="font-medium whitespace-nowrap tabular">{String(getValue())}</span>, meta: { label: "Shortage" } },
    { accessorKey: "item_id", header: ({ column }) => <SortableHeader column={column} title="Item" />, cell: ({ getValue }) => <span className="whitespace-nowrap">{String(getValue())}</span>, meta: { label: "Item" } },
    { accessorKey: "plant", header: "Plant", meta: { label: "Plant" } },
    { accessorKey: "required_qty", header: "Required", cell: ({ row }) => <span className="tabular">{formatNumber(row.original.required_qty)}</span>, meta: { align: "right", label: "Required" } },
    { accessorKey: "available_qty", header: "Available", cell: ({ row }) => <span className="tabular">{formatNumber(row.original.available_qty)}</span>, meta: { align: "right", label: "Available" } },
    { accessorKey: "incoming_qty", header: "Incoming", cell: ({ row }) => <span className="tabular">{formatNumber(row.original.incoming_qty)}</span>, meta: { align: "right", label: "Incoming" } },
    { accessorKey: "shortage_qty", header: ({ column }) => <SortableHeader column={column} title="Shortage" align="right" />, sortingFn: (a, b) => Number(a.original.shortage_qty) - Number(b.original.shortage_qty), cell: ({ row }) => <span className="font-medium text-danger tabular">{formatQty(row.original.shortage_qty, row.original.uom)}</span>, meta: { align: "right", label: "Shortage qty" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="whitespace-nowrap tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "demand_status", header: "Demand", cell: ({ row }) => <span className="flex items-center gap-1.5"><Pill tone={row.original.demand_status === "confirmed" ? "success" : "warning"}>{humanize(row.original.demand_status)}</Pill>{row.original.demand_ref && <RecordLink id={row.original.demand_ref} />}</span>, filterFn: "equalsString", meta: { label: "Demand" } },
    { id: "pipeline", accessorFn: (r) => (r.pr_id ? "has_pr" : "no_pr"), header: "Procurement", cell: ({ row }) => row.original.pr_id ? <span className="flex items-center gap-1.5"><StatusBadge status={row.original.status} /><RecordLink id={row.original.pr_id} /></span> : <StatusBadge status={row.original.status} />, filterFn: "equalsString", meta: { label: "Procurement" } },
    { accessorKey: "data_mode", header: "Source", cell: ({ getValue }) => <SimulatedBadge mode={getValue() as string} always label={getValue() === "simulated" ? "Simulated" : "Live"} />, meta: { label: "Source" } },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, cell: ({ row }) => can("procurement.write") && !row.original.pr_id ? <RowActions actions={[{ label: "Create PR", icon: <FilePlus2 aria-hidden />, onSelect: () => setPrFor(row.original) }]} /> : null },
  ], [can]);

  return (
    <div data-screen-id="UI-PR-02">
      <p className="mb-3 text-[0.8125rem] text-subtle-foreground">Shortages reported by the inventory system, with the calculation, demand source and procurement status. Open a row for the arithmetic.</p>
      <DataTable
        columns={columns}
        data={items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(s) => setFocus(s.id)}
        isRowActive={(s) => s.id === focus}
        urlKey="sht"
        searchPlaceholder="Search item, shortage or demand reference…"
        initialSorting={[{ id: "need_by", desc: false }]}
        filters={[
          { columnId: "demand_status", label: "Demand", options: [{ value: "provisional", label: "Provisional" }, { value: "confirmed", label: "Confirmed" }] },
          { columnId: "pipeline", label: "PR", options: [{ value: "has_pr", label: "Has PR" }, { value: "no_pr", label: "No PR" }] },
        ]}
        initialHidden={["plant", "incoming_qty"]}
        emptyTitle="No shortages"
        emptyDescription="Shortages appear when the inventory system reports that demand exceeds availability."
        caption="Material shortages"
      />
      <Sheet open={!!selected} onOpenChange={(o) => !o && setFocus(null)}>
        <SheetContent className="w-[33.75rem] gap-0 p-0 sm:max-w-[33.75rem]">
          {selected && (
            <>
              <SheetHeader className="border-b px-5 py-4">
                <SheetTitle className="tabular">{selected.id}</SheetTitle>
                <SheetDescription>{selected.item_id} · {selected.plant}</SheetDescription>
              </SheetHeader>
              <div className="scrollbar-thin grid gap-5 overflow-y-auto p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={selected.status} />
                  <Pill tone={selected.demand_status === "confirmed" ? "success" : "warning"}>Demand {selected.demand_status}</Pill>
                  <SimulatedBadge mode={selected.data_mode} />
                  {can("procurement.write") && !selected.pr_id && <Button size="sm" className="ml-auto" onClick={() => setPrFor(selected)}><FilePlus2 aria-hidden /> Create PR</Button>}
                </div>
                <table className="w-full text-[0.8125rem]" aria-label="Shortage calculation">
                  <tbody>
                    <tr><th scope="row" className="py-1 text-left font-normal text-subtle-foreground">Required</th><td className="py-1 text-right tabular">{formatQty(selected.required_qty, selected.uom)}</td></tr>
                    <tr><th scope="row" className="py-1 text-left font-normal text-subtle-foreground">Available</th><td className="py-1 text-right tabular">−{formatNumber(selected.available_qty)}</td></tr>
                    <tr><th scope="row" className="py-1 text-left font-normal text-subtle-foreground">Incoming within need-by</th><td className="py-1 text-right tabular">−{formatNumber(selected.incoming_qty)}</td></tr>
                    <tr className="border-t font-semibold text-danger"><th scope="row" className="py-1.5 text-left">Shortage</th><td className="py-1.5 text-right tabular">{formatQty(selected.shortage_qty, selected.uom)}</td></tr>
                  </tbody>
                </table>
                <KeyValueList items={[["Need by", formatDate(selected.need_by)], ["Demand reference", <RecordLink key="d" id={selected.demand_ref} />], ["Reason", selected.reason ?? "—"], ["Purchase requisition", selected.pr_id ? <Link key="p" className="text-primary hover:underline" to={`/procurement/requisitions/${selected.pr_id}`}>{selected.pr_id}</Link> : "None yet"], ["Reported", formatDateTime(selected.created_at)]]} />
                <div>
                  <h3 className="mb-2 text-panel">Calculation from the inventory system</h3>
                  <ValueView value={selected.calculation} />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <CreatePrDialog open={!!prFor} onOpenChange={(o) => !o && setPrFor(null)} preset={prFor ? { item_id: prFor.item_id, qty: prFor.shortage_qty, need_by: prFor.need_by ?? "", reason: `Shortage ${prFor.id}${prFor.demand_ref ? ` for ${prFor.demand_ref}` : ""}` } : undefined} />
    </div>
  );
}
