import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { CalendarCheck, MoreHorizontal, PackageCheck } from "lucide-react";
import type { DelayRecord, PurchaseOrder } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ViewTabs, useView, type ViewDef } from "@/components/shared/view-tabs";
import { useAuth } from "@/features/auth";
import { formatInr } from "@/utils/currency";
import { formatDate, formatAge, isPastDate } from "@/utils/date";
import { useDelays, usePurchaseOrders } from "../../api/procurement-queries";
import { CONFIRMABLE, ConfirmationDialog, GrnDialog } from "../components/po-actions";

const OPEN = new Set(["approved", "sent", "confirmed", "unconfirmed", "delayed"]);
const STATUSES = ["draft", "pending_approval", "approved", "sent", "confirmed", "unconfirmed", "delayed", "received", "closed", "cancelled"];

type View = "open" | "delays" | "all";
/** Stage 3: PO tracking (UI-PR-12, /procurement/tracking) is the Open and Late / delays views of this list. */
const VIEWS: readonly ViewDef<View>[] = [
  { value: "open", label: "Open", screenId: "UI-PR-12", description: "Approved and sent orders not yet received, against committed and need-by dates" },
  { value: "delays", label: "Late / delays", screenId: "UI-PR-12", description: "Delay records from WF-04 and orders past their ETA" },
  { value: "all", label: "All", screenId: "UI-PR-10" },
];

/**
 * UI-PR-10 purchase orders and UI-PR-12 tracking: every PO drafted from an approved selection, the open orders against
 * their committed and need-by dates, and the delay records from WF-04. Counts come from the full PO list the API returns.
 */
