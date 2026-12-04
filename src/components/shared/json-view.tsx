import { cn } from "@/lib/utils";

/** Read-only structured data (envelopes, policy values). Rendered as text, never evaluated. */
export function JsonView({ value, className, maxHeight = "22rem", label = "Structured data" }: { value: unknown; className?: string; maxHeight?: string; label?: string }) {
  return (
    <pre
      tabIndex={0}
      role="region"
      aria-label={label}
      className={cn("overflow-auto rounded-md border border-border bg-surface-secondary/60 px-3 py-2.5 font-mono text-[0.75rem] leading-relaxed text-subtle-foreground scrollbar-thin", className)}
      style={{ maxHeight }}
    >
      {JSON.stringify(value, null, 2) ?? "null"}
    </pre>
  );
}
