import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Task, Workflow } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable, SortableHeader } from "@/components/data-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlState } from "@/hooks/use-url-state";
import { useTasks, useWorkflows } from "@/features/platform/agent-monitor/api/agent-queries";
import { formatDateTimeShort, formatDuration, formatAge } from "@/utils/date";

const KEYS = ["tab"] as const;
const TASK_STATUSES = ["created", "assigned", "in_progress", "waiting_peer", "retry_wait", "completed", "completed_with_gaps", "failed", "cancelled", "dead_letter"];
const dur = (t: { started_at: string | null; finished_at: string | null }) => (t.started_at && t.finished_at ? new Date(t.finished_at).getTime() - new Date(t.started_at).getTime() : null);

/** UI-PR-14 Procurement assistant history: every task the procurement agent ran, and its WF-02 / WF-04 workflows. */
export function ExecutionHistoryPage() {
  const nav = useNavigate();
  const [u, setU] = useUrlState(KEYS);
  const tab = u.tab || "tasks";
  const tasks = useTasks({ agent_id: "AG-04", limit: 500 });
  const wfs = useWorkflows();
  const procWfs = useMemo(() => wfs.data?.items.filter((w) => w.definition === "WF-02" || w.definition === "WF-04"), [wfs.data]);
  const capabilities = useMemo(() => Array.from(new Set((tasks.data?.items ?? []).map((t) => t.capability))).sort(), [tasks.data]);

  const taskCols = useMemo<ColumnDef<Task, unknown>[]>(() => [
    { accessorKey: "id", header: "Task", cell: ({ getValue }) => <span className="font-medium tabular">{getValue() as string}</span>, meta: { label: "Task" } },
    { accessorKey: "capability", header: "Capability", cell: ({ getValue }) => <code className="text-[12px]">{getValue() as string}</code>, filterFn: "equalsString", meta: { label: "Capability" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "workflow_id", header: "Workflow", cell: ({ row }) => <span className="inline-flex items-center gap-1.5"><RecordLink id={row.original.workflow_id} />{row.original.workflow_step && <span className="text-support text-muted-foreground">{humanize(row.original.workflow_step)}</span>}</span>, meta: { label: "Workflow" } },
    { accessorKey: "attempts", header: "Attempts", cell: ({ row }) => <span className="tabular">{row.original.attempts}/{row.original.max_attempts}</span>, meta: { align: "right", label: "Attempts" } },
    { accessorKey: "requested_by", header: "Requested by", meta: { label: "Requested by" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Created" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Created" } },
    { id: "duration", accessorFn: (t) => dur(t) ?? -1, header: ({ column }) => <SortableHeader column={column} title="Duration" />, cell: ({ row }) => <span className="tabular">{formatDuration(dur(row.original))}</span>, meta: { align: "right", label: "Duration" } },
  ], []);

  const wfCols = useMemo<ColumnDef<Workflow, unknown>[]>(() => [
    { accessorKey: "id", header: "Workflow", cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>, meta: { label: "Workflow" } },
    { accessorKey: "definition", header: "Definition", filterFn: "equalsString", meta: { label: "Definition" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "current_step", header: "Current step", cell: ({ getValue }) => (getValue() ? humanize(getValue() as string) : "—"), meta: { label: "Current step" } },
    { accessorKey: "wait_kind", header: "Waiting on", cell: ({ getValue }) => (getValue() ? humanize(getValue() as string) : "—"), meta: { label: "Waiting on" } },
    { accessorKey: "entity_id", header: "Record", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Record" } },
    { accessorKey: "updated_at", header: ({ column }) => <SortableHeader column={column} title="Updated" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Updated" } },
  ], []);

  return (
    <Page>
      <PageHeader title="Procurement assistant history" screenId="UI-PR-14" description="What the procurement agent did, step by step. Open a task for its input, result, LLM runs and tool calls." />
      <Tabs value={tab} onValueChange={(v) => setU({ tab: v === "tasks" ? null : v })}>
        <TabsList><TabsTrigger value="tasks">Tasks</TabsTrigger><TabsTrigger value="workflows">Workflows</TabsTrigger></TabsList>
        <TabsContent value="tasks">
          <DataTable columns={taskCols} data={tasks.data?.items} isLoading={tasks.isLoading} error={tasks.error} onRetry={() => void tasks.refetch()} onRowClick={(t) => nav(`/platform/agents/tasks/${t.id}`)}
            urlKey="ex" searchPlaceholder="Search task, capability or workflow…" initialSorting={[{ id: "created_at", desc: true }]}
            filters={[
              { columnId: "status", label: "Status", options: TASK_STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
              { columnId: "capability", label: "Capability", options: capabilities.map((c) => ({ value: c, label: c })) },
            ]}
            emptyTitle="The procurement assistant has not run any tasks yet" caption="Procurement assistant tasks" />
        </TabsContent>
        <TabsContent value="workflows">
          <DataTable columns={wfCols} data={procWfs} isLoading={wfs.isLoading} error={wfs.error} onRetry={() => void wfs.refetch()} onRowClick={(w) => nav(`/platform/agents/workflows/${w.id}`)}
            urlKey="exw" searchPlaceholder="Search workflow or record…" initialSorting={[{ id: "updated_at", desc: true }]}
            filters={[{ columnId: "definition", label: "Definition", options: [{ value: "WF-02", label: "WF-02 Shortage to PO" }, { value: "WF-04", label: "WF-04 Supplier delay" }] }]}
            emptyTitle="No procurement workflows" caption="Procurement workflows" />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
