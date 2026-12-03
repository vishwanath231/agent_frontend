import { api } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

/** PROPOSED (agent-backend B-04): one Outlook mailbox connected through Microsoft Graph. Tokens never reach the browser. */
export interface OutlookStatus {
  provider: "outlook";
  enabled: boolean;
  configured: boolean;
  status: "pending" | "connected" | "error" | "disconnected";
  account_email: string | null;
  expected_email: string | null;
  folder: string;
  inbound_mailbox: "sales" | "purchase";
  connected_at: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  send_enabled: boolean;
  allowed_recipients: string[];
}

export const useOutlookStatus = (enabled = true) =>
  useApiQuery<OutlookStatus>(queryKeys.platform.outlook, "/api/v1/mail/connections/outlook", { enabled, refetchInterval: 60_000 });

/** Only a same-site path or an https URL is followed (the server builds it; this is a second guard, not the control). */
export function safeAuthorizeUrl(raw: string): string | null {
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    return new URL(raw).protocol === "https:" ? raw : null;
  } catch {
    return null;
  }
}

/** Starts Microsoft sign-in: the server returns the authorize URL and the browser goes there. */
export const useOutlookConnect = () =>
  useApiMutation<void, { authorize_url: string }>({
    mutationFn: () => api.post("/api/v1/mail/connections/outlook/connect"),
    onSuccess: (r) => {
      const url = safeAuthorizeUrl(r.authorize_url);
      if (url) window.location.assign(url);
    },
  });

export const useOutlookSync = () =>
  useApiMutation<void, OutlookStatus & { detail: string }>({
    mutationFn: () => api.post("/api/v1/mail/connections/outlook/sync"),
    invalidate: [queryKeys.platform.outlook],
    success: (r) => r.detail,
  });

export const useOutlookDisconnect = () =>
  useApiMutation<void, OutlookStatus>({
    mutationFn: () => api.post("/api/v1/mail/connections/outlook/disconnect"),
    invalidate: [queryKeys.platform.outlook],
    success: "Outlook disconnected",
  });
