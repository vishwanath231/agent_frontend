import type { ReactNode } from "react";
import { AlertOctagon, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/api/error-mapper";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/utils/date";

export function EmptyState({ title, description, action, icon, className }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3 grid size-10 place-items-center rounded-full bg-surface-secondary text-muted-foreground">{icon ?? <Inbox aria-hidden className="size-5" />}</div>
      <div className="text-[14px] font-semibold">{title}</div>
      {description && <div className="mt-1 max-w-md text-[13px] text-subtle-foreground">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * Inline error banner with the error code and Retry; partial data stays visible below it with its as-of time
 * (Ch 7 error-state rule).
 */
export function ErrorState({ error, onRetry, staleAt, className, compact }: { error: unknown; onRetry?: () => void; staleAt?: number | null; className?: string; compact?: boolean }) {
  const d = describeError(error);
  return (
    <div role="alert" className={cn("flex items-start gap-3 rounded-md border border-danger/20 bg-danger-subtle px-3.5 py-3 text-[13px]", compact && "py-2", className)}>
      <AlertOctagon aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
      <div className="min-w-0 flex-1">
        <div className="font-medium text-danger">{d.title}</div>
        <div className="mt-0.5 text-foreground">{d.message}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-support text-subtle-foreground">
          {d.code && <span className="font-mono">{d.code}</span>}
          {d.traceId && <span className="font-mono">trace {d.traceId.slice(0, 12)}</span>}
          {staleAt ? <span>Showing data as of {formatDateTime(new Date(staleAt).toISOString())}</span> : null}
        </div>
      </div>
      {onRetry && d.retryable !== false && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
          <RefreshCw aria-hidden />
          Retry
        </Button>
      )}
      {onRetry && d.retryable === false && (
        <Button variant="ghost" size="sm" onClick={onRetry} className="shrink-0">
          Reload
        </Button>
      )}
    </div>
  );
}
