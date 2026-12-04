import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: ReactNode;
  context?: ReactNode;
  to?: string;
  emphasis?: "default" | "warning" | "danger";
  badge?: ReactNode;
}

/** Compact KPI tile. Same surface for every KPI; colour only marks a real exception. Drill-down via link. */
export function MetricCard({ label, value, context, to, emphasis = "default", badge }: MetricCardProps) {
  const body = (
    <div
      className={cn(
        "group relative flex h-full min-h-[104px] flex-col justify-between rounded-lg border border-border bg-card px-4 py-3.5 transition-colors duration-[120ms]",
        to && "hover:border-border-strong hover:bg-surface-hover",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-subtle-foreground">{label}</span>
        {to && <ArrowUpRight aria-hidden className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={cn("text-kpi", emphasis === "warning" && "text-warning", emphasis === "danger" && "text-danger")}>{value}</span>
        {badge}
      </div>
      {context && <div className="mt-1 text-support text-muted-foreground tabular">{context}</div>}
    </div>
  );
  return to ? (
    <Link to={to} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2">
      {body}
    </Link>
  ) : (
    body
  );
}

/** A server metric for a tile: null means not available (the reason is shown on hover), never zero. */
export function metricValue(v: number | string | null | undefined, unavailable?: string): ReactNode {
  if (v === null || v === undefined) return <span title={unavailable ?? "Not available"} aria-label={`Not available${unavailable ? `: ${unavailable}` : ""}`}>—</span>;
  return v;
}
