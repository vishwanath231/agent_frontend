import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { PurchaseRequisition } from "@/api/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ItemCombobox, useItems } from "@/components/forms/item-combobox";
import { usePatchRequisition } from "../../api/procurement-queries";
import { prSchema } from "./create-pr-dialog";

const editSchema = prSchema.omit({ reason: true });

/** Edit a PR while it is draft / needs_info / validated (server-enforced). Re-validates and may start WF-02. */
export function EditPrDialog({ pr, open, onOpenChange }: { pr: PurchaseRequisition; open: boolean; onOpenChange: (o: boolean) => void }) {
  const m = usePatchRequisition(pr.id);
  const items = useItems();
  const ln = pr.lines[0];
  const form = useForm<{ item_id: string; qty: string; uom: string; need_by: string }>({ resolver: zodResolver(editSchema), defaultValues: { item_id: "", qty: "", uom: "", need_by: "" } });
  useEffect(() => {
    if (open) form.reset({ item_id: ln?.item_id ?? "", qty: ln?.qty ?? "", uom: ln?.uom ?? "", need_by: ln?.need_by ?? "" });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const itemId = form.watch("item_id");
  useEffect(() => {
    const it = items.data?.items.find((i) => i.id === itemId);
    if (it && itemId !== ln?.item_id) form.setValue("uom", it.uom);
  }, [itemId, items.data, form, ln?.item_id]);
  const submit = form.handleSubmit(async (v) => {
    const body: Record<string, string> = {};
    if (v.item_id !== (ln?.item_id ?? "")) body.item_id = v.item_id;
    if (v.qty !== (ln?.qty ?? "")) body.qty = v.qty;
    if (v.uom !== (ln?.uom ?? "")) body.uom = v.uom;
    if (v.need_by !== (ln?.need_by ?? "")) body.need_by = v.need_by;
    if (!Object.keys(body).length) return onOpenChange(false);
    await m.mutateAsync({ body, rowVersion: pr.row_version });
    onOpenChange(false);
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !m.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[32.5rem]">
        <DialogHeader>
          <DialogTitle>Edit {pr.id}</DialogTitle>
          <DialogDescription>The procurement assistant checks the requisition again after you save. Editing is possible until RFQs are opened.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <FormField control={form.control} name="item_id" render={({ field, fieldState }) => (
              <FormItem><FormLabel>Item</FormLabel><ItemCombobox value={field.value || null} onChange={(v) => field.onChange(v ?? "")} aria-invalid={!!fieldState.error} /><FormMessage /></FormItem>
            )} />
            <div className="grid grid-cols-[1fr_7.5rem] gap-4">
              <FormField control={form.control} name="qty" render={({ field }) => (<FormItem><FormLabel>Quantity</FormLabel><FormControl><Input inputMode="decimal" className="text-right tabular" {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="uom" render={({ field }) => (<FormItem><FormLabel>Unit</FormLabel><FormControl><Input readOnly className="bg-surface-secondary" {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <FormField control={form.control} name="need_by" render={({ field }) => (<FormItem><FormLabel>Need by</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={m.isPending}>Cancel</Button>
              <SubmitButton type="submit" pending={m.isPending}>Save and re-validate</SubmitButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
