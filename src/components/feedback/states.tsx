import type { ReactNode } from "react";
import { AlertOctagon, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/api/error-mapper";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/utils/date";

/** Centred icon tile (sunken), title, helpful sentence and an optional action. */
export function EmptyState({ title, description, action, icon, className }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-12 text-center", className)}>
      <div className="grid size-10 place-items-center rounded-lg border bg-surface-sunken text-subtle-foreground [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.75]">
        {icon ?? <Inbox aria-hidden />}
      </div>
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && <div className="text-sm text-muted-foreground">{description}</div>}
      </div>
      {action}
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
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-md border border-tone-negative-solid/25 bg-tone-negative px-3 py-2.5 text-[0.8125rem] text-tone-negative-foreground",
        compact && "py-2",
        className,
      )}
    >
      <AlertOctagon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-medium">{d.title}</div>
        <div className="mt-0.5 text-foreground">{d.message}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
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
