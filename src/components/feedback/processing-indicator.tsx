import { Ban, CheckCircle2, Clock, Hourglass, RotateCw, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAge } from "@/utils/date";
import { useNow } from "@/hooks/use-now";

const ACTIVE = new Set(["created", "queued", "assigned", "in_progress", "running", "processing", "waiting_peer", "retry_wait"]);

const LABEL: Record<string, string> = {
  created: "Queued",
  queued: "Queued",
  assigned: "Assigned",
  in_progress: "Processing",
  running: "Processing",
  processing: "Processing",
  waiting_peer: "Waiting for peer response",
  waiting: "Waiting",
  waiting_approval: "Waiting for approval",
  retry_wait: "Retrying",
  completed: "Completed",
  completed_with_gaps: "Completed with gaps",
  failed: "Failed",
  cancelled: "Cancelled",
  blocked: "Blocked",
};

/**
 * Compact inline status for background agent work. Animates only for active states; shows the current step and
 * elapsed time when the backend provides them. Progress is indeterminate: the API reports no completion percentage,
 * so none is invented.
 */
export function ProcessingIndicator({ status, step, since, attempts, maxAttempts, className }: { status: string; step?: string | null; since?: string | null; attempts?: number; maxAttempts?: number; className?: string }) {
  const now = useNow(5000);
  const active = ACTIVE.has(status);
  const Icon =
    status === "completed" ? CheckCircle2 : status === "failed" ? XCircle : status === "cancelled" ? Ban : status === "retry_wait" ? RotateCw : status === "waiting_approval" ? Clock : Hourglass;
  const tone = status === "completed" ? "text-success" : status === "failed" || status === "blocked" ? "text-danger" : status === "completed_with_gaps" || status === "waiting_approval" || status === "retry_wait" ? "text-warning" : "text-info";
  return (
    <div className={cn("inline-flex min-w-0 flex-col gap-1", className)} aria-live="polite" aria-busy={active}>
      <div className="flex items-center gap-1.5 text-[0.75rem]">
        {active ? (
          <span aria-hidden className="relative flex size-2">
            <span className="absolute inline-flex size-full rounded-full bg-info opacity-60 loader-pulse" />
            <span className="relative inline-flex size-2 rounded-full bg-info" />
          </span>
        ) : (
          <Icon aria-hidden className={cn("size-3.5", tone)} />
        )}
        <span className={cn("font-medium", tone)}>{LABEL[status] ?? status.replace(/_/g, " ")}</span>
        {step && <span className="truncate text-muted-foreground">· {step.replace(/_/g, " ")}</span>}
        {since && <span className="tabular text-muted-foreground">· {formatAge(since, now)}</span>}
        {attempts !== undefined && attempts > 1 && <span className="text-muted-foreground">· attempt {attempts}{maxAttempts ? `/${maxAttempts}` : ""}</span>}
      </div>
      {active && (
        <div className="h-0.5 w-32 overflow-hidden rounded-full bg-info/15" aria-hidden>
          <div className="indeterminate-bar h-full w-1/3 rounded-full bg-info" />
        </div>
      )}
    </div>
  );
}
