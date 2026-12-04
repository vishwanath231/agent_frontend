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

const TONE = {
  default: { chip: "bg-primary/10 text-primary", wash: "from-primary/[0.04]" },
  warning: { chip: "bg-tone-caution-solid/12 text-tone-caution-solid", wash: "from-tone-caution-solid/[0.05]" },
  danger: { chip: "bg-tone-negative-solid/10 text-tone-negative-solid", wash: "from-tone-negative-solid/[0.04]" },
} as const;

/**
 * Headline metric card (design system KPI card): label, tabular value and a footnote on a white card with a faint
 * diagonal tone wash. Colour only marks a real exception (warning / danger). Drill-down tiles show an arrow chip.
 */
export function MetricCard({ label, value, context, to, emphasis = "default", badge }: MetricCardProps) {
  const tone = TONE[emphasis];
  const body = (
    <div
      className={cn(
        "group relative flex h-full min-w-0 flex-col rounded-lg border bg-linear-to-br to-card to-60% px-4 py-3.5 shadow-panel transition-shadow duration-150",
        tone.wash,
        to && "hover:shadow-float",
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-[0.8125rem] font-medium text-muted-foreground">{label}</span>
        {to && (
          <span aria-hidden className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", tone.chip)}>
            <ArrowUpRight className="size-4" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={cn("text-2xl leading-8 font-semibold tracking-tight text-foreground font-tabular", emphasis === "warning" && "text-warning", emphasis === "danger" && "text-danger")}>{value}</span>
        {badge}
      </div>
      {context && <div className="mt-0.5 text-xs text-subtle-foreground font-tabular">{context}</div>}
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
