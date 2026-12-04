import { api } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { List, Policies, PolicyEntry, PolicyVersionEntry } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const usePolicies = () => useApiQuery<Policies>(queryKeys.platform.policies, "/api/v1/policies");

export const usePolicyVersions = (key: string | null) =>
  useApiQuery<List<PolicyVersionEntry> & { key: string }>(queryKeys.platform.policyVersions(key ?? ""), key ? `/api/v1/policies/${key}/versions` : null);

export interface SavePolicyVars {
  key: string;
  value: Record<string, unknown>;
  rowVersion: number;
  reason: string;
  signOffRef?: string | null;
  /** ISO time with offset; omitted = effective now. */
  effectiveFrom?: string | null;
}

/**
 * API-72 (S-5): the server validates the value, stores an append-only version with the reason and sign-off reference,
 * audits old and new value and, for approval policies, re-derives pending approvals. If-Match guards concurrent edits.
 */
export const useSavePolicy = () =>
  useApiMutation<SavePolicyVars, PolicyEntry & { written_version?: number; applied?: boolean }>({
    mutationFn: ({ key, value, rowVersion, reason, signOffRef, effectiveFrom }) =>
      api.put(`/api/v1/policies/${key}`, { value, reason, sign_off_ref: signOffRef || null, effective_from: effectiveFrom || null }, { ifMatch: rowVersion }),
    invalidate: [queryKeys.platform.policies, queryKeys.approvals.all],
    success: (r) => (r.applied === false ? `Version ${r.written_version} of ${r.key} scheduled` : `${r.key} is now version ${r.version}`),
  });
