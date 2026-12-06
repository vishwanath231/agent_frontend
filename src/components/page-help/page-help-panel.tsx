import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { ResolvedPageHelp } from "@/constants/page-help";
import { PageHelpContent } from "./page-help-content";

/**
 * The contextual help sheet: a ~400 px right-side panel on desktop, a bottom sheet on phones. It is an overlay on the
 * current page, so filters, selections and scroll position are untouched; Radix gives it the dialog role, the focus trap,
 * Escape to close and focus back on the trigger.
 */
export function PageHelpPanel({ help, side }: { help: ResolvedPageHelp; side: "right" | "bottom" }) {
  const Icon = help.icon;
  return (
    <SheetContent
      side={side}
      data-testid="page-help-panel"
      // Minimal backdrop: the shared dim without the blur, so the page stays readable beside its explanation.
      overlayClassName="supports-backdrop-filter:backdrop-blur-none"
      className={cn("gap-0 p-0", side === "right" ? "w-full sm:w-[31rem] sm:max-w-[31rem]" : "max-h-[85dvh] rounded-t-xl")}
    >
      <SheetHeader className="flex-row items-center gap-3 border-b border-hairline px-5 py-4 pr-12">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
          <Icon className="size-[1.125rem]" />
        </span>
        <div className="min-w-0">
          <p className="label-caps text-subtle-foreground">About this page</p>
          <SheetTitle className="truncate text-section font-semibold">{help.title}</SheetTitle>
        </div>
      </SheetHeader>
      {/* Focusable so the explanation can be scrolled by keyboard when it is taller than the sheet (short phone screens). */}
      <div
        role="region"
        aria-label="Page explanation"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <PageHelpContent help={help} />
      </div>
    </SheetContent>
  );
}
