import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Segmented control (radio group semantics) for view switches. */
export function ToggleGroupLite<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-9 items-center rounded-md border border-border-strong bg-card p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-full items-center gap-1.5 rounded-[5px] px-3 text-[13px] font-medium text-subtle-foreground transition-colors duration-[120ms] hover:text-foreground",
            value === o.value && "bg-primary-subtle text-primary",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
