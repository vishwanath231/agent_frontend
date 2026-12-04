import { AlertTriangle, CircleHelp, GitPullRequestArrow } from "lucide-react";
import type { Conflict } from "@/api/types";
import { cn } from "@/lib/utils";

const fmtConflict = (c: Conflict | string) =>
  typeof c === "string"
    ? c
    : `${c.field ? `${c.field}: ` : ""}${Array.isArray(c.values) ? c.values.map(String).join(" vs ") : ""}${c.note ? ` — ${c.note}` : ""}` ||
      JSON.stringify(c);

/** Missing fields and conflicting values are always shown, never hidden or silently resolved (data honesty). */
export function DataGaps({
  missing = [],
  conflicts = [],
  className,
  missingLabel = "Missing information",
  note,
}: {
  missing?: string[];
  conflicts?: (Conflict | string)[];
  className?: string;
  missingLabel?: string;
  note?: string;
}) {
  if (!missing.length && !conflicts.length) return null;
  return (
    <div className={cn("grid gap-2", className)} role="status">
      {missing.length > 0 && (
        <div className="flex gap-2.5 rounded-md border border-warning/25 bg-warning-subtle px-3 py-2.5 text-[0.8125rem]">
          <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
          <div>
            <div className="font-medium text-warning">
              {missingLabel} ({missing.length})
            </div>
            <div className="mt-0.5 text-foreground">{missing.map((m) => m.replace(/_/g, " ")).join(", ")}</div>
            {note && <div className="mt-1 text-support text-subtle-foreground">{note}</div>}
          </div>
        </div>
      )}
      {conflicts.length > 0 && (
        <div className="flex gap-2.5 rounded-md border border-danger/20 bg-danger-subtle px-3 py-2.5 text-[0.8125rem]">
          <GitPullRequestArrow aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <div className="font-medium text-danger">Conflicting values ({conflicts.length})</div>
            <ul className="mt-0.5 list-disc pl-4 text-foreground">
              {conflicts.map((c, i) => (
                <li key={i}>{fmtConflict(c)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export function InlineWarning({ children, tone = "warning", className }: { children: React.ReactNode; tone?: "warning" | "danger" | "info"; className?: string }) {
  const cls = tone === "danger" ? "border-danger/20 bg-danger-subtle text-danger" : tone === "info" ? "border-info/20 bg-info-subtle text-info" : "border-warning/25 bg-warning-subtle text-warning";
  return (
    <div className={cn("flex gap-2.5 rounded-md border border-hairline px-3 py-2.5 text-[0.8125rem]", cls, className)} role="status">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="text-foreground">{children}</div>
    </div>
  );
}
