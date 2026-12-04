import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatDateTimeShort } from "@/utils/date";
import { useUsageRuns, useUsageSummary, type UsageRun } from "../api/usage-queries";
import { featureLabel, formatCost, formatLatency } from "./labels";

export const HISTORY_KEYS = ["q", "agent", "model", "status", "from", "to", "page", "size"] as const;
type HistoryState = Record<(typeof HISTORY_KEYS)[number], string>;
const ALL = "all";
const n = (v: number) => v.toLocaleString("en-IN");

/**
 * Usage history: one row per agent execution with all its model calls added up by the backend (GET /usage/runs),
 * server-side filters and paging. A date range replaces the page's time window. Rows open the trace on the Agent monitor.
 */
export function UsageHistory({ days, u, setU }: { days: number; u: HistoryState; setU: (p: Partial<Record<(typeof HISTORY_KEYS)[number], string | null>>) => void }) {
  const nav = useNavigate();
  const page = Math.max(1, Number(u.page) || 1);
  const size = Number(u.size) || 25;
  const q = useDebouncedValue(u.q.trim(), 400);
  const summary = useUsageSummary(days); // model and agent options for the filters
  const runs = useUsageRuns({
    days, q: q || undefined, agent: u.agent || undefined, model: u.model || undefined, status: (u.status as "ok" | "failed") || undefined,
    date_from: u.from || undefined, date_to: u.to || undefined, page_no: page, page_size: size,
  });
  const filtered = !!(u.q || u.agent || u.model || u.status || u.from || u.to);

  const columns = useMemo<ColumnDef<UsageRun, unknown>[]>(() => [
    { accessorKey: "started_at", header: "Time (IST)", cell: ({ getValue }) => <span className="whitespace-nowrap tabular">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Time" } },
    { accessorKey: "agent_label", header: "Agent", cell: ({ row }) => <span className="block min-w-[6rem]">{row.original.agent_label ?? "—"}</span>, meta: { label: "Agent" } },
    {
      id: "skill", header: "Skill / feature", meta: { label: "Skill / feature" },
      cell: ({ row }) => (
        <span className="flex min-w-[7.5rem] flex-col items-start gap-0.5">
          {row.original.skills.map((k) => <code key={k} className="whitespace-nowrap text-[0.75rem]">{k}</code>)}
          {row.original.features.map((f) => <span key={f} className="text-support text-muted-foreground">{featureLabel(f)}</span>)}
        </span>
      ),
    },
    { accessorKey: "models", header: "Model", cell: ({ row }) => <code className="whitespace-nowrap text-[0.75rem]">{row.original.models.join(", ")}</code>, meta: { label: "Model" } },
    {
      accessorKey: "tokens", header: () => <span className="block text-right">Tokens</span>, meta: { label: "Tokens" },
      cell: ({ row }) => (
        <span className="block whitespace-nowrap text-right tabular">
          {n(row.original.tokens)}
          <span className="block text-support text-muted-foreground">{n(row.original.input_tokens)} in · {n(row.original.output_tokens)} out</span>
        </span>
      ),
    },
    { accessorKey: "cost", header: () => <span className="block text-right">Est. cost</span>, cell: ({ getValue }) => <span className="block whitespace-nowrap text-right font-medium tabular">{formatCost(getValue() as string)}</span>, meta: { label: "Estimated cost" } },
    { accessorKey: "latency_ms", header: () => <span className="block text-right">Model time</span>, cell: ({ getValue }) => <span className="block whitespace-nowrap text-right tabular">{formatLatency(getValue() as number)}</span>, meta: { label: "Model time" } },
    {
      id: "status", header: "Status", meta: { label: "Status" },
      cell: ({ row }) => (row.original.failed > 0 ? <Pill tone="danger" title={`${row.original.failed} of ${row.original.calls} model calls failed`}>{row.original.failed} failed</Pill> : <Pill tone="success">{row.original.calls} ok</Pill>),
    },
    {
      id: "task", header: "Task / trace", meta: { label: "Task and trace" },
      cell: ({ row }) => (
        <span className="flex flex-col items-start gap-0.5 whitespace-nowrap">
          {row.original.task_id ? <RecordLink id={row.original.task_id} /> : <span className="text-muted-foreground">No task</span>}
          {row.original.trace_id && <code className="text-[0.75rem] text-subtle-foreground">{row.original.trace_id.slice(0, 12)}</code>}
        </span>
      ),
    },
  ], []);

  return (
    <Panel flush title="Usage history" description="Every agent execution with its model calls added up by the server. Select a row to open its trace on the Agent monitor.">
      <div className="flex flex-wrap items-end gap-2 border-b px-4 py-3">
        <Input className="h-9 w-[15rem]" placeholder="Search task, trace, model or feature" aria-label="Search usage" value={u.q} onChange={(e) => setU({ q: e.target.value || null, page: null })} />
        <Select value={u.agent || ALL} onValueChange={(v) => setU({ agent: v === ALL ? null : v, page: null })}>
          <SelectTrigger className="h-9 w-[11.875rem]" aria-label="Agent"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All agents</SelectItem>
            {(summary.data?.by_agent ?? []).map((a) => <SelectItem key={a.key} value={a.key}>{a.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={u.model || ALL} onValueChange={(v) => setU({ model: v === ALL ? null : v, page: null })}>
          <SelectTrigger className="h-9 w-[11.875rem]" aria-label="Model"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All models</SelectItem>
            {(summary.data?.by_model ?? []).map((m) => <SelectItem key={m.key} value={m.key}>{m.key}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={u.status || ALL} onValueChange={(v) => setU({ status: v === ALL ? null : v, page: null })}>
          <SelectTrigger className="h-9 w-[9.375rem]" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All outcomes</SelectItem>
            <SelectItem value="ok">Succeeded</SelectItem>
            <SelectItem value="failed">With failures</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1.5">
          <Label htmlFor="usage-from" className="text-support text-muted-foreground">From</Label>
          <Input id="usage-from" type="date" className="h-9 w-[9.375rem]" value={u.from} max={u.to || undefined} onChange={(e) => setU({ from: e.target.value || null, page: null })} />
          <Label htmlFor="usage-to" className="text-support text-muted-foreground">To</Label>
          <Input id="usage-to" type="date" className="h-9 w-[9.375rem]" value={u.to} min={u.from || undefined} onChange={(e) => setU({ to: e.target.value || null, page: null })} />
        </div>
        {filtered && <Button variant="ghost" onClick={() => setU({ q: null, agent: null, model: null, status: null, from: null, to: null, page: null })}>Clear</Button>}
      </div>
      {(u.from || u.to) && <p className="border-b px-4 py-2 text-support text-muted-foreground">The date range (IST, at most 90 days) replaces the page's time window for this table.</p>}
      <DataTable
        minimal
        columns={columns}
        data={runs.data?.items}
        getRowId={(r) => r.key}
        isLoading={runs.isLoading}
        error={runs.error}
        onRetry={() => void runs.refetch()}
        onRowClick={(r) => (r.trace_id ? nav(`/platform/agents/traces/${r.trace_id}`) : r.task_id ? nav(`/platform/agents/tasks/${r.task_id}`) : undefined)}
        server={{ page, pageSize: size, total: runs.data?.total ?? 0, onPageChange: (p) => setU({ page: p > 1 ? String(p) : null }) }}
        pageSize={size}
        emptyTitle={filtered ? "No usage matches" : "No model usage in this period"}
        emptyDescription={filtered ? "Change the filters or clear them." : "Agents made no model calls in the window."}
        caption="Usage history"
        className="rounded-none border-0"
      />
    </Panel>
  );
}
