import { useSyncExternalStore } from "react";
import { FlaskConical, OctagonX, Radio } from "lucide-react";
import { sseClient, type SseState } from "@/api/sse-client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSystemInfo } from "@/hooks/use-system-info";
import { MOCK_MODE } from "@/app/config/env";
import { cn } from "@/lib/utils";

const SSE_LABEL: Record<SseState, string> = {
  idle: "Live updates off",
  connecting: "Connecting to live updates",
  open: "Live updates connected",
  reconnecting: "Live updates reconnecting",
  failed: "Live updates unavailable, data refreshes periodically",
};

export function useSseState() {
  return useSyncExternalStore(sseClient.subscribe, sseClient.getState, sseClient.getState);
}

export function LiveIndicator() {
  const s = useSseState();
  const tone = s === "open" ? "bg-success" : s === "failed" ? "bg-danger" : s === "idle" ? "bg-neutral" : "bg-warning";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="status" aria-label={SSE_LABEL[s]} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-support text-muted-foreground">
          <Radio aria-hidden className="size-4" />
          <span aria-hidden className={cn("size-1.5 rounded-full", tone, (s === "connecting" || s === "reconnecting") && "loader-pulse")} />
          <span className="hidden 2xl:inline">{s === "open" ? "Live" : s === "failed" ? "Offline" : "Live"}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{SSE_LABEL[s]}</TooltipContent>
    </Tooltip>
  );
}

/** Demo / simulated mode indicator. Mock mode is explicit (VITE_ENABLE_MOCKS); fixture integrations come from the API. */
export function ModeIndicator() {
  const info = useSystemInfo();
  const d = info.data;
  const simulated = MOCK_MODE || (d && (d.mail_mode === "simulator" || d.erp_mode === "fixture" || d.llm_provider === "fixture"));
  if (!simulated) return null;
  const detail = MOCK_MODE
    ? "Mock mode: all API responses come from local deterministic fixtures. Nothing reaches the backend."
    : `Environment ${d?.env}. Mail: ${d?.mail_mode}, ERP: ${d?.erp_mode}, LLM: ${d?.llm_provider}. No real external sends.`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-simulated/25 bg-simulated-subtle px-2 text-[12px] font-medium text-simulated">
          <FlaskConical aria-hidden className="size-3.5" />
          {MOCK_MODE ? "Demo mode · mocks" : "Demo mode"}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{detail}</TooltipContent>
    </Tooltip>
  );
}

export function EmergencyStopBanner() {
  const info = useSystemInfo();
  if (!info.data?.emergency_stop && !info.data?.data_notice) return null;
  return (
    <>
      {info.data?.emergency_stop && (
        <div role="alert" className="flex items-center gap-2 border-b border-danger/30 bg-danger-subtle px-6 py-2 text-[13px] font-medium text-danger">
          <OctagonX aria-hidden className="size-4" />
          Emergency stop is active. Agents do no new work and no external messages are sent until it is released in Admin &amp; policies.
        </div>
      )}
      {info.data?.data_notice && (
        <div className="border-b border-simulated/20 bg-simulated-subtle px-6 py-1.5 text-support text-simulated">{info.data.data_notice}</div>
      )}
    </>
  );
}
