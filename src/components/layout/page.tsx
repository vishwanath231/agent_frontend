import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Page body: consistent gutters (12.8 / 19.2 / 25.6px), content capped at 1440px and centred. The shell's scroll area
 * already starts below the floating top bar, so this adds the design system's 1.25rem (sm: 1.5rem) top offset.
 */
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <div className={cn("mx-auto w-full px-4 pt-5 pb-5 sm:px-6 sm:pt-6 sm:pb-6 lg:px-8", wide ? "max-w-none" : "max-w-[1440px]", className)}>
      {children}
    </div>
  );
}