export function PurchaseOrdersPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const [view, setView] = useView(VIEWS);
  const pos = usePurchaseOrders();
  const delays = useDelays();
  const open = useMemo(() => pos.data?.items.filter((p) => OPEN.has(p.status)), [pos.data]);
  const [act, setAct] = useState<{ po: PurchaseOrder; kind: "confirm" | "grn" } | null>(null);
  const count = (f: (p: PurchaseOrder) => boolean) => (open ? open.filter(f).length : "—");
  const openDelays = delays.data?.items.filter((d) => d.status !== "closed").length;

  const poCols = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="PO" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "PO" } },
    { id: "supplier", accessorFn: (r) => r.supplier_name ?? r.supplier_id, header: "Supplier", meta: { label: "Supplier" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "sent_at", header: "Sent", cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() ? formatAge(getValue() as string) : "Not sent"}</span>, meta: { label: "Sent" } },
    { accessorKey: "committed_date", header: ({ column }) => <SortableHeader column={column} title="Committed" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Committed" } },
    { accessorKey: "eta", header: ({ column }) => <SortableHeader column={column} title="ETA" />, cell: ({ row }) => <EtaCell po={row.original} />, meta: { label: "ETA" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "grand_total", header: "Grand total", cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, sortingFn: (a, b) => Number(a.original.grand_total) - Number(b.original.grand_total), meta: { align: "right", label: "Grand total" } },
    { accessorKey: "approval_id", header: "Approval", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Approval" } },
    { accessorKey: "pr_id", header: "PR", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PR" } },
    {
      id: "actions", enableSorting: false, header: () => <span className="sr-only">Actions</span>, meta: { label: "Actions" },
      cell: ({ row }) => CONFIRMABLE.has(row.original.status) && (can("procurement.write") || can("procurement.grn")) ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.id}`} onClick={(e) => e.stopPropagation()}><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            {can("procurement.write") && <DropdownMenuItem onSelect={() => setAct({ po: row.original, kind: "confirm" })}><CalendarCheck aria-hidden /> Record confirmation</DropdownMenuItem>}
            {can("procurement.grn") && <DropdownMenuItem onSelect={() => setAct({ po: row.original, kind: "grn" })}><PackageCheck aria-hidden /> Goods receipt (simulated)</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null,
    },
  ], [can]);

  const delayCols = useMemo<ColumnDef<DelayRecord, unknown>[]>(() => [
    { accessorKey: "id", header: "Delay", cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>, meta: { label: "Delay" } },
    { accessorKey: "po_id", header: "PO", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "PO" } },
    { accessorKey: "severity", header: "Severity", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Severity" } },
    { accessorKey: "slip_days", header: ({ column }) => <SortableHeader column={column} title="Slip" />, cell: ({ getValue }) => <span className="tabular">{getValue() as number} days</span>, meta: { align: "right", label: "Slip" } },
    { accessorKey: "committed_date", header: "Committed", cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Committed" } },
    { accessorKey: "new_eta", header: "New ETA", cell: ({ getValue }) => <span className="font-medium tabular text-danger">{formatDate(getValue() as string)}</span>, meta: { label: "New ETA" } },
    { id: "orders", accessorFn: (d) => d.affected?.orders?.length ?? 0, header: "Orders affected", cell: ({ getValue }) => <span className="tabular">{getValue() as number}</span>, meta: { align: "right", label: "Orders affected" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, meta: { label: "Status" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Raised" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Raised" } },
  ], []);

  return (
    <Page>
      <PageHeader title="Purchase orders" screenId="UI-PR-10" description="Drafted by the procurement assistant after selection approval and sent only after AP-PO-ISSUE. Open orders are tracked against committed and need-by dates; a later ETA starts the delay workflow (WF-04)." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Open POs" value={count(() => true)} />
        <MetricCard label="Awaiting confirmation" value={count((p) => p.status === "sent")} />
        <MetricCard label="Unconfirmed past window" value={count((p) => p.status === "unconfirmed")} emphasis={open?.some((p) => p.status === "unconfirmed") ? "warning" : "default"} />
        <MetricCard label="Delayed" value={count((p) => p.status === "delayed")} emphasis={open?.some((p) => p.status === "delayed") ? "danger" : "default"} />
        <MetricCard label="Open delay records" value={openDelays ?? "—"} to="/procurement/purchase-orders?view=delays" />
      </div>
      <ViewTabs label="Purchase order views" views={VIEWS} value={view.value} onChange={setView} />
      {view.value === "delays" ? (
        <DataTable columns={delayCols} data={delays.data?.items} isLoading={delays.isLoading} error={delays.error} onRetry={() => void delays.refetch()} onRowClick={(r) => nav(`/procurement/delays/${r.id}`)}
          urlKey="dly" searchPlaceholder="Search delay or PO…" initialSorting={[{ id: "created_at", desc: true }]}
          filters={[{ columnId: "severity", label: "Severity", options: ["high", "medium", "low"].map((s) => ({ value: s, label: humanize(s) })) }]}
          emptyTitle="No supplier delays" emptyDescription="Delays are recorded when a confirmed ETA is later than the committed date." caption="Delay records" />
      ) : (
        <DataTable key={view.value} columns={poCols} data={view.value === "open" ? open : pos.data?.items} isLoading={pos.isLoading} error={pos.error} onRetry={() => void pos.refetch()} onRowClick={(r) => nav(`/procurement/purchase-orders/${r.id}`)}
          urlKey={view.value === "open" ? "trk" : "po"} searchPlaceholder="Search PO or supplier…" initialSorting={view.value === "open" ? [{ id: "eta", desc: false }] : [{ id: "id", desc: true }]}
          initialHidden={view.value === "open" ? ["grand_total", "approval_id", "pr_id"] : ["sent_at"]}
          filters={[{ columnId: "status", label: "Status", options: (view.value === "open" ? [...OPEN] : STATUSES).map((s) => ({ value: s, label: humanize(s) })) }]}
          emptyTitle={view.value === "open" ? "No open purchase orders" : "No purchase orders"} emptyDescription="POs are drafted once a supplier selection is approved." caption={view.value === "open" ? "Open purchase orders" : "Purchase orders"} />
      )}
      <p className="mt-3 text-support text-muted-foreground">Confirmations received by email are read automatically.</p>
      {act && act.kind === "confirm" && <ConfirmationDialog po={act.po} open onOpenChange={(o) => !o && setAct(null)} />}
      {act && act.kind === "grn" && <GrnDialog po={act.po} open onOpenChange={(o) => !o && setAct(null)} />}
    </Page>
  );
}

function EtaCell({ po }: { po: PurchaseOrder }) {
  if (!po.eta) return <span className="text-muted-foreground">Not confirmed</span>;
  const late = po.committed_date && po.eta > po.committed_date;
  const pastNeed = po.need_by && po.eta > po.need_by;
  return (
    <span className="inline-flex items-center gap-1.5 tabular">
      <span className={late ? "font-medium text-danger" : undefined}>{formatDate(po.eta)}</span>
      {pastNeed ? <Pill tone="danger">After need-by</Pill> : late ? <Pill tone="warning">Late</Pill> : isPastDate(po.eta) ? <Pill tone="warning">Overdue</Pill> : null}
    </span>
  );
}
