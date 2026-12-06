import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { ResolvedPageHelp } from "@/constants/page-help";
import { PageHelpPanel } from "./page-help-panel";

/** Below Tailwind's `sm` (40rem): icon-only trigger and a bottom sheet. */
export const PAGE_HELP_NARROW_QUERY = "(width < 40rem)";
const LABEL = "About this page";

/**
 * Highlighted chip in the top-right corner of the page header that opens the page's help panel. Never opens on its own.
 * Brand-tinted (primary-soft fill, faint primary border, primary icon) so it is easy to find without competing with the
 * page's primary action. On narrow screens it is icon-only, with the label as its accessible name and a tooltip.
 */
export function PageHelpTrigger({ help }: { help: ResolvedPageHelp }) {
  const narrow = useMediaQuery(PAGE_HELP_NARROW_QUERY, false);
  const button = (
    <SheetTrigger asChild>
      <Button
        variant="ghost"
        size={narrow ? "icon" : "default"}
        aria-label={narrow ? LABEL : undefined}
        data-testid="page-help-trigger"
        className="shrink-0 border-primary/25 bg-primary-soft text-accent-foreground shadow-xs hover:bg-primary/15 hover:text-accent-foreground aria-expanded:bg-primary/15 aria-expanded:text-accent-foreground data-[state=open]:bg-primary/15 dark:border-primary/35 dark:hover:bg-primary/25 [&_svg]:text-primary"
      >
        <Info aria-hidden />
        {!narrow && LABEL}
      </Button>
    </SheetTrigger>
  );
  return (
    <Sheet>
      {narrow ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent side="bottom">{LABEL}</TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
      <PageHelpPanel help={help} side={narrow ? "bottom" : "right"} />
    </Sheet>
  );
}
