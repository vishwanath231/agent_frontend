import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { domainsForNotification, sseClient } from "@/api/sse-client";
import { consoleLink } from "@/lib/links";

/**
 * One SSE connection per signed-in session (API-67). Each notification invalidates the query domains it can affect so
 * screens refetch server truth; nothing is patched client-side. Stopped on sign-out / 401 by the auth provider.
 */
export function SseBridge({ onNavigate }: { onNavigate: (to: string) => void }) {
  const qc = useQueryClient();
  useEffect(() => {
    sseClient.start();
    const off = sseClient.onNotification((n) => {
      for (const key of domainsForNotification(n)) void qc.invalidateQueries({ queryKey: key });
      const to = consoleLink(n.link);
      toast(n.title, {
        description: n.body ?? undefined,
        action: to ? { label: "Open", onClick: () => onNavigate(to) } : undefined,
      });
    });
    return () => {
      off();
      sseClient.stop();
    };
  }, [qc, onNavigate]);
  return null;
}
