import { cn } from "@/lib/utils";

/**
 * Geometric product mark (placeholder brand: the specification does not define product branding, see
 * docs/frontend/implementation-notes.md). Two offset blocks: a flow from Sales to Procurement.
 */
export function BrandMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect width="32" height="32" rx="8" className={inverted ? "fill-white/10" : "fill-primary"} />
      <path d="M9 11.5h9.5a3 3 0 0 1 0 6H9z" className="fill-white" />
      <path d="M13.5 17.5H23v3a3 3 0 0 1-3 3h-6.5z" fill="var(--brand-accent)" />
    </svg>
  );
}
