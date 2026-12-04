import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ItemCombobox, useItems } from "@/components/forms/item-combobox";
import { todayIst } from "@/utils/date";
import { useCreateRequisition } from "../../api/procurement-queries";

const tomorrow = () => {
  const d = new Date(`${todayIst()}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** UI-PR-03 validation: active item; qty > 0, max 3 decimals; need-by ≥ today + 1; reason required for manual PRs. */
export const prSchema = z.object({
  item_id: z.string({ required_error: "Select an item" }).min(1, "Select an item"),
  qty: z.string().trim().refine((v) => /^\d+(\.\d{1,3})?$/.test(v), "Use a number with up to 3 decimals").refine((v) => Number(v) > 0, "Quantity must be greater than 0"),
  uom: z.string().min(1, "Unit comes from the item master"),
  need_by: z.string().min(1, "Choose the need-by date").refine((v) => v >= tomorrow(), "Need-by must be at least tomorrow"),
  reason: z.string().trim().min(5, "Explain why this is needed (at least 5 characters)"),
});
type Values = z.infer<typeof prSchema>;

export function CreatePrDialog({ open, onOpenChange, preset }: { open: boolean; onOpenChange: (o: boolean) => void; preset?: Partial<Values> }) {
  const m = useCreateRequisition();
  const items = useItems();
  const form = useForm<Values>({ resolver: zodResolver(prSchema), defaultValues: { item_id: "", qty: "", uom: "", need_by: "", reason: "" } });
  useEffect(() => {
    if (open) form.reset({ item_id: "", qty: "", uom: "", need_by: "", reason: "", ...preset });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const itemId = form.watch("item_id");
  useEffect(() => {
    const it = items.data?.items.find((i) => i.id === itemId);
    if (it) form.setValue("uom", it.uom, { shouldValidate: form.formState.isSubmitted });
  }, [itemId, items.data, form]);
  const submit = form.handleSubmit(async (v) => {
    await m.mutateAsync(v);
    onOpenChange(false);
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !m.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[33.75rem]">
        <DialogHeader>
          <DialogTitle>New purchase requisition</DialogTitle>
          <DialogDescription>The procurement assistant checks the request, rounds the quantity up to the supplier's minimum order and pack size, and prepares RFQs. You will see it in the list once validated.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <FormField control={form.control} name="item_id" render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Item</FormLabel>
                <ItemCombobox value={field.value || null} onChange={(v) => field.onChange(v ?? "")} aria-invalid={!!fieldState.error} filter={(i) => i.make_or_buy === "buy" || i.item_type === "RM"} />
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-[1fr_7.5rem] gap-4">
              <FormField control={form.control} name="qty" render={({ field }) => (
                <FormItem><FormLabel>Quantity</FormLabel><FormControl><Input inputMode="decimal" className="text-right tabular" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="uom" render={({ field }) => (
                <FormItem><FormLabel>Unit</FormLabel><FormControl><Input readOnly {...field} className="bg-surface-secondary" /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="need_by" render={({ field }) => (
              <FormItem><FormLabel>Need by</FormLabel><FormControl><Input type="date" min={tomorrow()} {...field} /></FormControl><FormDescription>At least tomorrow (IST).</FormDescription><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="reason" render={({ field }) => (
              <FormItem><FormLabel>Reason</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={m.isPending}>Cancel</Button>
              <SubmitButton type="submit" pending={m.isPending} pendingLabel="Submitting">Create requisition</SubmitButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
