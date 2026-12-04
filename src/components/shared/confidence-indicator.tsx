import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export const LOW_CONFIDENCE = 0.7; // P-02 §4: fields below 0.7 are highlighted

/** Confidence chip; amber with a warning icon below 0.7. Missing confidence is shown as unknown, never as 100%. */
export function ConfidenceIndicator({ value, className, showBar = true }: { value: string | number | null | undefined; className?: string; showBar?: boolean }) {
  if (value === null || value === undefined || value === "") {
    return <span className={cn("text-support text-muted-foreground", className)}>Unknown</span>;
  }
  const n = Number(value);
  const low = n < LOW_CONFIDENCE;
  const pct = Math.round(n * 100);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] px-1.5 h-[1.375rem] text-[0.75rem] font-medium tabular",
        low ? "bg-warning-subtle text-warning border border-warning/25" : "text-subtle-foreground",
        className,
      )}
      aria-label={`Confidence ${n.toFixed(2)}${low ? ", below 0.7 – review required" : ""}`}
    >
      {low && <AlertTriangle aria-hidden className="size-3.5" />}
      {showBar && !low && (
        <span aria-hidden className="relative h-1.5 w-8 overflow-hidden rounded-full bg-muted">
          <span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </span>
      )}
      {n.toFixed(2)}
    </span>
  );
}
