import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Activity, CalendarDays, Coins, Cpu, RefreshCw, Timer } from "lucide-react";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataTable } from "@/components/data-table";
import { ErrorState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDateTime, formatDateTimeShort } from "@/utils/date";
import { useUsageRuns, useUsageSummary, type UsageRun } from "../api/usage-queries";
import { SpendChart } from "./spend-chart";
import { ShareList } from "./share-list";
import { featureLabel, formatCost, formatLatency, formatTokens } from "./labels";

// Prefixed: this panel shares the Agent monitor URL with the task and event tables.
const KEYS = ["udays", "uq", "uagent", "ustatus", "upage", "usize"] as const;
const WINDOWS = [
  { value: "1", label: "Today" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];
const ALL = "all";

/**
 * AI usage (PROPOSED-OPS-COST; not in the implementation document's screen list). Stage 3: the "AI usage" tab of the
 * Agent monitor (formerly /platform/operations). Where AI spend goes, read
 * from the backend's usage API (aggregates over agent_runs). The console never calls the AI gateway, and computes no
 * totals: every amount, share and count comes from the API.
 */
export function AiUsagePanel({ agent }: { agent?: string | null }) {
  const nav = useNavigate();
  const [raw, setRaw] = useUrlState(KEYS);
  // Short local names for the prefixed keys; the Agent monitor's ?agent= filter applies until a run-log agent is chosen.
  const u = { days: raw.udays, q: raw.uq, agent: raw.uagent || agent || "", status: raw.ustatus, page: raw.upage, size: raw.usize };
  const setU = (p: Partial<Record<"days" | "q" | "agent" | "status" | "page", string | null>>) =>
    setRaw(Object.fromEntries(Object.entries(p).map(([k, v]) => [`u${k}`, v])) as Partial<Record<(typeof KEYS)[number], string | null>>);
  const days = Number(u.days) || 7;
  const page = Math.max(1, Number(u.page) || 1);
  const size = Number(u.size) || 25;
  const q = useDebouncedValue(u.q.trim(), 400);
  const summary = useUsageSummary(days);
  const runs = useUsageRuns({ days, q: q || undefined, agent: u.agent || undefined, status: (u.status as "ok" | "failed") || undefined, page_no: page, page_size: size });
  const s = summary.data;
  const windowLabel = WINDOWS.find((w) => Number(w.value) === days)?.label.toLowerCase() ?? `${days} days`;

  const columns = useMemo<ColumnDef<UsageRun, unknown>[]>(() => [
    { accessorKey: "started_at", header: "Time (IST)", cell: ({ getValue }) => <span className="whitespace-nowrap tabular">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Time" } },
    { accessorKey: "agent_label", header: "Agent", cell: ({ row }) => <span className="whitespace-nowrap">{row.original.agent_label ?? "—"}</span>, meta: { label: "Agent" } },
    {
      accessorKey: "features", header: "Feature", meta: { label: "Feature" },
      cell: ({ row }) => <span className="flex flex-wrap gap-1 whitespace-nowrap">{row.original.features.map((f) => <Pill key={f} tone="neutral">{featureLabel(f)}</Pill>)}</span>,
    },
    { accessorKey: "task_id", header: "Task", cell: ({ row }) => (row.original.task_id ? <span className="whitespace-nowrap"><RecordLink id={row.original.task_id} /></span> : <span className="text-muted-foreground">—</span>), meta: { label: "Task" } },
    { accessorKey: "trace_id", header: "Trace", cell: ({ row }) => (row.original.trace_id ? <code className="whitespace-nowrap text-[12px] text-subtle-foreground">{row.original.trace_id.slice(0, 12)}</code> : "—"), meta: { label: "Trace" } },
    { accessorKey: "models", header: "Model", cell: ({ row }) => <code className="whitespace-nowrap text-[12px]">{row.original.models.join(", ")}</code>, meta: { label: "Model" } },
    { accessorKey: "calls", header: () => <span className="block text-right">Calls</span>, cell: ({ row }) => <span className="block whitespace-nowrap text-right tabular">{row.original.calls}{row.original.failed > 0 && <span className="ml-1.5 text-danger">({row.original.failed} failed)</span>}</span>, meta: { label: "Calls" } },
    { accessorKey: "input_tokens", header: () => <span className="block text-right">Tokens in</span>, cell: ({ getValue }) => <span className="block text-right tabular">{(getValue() as number).toLocaleString("en-IN")}</span>, meta: { label: "Tokens in" } },
    { accessorKey: "output_tokens", header: () => <span className="block text-right">Out</span>, cell: ({ getValue }) => <span className="block text-right tabular">{(getValue() as number).toLocaleString("en-IN")}</span>, meta: { label: "Tokens out" } },
    { accessorKey: "latency_ms", header: () => <span className="block text-right">Time</span>, cell: ({ getValue }) => <span className="block whitespace-nowrap text-right tabular">{formatLatency(getValue() as number)}</span>, meta: { label: "Model time" } },
    { accessorKey: "cost", header: () => <span className="block text-right">Cost</span>, cell: ({ getValue }) => <span className="block whitespace-nowrap text-right font-medium tabular">{formatCost(getValue() as string)}</span>, meta: { label: "Cost" } },
  ], []);

  const refresh = () => {
    void summary.refetch();
    void runs.refetch();
  };

  return (
    <div data-screen-id="PROPOSED-OPS-COST">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-[13px] text-subtle-foreground">
          Where AI spend goes: model calls, tokens and estimated cost from every agent run, read from the backend.
          {s && <span className="ml-1 text-muted-foreground">{formatDateTime(s.as_of)} · {s.basis}</span>}
        </p>
            <Select value={String(days)} onValueChange={(v) => setU({ days: v === "7" ? null : v, page: null })}>
              <SelectTrigger className="w-[140px]" aria-label="Time window"><CalendarDays aria-hidden className="size-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
              <SelectContent>{WINDOWS.map((w) => <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" onClick={refresh} disabled={summary.isFetching || runs.isFetching}><RefreshCw aria-hidden className={summary.isFetching ? "animate-spin" : undefined} /> Refresh</Button>
      </div>

      {summary.error ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <>
          <section aria-label="Totals" className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={<Coins />} label={`AI spend, ${windowLabel}`} value={s ? formatCost(s.totals.cost) : null} context={s && `Today ${formatCost(s.totals.cost_today)} · estimated`} />
            <Kpi icon={<Activity />} label="Model calls" value={s ? s.totals.calls.toLocaleString("en-IN") : null}
              context={s && <span className={s.totals.failed ? "text-danger" : undefined}>{s.totals.failed.toLocaleString("en-IN")} failed ({s.totals.failed_pct}%)</span>} />
            <Kpi icon={<Cpu />} label="Tokens" value={s ? formatTokens(s.totals.tokens) : null}
              context={s && `${s.totals.input_tokens.toLocaleString("en-IN")} in · ${s.totals.output_tokens.toLocaleString("en-IN")} out`} />
            <Kpi icon={<Timer />} label="Response time" value={s ? formatLatency(s.totals.avg_latency_ms) : null} context={s && `Average per model call · ${s.totals.tasks.toLocaleString("en-IN")} tasks`} />
          </section>

          <Panel className="mb-4" title="Spend over time" description={`Estimated AI spend per day by feature, ${windowLabel}. Top four features; the rest are grouped as Other.`}>
            {s ? <SpendChart series={s.series} /> : <Skeleton className="h-[300px] w-full" />}
          </Panel>

          <div className="mb-4 grid gap-4 xl:grid-cols-2">
            <Panel title="Agents" description={`Spend by agent, ${windowLabel}`}>{s ? <ShareList items={s.by_agent} /> : <ListSkeleton />}</Panel>
            <Panel title="Top features" description={`Spend by feature (call purpose), ${windowLabel}`}>{s ? <ShareList items={s.by_feature} label={(x) => featureLabel(x.key)} limit={5} /> : <ListSkeleton />}</Panel>
            <Panel title="Top models" description={`Spend by AI model, ${windowLabel}`}>{s ? <ShareList items={s.by_model} label={(x) => <code className="text-[13px]">{x.key}</code>} /> : <ListSkeleton />}</Panel>
            <Panel title="Providers" description={`Spend by provider, ${windowLabel}. "fixture" is the offline test provider and costs nothing.`}>{s ? <ShareList items={s.by_provider} /> : <ListSkeleton />}</Panel>
          </div>
        </>
      )}

      <Panel flush title="Run log" description={`Every agent task in the window with all its model calls added up. Select a row to open its trace.`}>
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          <Input className="h-9 w-[280px]" placeholder="Search task, trace, model or feature" aria-label="Search runs" value={u.q} onChange={(e) => setU({ q: e.target.value || null, page: null })} />
          <Select value={u.agent || ALL} onValueChange={(v) => setU({ agent: v === ALL ? null : v, page: null })}>
            <SelectTrigger className="h-9 w-[200px]" aria-label="Agent"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All agents</SelectItem>
              {(s?.by_agent ?? []).map((a) => <SelectItem key={a.key} value={a.key}>{a.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={u.status || ALL} onValueChange={(v) => setU({ status: v === ALL ? null : v, page: null })}>
            <SelectTrigger className="h-9 w-[160px]" aria-label="Outcome"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All outcomes</SelectItem>
              <SelectItem value="ok">Succeeded</SelectItem>
              <SelectItem value="failed">With failures</SelectItem>
            </SelectContent>
          </Select>
          {(u.q || u.agent || u.status) && <Button variant="ghost" onClick={() => setU({ q: null, agent: null, status: null, page: null })}>Clear</Button>}
        </div>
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
          emptyTitle="No runs match"
          emptyDescription="Change the window or clear the filters."
          caption="AI runs"
          className="rounded-none border-0"
        />
      </Panel>
    </div>
  );
}

function Kpi({ icon, label, value, context }: { icon: React.ReactNode; label: string; value: React.ReactNode | null; context?: React.ReactNode }) {
  return (
    <div className="flex min-h-[112px] flex-col justify-between rounded-lg border bg-card px-4 py-3.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-subtle-foreground">{label}</span>
        <span aria-hidden className="grid size-7 place-items-center rounded-md bg-primary-subtle text-primary [&_svg]:size-4">{icon}</span>
      </div>
      {value === null ? <Skeleton className="mt-2 h-7 w-28" /> : <div className="mt-1 text-kpi tabular">{value}</div>}
      <div className="mt-1 min-h-4 text-support text-muted-foreground tabular">{context}</div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
    </div>
  );
}
