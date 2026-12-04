import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible inline spinner (role=status with a visually hidden label). */
export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex", className)}>
      <Loader2 aria-hidden className="size-4 animate-spin text-current" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
