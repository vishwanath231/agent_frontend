import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Segmented control (radio group semantics) for view switches. The selected segment uses the tab colour (brand blue). */
export function ToggleGroupLite<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex scrollbar-none max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-md bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[5px] px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5",
            value === o.value ? "bg-card text-tab-ink shadow-xs ring-1 ring-tab/30" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
