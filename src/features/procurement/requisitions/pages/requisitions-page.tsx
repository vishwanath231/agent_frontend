import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import type { PurchaseRequisition } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useUrlTab } from "@/hooks/use-url-tab";
import { formatDate, formatDateTimeShort } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useRequisitions } from "../../api/procurement-queries";
import { CreatePrDialog } from "../components/create-pr-dialog";
import { ShortagesPanel } from "../components/shortages-panel";

const TABS = ["requisitions", "shortages"] as const;
const STATUSES = ["validated", "needs_info", "rfq_open", "quotes_in", "recommended", "selected", "ordered", "closed", "cancelled", "expired"];

/**
 * UI-PR-03 Purchase requisitions: list, status, demand type and the visible sizing formula on the detail page.
 * Stage 3: material shortages (UI-PR-02) are the Shortages tab, where a PR can be raised from a shortage.
 */
export function RequisitionsPage() {
  const { can } = useAuth();
  const [tab, setTab] = useUrlTab(TABS);
  const nav = useNavigate();
  const q = useRequisitions();
  const [create, setCreate] = useState(false);
  const columns = useMemo<ColumnDef<PurchaseRequisition, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="PR" />, cell: ({ getValue }) => <span className="font-medium tabular">{String(getValue())}</span>, meta: { label: "PR" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { id: "item", accessorFn: (r) => r.lines[0]?.item_id ?? r.lines[0]?.item_text ?? "", header: "Item", cell: ({ row }) => <span>{row.original.lines[0]?.item_id ?? row.original.lines[0]?.item_text ?? "—"}{row.original.lines.length > 1 && <span className="text-muted-foreground"> +{row.original.lines.length - 1}</span>}</span>, meta: { label: "Item" } },
    { id: "qty", accessorFn: (r) => Number(r.lines[0]?.qty ?? 0), header: "Qty", cell: ({ row }) => <span className="tabular">{formatQty(row.original.lines[0]?.qty, row.original.lines[0]?.uom)}</span>, meta: { align: "right", label: "Qty" } },
    { id: "need_by", accessorFn: (r) => r.lines[0]?.need_by ?? "", header: ({ column }) => <SortableHeader column={column} title="Need by" />, cell: ({ getValue }) => <span className="tabular">{formatDate(getValue() as string)}</span>, meta: { label: "Need by" } },
    { accessorKey: "demand_status", header: "Demand", cell: ({ getValue }) => <Pill tone={getValue() === "confirmed" ? "success" : getValue() === "cancelled" ? "neutral" : "warning"}>{humanize(getValue() as string)}</Pill>, filterFn: "equalsString", meta: { label: "Demand" } },
    { accessorKey: "source", header: "Source", cell: ({ getValue }) => humanize(getValue() as string), filterFn: "equalsString", meta: { label: "Source" } },
    { id: "gaps", accessorFn: (r) => r.missing_fields.length, header: "Gaps", cell: ({ getValue }) => <span className={Number(getValue()) ? "text-warning tabular" : "text-muted-foreground tabular"}>{String(getValue())}</span>, meta: { align: "right", label: "Gaps" } },
    { id: "rfqs", accessorFn: (r) => r.rfqs.map((x) => x.id).join(" "), header: "RFQs", cell: ({ row }) => <span className="flex gap-1.5">{row.original.rfqs.map((r) => <RecordLink key={r.id} id={r.id} />)}{!row.original.rfqs.length && "—"}</span>, meta: { label: "RFQs" } },
    { accessorKey: "requested_by", header: "Requester", meta: { label: "Requester" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Created" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Created" } },
  ], []);
  return (
    <Page>
      <PageHeader
        title="Requisitions"
        screenId="UI-PR-03"
        description="Material shortages from the inventory system, and the requisitions raised from them or by hand, checked and sized by the procurement assistant."
        actions={can("procurement.write") ? <Button onClick={() => setCreate(true)}><Plus aria-hidden /> New requisition</Button> : undefined}
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-2">
          <TabsTrigger value="requisitions">Requisitions</TabsTrigger>
          <TabsTrigger value="shortages">Shortages</TabsTrigger>
        </TabsList>
        <TabsContent value="shortages"><ShortagesPanel /></TabsContent>
        <TabsContent value="requisitions">
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/procurement/requisitions/${r.id}`)}
        urlKey="pr"
        searchPlaceholder="Search PR, item or requester…"
        initialSorting={[{ id: "created_at", desc: true }]}
        filters={[
          { columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
          { columnId: "demand_status", label: "Demand", options: ["provisional", "confirmed", "cancelled"].map((s) => ({ value: s, label: humanize(s) })) },
          { columnId: "source", label: "Source", options: [{ value: "shortage", label: "Shortage" }, { value: "manual", label: "Manual" }] },
        ]}
        initialHidden={["requested_by"]}
        emptyTitle="No requisitions yet"
        emptyAction={can("procurement.write") ? <Button size="sm" onClick={() => setCreate(true)}><Plus aria-hidden /> New requisition</Button> : undefined}
        caption="Purchase requisitions"
      />
        </TabsContent>
      </Tabs>
      <CreatePrDialog open={create} onOpenChange={setCreate} />
    </Page>
  );
}
