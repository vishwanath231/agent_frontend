import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDate, formatAge, isPastDate } from "@/utils/date";
import { useDelays, usePurchaseOrders } from "../../api/procurement-queries";
import { CONFIRMABLE, ConfirmationDialog, GrnDialog } from "../../purchase-orders/components/po-actions";

const OPEN = new Set(["approved", "sent", "confirmed", "unconfirmed", "delayed"]);
const KEYS = ["tab"] as const;

/** UI-PR-12 PO tracking: open orders against committed and need-by dates, and the delay records from WF-04. */
export function PoTrackingPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const [u, setU] = useUrlState(KEYS);
  const tab = u.tab || "open";
  const pos = usePurchaseOrders();
  const delays = useDelays();
  const open = useMemo(() => pos.data?.items.filter((p) => OPEN.has(p.status)), [pos.data]);
  const [act, setAct] = useState<{ po: PurchaseOrder; kind: "confirm" | "grn" } | null>(null);
  const count = (f: (p: PurchaseOrder) => boolean) => (open ? open.filter(f).length : "—");
  const openDelays = delays.data?.items.filter((d) => d.status !== "closed").length;

  const poCols = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="PO" />, cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>, meta: { label: "PO" } },
    { id: "supplier", accessorFn: (r) => r.supplier_name ?? r.supplier_id, header: "Supplier", meta: { label: "Supplier" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "sent_at", header: "Sent", cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() ? formatAge(getValue() as string) : "Not sent"}</span>, meta: { label: "Sent" } },
    { accessorKey: "committed_date", header: ({ column }) => <SortableHeader column={column} title="Committed" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Committed" } },
    { accessorKey: "eta", header: ({ column }) => <SortableHeader column={column} title="ETA" />, cell: ({ row }) => <EtaCell po={row.original} />, meta: { label: "ETA" } },
    { accessorKey: "need_by", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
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
      <PageHeader title="PO tracking" screenId="UI-PR-12" description="Open purchase orders against their committed and need-by dates. A later ETA starts the delay workflow (WF-04)." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Open POs" value={count(() => true)} />
        <MetricCard label="Awaiting confirmation" value={count((p) => p.status === "sent")} />
        <MetricCard label="Unconfirmed past window" value={count((p) => p.status === "unconfirmed")} emphasis={open?.some((p) => p.status === "unconfirmed") ? "warning" : "default"} />
        <MetricCard label="Delayed" value={count((p) => p.status === "delayed")} emphasis={open?.some((p) => p.status === "delayed") ? "danger" : "default"} />
        <MetricCard label="Open delay records" value={openDelays ?? "—"} to="/procurement/tracking?tab=delays" />
      </div>
      <Tabs value={tab} onValueChange={(v) => setU({ tab: v === "open" ? null : v })}>
        <TabsList><TabsTrigger value="open">Open orders</TabsTrigger><TabsTrigger value="delays">Delays</TabsTrigger></TabsList>
        <TabsContent value="open">
          <DataTable columns={poCols} data={open} isLoading={pos.isLoading} error={pos.error} onRetry={() => void pos.refetch()} onRowClick={(r) => nav(`/procurement/purchase-orders/${r.id}`)}
            urlKey="trk" searchPlaceholder="Search PO or supplier…" initialSorting={[{ id: "eta", desc: false }]}
            filters={[{ columnId: "status", label: "Status", options: [...OPEN].map((s) => ({ value: s, label: humanize(s) })) }]}
            emptyTitle="No open purchase orders" caption="Open purchase orders" />
        </TabsContent>
        <TabsContent value="delays">
          <DataTable columns={delayCols} data={delays.data?.items} isLoading={delays.isLoading} error={delays.error} onRetry={() => void delays.refetch()} onRowClick={(r) => nav(`/procurement/delays/${r.id}`)}
            urlKey="dly" searchPlaceholder="Search delay or PO…" initialSorting={[{ id: "created_at", desc: true }]}
            filters={[{ columnId: "severity", label: "Severity", options: ["high", "medium", "low"].map((s) => ({ value: s, label: humanize(s) })) }]}
            emptyTitle="No supplier delays" emptyDescription="Delays are recorded when a confirmed ETA is later than the committed date." caption="Delay records" />
        </TabsContent>
      </Tabs>
      <p className="mt-3 text-support text-muted-foreground">Confirmations received by email are read automatically. Use <Link className="text-primary underline underline-offset-2" to="/procurement/purchase-orders">Purchase orders</Link> for the full list.</p>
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
