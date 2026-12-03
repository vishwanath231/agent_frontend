import { api, qs } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { List, MailMessage, Thread } from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const useMailMessages = (p: { mailbox?: string; direction?: string } = {}, enabled = true) =>
  useApiQuery<List<MailMessage>>(queryKeys.platform.mail(p), enabled ? `/api/v1/mail/messages${qs(p)}` : null);
export const useMailMessage = (id: string | null | undefined) =>
  useApiQuery<MailMessage>(queryKeys.platform.message(id ?? ""), id ? `/api/v1/mail/messages/${id}` : null);
export const useThread = (id: string | null | undefined) =>
  useApiQuery<Thread>(queryKeys.platform.thread(id ?? ""), id ? `/api/v1/threads/${id}` : null);

export interface InboundMail {
  mailbox: "sales" | "purchase";
  from_addr: string;
  subject: string;
  body: string;
  in_reply_to: string | null;
  attachments: { filename: string; content_type: string; content_b64: string }[];
}
/** API-03 mail simulator (development/demo only; disabled server-side outside development). */
export const useInjectMail = () =>
  useApiMutation<InboundMail, { message_id: string; thread_id: string; duplicate: boolean }>({
    mutationFn: (body) => api.post("/api/v1/mail/inbound", body),
    invalidate: [queryKeys.platform.all, ["sales"], ["procurement"]],
    success: (r) => (r.duplicate ? "Duplicate message ignored" : `Delivered ${r.message_id} (simulated)`),
  });
