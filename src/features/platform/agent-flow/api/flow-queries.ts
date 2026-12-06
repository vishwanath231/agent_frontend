import { qs } from "@/api/client";
import type { List, Workflow } from "@/api/types";
import { useApiQuery } from "@/hooks/use-api";
import type { FlowCatalog, FlowExecution } from "./flow-types";

/** Query keys. The execution key sits under ["platform", "agents"], so the existing SSE bridge refreshes it when a
 * task, agent or workflow notification arrives (no polling of finished runs). */
export const flowKeys = {
  catalog: ["platform", "flow", "catalog"] as const,
  execution: (p: { task_id?: string; workflow_id?: string }) => ["platform", "agents", "flow-execution", p] as const,
};

/** The relationships only change with a release: fetched once per view, kept fresh for 10 minutes, never polled. */
export const useFlowCatalog = (enabled = true) =>
  useApiQuery<FlowCatalog>(flowKeys.catalog, enabled ? "/api/v1/flow/catalog" : null, {
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

/** One run's record. Refreshed every few seconds only while the workflow (or task) is actually executing; a run that
 * waits for a person, or has finished, is not polled. SSE notifications still invalidate it. */
const EXECUTING = new Set(["running", "created", "assigned", "in_progress", "waiting_peer", "retry_wait"]);
export const useFlowExecution = (p: { task_id?: string; workflow_id?: string }) => {
  const enabled = !!(p.task_id || p.workflow_id);
  return useApiQuery<FlowExecution>(flowKeys.execution(p), enabled ? `/api/v1/flow/execution${qs(p)}` : null, {
    refetchOnWindowFocus: false,
    refetchInterval: (q) => {
      const d = q.state.data;
      if (!d) return false;
      const live = d.workflow ? d.workflow.status === "running" || d.tasks.some((t) => EXECUTING.has(t.status)) : EXECUTING.has(d.focus.task?.status ?? "");
      return live ? 5000 : false;
    },
  });
};

/** Recent workflow runs for the execution picker: fetched when the view opens, not polled (historical runs do not
 * change; the SSE bridge refreshes the platform domain on agent notifications). */
export const useFlowRuns = (enabled = true) =>
  useApiQuery<List<Workflow>>(["platform", "flow", "runs"], enabled ? "/api/v1/workflows" : null, { staleTime: 60_000, refetchOnWindowFocus: false });
