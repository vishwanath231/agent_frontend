import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { SupplierQuotation } from "@/api/types";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useReviewSupplierQuote, type SqPatchBody } from "../../api/procurement-queries";

const money = z.string().trim().refine((v) => v === "" || /^\d+(\.\d{1,4})?$/.test(v), "Enter a number with up to 4 decimals");
const schema = z.object({
  unit_price: money,
  qty: money,
  freight: money,
  other_charges: money,
  tax_amount: money,
  total: money,
  lead_time_days: z.string().trim().refine((v) => v === "" || /^\d{1,3}$/.test(v), "Whole days"),
  payment_terms: z.string().max(200),
  valid_until: z.string(),
  spec_match: z.string().max(40),
  spec_deviation: z.string().max(500),
  note: z.string().trim().min(5, "Say where the corrected values come from (at least 5 characters)"),
});
type Values = z.infer<typeof schema>;
const NUM_FIELDS = ["unit_price", "qty", "freight", "other_charges", "tax_amount", "total"] as const;
const LABELS: Record<string, string> = { unit_price: "Unit price (₹)", qty: "Quantity", freight: "Freight (₹)", other_charges: "Other charges (₹)", tax_amount: "Tax amount (₹)", total: "Quoted total (₹)" };

const initial = (q: SupplierQuotation): Values => ({
  unit_price: q.unit_price ?? "", qty: q.qty ?? "", freight: q.freight ?? "", other_charges: q.other_charges ?? "", tax_amount: q.tax_amount ?? "", total: q.total ?? "",
  lead_time_days: q.lead_time_days == null ? "" : String(q.lead_time_days), payment_terms: q.payment_terms ?? "", valid_until: q.valid_until ?? "",
  spec_match: q.spec_match ?? "", spec_deviation: q.spec_deviation ?? "", note: "",
});

/**
 * Human correction of a parsed supplier quotation (review queue). Only changed fields are sent; the server
 * re-runs footing and landed cost and decides the new status. Every corrected value is attributed to the reviewer.
 */
export function SqReviewForm({ q, onDone }: { q: SupplierQuotation; onDone?: () => void }) {
  const review = useReviewSupplierQuote(q.id);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial(q) });
  const { register, handleSubmit, formState: { errors, dirtyFields }, reset } = form;
  const submit = handleSubmit(async (v) => {
    const body: SqPatchBody = { note: v.note.trim() };
    for (const k of NUM_FIELDS) if (dirtyFields[k] && v[k] !== "") body[k] = v[k];
    if (dirtyFields.lead_time_days && v.lead_time_days !== "") body.lead_time_days = Number(v.lead_time_days);
    if (dirtyFields.payment_terms && v.payment_terms) body.payment_terms = v.payment_terms;
    if (dirtyFields.valid_until && v.valid_until) body.valid_until = v.valid_until;
    if (dirtyFields.spec_match && v.spec_match) body.spec_match = v.spec_match;
    if (dirtyFields.spec_deviation && v.spec_deviation) body.spec_deviation = v.spec_deviation;
    const r = await review.mutateAsync({ body, rowVersion: q.row_version });
    reset(initial(r));
    onDone?.();
  });
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {NUM_FIELDS.map((k) => (
          <Field key={k} label={LABELS[k]} htmlFor={`sq-${k}`} error={errors[k]?.message}>
            <Input id={`sq-${k}`} inputMode="decimal" className="tabular" aria-invalid={!!errors[k]} {...register(k)} />
          </Field>
        ))}
        <Field label="Lead time (days)" htmlFor="sq-lead" error={errors.lead_time_days?.message}><Input id="sq-lead" inputMode="numeric" {...register("lead_time_days")} /></Field>
        <Field label="Valid until" htmlFor="sq-valid"><Input id="sq-valid" type="date" {...register("valid_until")} /></Field>
        <Field label="Spec match" htmlFor="sq-spec" hint="yes, partial or no"><Input id="sq-spec" {...register("spec_match")} /></Field>
      </div>
      <Field label="Payment terms" htmlFor="sq-terms"><Input id="sq-terms" {...register("payment_terms")} /></Field>
      <Field label="Specification deviation" htmlFor="sq-dev"><Textarea id="sq-dev" rows={2} {...register("spec_deviation")} /></Field>
      <Field label="Review note" htmlFor="sq-note" required hint="Stored in the audit log and against each corrected field." error={errors.note?.message}>
        <Textarea id="sq-note" rows={2} aria-invalid={!!errors.note} {...register("note")} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => reset(initial(q))} disabled={review.isPending}>Discard changes</Button>
        <SubmitButton type="submit" pending={review.isPending}>Save review and re-check</SubmitButton>
      </div>
    </form>
  );
}
