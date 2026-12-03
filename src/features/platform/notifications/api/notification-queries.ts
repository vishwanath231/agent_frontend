import { api } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { NotificationsResponse } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const useNotifications = (enabled = true) =>
  useApiQuery<NotificationsResponse>(queryKeys.platform.notifications, enabled ? "/api/v1/notifications" : null, {
    // SSE pushes new notifications; this is a safety net if the stream is down.
    refetchInterval: 60_000,
  });

export const useMarkNotificationRead = () =>
  useApiMutation<number, { ok: boolean }>({
    mutationFn: (id) => api.post(`/api/v1/notifications/${id}/read`),
    invalidate: [queryKeys.platform.notifications],
  });
