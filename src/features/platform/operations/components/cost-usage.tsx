import { MetricCard, metricValue } from "@/components/shared/metric-card";
import { KeyValueList, Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { SimpleTable } from "@/components/shared/simple-table";
import { ErrorState } from "@/components/feedback/states";
import { KpiSkeleton } from "@/components/feedback/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useUsageOperations, useUsageSummary } from "../api/usage-queries";
import { SpendChart } from "./spend-chart";
import { ShareList } from "./share-list";
import { featureLabel, formatCost, formatLatency, formatTokens } from "./labels";

const n = (v: number) => v.toLocaleString("en-IN");

/**
 * LLM usage and cost from GET /usage/summary (SQL aggregates over platform.agent_runs) and the cost basis from
 * GET /usage/operations. Every amount is the backend's INR estimate; the console sums nothing.
 */
export function CostUsage({ days, windowLabel }: { days: number; windowLabel: string }) {
  const summary = useUsageSummary(days);
  const ops = useUsageOperations(days);
  const s = summary.data;
  const c = ops.data?.cost;
  if (summary.error) return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;

  return (
    <div className="grid gap-4">
      {!s ? (
        <KpiSkeleton count={6} />
      ) : (
        <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label={`Estimated cost, ${windowLabel}`} value={formatCost(s.totals.cost)} context={`Today ${formatCost(s.totals.cost_today)}`} />
          <MetricCard label="Month to date" value={formatCost(s.totals.cost_month_to_date)} context="Estimated, IST calendar month" />
          <MetricCard label="Daily budget" value={metricValue(c?.budget.daily_inr ? formatCost(c.budget.daily_inr) : null, c?.budget.reason ?? "Loading")}
            context={c?.budget.used_today_pct != null ? `${c.budget.used_today_pct}% used today` : c?.budget.reason ?? " "} />
          <MetricCard label="Model calls" value={n(s.totals.calls)} emphasis={s.totals.failed ? "warning" : "default"}
            context={<span className={s.totals.failed ? "text-danger" : undefined}>{n(s.totals.failed)} failed ({s.totals.failed_pct}%)</span>} />
          <MetricCard label="Tokens" value={formatTokens(s.totals.tokens)} context={`${n(s.totals.input_tokens)} in · ${n(s.totals.output_tokens)} out`} />
          <MetricCard label="Cost per execution" value={metricValue(s.totals.avg_cost_per_task === null ? null : formatCost(s.totals.avg_cost_per_task), "No executions in the window")}
            context={`${n(s.totals.tasks)} executions · ${formatLatency(s.totals.avg_latency_ms)} per call`} />
        </section>
      )}

      <Panel title="Cost basis" description="What each figure is. Estimates are not provider billing.">
        {c && s ? (
          <KeyValueList
            columns={3}
            items={[
              [<span key="e" className="flex items-center gap-2">Estimated model cost <Pill tone="info">Estimate</Pill></span>, c.estimated.basis],
              [<span key="p" className="flex items-center gap-2">Provider-reported cost <Pill tone="neutral">Not available</Pill></span>, c.provider_reported.reason ?? "—"],
              [<span key="b" className="flex items-center gap-2">Configured budget {c.budget.daily_inr ? <Pill tone="neutral">Setting</Pill> : <Pill tone="neutral">Not set</Pill>}</span>,
                c.budget.daily_inr ? `${formatCost(c.budget.daily_inr)} per day (${c.budget.source}). Per-key gateway budgets are kept in the gateway, not shown here.` : c.budget.reason],
            ]}
          />
        ) : ops.error ? <ErrorState compact error={ops.error} onRetry={() => void ops.refetch()} /> : <Skeleton className="h-16 w-full" />}
      </Panel>

      <Panel title="Daily cost" description={`Estimated cost per day by feature, ${windowLabel}. Top four features; the rest are grouped as Other.`}>
        {s ? <SpendChart series={s.series} /> : <Skeleton className="h-[18.75rem] w-full" />}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="By agent" description={`Estimated cost by agent, ${windowLabel}`}>{s ? <ShareList items={s.by_agent} /> : <ListSkeleton />}</Panel>
        <Panel title="By model" description={`Estimated cost by the model that answered, ${windowLabel}`}>{s ? <ShareList items={s.by_model} label={(x) => <code className="text-[0.8125rem]">{x.key}</code>} /> : <ListSkeleton />}</Panel>
        <Panel title="By skill" description={`Estimated cost by runtime skill, ${windowLabel}. "unknown": calls made without a skill`}>{s ? <ShareList items={s.by_skill} label={(x) => <code className="text-[0.8125rem]">{x.key}</code>} /> : <ListSkeleton />}</Panel>
        <Panel title="By feature" description={`Estimated cost by call purpose, ${windowLabel}`}>{s ? <ShareList items={s.by_feature} label={(x) => featureLabel(x.key)} limit={5} /> : <ListSkeleton />}</Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel flush title="Monthly usage" description={`Calendar months (IST) in the ${windowLabel} window`}>
          {s ? (
            <SimpleTable
              head={["Month", "Calls", "Tokens in", "Tokens out", "Estimated cost"]}
              align={[0, 1, 1, 1, 1]}
              empty="No calls in this period."
              rows={s.by_month.map((m) => [m.month, n(m.calls), n(m.input_tokens), n(m.output_tokens), formatCost(m.cost)])}
            />
          ) : <div className="p-4"><Skeleton className="h-24 w-full" /></div>}
        </Panel>
        <Panel title="By provider" description={`"fixture" is the offline test provider and costs nothing.`}>{s ? <ShareList items={s.by_provider} /> : <ListSkeleton />}</Panel>
      </div>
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
