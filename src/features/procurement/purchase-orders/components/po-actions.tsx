import { useState } from "react";
import type { PurchaseOrder } from "@/api/types";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, todayIst } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useRecordConfirmation, useRecordGrn } from "../../api/procurement-queries";

export const CONFIRMABLE = new Set(["sent", "confirmed", "unconfirmed", "delayed"]);
export const RECEIVABLE = CONFIRMABLE;

/** API-44: confirmation or ETA received outside email (phone, portal). An ETA after the committed date starts WF-04. */
export function ConfirmationDialog({ po, open, onOpenChange }: { po: PurchaseOrder; open: boolean; onOpenChange: (o: boolean) => void }) {
  const rec = useRecordConfirmation(po.id);
  const [eta, setEta] = useState(po.eta ?? po.committed_date ?? "");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const err = { eta: !eta ? "Enter the ETA the supplier gave" : null, note: note.trim().length < 5 ? "Say how and from whom you heard (at least 5 characters)" : null };
  const late = !!eta && !!po.committed_date && eta > po.committed_date;
  return (
    <Dialog open={open} onOpenChange={(o) => !rec.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[30rem]">
        <DialogHeader><DialogTitle>Record supplier confirmation · {po.id}</DialogTitle><DialogDescription>For confirmations received by phone or another channel. Email confirmations are read automatically.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <Field label="Confirmed ETA" htmlFor="po-eta" required hint={`Committed ${formatDate(po.committed_date)} · need by ${formatDate(po.need_by)}`} error={touched ? err.eta : null}>
            <Input id="po-eta" type="date" min={todayIst()} value={eta} onChange={(e) => setEta(e.target.value)} />
          </Field>
          {late && <InlineWarning tone="danger">This ETA is after the committed date. Saving starts the delay workflow (WF-04) and notifies sales.</InlineWarning>}
          <Field label="Note" htmlFor="po-note" required error={touched ? err.note : null}><Textarea id="po-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={rec.isPending}>Cancel</Button>
          <SubmitButton pending={rec.isPending} onClick={async () => { setTouched(true); if (err.eta || err.note) return; await rec.mutateAsync({ eta, note: note.trim() }); onOpenChange(false); }}>Record confirmation</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Simulated goods receipt: the real GRN belongs to the inventory and quality systems; this only publishes a grn.posted event marked simulated. */
export function GrnDialog({ po, open, onOpenChange }: { po: PurchaseOrder; open: boolean; onOpenChange: (o: boolean) => void }) {
  const grn = useRecordGrn(po.id);
  const line = po.lines?.[0];
  const [qty, setQty] = useState(line?.qty ?? "");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const err = !/^\d+(\.\d{1,3})?$/.test(qty.trim()) || Number(qty) <= 0 ? "Enter the quantity received" : null;
  return (
    <Dialog open={open} onOpenChange={(o) => !grn.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[28.75rem]">
        <DialogHeader><DialogTitle className="flex items-center gap-2">Record goods receipt <SimulatedBadge /></DialogTitle><DialogDescription>Stores own the real GRN. This publishes a simulated grn.posted event so the workflow can close in the demo.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <Field label="Quantity received" htmlFor="grn-qty" required hint={line ? `Ordered ${formatQty(line.qty, line.uom)}` : undefined} error={touched ? err : null}>
            <Input id="grn-qty" inputMode="decimal" className="tabular" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="grn-note"><Textarea id="grn-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={grn.isPending}>Cancel</Button>
          <SubmitButton pending={grn.isPending} onClick={async () => { setTouched(true); if (err) return; await grn.mutateAsync({ qty: qty.trim(), note: note.trim() || undefined }); onOpenChange(false); }}>Publish simulated GRN</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
