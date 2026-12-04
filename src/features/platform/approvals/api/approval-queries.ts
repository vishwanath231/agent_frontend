import { api, qs } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { Approval, ApprovalDetail, List } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export type ApprovalTab = "mine" | "pending" | "all";

/** mine = pending and actionable by me (server-side eligibility); pending = all pending I may see; all = incl. decided. */
export const approvalListUrl = (tab: ApprovalTab) =>
  `/api/v1/approvals${tab === "mine" ? qs({ mine: true }) : qs({ status: tab })}`;

export const useApprovals = (tab: ApprovalTab, enabled = true) =>
  useApiQuery<List<Approval>>(queryKeys.approvals.list({ tab }), enabled ? approvalListUrl(tab) : null);

export const useApproval = (id: string | undefined) =>
  useApiQuery<ApprovalDetail>(queryKeys.approvals.detail(id ?? ""), id ? `/api/v1/approvals/${id}` : null, {
    // Re-check the artifact hash while the approver reads the package (stale-version detection).
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 20_000 : false),
    refetchOnWindowFocus: true,
  });

export const useApprovalSnapshot = (id: string | undefined, enabled: boolean) =>
  useApiQuery<{ id: number; artifact_type: string; artifact_id: string; artifact_version: number; content_hash: string; payload: Record<string, unknown>; created_at: string; created_by: string; masked: boolean }>(
    [...queryKeys.approvals.detail(id ?? ""), "snapshot"],
    id && enabled ? `/api/v1/approvals/${id}/snapshot` : null,
    { staleTime: Infinity },
  );

export type Decision = "approve" | "reject" | "request_changes";

/**
 * API-52. The decision is bound to the artifact hash the approver saw; the server rejects it if the artifact changed
 * (stale version) or the approver is not eligible. Nothing is marked approved until the server confirms.
 */
export const useDecideApproval = (id: string) =>
  useApiMutation<{ decision: Decision; reason: string | null; artifact_hash: string }, ApprovalDetail>({
    mutationFn: (body) => api.post(`/api/v1/approvals/${id}/decision`, body),
    invalidate: [queryKeys.approvals.all, ["sales"], ["procurement"], queryKeys.platform.notifications],
    success: (_r, v) => (v.decision === "approve" ? "Approval recorded" : v.decision === "reject" ? "Rejection recorded" : "Changes requested"),
  });

export const useDelegate = () =>
  useApiMutation<{ delegate_to: string | null; until: string | null }, unknown>({
    mutationFn: (body) => api.post("/api/v1/approvals/delegate", body),
    invalidate: [queryKeys.session],
    success: "Delegation updated",
  });

/** P-01 §11 "unless approver overrides": an approver releases a send the window deferred (reason required, audited). */
export const useSendWindowOverride = (id: string) =>
  useApiMutation<{ reason: string }, ApprovalDetail & { released_tasks: string[] }>({
    mutationFn: (body) => api.post(`/api/v1/approvals/${id}/send-window-override`, body),
    invalidate: [queryKeys.approvals.all, ["sales"], ["procurement"], queryKeys.platform.all],
    success: "Send released: it goes out through the execution service now",
  });
