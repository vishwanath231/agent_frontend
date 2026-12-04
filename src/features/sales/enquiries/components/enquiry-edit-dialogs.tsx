import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { EnquiryDetail, EnquiryLine } from "@/api/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SubmitButton } from "@/components/feedback/submit-button";
import { CustomerCombobox, ItemCombobox, useItems } from "@/components/forms/item-combobox";
import { InlineWarning } from "@/components/shared/data-gaps";
import { usePatchEnquiry, type EnquiryPatchBody } from "../../api/sales-queries";
import { enquiryHeaderSchema, enquiryLineSchema, type EnquiryHeaderValues, type EnquiryLineValues } from "../schemas/enquiry-schemas";

export function EnquiryHeaderDialog({ enquiry, open, onOpenChange }: { enquiry: EnquiryDetail; open: boolean; onOpenChange: (o: boolean) => void }) {
  const patch = usePatchEnquiry(enquiry.id);
  const form = useForm<EnquiryHeaderValues>({
    resolver: zodResolver(enquiryHeaderSchema),
    values: { customer_id: enquiry.customer_id, contact_email: enquiry.contact_email ?? "", need_by: enquiry.need_by ?? "", quote_by: enquiry.quote_by ?? "" },
  });
  const submit = form.handleSubmit(async (v) => {
    const body: EnquiryPatchBody = {};
    if (v.customer_id && v.customer_id !== enquiry.customer_id) body.customer_id = v.customer_id;
    if (v.contact_email && v.contact_email !== enquiry.contact_email) body.contact_email = v.contact_email;
    if (v.need_by && v.need_by !== enquiry.need_by) body.need_by = v.need_by;
    if (v.quote_by && v.quote_by !== enquiry.quote_by) body.quote_by = v.quote_by;
    if (!Object.keys(body).length) return onOpenChange(false);
    await patch.mutateAsync({ body, rowVersion: enquiry.row_version });
    onOpenChange(false);
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !patch.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[35rem]">
        <DialogHeader>
          <DialogTitle>Correct enquiry details</DialogTitle>
          <DialogDescription>Corrections are recorded in the audit log and resume the quote-pack workflow when it is waiting for information. The API does not take a correction reason yet, so add any explanation as a note on the enquiry thread.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <FormField control={form.control} name="customer_id" render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Customer</FormLabel>
                <CustomerCombobox value={field.value} onChange={field.onChange} aria-invalid={!!fieldState.error} />
                {enquiry.customer_text && <FormDescription>From the email: “{enquiry.customer_text}”</FormDescription>}
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="contact_email" render={({ field }) => (
              <FormItem>
                <FormLabel>Contact email</FormLabel>
                <FormControl><Input type="email" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="need_by" render={({ field }) => (
                <FormItem>
                  <FormLabel>Need by</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="quote_by" render={({ field }) => (
                <FormItem>
                  <FormLabel>Quote by</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={patch.isPending}>Cancel</Button>
              <SubmitButton type="submit" pending={patch.isPending}>Save corrections</SubmitButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function EnquiryLineDialog({ enquiry, line, onOpenChange }: { enquiry: EnquiryDetail; line: EnquiryLine | null; onOpenChange: (o: boolean) => void }) {
  const patch = usePatchEnquiry(enquiry.id);
  const items = useItems();
  const form = useForm<EnquiryLineValues>({
    resolver: zodResolver(enquiryLineSchema),
    defaultValues: { item_id: null, qty: "", uom: "" },
  });
  useEffect(() => {
    if (line) form.reset({ item_id: line.item_id, qty: line.qty ?? "", uom: line.uom ?? "" });
  }, [line, form]);
  const itemId = form.watch("item_id");
  const item = items.data?.items.find((i) => i.id === itemId);
  const uoms = [...new Set([item?.uom, line?.uom].filter(Boolean) as string[])];
  useEffect(() => {
    if (item && !form.getValues("uom")) form.setValue("uom", item.uom);
  }, [item, form]);
  if (!line) return null;
  const submit = form.handleSubmit(async (v) => {
    const lp: { line_no: number; item_id?: string; qty?: string; uom?: string } = { line_no: line.line_no };
    if (v.item_id && v.item_id !== line.item_id) lp.item_id = v.item_id;
    if (v.qty !== (line.qty ?? "")) lp.qty = v.qty;
    if (v.uom !== (line.uom ?? "")) lp.uom = v.uom;
    if (Object.keys(lp).length === 1) return onOpenChange(false);
    await patch.mutateAsync({ body: { lines: [lp] }, rowVersion: enquiry.row_version });
    onOpenChange(false);
  });
  return (
    <Dialog open onOpenChange={(o) => !patch.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[35rem]">
        <DialogHeader>
          <DialogTitle>Correct line {line.line_no}</DialogTitle>
          <DialogDescription>Pick the item from the master list and confirm quantity and unit. The change is audited; the API does not take a correction reason yet.</DialogDescription>
        </DialogHeader>
        <InlineWarning tone="info">Customer text: “{line.product_text}”{line.specifications ? ` · ${line.specifications}` : ""}</InlineWarning>
        <Form {...form}>
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <FormField control={form.control} name="item_id" render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Item</FormLabel>
                <ItemCombobox value={field.value} onChange={(v) => { field.onChange(v); form.setValue("uom", ""); }} aria-invalid={!!fieldState.error} />
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="qty" render={({ field }) => (
                <FormItem>
                  <FormLabel>Quantity</FormLabel>
                  <FormControl><Input inputMode="decimal" className="text-right tabular" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="uom" render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Select unit" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {uoms.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormDescription>Units come from the item master.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={patch.isPending}>Cancel</Button>
              <SubmitButton type="submit" pending={patch.isPending}>Save line</SubmitButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
