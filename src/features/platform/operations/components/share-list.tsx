import type { ReactNode } from "react";
import type { UsageShare } from "../api/usage-queries";
import { formatCost } from "./labels";

/** Ranked spend list: name, calls, cost and its share (all from the API), with a share bar. */
export function ShareList({ items, label = (s) => s.label, limit = 6, empty = "No calls in this period." }: { items: UsageShare[]; label?: (s: UsageShare) => ReactNode; limit?: number; empty?: string }) {
  if (!items.length) return <p className="text-[0.8125rem] text-muted-foreground">{empty}</p>;
  const shown = items.slice(0, limit);
  const rest = items.length - shown.length;
  return (
    <div>
      <ul className="grid gap-3.5">
        {shown.map((s) => (
          <li key={s.key} className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
              <span className="min-w-0 truncate">
                <span className="font-medium text-foreground">{label(s)}</span>
                <span className="ml-2 text-support text-muted-foreground tabular">{s.calls.toLocaleString("en-IN")} calls</span>
              </span>
              <span className="shrink-0 font-semibold tabular">{formatCost(s.cost)}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-secondary" role="presentation">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Number(s.share_pct))}%` }} />
              </div>
              <span className="w-[3.75rem] shrink-0 text-right text-support text-muted-foreground tabular">{s.share_pct}%</span>
            </div>
          </li>
        ))}
      </ul>
      {rest > 0 && <p className="mt-3 text-support text-muted-foreground">{rest} more with less spend</p>}
    </div>
  );
}
