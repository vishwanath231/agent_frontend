import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Supplier } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Pill, humanize } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { DataTable, SortableHeader } from "@/components/data-table";
import { ItemCombobox } from "@/components/forms/item-combobox";
import { Label } from "@/components/ui/label";
import { SimpleTable } from "@/components/shared/simple-table";
import { Panel } from "@/components/shared/section";
import { RecordLink } from "@/components/shared/record-link";
import { formatNumber } from "@/utils/quantity";
import { formatDate } from "@/utils/date";
import { useSupplierLookup, useSuppliers } from "../../api/procurement-queries";

const OTD_ALERT = 85;

/**
 * UI-PR-04 Supplier directory (read-only here: the supplier master is maintained under Master data). Pick an item to see the
 * approved list for it with last price, lead time and risk flags (PR-BR-03).
 */
export function SuppliersPage() {
  const nav = useNavigate();
  const q = useSuppliers();
  const [itemId, setItemId] = useState<string | null>(null);
  const lookup = useSupplierLookup(itemId);
  const columns = useMemo<ColumnDef<Supplier, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Supplier ID" />, cell: ({ getValue }) => <span className="font-medium tabular">{String(getValue())}</span>, meta: { label: "ID" } },
    { accessorKey: "name", header: ({ column }) => <SortableHeader column={column} title="Name" />, cell: ({ row }) => <span className="flex items-center gap-2">{row.original.name}<SimulatedBadge mode={row.original.data_mode} /></span>, meta: { label: "Name" } },
    { id: "approval", accessorFn: (r) => (r.approved ? "approved" : "unapproved"), header: "Approval", cell: ({ row }) => row.original.approved ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Not approved</Pill>, filterFn: "equalsString", meta: { label: "Approval" } },
    { accessorKey: "city", header: "City", meta: { label: "City" } },
    { accessorKey: "gstin", header: "GSTIN", cell: ({ getValue }) => <span className="font-mono text-[0.75rem]">{(getValue() as string) ?? "—"}</span>, meta: { label: "GSTIN" } },
    { accessorKey: "otd_pct", header: ({ column }) => <SortableHeader column={column} title="OTD 12m" align="right" />, sortingFn: (a, b) => Number(a.original.otd_pct ?? -1) - Number(b.original.otd_pct ?? -1), cell: ({ getValue }) => { const v = getValue() as string | null; return v == null ? <span className="text-muted-foreground">No history</span> : <span className={Number(v) < OTD_ALERT ? "font-medium text-warning tabular" : "tabular"}>{v}%</span>; }, meta: { align: "right", label: "OTD" } },
    { accessorKey: "incidents_12m", header: ({ column }) => <SortableHeader column={column} title="Incidents 12m" align="right" />, cell: ({ getValue }) => <span className={Number(getValue() ?? 0) > 0 ? "text-warning tabular" : "tabular"}>{String(getValue() ?? 0)}</span>, meta: { align: "right", label: "Incidents" } },
    { accessorKey: "payment_terms_days", header: "Credit days", cell: ({ getValue }) => <span className="tabular">{getValue() != null ? `${getValue()} d` : "—"}</span>, meta: { align: "right", label: "Credit days" } },
    { accessorKey: "email", header: "PO contact", cell: ({ getValue }) => <span className="text-subtle-foreground">{String(getValue() ?? "—")}</span>, meta: { label: "Contact" } },
  ], []);
  return (
    <Page>
      <PageHeader title="Suppliers" screenId="UI-PR-04" description="Supplier directory with approval status and headline performance. Supplier master data is maintained under Master data." />
      <Panel className="mb-4" title="Approved list for an item" description="Last price, lead time, OTD and risk flags per supplier">
        <div className="grid gap-3">
          <div className="grid max-w-md gap-1.5">
            <Label className="text-label">Item</Label>
            <ItemCombobox value={itemId} onChange={setItemId} placeholder="Choose an item to see its suppliers" />
          </div>
          {itemId && (lookup.isLoading ? <p className="text-[0.8125rem] text-muted-foreground">Loading…</p> : lookup.data && (
            <>
              {lookup.data.list_flags.length > 0 && <div className="flex gap-1.5">{lookup.data.list_flags.map((f) => <Pill key={f} tone="warning">{humanize(f)}</Pill>)}</div>}
              <SimpleTable head={["Supplier", "Approved for item", "Lead time", "MOQ", "Last price", "Last PO", "OTD", "Risk flags"]} align={[0, 0, 1, 1, 1, 0, 1, 0]} empty="No supplier is set up for this item" rows={lookup.data.suppliers.map((s) => [<RecordLink key="s" id={s.supplier_id}>{`${s.supplier_id} · ${s.name}`}</RecordLink>, s.approved ? <Pill key="a" tone="success">Yes</Pill> : <Pill key="a" tone="danger">No</Pill>, s.lead_time_days != null ? `${s.lead_time_days} d` : "—", formatNumber(s.moq), s.last_price ? `₹${s.last_price}` : "—", s.last_po_date ? formatDate(s.last_po_date) : "—", s.otd_pct != null ? `${s.otd_pct}%` : "—", s.risk_flags.map(humanize).join(", ") || "—"])} />
            </>
          ))}
        </div>
      </Panel>
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(s) => nav(`/procurement/suppliers/${s.id}`)}
        urlKey="sup"
        searchPlaceholder="Search name, ID, city or GSTIN…"
        filters={[{ columnId: "approval", label: "Approval", options: [{ value: "approved", label: "Approved" }, { value: "unapproved", label: "Not approved" }] }]}
        initialHidden={["email"]}
        emptyTitle="No suppliers"
        caption="Suppliers"
      />
    </Page>
  );
}
