import { keepPreviousData } from "@tanstack/react-query";
import { qs } from "@/api/client";
import { useApiQuery } from "@/hooks/use-api";

// GET /api/v1/usage/* (agent-backend app/api/usage.py) and /api/v1/llm/* (app/api/llm.py). Every amount is an INR
// estimate computed by the backend as a 4-dp string, and every count and rate is computed there; the console only
// formats them. No key value is ever returned (gateway `identities` are booleans).

export interface UsageShare {
  key: string;
  label: string;
  calls: number;
  cost: string;
  share_pct: string;
}

export interface UsageSummary {
  days: number;
  from: string;
  to: string;
  currency: string;
  as_of: string;
  basis: string;
  totals: {
    cost: string;
    cost_today: string;
    calls: number;
    failed: number;
    failed_pct: string;
    input_tokens: number;
    output_tokens: number;
    tokens: number;
    avg_latency_ms: number | null;
    tasks: number;
    cost_month_to_date: string;
    avg_cost_per_task: string | null;
  };
  cost_kind: "estimated";
  by_month: { month: string; calls: number; input_tokens: number; output_tokens: number; cost: string }[];
  by_skill: UsageShare[];
  series: { features: string[]; points: { date: string; costs: Record<string, string> }[] };
  by_agent: UsageShare[];
  by_feature: UsageShare[];
  by_model: UsageShare[];
  by_provider: UsageShare[];
}

export interface UsageRun {
  key: string;
  task_id: string | null;
  trace_id: string | null;
  agent_id: string | null;
  agent_label: string | null;
  started_at: string;
  features: string[];
  models: string[];
  skills: string[];
  calls: number;
  input_tokens: number;
  output_tokens: number;
  tokens: number;
  cost: string;
  latency_ms: number;
  failed: number;
}

export interface UsageRunsPage {
  items: UsageRun[];
  total: number;
  page: number;
  page_size: number;
  currency: string;
}

export interface UsageRunsParams {
  days: number;
  q?: string;
  agent?: string;
  status?: "ok" | "failed";
  model?: string;
  date_from?: string;
  date_to?: string;
  page_no: number;
  page_size: number;
}

export type HealthStatus = "ok" | "degraded" | "unavailable" | "not_used" | "disabled";
export interface HealthItem {
  key: string;
  label: string;
  status: HealthStatus;
  detail?: string;
  reason?: string | null;
  last_activity_at?: string | null;
  emergency_stop?: boolean;
}

export interface ExecutionFigures {
  executions: number;
  completed: number;
  completed_with_gaps: number;
  failed: number;
  cancelled: number;
  success_rate_pct: string | null;
  avg_duration_ms: number | null;
}

export interface AgentOperations extends ExecutionFigures {
  agent_id: string;
  label: string;
  llm_calls: number;
  llm_failed: number;
  input_tokens: number;
  output_tokens: number;
  tokens: number;
  cost: string;
  avg_cost_per_execution: string | null;
}

export interface Operations {
  days: number;
  from: string;
  to: string;
  as_of: string;
  currency: string;
  overview: ExecutionFigures & { running_now: number; pending_now: number; sla_breaches: { tasks: number; workflows: number; approvals: number } };
  agents: AgentOperations[];
  cost: {
    estimated: { today: string; basis: string };
    provider_reported: { available: boolean; reason?: string };
    budget: { daily_inr: string | null; used_today_pct?: string | null; source?: string; reason?: string };
  };
  health: HealthItem[];
}

export interface GatewayRoute {
  skill_id: string;
  skill_name: string;
  version: string;
  agents: string[];
  purposes: string[];
  preferred: string;
  allowed: string[];
  fallbacks: string[];
  escalation: { to: string; below_confidence: number | null } | null;
  max_output_tokens: number | null;
  max_duration_s: number | null;
}

export interface GatewayInfo {
  mode: string;
  health: { mode: string; base_url?: string; status: string; http_status?: number; db?: string; error?: string };
  aliases: string[];
  routing: GatewayRoute[];
  identities: Record<string, boolean>;
  limits: Record<string, number | boolean | string | null>;
  in_flight: Record<string, number>;
  agents: Record<string, { paused: boolean }>;
}

export interface GatewayGroup {
  key: string;
  calls: number;
  ok: number;
  input_tokens: number;
  output_tokens: number;
  cost_inr: string;
  avg_latency_ms: number;
}

export interface GatewayStats {
  window_minutes: number;
  since: string;
  totals: { calls: number; failed: number };
  by_alias: GatewayGroup[];
  by_model: GatewayGroup[];
  by_agent: GatewayGroup[];
  errors_by_category: Record<string, number>;
  rate_limit_events: number;
  backpressure_events: number;
  fallbacks: number;
  escalations: number;
  retries: number;
  latency_ms: { p50: number; p95: number };
}

export const usageKeys = {
  operations: (days: number) => ["usage", "operations", days] as const,
  gateway: ["llm", "gateway"] as const,
  stats: (minutes: number) => ["llm", "stats", minutes] as const,
  summary: (days: number) => ["usage", "summary", days] as const,
  runs: (p: UsageRunsParams) => ["usage", "runs", p] as const,
};

export const useUsageSummary = (days: number) =>
  useApiQuery<UsageSummary>(usageKeys.summary(days), `/api/v1/usage/summary${qs({ days })}`, { staleTime: 60_000 });

export const useUsageRuns = (p: UsageRunsParams) =>
  useApiQuery<UsageRunsPage>(usageKeys.runs(p), `/api/v1/usage/runs${qs({ ...p })}`, { staleTime: 30_000, placeholderData: keepPreviousData });

export const useUsageOperations = (days: number, enabled = true) =>
  useApiQuery<Operations>(usageKeys.operations(days), `/api/v1/usage/operations${qs({ days })}`, { staleTime: 30_000, refetchInterval: 60_000, enabled });

export const useLlmGateway = (enabled = true) =>
  useApiQuery<GatewayInfo>(usageKeys.gateway, "/api/v1/llm/gateway", { staleTime: 30_000, enabled });

export const useLlmStats = (minutes: number, enabled = true) =>
  useApiQuery<GatewayStats>(usageKeys.stats(minutes), `/api/v1/llm/stats${qs({ minutes })}`, { staleTime: 60_000, enabled });
