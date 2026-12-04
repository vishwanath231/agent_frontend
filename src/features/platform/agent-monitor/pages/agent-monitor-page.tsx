import { useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Play } from "lucide-react";
import type { EventRecord, Task, Workflow } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { SlaBadge } from "@/components/shared/sla-badge";
import { RecordLink } from "@/components/shared/record-link";
import { JsonView } from "@/components/shared/json-view";
import { SimpleTable } from "@/components/shared/simple-table";
import { DataTable, SortableHeader } from "@/components/data-table";
import { KpiSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { isDevEnv, useSystemInfo } from "@/hooks/use-system-info";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { agentMonitorUsage } from "@/app/router/legacy-redirects";
import { useUrlState } from "@/hooks/use-url-state";
import { formatInr } from "@/utils/currency";
import { formatAge, formatDateTimeShort, formatDuration } from "@/utils/date";
import { useAgents, useEvents, useMetrics, useRunJob, useTasks, useWorkflows } from "../api/agent-queries";
import { AgentCard } from "../components/agent-card";
import { DailySummaries } from "../components/daily-summaries";
import { agentName } from "@/lib/agents";

const KEYS = ["tab", "event", "summary", "agent"] as const;
/**
 * Stage 3 `?agent=` filter. AG-04 with its WF-02 / WF-04 workflows is the former procurement execution history
 * (UI-PR-14, /procurement/executions); AG-02 owns WF-01.
 */
const AGENT_FILTERS = [
  { value: "all", label: "All agents" },
  { value: "AG-02", label: "Sales assistant" },
  { value: "AG-04", label: "Procurement assistant" },
] as const;
const AGENT_WORKFLOWS: Record<string, string[]> = { "AG-02": ["WF-01"], "AG-04": ["WF-02", "WF-04"] };
const TASK_STATUSES = ["created", "assigned", "in_progress", "waiting_peer", "retry_wait", "completed", "completed_with_gaps", "failed", "cancelled", "dead_letter"];
const dur = (t: Task) => (t.started_at && t.finished_at ? new Date(t.finished_at).getTime() - new Date(t.started_at).getTime() : null);

/**
 * UI-PL-04 Agent monitor (D-AGT): health, queue, agents and capabilities, tasks, workflows, events, scheduled jobs and
 * daily summaries: the individual executions. `?agent=AG-04` replaces UI-PR-14. Aggregate usage, cost and gateway
 * health are on Operations & cost (/platform/operations); the former `?tab=usage` redirects there.
 */
export function AgentMonitorPage() {
  const nav = useNavigate();
  const location = useLocation();
  const { can } = useAuth();
  const [u, setU] = useUrlState(KEYS);
  const tab = u.tab || "tasks";
  const agent = AGENT_FILTERS.some((a) => a.value === u.agent && a.value !== "all") ? u.agent : null;
  const agents = useAgents();
  const metrics = useMetrics();
  const tasks = useTasks(agent ? { agent_id: agent, limit: 500 } : { limit: 500 }, tab === "tasks");
  const wfs = useWorkflows();
  const events = useEvents();
  const sys = useSystemInfo();
  const runJob = useRunJob();
  const [job, setJob] = useState<string | null>(null);
  const m = metrics.data;
  const canControl = can("agents.control");
  const isDev = isDevEnv(sys.data?.env);
  const wfItems = useMemo(() => (agent ? wfs.data?.items.filter((w) => AGENT_WORKFLOWS[agent]?.includes(w.definition)) : wfs.data?.items), [wfs.data, agent]);
  const evItems = useMemo(() => (agent ? events.data?.items.filter((e) => e.producer === agent) : events.data?.items), [events.data, agent]);
  const capabilities = useMemo(() => Array.from(new Set((tasks.data?.items ?? []).map((t) => t.capability))).sort(), [tasks.data]);
  const selectedEvent = events.data?.items.find((e) => e.id === u.event) ?? null;

  const taskCols = useMemo<ColumnDef<Task, unknown>[]>(() => [
    { accessorKey: "id", header: "Task", cell: ({ getValue }) => <span className="font-medium tabular">{getValue() as string}</span>, meta: { label: "Task" } },
    { accessorKey: "agent_id", header: "Agent", filterFn: "equalsString", meta: { label: "Agent" } },
    { accessorKey: "capability", header: "Capability", cell: ({ getValue }) => <code className="text-[12px]">{getValue() as string}</code>, filterFn: "equalsString", meta: { label: "Capability" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "priority", header: ({ column }) => <SortableHeader column={column} title="Priority" />, cell: ({ getValue }) => <span className="tabular">{getValue() as number}</span>, meta: { align: "right", label: "Priority" } },
    { accessorKey: "attempts", header: "Attempts", cell: ({ row }) => <span className="tabular">{row.original.attempts}/{row.original.max_attempts}</span>, meta: { align: "right", label: "Attempts" } },
    { accessorKey: "workflow_id", header: "Workflow", cell: ({ row }) => <span className="inline-flex items-center gap-1.5"><RecordLink id={row.original.workflow_id} />{row.original.workflow_step && <span className="text-support text-muted-foreground">{humanize(row.original.workflow_step)}</span>}</span>, meta: { label: "Workflow" } },
    { accessorKey: "requested_by", header: "Requested by", meta: { label: "Requested by" } },
    { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Created" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Created" } },
    { id: "duration", accessorFn: (t) => dur(t) ?? -1, header: "Duration", cell: ({ row }) => <span className="tabular">{formatDuration(dur(row.original))}</span>, meta: { align: "right", label: "Duration" } },
    { id: "sla", accessorFn: (t) => t.sla?.state ?? "", header: "SLA", cell: ({ row }) => <SlaBadge sla={row.original.sla} />, filterFn: "equalsString", meta: { label: "SLA" } },
  ], []);
  const wfCols = useMemo<ColumnDef<Workflow, unknown>[]>(() => [
    { accessorKey: "id", header: "Workflow", cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>, meta: { label: "Workflow" } },
    { accessorKey: "definition", header: "Definition", filterFn: "equalsString", meta: { label: "Definition" } },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
    { accessorKey: "current_step", header: "Step", cell: ({ getValue }) => (getValue() ? humanize(getValue() as string) : "—"), meta: { label: "Step" } },
    { id: "sla", accessorFn: (w) => w.sla?.state ?? "", header: "SLA", cell: ({ row }) => <SlaBadge sla={row.original.sla} showSegment />, enableSorting: false, meta: { label: "SLA" } },
    { accessorKey: "wait_kind", header: "Waiting on", cell: ({ getValue }) => (getValue() ? humanize(getValue() as string) : "—"), meta: { label: "Waiting on" } },
    { accessorKey: "entity_id", header: "Record", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Record" } },
    { accessorKey: "updated_at", header: ({ column }) => <SortableHeader column={column} title="Updated" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Updated" } },
  ], []);
  const evCols = useMemo<ColumnDef<EventRecord, unknown>[]>(() => [
    { accessorKey: "event_type", header: "Event", cell: ({ getValue }) => <code className="text-[12px]">{getValue() as string}</code>, meta: { label: "Event" } },
    { accessorKey: "producer", header: "Producer", filterFn: "equalsString", meta: { label: "Producer" } },
    { accessorKey: "severity", header: "Severity", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, meta: { label: "Severity" } },
    { accessorKey: "entity_id", header: "Record", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Record" } },
    { accessorKey: "data_mode", header: "Mode", cell: ({ getValue }) => (getValue() === "simulated" ? <Pill tone="simulated">Simulated</Pill> : <Pill tone="neutral">Live</Pill>), meta: { label: "Mode" } },
    { id: "delivery", accessorFn: (e) => (e.dead_letter ? "dead_letter" : e.dispatched ? "dispatched" : "pending"), header: "Delivery", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Delivery" } },
    { accessorKey: "occurred_at", header: ({ column }) => <SortableHeader column={column} title="Occurred" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Occurred" } },
  ], []);

  if (u.tab === "usage") return <Navigate to={agentMonitorUsage(new URLSearchParams(location.search))} replace />;

  return (
    <Page wide>
      <PageHeader
        title="Agent monitor"
        screenId="UI-PL-04"
        description="Queue health, agents and their capabilities, and everything they ran. Refreshes every 10–15 seconds."
        actions={<ToggleGroupLite label="Agent" value={agent ?? "all"} onChange={(v) => setU({ agent: v === "all" ? null : v })} options={[...AGENT_FILTERS]} />}
      />
      {metrics.isLoading ? <KpiSkeleton count={6} /> : metrics.error ? <ErrorState compact error={metrics.error} onRetry={() => void metrics.refetch()} /> : m && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="Queue depth" value={m.queue_depth} context={m.queue_depth ? `Oldest ${formatDuration(m.queue_oldest_age_s * 1000)}` : "Empty"} emphasis={m.queue_oldest_age_s > 300 ? "warning" : "default"} />
          <MetricCard label="Approvals pending" value={m.approvals_pending} to="/platform/approvals?tab=pending" />
          <MetricCard label="LLM calls" value={m.llm_calls} context={`Estimated ${formatInr(m.llm_cost_inr)} · Operations & cost`} to="/platform/operations?tab=cost" />
          <MetricCard label="Tool errors" value={m.tool_errors} emphasis={m.tool_errors ? "warning" : "default"} />
          <MetricCard label="Dead-letter events" value={m.events_dead_letter} emphasis={m.events_dead_letter ? "danger" : "default"} />
          <MetricCard label="Workflows running" value={(m.workflows_by_status.running ?? 0) + (m.workflows_by_status.waiting ?? 0)} context={`${m.workflows_by_status.failed ?? 0} failed`} />
        </div>
      )}
      {agents.data?.emergency_stop && <p className="mt-4 rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-[13px] text-danger">Emergency stop is active. No task is claimed and nothing is sent. Release it in Admin.</p>}

      <h2 className="mb-3 mt-6 text-section">Agents</h2>
      {agents.isLoading ? <KpiSkeleton count={3} /> : agents.error ? <ErrorState compact error={agents.error} onRetry={() => void agents.refetch()} /> : (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{agents.data?.agents.map((a) => <AgentCard key={a.agent_id} a={a} canControl={canControl} />)}</div>
      )}

      <Tabs className="mt-6" value={tab} onValueChange={(v) => setU({ tab: v === "tasks" ? null : v })}>
        <TabsList className="flex-wrap"><TabsTrigger value="tasks">Tasks</TabsTrigger><TabsTrigger value="workflows">Workflows</TabsTrigger><TabsTrigger value="events">Events</TabsTrigger><TabsTrigger value="jobs">Scheduled jobs</TabsTrigger><TabsTrigger value="summaries">Daily summaries</TabsTrigger></TabsList>
        <TabsContent value="tasks">
          <DataTable key={`tk-${agent ?? "all"}`} columns={taskCols} data={tasks.data?.items} isLoading={tasks.isLoading} error={tasks.error} onRetry={() => void tasks.refetch()} onRowClick={(t) => nav(`/platform/agents/tasks/${t.id}`)}
            urlKey="tk" searchPlaceholder="Search task, capability or workflow…" initialSorting={[{ id: "created_at", desc: true }]}
            initialHidden={["requested_by"]}
            filters={[
              { columnId: "status", label: "Status", options: TASK_STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
              { columnId: "agent_id", label: "Agent", options: (agents.data?.agents ?? []).map((a) => ({ value: a.agent_id, label: agentName(a.agent_id) })) },
              { columnId: "capability", label: "Capability", options: capabilities.map((c) => ({ value: c, label: c })) },
            ]}
            emptyTitle={agent ? `${agentName(agent)} has not run any tasks yet` : "No tasks"} caption={agent ? `${agentName(agent)} tasks` : "Agent tasks"} />
          <p className="mt-2 text-support text-muted-foreground">The API has no retry or cancel endpoint for tasks; failed tasks are retried by the runtime up to their attempt limit.</p>
        </TabsContent>
        <TabsContent value="workflows">
          <DataTable key={`wf-${agent ?? "all"}`} columns={wfCols} data={wfItems} isLoading={wfs.isLoading} error={wfs.error} onRetry={() => void wfs.refetch()} onRowClick={(w) => nav(`/platform/agents/workflows/${w.id}`)}
            urlKey="wf" searchPlaceholder="Search workflow or record…" initialSorting={[{ id: "updated_at", desc: true }]}
            filters={[{ columnId: "status", label: "Status", options: ["running", "waiting", "completed", "completed_with_gaps", "failed", "cancelled"].map((s) => ({ value: s, label: humanize(s) })) }]}
            emptyTitle="No workflows" caption="Workflows" />
        </TabsContent>
        <TabsContent value="events">
          <DataTable key={`ev-${agent ?? "all"}`} columns={evCols} data={evItems} isLoading={events.isLoading} error={events.error} onRetry={() => void events.refetch()} onRowClick={(e) => setU({ event: e.id })}
            urlKey="ev" searchPlaceholder="Search event type or record…" initialSorting={[{ id: "occurred_at", desc: true }]}
            filters={[{ columnId: "delivery", label: "Delivery", options: ["dispatched", "pending", "dead_letter"].map((s) => ({ value: s, label: humanize(s) })) }]}
            emptyTitle="No events" caption="Domain events" />
        </TabsContent>
        <TabsContent value="jobs">
          <Panel flush title="Scheduled jobs" description={isDev ? "Run now is available in development and demo only." : undefined}>
            <SimpleTable head={["Job", "Last run", "Last status", "Detail", "Lock", ""]}
              rows={(agents.data?.jobs ?? []).map((j) => [
                <code className="text-[12px]">{j.job_id}</code>,
                j.last_run_at ? formatDateTimeShort(j.last_run_at) : "Never",
                j.last_status ? <StatusBadge status={j.last_status} /> : "—",
                <span className="line-clamp-2 max-w-[420px] text-muted-foreground" title={j.last_detail ?? undefined}>{j.last_detail ?? "—"}</span>,
                j.locked_by ? <span className="text-support">{j.locked_by} until {formatDateTimeShort(j.locked_until)}</span> : "—",
                canControl && isDev ? <Button size="xs" variant="outline" onClick={() => setJob(j.job_id)}><Play aria-hidden /> Run now</Button> : null,
              ])}
              empty="No scheduled jobs reported." />
          </Panel>
        </TabsContent>
        <TabsContent value="summaries">
          <DailySummaries enabled={tab === "summaries"} selected={u.summary || null} onSelect={(id) => setU({ summary: id })} />
        </TabsContent>
      </Tabs>

      <Sheet open={!!selectedEvent} onOpenChange={(o) => !o && setU({ event: null })}>
        <SheetContent className="w-[560px] sm:max-w-[560px]">
          <SheetHeader><SheetTitle>{selectedEvent?.event_type}</SheetTitle><SheetDescription>{selectedEvent?.id} · {agentName(selectedEvent?.producer)} · {formatDateTimeShort(selectedEvent?.occurred_at)}</SheetDescription></SheetHeader>
          {selectedEvent && (
            <div className="grid gap-3 overflow-y-auto px-4 pb-6 text-[13px]">
              <div className="flex flex-wrap gap-2">{selectedEvent.data_mode === "simulated" && <Pill tone="simulated">Simulated</Pill>}{selectedEvent.dead_letter && <Pill tone="danger">Dead letter</Pill>}<RecordLink id={selectedEvent.entity_id} /><RecordLink id={selectedEvent.workflow_id} />{selectedEvent.trace_id && <Button size="xs" variant="ghost" onClick={() => nav(`/platform/agents/traces/${selectedEvent.trace_id}`)}>Open trace</Button>}</div>
              {selectedEvent.last_error && <p className="text-danger">{selectedEvent.last_error}</p>}
              <JsonView value={selectedEvent.data} maxHeight="60vh" />
            </div>
          )}
        </SheetContent>
      </Sheet>
      <ConfirmDialog open={!!job} onOpenChange={(o) => !o && setJob(null)} title={`Run ${job} now?`} description="Runs the scheduled job once, outside its schedule. Development and demo only; the server refuses elsewhere." confirmLabel="Run job" pending={runJob.isPending} onConfirm={() => runJob.mutateAsync(job!)} />
    </Page>
  );
}
