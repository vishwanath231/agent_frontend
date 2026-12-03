import { useMemo, useState, type DragEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { KanbanSquare, MoveRight, Table2 } from "lucide-react";
import type { Opportunity } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { KeyValueList } from "@/components/shared/section";
import { DataTable, SortableHeader } from "@/components/data-table";
import { RowActions } from "@/components/data-table/row-actions";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { useAuth } from "@/features/auth";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatInr } from "@/utils/currency";
import { formatAge, formatDateTimeShort } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useOpportunities } from "../../api/sales-queries";
import { STAGE_TRANSITIONS, StageDialog } from "../components/stage-dialog";
import { agentName } from "@/lib/agents";

const STAGES = ["new", "qualified", "quoted", "negotiation", "won", "lost"];

/** UI-SA-05 Opportunities and pipeline: Kanban or table; stage moves validated by the API (lost needs a reason). */
export function PipelinePage() {
  const { can } = useAuth();
  const write = can("sales.write");
  const q = useOpportunities();
  const [sp, setSp] = useSearchParams();
  const view = sp.get("view") === "table" ? "table" : "board";
  const focus = sp.get("focus");
  const [move, setMove] = useState<{ o: Opportunity; to?: string } | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const items = useMemo(() => q.data?.items ?? [], [q.data]);
  const selected = items.find((o) => o.id === focus) ?? null;
  const setFocus = (id: string | null) => setSp((p) => { const n = new URLSearchParams(p); if (id) n.set("focus", id); else n.delete("focus"); return n; }, { replace: true });

  const columns = useMemo<ColumnDef<Opportunity, unknown>[]>(
    () => [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Opportunity" />, cell: ({ getValue }) => <span className="font-medium tabular">{String(getValue())}</span>, meta: { label: "Opportunity" } },
      { accessorKey: "customer_name", header: "Customer", cell: ({ row }) => row.original.customer_name ?? row.original.customer_id ?? "—", meta: { label: "Customer" } },
      { accessorKey: "enquiry_id", header: "Enquiry", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "Enquiry" } },
      { accessorKey: "stage", header: "Stage", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Stage" } },
      { accessorKey: "value", header: ({ column }) => <SortableHeader column={column} title="Value" align="right" />, sortingFn: (a, b) => Number(a.original.value ?? 0) - Number(b.original.value ?? 0), cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, meta: { align: "right", label: "Value" } },
      { accessorKey: "owner_user_id", header: "Owner", meta: { label: "Owner" } },
      { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Age" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Age" } },
      { accessorKey: "lost_reason", header: "Lost reason", cell: ({ getValue }) => (getValue() ? humanize(getValue() as string) : "—"), meta: { label: "Lost reason" } },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => write && STAGE_TRANSITIONS[row.original.stage]?.length ? <RowActions actions={[{ label: "Move stage", icon: <MoveRight aria-hidden />, onSelect: () => setMove({ o: row.original }) }]} /> : null,
      },
    ],
    [write],
  );

  const onDrop = (stage: string) => (e: DragEvent) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const o = items.find((x) => x.id === id);
    if (o && o.stage !== stage && STAGE_TRANSITIONS[o.stage]?.includes(stage)) setMove({ o, to: stage });
  };

  return (
    <Page wide={view === "board"}>
      <PageHeader
        title="Opportunities"
        screenId="UI-SA-05"
        description="Pipeline by stage. Move cards with the menu or by dragging; closing as lost needs a reason, won needs the customer PO."
        actions={
          <ToggleGroupLite
            label="View"
            value={view}
            onChange={(v) => setSp((p) => { const n = new URLSearchParams(p); n.set("view", v); return n; }, { replace: true })}
            options={[{ value: "board", label: "Board", icon: <KanbanSquare aria-hidden className="size-4" /> }, { value: "table", label: "Table", icon: <Table2 aria-hidden className="size-4" /> }]}
          />
        }
      />
      {view === "table" ? (
        <DataTable columns={columns} data={items} isLoading={q.isLoading} error={q.error} onRetry={() => void q.refetch()} onRowClick={(o) => setFocus(o.id)} urlKey="opp" searchPlaceholder="Search opportunity, customer or enquiry…" filters={[{ columnId: "stage", label: "Stage", options: STAGES.map((s) => ({ value: s, label: humanize(s) })) }]} initialHidden={["lost_reason"]} emptyTitle="No opportunities" caption="Opportunities" />
      ) : q.isLoading ? (
        <TableSkeleton rows={6} columns={6} withToolbar={false} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !items.length ? (
        <div className="rounded-lg border bg-card"><EmptyState title="No open opportunities" description="Opportunities are created when an enquiry is captured." /></div>
      ) : (
        <div className="scrollbar-thin grid auto-cols-[minmax(232px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
          {STAGES.map((stage) => {
            const cards = items.filter((o) => o.stage === stage);
            return (
              <section
                key={stage}
                aria-label={`${humanize(stage)}: ${cards.length}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(stage); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={onDrop(stage)}
                className={cn("flex min-h-[420px] flex-col rounded-lg border bg-surface-secondary/60", dragOver === stage && "border-primary bg-primary-subtle/50")}
              >
                <header className="flex items-center gap-2 border-b px-3 py-2.5">
                  <StatusBadge status={stage} />
                  <span className="ml-auto text-support text-muted-foreground tabular">{cards.length}</span>
                </header>
                <ul className="grid content-start gap-2 p-2">
                  {cards.map((o) => (
                    <li key={o.id}>
                      <article
                        draggable={write && !!STAGE_TRANSITIONS[o.stage]?.length}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", o.id)}
                        className={cn("rounded-md border bg-card p-3 text-[13px] transition-colors hover:border-border-strong", focus === o.id && "border-primary")}
                      >
                        <button type="button" className="block w-full text-left" onClick={() => setFocus(o.id)}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium tabular">{o.id}</span>
                            <span className="text-support text-muted-foreground">{formatAge(o.created_at)}</span>
                          </div>
                          <div className="mt-1 truncate text-subtle-foreground">{o.customer_name ?? o.customer_id ?? "Customer not matched"}</div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="font-medium tabular">{formatInr(o.value, 0)}</span>
                            {o.lost_reason && <span className="text-support text-danger">{humanize(o.lost_reason)}</span>}
                          </div>
                        </button>
                        {write && !!STAGE_TRANSITIONS[o.stage]?.length && (
                          <Button variant="ghost" size="xs" className="mt-2 -ml-1.5" onClick={() => setMove({ o })}>
                            <MoveRight aria-hidden /> Move
                          </Button>
                        )}
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setFocus(null)}>
        <SheetContent className="w-[480px] gap-0 p-0 sm:max-w-[480px]">
          {selected && (
            <>
              <SheetHeader className="border-b px-5 py-4">
                <SheetTitle className="tabular">{selected.id}</SheetTitle>
                <SheetDescription>{selected.customer_name ?? selected.customer_id}</SheetDescription>
              </SheetHeader>
              <div className="scrollbar-thin grid gap-5 overflow-y-auto p-5">
                <div className="flex items-center gap-2">
                  <StatusBadge status={selected.stage} />
                  {write && !!STAGE_TRANSITIONS[selected.stage]?.length && <Button size="sm" className="ml-auto" onClick={() => setMove({ o: selected })}><MoveRight aria-hidden /> Move stage</Button>}
                </div>
                <KeyValueList
                  items={[
                    ["Enquiry", <Link key="e" className="text-primary hover:underline" to={`/sales/enquiries/${selected.enquiry_id}`}>{selected.enquiry_id}</Link>],
                    ["Value", formatInr(selected.value)],
                    ["Owner", selected.owner_user_id ?? "Unassigned"],
                    ["Customer PO", selected.customer_po_ref ?? "—"],
                    ["Sales order", selected.sales_order_ref ?? "—"],
                    ["Lost reason", selected.lost_reason ? `${humanize(selected.lost_reason)}${selected.lost_detail ? ` — ${selected.lost_detail}` : ""}` : "—"],
                    ["Competitor", selected.competitor ?? "—"],
                  ]}
                />
                <div>
                  <h3 className="mb-2 text-panel">Stage history</h3>
                  {selected.stage_history.length ? (
                    <ol className="grid gap-1.5 text-[13px]">
                      {selected.stage_history.map((h, i) => (
                        <li key={i} className="flex flex-wrap gap-x-2">
                          <span className="text-muted-foreground tabular">{formatDateTimeShort(h.at)}</span>
                          <span>{humanize(h.from)} → <strong>{humanize(h.to)}</strong></span>
                          <span className="text-muted-foreground">by {agentName(h.by)}</span>
                          {h.reason && <span className="text-muted-foreground">({humanize(h.reason)})</span>}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-[13px] text-muted-foreground">No stage changes yet.</p>}
                </div>
                <div>
                  <h3 className="mb-2 text-panel">Activity</h3>
                  <EntityHistory entityIds={[selected.id, selected.enquiry_id]} />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <StageDialog opportunity={move?.o ?? null} target={move?.to} onClose={() => setMove(null)} />
    </Page>
  );
}
