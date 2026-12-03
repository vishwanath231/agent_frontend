import { Fingerprint } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function HashDisplay({ hash, label = "SHA-256" }: { hash: string | null | undefined; label?: string }) {
  if (!hash) return <span className="text-muted-foreground">—</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex items-center gap-1 rounded font-mono text-[12px] text-subtle-foreground">
          <Fingerprint aria-hidden className="size-3.5" />
          {hash.slice(0, 12)}…{hash.slice(-6)}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm break-all font-mono text-[11px]">
        {label}: {hash}
      </TooltipContent>
    </Tooltip>
  );
}
