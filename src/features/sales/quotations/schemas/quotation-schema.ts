import { z } from "zod";

const money = z
  .string()
  .trim()
  .min(1, "Enter a unit price")
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v), "Use a number with up to 4 decimals")
  .refine((v) => Number(v) > 0, "Unit price must be greater than 0");

/** UI-SA-06 validation: unit price > 0; validity 1–90 days. Amounts and totals are computed by the server on save. */
export const quotationSchema = z.object({
  payment_terms: z.string().trim().max(500),
  delivery_terms: z.string().trim().max(500),
  notes: z.string().max(4000),
  exclusions: z.string().max(4000),
  validity_days: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v), "Whole days only")
    .refine((v) => Number(v) >= 1 && Number(v) <= 90, "Validity must be 1 to 90 days"),
  lines: z.array(
    z.object({
      line_no: z.number(),
      unit_price: z.union([z.literal(""), money]),
      qty: z.string().trim().refine((v) => v === "" || (/^\d+(\.\d{1,3})?$/.test(v) && Number(v) > 0), "Quantity must be a number greater than 0"),
      promised_date: z.string(),
    }),
  ),
});
export type QuotationValues = z.infer<typeof quotationSchema>;
