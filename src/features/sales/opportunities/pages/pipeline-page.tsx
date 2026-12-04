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

/** Column accent per stage, matching the stage badge's tone (decorative: the badge carries the label). */
const STAGE_ACCENT: Record<string, string> = {
  new: "bg-subtle-foreground/50",
  qualified: "bg-tone-info-solid",
  quoted: "bg-primary",
  negotiation: "bg-primary/70",
  won: "bg-tone-positive-solid",
  lost: "bg-tone-negative-solid",
};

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
        <div className="rounded-lg border bg-card shadow-panel"><EmptyState title="No open opportunities" description="Opportunities are created when an enquiry is captured." /></div>
      ) : (
        <div className="scrollbar-thin grid auto-cols-[minmax(12.5rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
          {STAGES.map((stage) => {
            const cards = items.filter((o) => o.stage === stage);
            const over = dragOver === stage;
            return (
              <section
                key={stage}
                aria-label={`${humanize(stage)}: ${cards.length}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(stage); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={onDrop(stage)}
                className={cn(
                  "flex min-h-[26.25rem] flex-col overflow-hidden rounded-lg bg-card shadow-panel transition-shadow duration-150",
                  over && "ring-2 ring-primary/40",
                )}
              >
                <span aria-hidden className={cn("h-0.5 shrink-0", STAGE_ACCENT[stage] ?? "bg-muted")} />
                <header className="flex items-center gap-2 px-3 pt-3 pb-2.5">
                  <StatusBadge status={stage} />
                  <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-medium text-muted-foreground tabular">
                    {cards.length}
                  </span>
                </header>
                <ul
                  className={cn(
                    "mx-2 mb-2 grid flex-1 content-start gap-2 rounded-md bg-surface-sunken p-2 transition-colors duration-150",
                    over && "bg-primary-soft",
                  )}
                >
                  {cards.length === 0 && (
                    <li className="grid min-h-24 place-items-center rounded-md border border-dashed border-input/70 px-3 text-center text-xs text-subtle-foreground">
                      {over ? "Drop to move here" : "No opportunities"}
                    </li>
                  )}
                  {cards.map((o) => {
                    const movable = write && !!STAGE_TRANSITIONS[o.stage]?.length;
                    return (
                      <li key={o.id}>
                        <article
                          draggable={movable}
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", o.id)}
                          className={cn(
                            "rounded-md bg-card text-[0.8125rem] shadow-xs ring-1 ring-hairline transition-[box-shadow] duration-150 hover:shadow-float hover:ring-input",
                            movable && "cursor-grab active:cursor-grabbing",
                            focus === o.id && "ring-2 ring-primary hover:ring-primary",
                          )}
                        >
                          <button type="button" className="block w-full rounded-md p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setFocus(o.id)}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-foreground tabular">{o.id}</span>
                              <span className="rounded bg-muted px-1.5 py-px text-[0.6875rem] text-muted-foreground tabular">{formatAge(o.created_at)}</span>
                            </div>
                            <div className="mt-1.5 truncate text-muted-foreground">{o.customer_name ?? o.customer_id ?? "Customer not matched"}</div>
                            <div className="mt-3 flex items-end justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground tabular">{formatInr(o.value, 0)}</span>
                              {o.lost_reason && (
                                <span className="truncate rounded-md bg-tone-negative px-1.5 text-xs text-tone-negative-foreground">{humanize(o.lost_reason)}</span>
                              )}
                            </div>
                          </button>
                          {movable && (
                            <div className="flex justify-end border-t border-hairline px-2 py-1.5">
                              <Button variant="ghost" size="xs" onClick={() => setMove({ o })}>
                                <MoveRight aria-hidden /> Move
                              </Button>
                            </div>
                          )}
                        </article>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setFocus(null)}>
        <SheetContent className="w-[30rem] gap-0 p-0 sm:max-w-[30rem]">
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
                    <ol className="grid gap-1.5 text-[0.8125rem]">
                      {selected.stage_history.map((h, i) => (
                        <li key={i} className="flex flex-wrap gap-x-2">
                          <span className="text-muted-foreground tabular">{formatDateTimeShort(h.at)}</span>
                          <span>{humanize(h.from)} → <strong>{humanize(h.to)}</strong></span>
                          <span className="text-muted-foreground">by {agentName(h.by)}</span>
                          {h.reason && <span className="text-muted-foreground">({humanize(h.reason)})</span>}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-[0.8125rem] text-muted-foreground">No stage changes yet.</p>}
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
