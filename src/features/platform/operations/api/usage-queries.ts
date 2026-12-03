import { keepPreviousData } from "@tanstack/react-query";
import { qs } from "@/api/client";
import { useApiQuery } from "@/hooks/use-api";

// GET /api/v1/usage/* (agent-backend app/api/usage.py). Every amount is an INR estimate computed by the backend
// as a 4-dp string; the console only formats it.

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
  };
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
  calls: number;
  input_tokens: number;
  output_tokens: number;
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
  page_no: number;
  page_size: number;
}

export const usageKeys = {
  summary: (days: number) => ["usage", "summary", days] as const,
  runs: (p: UsageRunsParams) => ["usage", "runs", p] as const,
};

export const useUsageSummary = (days: number) =>
  useApiQuery<UsageSummary>(usageKeys.summary(days), `/api/v1/usage/summary${qs({ days })}`, { staleTime: 60_000 });

export const useUsageRuns = (p: UsageRunsParams) =>
  useApiQuery<UsageRunsPage>(usageKeys.runs(p), `/api/v1/usage/runs${qs({ ...p })}`, { staleTime: 30_000, placeholderData: keepPreviousData });
