import { useMemo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { findPageHelp } from "@/constants/page-help";
import { PageHelpTrigger } from "@/components/page-help/page-help-trigger";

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
 * metadata. Actions sit on the right and wrap under the title on small screens. On a sidebar page the "About this page"
 * trigger (content in `src/constants/page-help.ts`) takes the top-right corner: after the actions from 640 px, beside
 * the title line below that. Detail pages have none.
 */
export function PageHeader({ title, description, actions, meta, screenId, className }: PageHeaderProps) {
  const { pathname } = useLocation();
  const help = useMemo(() => findPageHelp(pathname), [pathname]);
  return (
    // The screen id (UI-SA-03 …) is for developers and tests only, so it is kept as an attribute, not shown.
    <header
      data-screen-id={screenId}
      className={cn(
        "mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3",
        help ? "sm:grid-cols-[minmax(0,1fr)_auto_auto]" : "sm:grid-cols-[minmax(0,1fr)_auto]",
        className,
      )}
    >
      <div className="col-start-1 row-start-1 min-w-0 space-y-1">
        <span aria-hidden className="mb-2 block h-1 w-8 rounded-full bg-highlight" />
        <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
        {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-subtle-foreground">{meta}</div>}
      </div>
      {actions && (
        <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:pt-0.5">{actions}</div>
      )}
      {help && (
        // Phone: centred on the title line (bar 0.75rem + half the title's line height − half the button). sm+: level with the actions.
        <div className="col-start-2 row-start-1 mt-2.5 sm:col-start-3 sm:mt-0 sm:pt-0.5">
          <PageHelpTrigger help={help} />
        </div>
      )}
    </header>
  );
}
