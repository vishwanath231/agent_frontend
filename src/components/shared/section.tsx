import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The single surface primitive: a white panel set apart by shadow, with an optional title row on a faint primary
 * wash. Avoids nested cards.
 */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  flush,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Body without padding (tables that run edge to edge). */
  flush?: boolean;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn("min-w-0 overflow-hidden rounded-lg border bg-card text-card-foreground shadow-panel", className)}
      aria-labelledby={id && title ? `${id}-title` : undefined}
    >
      {(title || actions) && (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b bg-linear-to-r from-primary/[0.035] to-transparent px-4 py-2.5">
          <div className="min-w-0">
            {title && (
              <h2 id={id ? `${id}-title` : undefined} className="truncate text-sm font-semibold text-foreground">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 text-xs text-subtle-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(!flush && "p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function SectionHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description && <p className="text-[0.8125rem] text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Label/value grid for record details (design system definition grid). */
export function KeyValueList({ items, columns = 1, className }: { items: [ReactNode, ReactNode][]; columns?: 1 | 2 | 3; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="min-w-0">
          <dt className="text-xs text-subtle-foreground">{k}</dt>
          <dd className="mt-0.5 text-sm break-words text-foreground">{v === null || v === undefined || v === "" ? <span className="text-muted-foreground">—</span> : v}</dd>
        </div>
      ))}
    </dl>
  );
}
