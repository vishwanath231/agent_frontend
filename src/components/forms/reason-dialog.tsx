import { useId, useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Field } from "./field";

/**
 * Confirmation for consequential actions. When `reasonRequired`, the confirm button stays disabled until a reason
 * of at least `minLength` characters is given (audit trail). Closes only after the action resolves.
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  reasonLabel = "Reason",
  reasonRequired = true,
  minLength = 3,
  pending,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  reasonLabel?: string;
  reasonRequired?: boolean;
  minLength?: number;
  pending?: boolean;
  onConfirm: (reason: string) => Promise<unknown> | void;
  children?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const id = useId();
  // Reset when the dialog opens (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason("");
      setTouched(false);
    }
  }
  const invalid = reasonRequired && reason.trim().length < minLength;
  return (
    <AlertDialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <AlertDialogContent className="sm:max-w-[32.5rem]">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription asChild><div className="text-[0.8125rem]">{description}</div></AlertDialogDescription>}
        </AlertDialogHeader>
        {children}
        <Field label={reasonLabel} htmlFor={id} required={reasonRequired} error={touched && invalid ? `Enter at least ${minLength} characters` : null}>
          <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setTouched(true)} rows={3} maxLength={1000} />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <SubmitButton
            variant={destructive ? "destructive" : "default"}
            pending={pending}
            disabled={invalid}
            onClick={async () => {
              setTouched(true);
              if (invalid) return;
              try {
                await onConfirm(reason.trim());
                onOpenChange(false);
              } catch {
                /* error already surfaced by the mutation; keep the dialog open */
              }
            }}
          >
            {confirmLabel}
          </SubmitButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
