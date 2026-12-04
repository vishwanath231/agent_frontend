// SLA clock chip (P-05 §6 "SLA clock visible"). State, deadline and breach come from the API (agent-backend
// app/platform/sla.py); the browser only counts down to the server's due time for display.
import { AlertTriangle, Ban, CheckCircle2, Clock, PauseCircle, XCircle, type LucideIcon } from "lucide-react";
import type { SlaClock } from "@/api/types";
import { formatDateTime, formatTimeLeft } from "@/utils/date";
import { Pill, type Tone } from "./status-badge";

export const SLA_SEGMENT_LABEL: Record<string, string> = {
  enquiry_structured: "Enquiry structured",
  quote_pack: "Quotation pack",
  approval: "Approval",
  send_after_approval: "Send after approval",
};

const LOOK: Record<SlaClock["state"], [Tone, LucideIcon]> = {
  open: ["neutral", Clock],
  overdue: ["danger", AlertTriangle],
  paused: ["warning", PauseCircle],
  met: ["success", CheckCircle2],
  missed: ["danger", XCircle],
  stopped: ["neutral", Ban],
};

export function slaText(sla: SlaClock, now: Date = new Date()): string {
  switch (sla.state) {
    case "open":
      return sla.due_at ? `Due in ${formatTimeLeft(new Date(sla.due_at).getTime() - now.getTime())}` : "Open";
    case "overdue":
      return sla.due_at ? `Overdue ${formatTimeLeft(now.getTime() - new Date(sla.due_at).getTime())}` : "Overdue";
    case "paused":
      return `Paused · ${formatTimeLeft((sla.remaining_s ?? 0) * 1000)} left`;
    case "met":
      return "Met";
    case "missed":
      return "Missed";
    default:
      return "Stopped";
  }
}

function slaTitle(sla: SlaClock): string {
  const seg = SLA_SEGMENT_LABEL[sla.segment] ?? sla.segment;
  const due = sla.due_at ? ` · due ${formatDateTime(sla.due_at)}` : "";
  const basis = sla.basis === "elapsed" ? " · counted in elapsed time (no working-hours calendar configured)" : " · counted in working hours";
  const pause = sla.state === "paused" && sla.pause_reason ? ` · ${sla.pause_reason}` : "";
  return `${seg} SLA${due}${basis}${pause}`;
}

/** SLA chip with icon + text (never colour alone). `null` means no SLA applies to the record. */
export function SlaBadge({ sla, now, showSegment = false }: { sla: SlaClock | null | undefined; now?: Date; showSegment?: boolean }) {
  if (!sla) return <span className="text-muted-foreground">—</span>;
  const [tone, Icon] = LOOK[sla.state] ?? LOOK.stopped;
  const title = slaTitle(sla);
  return (
    <Pill tone={tone} title={title}>
      <Icon aria-hidden className="size-3.5" />
      <span className="tabular">{showSegment ? `${SLA_SEGMENT_LABEL[sla.segment] ?? sla.segment}: ` : ""}{slaText(sla, now)}</span>
      <span className="sr-only">. {title}</span>
    </Pill>
  );
}
