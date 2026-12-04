import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SideMenuItem<V extends string> {
  value: V;
  label: string;
  /** One-line secondary text under the label (e.g. the output reference). */
  description?: string;
  icon?: LucideIcon;
}

/**
 * Vertical section menu beside a content area (design system "vertical tabs"): a white card of items, the current one
 * tinted `bg-primary-soft` with a 2 px primary edge (the selected-row treatment). Stacks above the content below `lg`;
 * pair it with `lg:grid-cols-[15rem_minmax(0,1fr)]`. Buttons with `aria-current`, not a tablist: each item swaps the
 * view in place and keeps it in the URL.
 */
export function SideMenu<V extends string>({
  items,
  value,
  onChange,
  label,
  current = "page",
  className,
  labelClassName,
}: {
  items: readonly SideMenuItem<V>[];
  value: V;
  onChange: (value: V) => void;
  label: string;
  current?: "page" | "true";
  className?: string;
  /** Extra classes for each item's label (e.g. `font-mono` for file paths). */
  labelClassName?: string;
}) {
  return (
    <nav aria-label={label} className={cn("grid content-start gap-1 rounded-xl bg-card p-1.5 shadow-panel", className)}>
      {items.map((item) => {
        const on = item.value === value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            aria-current={on ? current : undefined}
            className={cn(
              "group flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "bg-primary-soft text-primary shadow-[inset_2px_0_0_0_var(--primary)]" : "text-foreground hover:bg-muted",
            )}
          >
            {Icon && (
              <Icon
                aria-hidden
                className={cn("mt-px size-[1.125rem] shrink-0 transition-colors", on ? "text-primary" : "text-subtle-foreground group-hover:text-foreground")}
              />
            )}
            <span className="min-w-0">
              <span className={cn("block truncate text-sm", on ? "font-semibold" : "font-medium", labelClassName)}>{item.label}</span>
              {item.description && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.description}</span>}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
