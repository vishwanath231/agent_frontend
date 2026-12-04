import { Link } from "react-router-dom";
import { MetricCard, metricValue } from "@/components/shared/metric-card";
import { Panel } from "@/components/shared/section";
import { ErrorState } from "@/components/feedback/states";
import { KpiSkeleton } from "@/components/feedback/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUsageOperations, type AgentOperations } from "../api/usage-queries";
import { formatCost, formatLatency } from "./labels";
import { HealthList } from "./health-list";

const n = (v: number) => v.toLocaleString("en-IN");
const rate = (v: string | null) => (v === null ? null : `${v}%`);

/** Aggregate execution outcomes, the AG-02 / AG-04 comparison and component health. Individual runs: Agent monitor. */
export function OperationsOverview({ days, windowLabel }: { days: number; windowLabel: string }) {
  const q = useUsageOperations(days);
  const o = q.data;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const ov = o?.overview;
  const breaches = ov ? ov.sla_breaches.tasks + ov.sla_breaches.workflows + ov.sla_breaches.approvals : 0;

  return (
    <div className="grid gap-4">
      {!ov ? (
        <KpiSkeleton count={6} />
      ) : (
        <section aria-label="Operations overview" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label={`Agent executions, ${windowLabel}`} value={n(ov.executions)} context={`${n(ov.completed)} completed (${n(ov.completed_with_gaps)} with gaps)`} />
          <MetricCard label="Success rate" value={metricValue(rate(ov.success_rate_pct), "No finished executions in the window")} context={`${n(ov.failed)} failed · ${n(ov.cancelled)} cancelled`} emphasis={ov.failed ? "warning" : "default"} />
          <MetricCard label="Running now" value={n(ov.running_now)} context="Assigned, in progress or waiting for a peer" to="/platform/agents" />
          <MetricCard label="Pending now" value={n(ov.pending_now)} context="Queued or waiting to retry" to="/platform/agents" />
          <MetricCard label="Average run time" value={metricValue(ov.avg_duration_ms === null ? null : formatLatency(ov.avg_duration_ms), "No finished executions in the window")} context="Started to finished, per execution" />
          <MetricCard label="SLA breaches" value={n(breaches)} emphasis={breaches ? "danger" : "default"}
            context={`${n(ov.sla_breaches.tasks)} tasks · ${n(ov.sla_breaches.workflows)} workflows · ${n(ov.sla_breaches.approvals)} approvals`} />
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel flush title="Agents compared" description={`Sales & CRM (AG-02) and Procurement & Supplier (AG-04), ${windowLabel}. Costs are estimates.`}>
          {o ? <AgentComparison agents={o.agents} /> : <div className="p-4"><Skeleton className="h-[17.5rem] w-full" /></div>}
        </Panel>
        <Panel title="System and integration health" description="What the API can observe now. No metric is invented when a component cannot be checked.">
          {o ? <HealthList items={o.health} /> : <Skeleton className="h-[17.5rem] w-full" />}
        </Panel>
      </div>
      <p className="text-support text-muted-foreground">
        Individual tasks, workflow traces, retries and cancellations are on the <Link className="text-primary underline underline-offset-2" to="/platform/agents">Agent monitor</Link>.
      </p>
    </div>
  );
}

function AgentComparison({ agents }: { agents: AgentOperations[] }) {
  const rows: [string, (a: AgentOperations) => React.ReactNode][] = [
    ["Executions", (a) => n(a.executions)],
    ["Succeeded", (a) => n(a.completed)],
    ["Failed", (a) => <span className={a.failed ? "text-danger" : undefined}>{n(a.failed)}</span>],
    ["Success rate", (a) => metricValue(rate(a.success_rate_pct), "No finished executions")],
    ["Average run time", (a) => metricValue(a.avg_duration_ms === null ? null : formatLatency(a.avg_duration_ms), "No finished executions")],
    ["Model calls", (a) => <>{n(a.llm_calls)}{a.llm_failed > 0 && <span className="ml-1.5 text-danger">({n(a.llm_failed)} failed)</span>}</>],
    ["Tokens in / out", (a) => `${n(a.input_tokens)} / ${n(a.output_tokens)}`],
    ["Total tokens", (a) => n(a.tokens)],
    ["Estimated model cost", (a) => <span className="font-medium">{formatCost(a.cost)}</span>],
    ["Cost per execution", (a) => metricValue(a.avg_cost_per_execution === null ? null : formatCost(a.avg_cost_per_execution), "No executions")],
  ];
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Measure</TableHead>
            {agents.map((a) => (
              <TableHead key={a.agent_id} className="text-right">
                <Link className="text-primary hover:underline" to={`/platform/agents?agent=${a.agent_id}`}>{a.label}</Link>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([label, cell]) => (
            <TableRow key={label}>
              <TableCell className="text-subtle-foreground">{label}</TableCell>
              {agents.map((a) => <TableCell key={a.agent_id} className="text-right whitespace-nowrap tabular">{cell(a)}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
