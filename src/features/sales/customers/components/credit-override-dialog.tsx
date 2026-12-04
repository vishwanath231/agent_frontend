import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { todayIst } from "@/utils/date";
import { useCreditOverride } from "../../api/sales-queries";

/** SA-BR-04: Finance overrides a credit hold until a date, with a reason. Waiting quotations resume server-side. */
export function CreditOverrideDialog({ customerId, open, onOpenChange }: { customerId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const m = useCreditOverride(customerId);
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const errUntil = !until ? "Choose the last day of the override" : until < todayIst() ? "The date cannot be in the past" : null;
  const errReason = reason.trim().length < 5 ? "Explain the override (at least 5 characters)" : null;
  return (
    <Dialog open={open} onOpenChange={(o) => !m.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>Override credit hold</DialogTitle>
          <DialogDescription>Quotations for this customer that are blocked by the credit check will resume. The override is audited.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setTouched(true);
            if (errUntil || errReason) return;
            await m.mutateAsync({ until, reason: reason.trim() });
            onOpenChange(false);
          }}
        >
          <Field label="Override until" htmlFor="ov-until" required error={touched ? errUntil : null}>
            <Input id="ov-until" type="date" min={todayIst()} value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          <Field label="Reason" htmlFor="ov-reason" required error={touched ? errReason : null}>
            <Textarea id="ov-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={m.isPending}>Cancel</Button>
            <SubmitButton type="submit" pending={m.isPending}>Record override</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
