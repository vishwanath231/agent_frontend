import { MetricCard } from "@/components/shared/metric-card";
import { KeyValueList, Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { SimpleTable } from "@/components/shared/simple-table";
import { ErrorState } from "@/components/feedback/states";
import { KpiSkeleton } from "@/components/feedback/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useLlmGateway, useLlmStats, type GatewayGroup } from "../api/usage-queries";
import { formatCost, formatLatency } from "./labels";
import { healthLabel } from "./health-list";

const n = (v: number) => v.toLocaleString("en-IN");
const LIMITS: [string, string][] = [
  ["request_timeout_s", "Request timeout (s)"],
  ["max_retries", "Retries per call"],
  ["retry_max_wait_s", "Longest retry wait (s)"],
  ["max_concurrency_per_agent", "Concurrent calls per agent"],
  ["admission_wait_s", "Admission wait (s)"],
  ["worker_count", "Workers"],
  ["max_inflight_tasks_per_agent", "Tasks in progress per agent"],
  ["daily_budget_inr", "Daily budget (INR, application)"],
  ["fallback_enabled", "Fallback to a stronger alias"],
  ["escalation_enabled", "Escalation on low confidence"],
];

/**
 * LiteLLM gateway monitoring from GET /llm/gateway (mode, readiness without a model call, aliases, routing, limits,
 * which agent keys are configured: yes/no only) and GET /llm/stats (calls by alias / model, errors, latency).
 * Key values are never sent to the console.
 */
export function GatewayPanel({ days, windowLabel }: { days: number; windowLabel: string }) {
  const g = useLlmGateway();
  const st = useLlmStats(days * 1440);
  if (g.error) return <ErrorState error={g.error} onRetry={() => void g.refetch()} />;
  const info = g.data;
  const s = st.data;
  const calls = s?.totals.calls ?? 0;
  const failed = s?.totals.failed ?? 0;
  const [statusLabel, tone] = healthLabel(info?.health.status === "unreachable" ? "unavailable" : info?.health.status ?? "unavailable");

  return (
    <div className="grid gap-4">
      {!info || !s ? (
        st.error ? <ErrorState error={st.error} onRetry={() => void st.refetch()} /> : <KpiSkeleton count={6} />
      ) : (
        <section aria-label="Gateway figures" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="Gateway" value={statusLabel} emphasis={tone === "danger" ? "danger" : tone === "warning" ? "warning" : "default"}
            context={info.mode === "gateway" ? `Readiness, no model call${info.health.error ? ` · ${info.health.error}` : ""}` : `LLM mode: ${info.mode}`} />
          <MetricCard label={`Requests, ${windowLabel}`} value={n(calls)} context={`${n(failed)} failed`} emphasis={failed ? "warning" : "default"} />
          <MetricCard label="Response time" value={formatLatency(s.latency_ms.p50)} context={`Median · p95 ${formatLatency(s.latency_ms.p95)}`} />
          <MetricCard label="Rate-limit events" value={n(s.rate_limit_events)} context={`${n(s.backpressure_events)} back-pressure waits`} emphasis={s.rate_limit_events ? "warning" : "default"} />
          <MetricCard label="Retries" value={n(s.retries)} context="Transient errors retried by the app" />
          <MetricCard label="Fallbacks" value={n(s.fallbacks)} context={`${n(s.escalations)} escalations to a stronger alias`} />
        </section>
      )}

      <div className="grid gap-4 2xl:grid-cols-2">
        <Panel flush title="Requests by alias" description={`What the routing policy asked for, ${windowLabel}`}>
          {s ? <GroupTable rows={s.by_alias} first="Alias" /> : <div className="p-4"><Skeleton className="h-24 w-full" /></div>}
        </Panel>
        <Panel flush title="Models that answered" description={`Actual models reported by the gateway, ${windowLabel}`}>
          {s ? <GroupTable rows={s.by_model} first="Model" /> : <div className="p-4"><Skeleton className="h-24 w-full" /></div>}
        </Panel>
      </div>

      <div className="grid gap-4">
        <Panel flush title="Routing policy" description="Configured per skill (skill front matter). Aliases, not model ids.">
          {info ? (
            <SimpleTable
              head={["Skill", "Agents", "Preferred", "Allowed", "Fallback", "Escalation"]}
              empty="No instruction skills are registered."
              rows={info.routing.map((r) => [
                <span key="s" className="flex flex-col"><code className="whitespace-nowrap text-[0.75rem]">{r.skill_id}</code> <span className="text-support text-muted-foreground">{r.skill_name}</span></span>,
                r.agents.join(", "),
                <code key="p" className="text-[0.75rem]">{r.preferred}</code>,
                <code key="a" className="text-[0.75rem]">{r.allowed.join(", ")}</code>,
                r.fallbacks.length ? <code key="f" className="text-[0.75rem]">{r.fallbacks.join(", ")}</code> : "—",
                r.escalation ? `${r.escalation.to}${r.escalation.below_confidence != null ? ` below ${r.escalation.below_confidence}` : ""}` : "—",
              ])}
            />
          ) : <div className="p-4"><Skeleton className="h-40 w-full" /></div>}
        </Panel>
        <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          <Panel title="Configured limits" description={info ? String(info.limits.note ?? "") : undefined}>
            {info ? (
              <KeyValueList items={LIMITS.filter(([k]) => k in info.limits).map(([k, label]) => [label, fmtLimit(info.limits[k])])} />
            ) : <Skeleton className="h-40 w-full" />}
          </Panel>
          <Panel title="Agent keys" description="Whether each gateway key is configured. Key values never leave the server.">
            {info ? (
              <ul className="grid gap-2 text-[0.8125rem]">
                {Object.entries(info.identities).map(([k, on]) => (
                  <li key={k} className="flex items-center justify-between gap-3">
                    <span>{k}{info.agents[k] && info.agents[k].paused && <Pill tone="warning" className="ml-2">Paused</Pill>}</span>
                    <Pill tone={on ? "success" : "neutral"}>{on ? "Configured" : "Not configured"}</Pill>
                  </li>
                ))}
              </ul>
            ) : <Skeleton className="h-20 w-full" />}
          </Panel>
          {s && Object.keys(s.errors_by_category).length > 0 && (
            <Panel title="Failed requests by cause">
              <KeyValueList items={Object.entries(s.errors_by_category).map(([k, v]) => [k.replace(/_/g, " "), n(v)])} />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function fmtLimit(v: number | boolean | string | null | undefined) {
  if (v === null || v === undefined) return "Not set";
  if (typeof v === "boolean") return v ? "On" : "Off";
  return typeof v === "number" ? v.toLocaleString("en-IN") : v;
}

function GroupTable({ rows, first }: { rows: GatewayGroup[]; first: string }) {
  return (
    <SimpleTable
      head={[first, "Requests", "Failed", "Tokens in", "Tokens out", "Avg time", "Estimated cost"]}
      align={[0, 1, 1, 1, 1, 1, 1]}
      empty="No requests in this period."
      rows={rows.map((r) => [
        <code key="k" className="text-[0.75rem]">{r.key}</code>,
        n(r.calls),
        <span key="f" className={r.calls - r.ok ? "text-danger" : undefined}>{n(r.calls - r.ok)}</span>,
        n(r.input_tokens),
        n(r.output_tokens),
        formatLatency(r.avg_latency_ms),
        formatCost(r.cost_inr),
      ])}
    />
  );
}
