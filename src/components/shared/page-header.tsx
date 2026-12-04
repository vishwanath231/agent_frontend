import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  screenId?: string;
  className?: string;
}

/**
 * Page title block: a short orange accent bar, the title (text-xl, sm:text-2xl), a muted description and optional
 * metadata. Actions sit on the right and wrap under the title on small screens.
 */
export function PageHeader({ title, description, actions, meta, screenId, className }: PageHeaderProps) {
  return (
    // The screen id (UI-SA-03 …) is for developers and tests only, so it is kept as an attribute, not shown.
    <header data-screen-id={screenId} className={cn("mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        <span aria-hidden className="mb-2 block h-1 w-8 rounded-full bg-highlight" />
        <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
        {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-subtle-foreground">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pt-0.5">{actions}</div>}
    </header>
  );
}
