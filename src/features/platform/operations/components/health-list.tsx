import { Pill, type Tone } from "@/components/shared/status-badge";
import { formatDateTime } from "@/utils/date";
import type { HealthItem, HealthStatus } from "../api/usage-queries";

const STATUS: Record<HealthStatus, [string, Tone]> = {
  ok: ["Healthy", "success"],
  degraded: ["Degraded", "warning"],
  unavailable: ["Not available", "danger"],
  not_used: ["Not used", "neutral"],
  disabled: ["Disabled here", "neutral"],
};

export function healthLabel(s: HealthStatus | string): [string, Tone] {
  return STATUS[s as HealthStatus] ?? ["Not available", "danger"];
}

/** Component health exactly as the API observed it. Anything it cannot observe says so, with the reason. */
export function HealthList({ items }: { items: HealthItem[] }) {
  return (
    <ul className="divide-y divide-hairline" aria-label="Component health">
      {items.map((h) => {
        const [label, tone] = healthLabel(h.status);
        return (
          <li key={h.key} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <div className="text-[0.8125rem] font-medium">{h.label}</div>
              <div className="text-support text-muted-foreground">
                {h.detail}
                {h.reason && <> · {h.reason}</>}
                {h.emergency_stop && <span className="font-medium text-danger"> · Emergency stop is on</span>}
              </div>
              {h.last_activity_at !== undefined && (
                <div className="text-support text-muted-foreground tabular">Last activity: {h.last_activity_at ? formatDateTime(h.last_activity_at) : "none recorded"}</div>
              )}
            </div>
            <Pill tone={tone} className="shrink-0">{label}</Pill>
          </li>
        );
      })}
    </ul>
  );
}
