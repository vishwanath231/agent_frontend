import { api, qs } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { AgentsResponse, DailySummary, DailySummaryListItem, EventRecord, List, Metrics, SkillDetail, SkillExecution, SkillSummary, Task, TaskDetail, Trace, Workflow } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const useAgents = () => useApiQuery<AgentsResponse>(queryKeys.platform.agents, "/api/v1/agents", { refetchInterval: 15_000 });
export const useMetrics = (enabled = true) => useApiQuery<Metrics>(queryKeys.platform.metrics, enabled ? "/api/v1/metrics" : null, { refetchInterval: 15_000 });

export const useTasks = (p: { agent_id?: string; status?: string; capability?: string; limit?: number } = {}, enabled = true) =>
  useApiQuery<List<Task>>(queryKeys.platform.tasks(p), enabled ? `/api/v1/tasks${qs(p)}` : null, { refetchInterval: 10_000 });

const ACTIVE = new Set(["created", "assigned", "in_progress", "waiting_peer", "retry_wait"]);
export const useTask = (id: string | null | undefined) =>
  useApiQuery<TaskDetail>(queryKeys.platform.task(id ?? ""), id ? `/api/v1/tasks/${id}` : null, {
    // Background refresh only while the task is still running.
    refetchInterval: (q) => (q.state.data && ACTIVE.has(q.state.data.status) ? 3000 : false),
  });

export const useWorkflows = (status?: string) =>
  useApiQuery<List<Workflow>>(queryKeys.platform.workflows({ status }), `/api/v1/workflows${qs({ status })}`, { refetchInterval: 15_000 });

export const useWorkflow = (id: string | null | undefined) =>
  useApiQuery<Workflow>(queryKeys.platform.workflow(id ?? ""), id ? `/api/v1/workflows/${id}` : null, {
    refetchInterval: (q) => (q.state.data && ["running", "waiting"].includes(q.state.data.status) ? 5000 : false),
  });

export const useTrace = (id: string | undefined) => useApiQuery<Trace>(queryKeys.platform.trace(id ?? ""), id ? `/api/v1/traces/${id}` : null);
export const useEvents = (event_type?: string) => useApiQuery<List<EventRecord>>(queryKeys.platform.events({ event_type }), `/api/v1/events${qs({ event_type })}`);

export const usePauseAgent = () =>
  useApiMutation<{ agentId: string; capability?: string | null; reason: string; resume: boolean }, unknown>({
    mutationFn: ({ agentId, capability, reason, resume }) => api.post(`/api/v1/agents/${agentId}/${resume ? "resume" : "pause"}`, { capability: capability ?? null, reason }),
    invalidate: [queryKeys.platform.agents],
    success: (_r, v) => `${v.capability ?? v.agentId} ${v.resume ? "resumed" : "paused"}`,
  });

export const useEmergencyStop = () =>
  useApiMutation<{ active: boolean; reason: string }, { emergency_stop: boolean }>({
    mutationFn: (body) => api.post("/api/v1/emergency-stop", body),
    invalidate: [queryKeys.platform.agents, queryKeys.systemInfo],
    success: (r) => (r.emergency_stop ? "Emergency stop is active" : "Emergency stop released"),
  });

export const useRunJob = () =>
  useApiMutation<string, { job_id: string; detail: unknown }>({
    mutationFn: (job) => api.post(`/api/v1/dev/run-job/${job}`),
    invalidate: [queryKeys.platform.all, ["sales"], ["procurement"]],
    success: (r) => `${r.job_id} ran`,
  });

export const useSkills = () => useApiQuery<{ runtime_version: string; discovery_errors: string[]; skills: SkillSummary[] }>(queryKeys.platform.skills, "/api/v1/skills");
export const useSkill = (id: string | undefined) => useApiQuery<SkillDetail>(queryKeys.platform.skill(id ?? ""), id ? `/api/v1/skills/${id}` : null);
export const useSkillExecutions = (p: { skill_id?: string; agent_id?: string; limit?: number } = {}) =>
  useApiQuery<List<SkillExecution>>(queryKeys.platform.skillExecutions(p), `/api/v1/skills/executions${qs(p)}`);
export const useToggleSkill = () =>
  useApiMutation<{ id: string; enable: boolean; reason: string | null }, unknown>({
    mutationFn: ({ id, enable, reason }) => api.post(`/api/v1/skills/${id}/${enable ? "enable" : "disable"}`, { reason }),
    invalidate: [queryKeys.platform.skills],
    success: (_r, v) => `${v.id} ${v.enable ? "enabled" : "disabled"}`,
  });

export const useDailySummaries = (agent_id?: string, enabled = true) =>
  useApiQuery<List<DailySummaryListItem>>(queryKeys.platform.dailySummaries({ agent_id }), enabled ? `/api/v1/daily-summaries${qs({ agent_id })}` : null);
export const useDailySummary = (id: string | null | undefined) =>
  useApiQuery<DailySummary>(queryKeys.platform.dailySummary(id ?? ""), id ? `/api/v1/daily-summaries/${id}` : null);
