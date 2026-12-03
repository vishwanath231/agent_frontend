import { api, qs } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { AuditEntry, List } from "@/api/types";
import { useApiQuery } from "@/hooks/use-api";
import { useQuery } from "@tanstack/react-query";

export const useAuditLog = (p: { entity_id?: string; actor?: string; limit?: number }) =>
  useApiQuery<List<AuditEntry>>(queryKeys.platform.audit(p), `/api/v1/audit${qs(p)}`);

export const useAuditVerify = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.platform.auditVerify, queryFn: ({ signal }) => api.get<{ intact: boolean; first_bad_id: number | null }>("/api/v1/audit/verify", { signal }), enabled, staleTime: 0 });

/** Entity activity timeline (UI-SA-09) - visible to sales/procurement/audit readers. */
export const useEntityHistory = (entityId: string | null | undefined) =>
  useApiQuery<List<AuditEntry>>(queryKeys.platform.history(entityId ?? ""), entityId ? `/api/v1/audit/${encodeURIComponent(entityId)}/history` : null);
