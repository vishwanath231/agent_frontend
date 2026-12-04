import { cn } from "@/lib/utils";

/**
 * OrderPilot mark: an order loop (white) that opens into a pilot arrow (sky) on the brand-blue tile. The loop stands
 * for enquiry → quotation and shortage → purchase order; the arrow for agents steering the next step.
 * Keep `public/favicon.svg` in step with this drawing.
 */
export function BrandMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect width="32" height="32" rx="8" className={inverted ? "fill-white/10" : "fill-jlk-blue"} />
      <g transform="translate(-1 1)">
        <path d="M23.39 14.7A7.5 7.5 0 1 1 17.3 8.61" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-white" />
        <path d="M25.6 6.4 23.14 12.26 22.36 9.64 19.74 8.86z" strokeLinejoin="round" strokeWidth="0.8" fill="var(--jlk-sky)" stroke="var(--jlk-sky)" />
      </g>
    </svg>
  );
}
