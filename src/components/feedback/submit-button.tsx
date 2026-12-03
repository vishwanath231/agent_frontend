import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "./spinner";
import { cn } from "@/lib/utils";

type Props = ComponentProps<typeof Button> & { pending?: boolean; pendingLabel?: ReactNode };

/**
 * Action button with an inline spinner. Keeps its width while pending (label stays in layout, hidden), disables
 * duplicate submission and announces the pending label to assistive technology.
 */
export const SubmitButton = forwardRef<HTMLButtonElement, Props>(function SubmitButton({ pending, pendingLabel, children, disabled, className, ...rest }, ref) {
  return (
    <Button ref={ref} disabled={disabled || pending} aria-busy={pending || undefined} className={cn("relative", className)} {...rest}>
      <span className={cn("inline-flex items-center gap-2", pending && "invisible")}>{children}</span>
      {pending && (
        <span className="absolute inset-0 inline-flex items-center justify-center gap-2">
          <Spinner label={typeof pendingLabel === "string" ? pendingLabel : "Working"} />
          {pendingLabel && <span className="truncate">{pendingLabel}</span>}
        </span>
      )}
    </Button>
  );
});
