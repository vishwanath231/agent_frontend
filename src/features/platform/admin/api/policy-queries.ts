import { api } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { Policies } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const usePolicies = () => useApiQuery<Policies>(queryKeys.platform.policies, "/api/v1/policies");

/** API-72: validated and audited server-side; a change creates a new policy version. */
export const useSavePolicy = () =>
  useApiMutation<{ key: string; value: Record<string, unknown> }, { key: string; value: unknown }>({
    mutationFn: ({ key, value }) => api.put(`/api/v1/policies/${key}`, { value }),
    invalidate: [queryKeys.platform.policies],
    success: (r) => `Policy ${r.key} saved`,
  });
