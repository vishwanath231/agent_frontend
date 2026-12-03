import { FlaskConical } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Pill } from "./status-badge";

/** Required wherever stub/fixture data appears (P-03 §8, P-05 §4). Renders nothing for live data. */
export function SimulatedBadge({ mode, always = false, label = "Simulated" }: { mode?: string | null; always?: boolean; label?: string }) {
  if (!always && mode !== "simulated") return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-[5px] focus-visible:outline-2">
          <Pill tone="simulated">
            <FlaskConical aria-hidden className="size-3.5" />
            {label}
          </Pill>
        </span>
      </TooltipTrigger>
      <TooltipContent>Value from a development stub or fixture adapter, not a live system.</TooltipContent>
    </Tooltip>
  );
}
