import { OctagonX } from "lucide-react";
import { useSystemInfo } from "@/hooks/use-system-info";

/** Full-width alert under the top bar while the emergency stop is on (from the API's system info). */
export function EmergencyStopBanner() {
  const info = useSystemInfo();
  if (!info.data?.emergency_stop) return null;
  return (
    <div role="alert" className="flex items-center gap-2 bg-tone-negative px-4 py-2 text-xs font-medium text-tone-negative-foreground shadow-panel sm:px-6">
      <OctagonX aria-hidden className="size-3.5 shrink-0" />
      Emergency stop is active. Agents do no new work and no external messages are sent until it is released in Admin &amp; policies.
    </div>
  );
}
