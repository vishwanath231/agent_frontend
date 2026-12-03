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

export function PageHeader({ title, description, actions, meta, screenId, className }: PageHeaderProps) {
  return (
    <header className={cn("mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-page-title truncate">{title}</h1>
          {screenId && <span className="rounded border border-border bg-card px-1.5 py-px font-mono text-[11px] text-muted-foreground">{screenId}</span>}
        </div>
        {description && <p className="mt-1 max-w-3xl text-[13.5px] text-subtle-foreground">{description}</p>}
        {meta && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-subtle-foreground">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
