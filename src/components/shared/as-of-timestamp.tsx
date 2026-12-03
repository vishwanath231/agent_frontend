import { Clock3 } from "lucide-react";
import { formatDateTime } from "@/utils/date";
import { cn } from "@/lib/utils";
import { SimulatedBadge } from "./simulated-badge";

/** Every number shows its as-of time (P-03 §8). `at` may be the server's as_of or the client's last successful fetch. */
export function AsOfTimestamp({ at, mode, source, className }: { at: string | number | Date | null | undefined; mode?: string | null; source?: string; className?: string }) {
  const iso = at === null || at === undefined ? null : typeof at === "string" ? at : new Date(at).toISOString();
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-support text-muted-foreground", className)}>
      <Clock3 aria-hidden className="size-3.5" />
      <span>
        As of {iso ? formatDateTime(iso) : "—"}
        {source ? ` · ${source}` : ""}
      </span>
      <SimulatedBadge mode={mode} />
    </span>
  );
}
