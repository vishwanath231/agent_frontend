import { z } from "zod";
import { todayIst } from "@/utils/date";

/**
 * Spec UI-SA-03 also asks for a reason when overriding a value extracted with confidence >= 0.9; API-08 (PATCH
 * /enquiries) has no reason field, so the UI cannot store one. Reported as a backend gap; the audit log records the change.
 */
/** UI-SA-03 validation: qty > 0 numeric; UOM from the item master; need-by not in the past. Server re-validates. */
export const enquiryHeaderSchema = z.object({
  customer_id: z.string().min(1, "Select the customer").nullable(),
  contact_email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address")]),
  need_by: z.string().refine((v) => !v || v >= todayIst(), "Need-by cannot be in the past"),
  quote_by: z.string(),
});
export type EnquiryHeaderValues = z.infer<typeof enquiryHeaderSchema>;

export const enquiryLineSchema = z.object({
  item_id: z.string().min(1, "Select an active item from the item master").nullable(),
  qty: z
    .string()
    .trim()
    .min(1, "Enter the quantity")
    .refine((v) => /^\d+(\.\d{1,3})?$/.test(v), "Use a number with up to 3 decimals")
    .refine((v) => Number(v) > 0, "Quantity must be greater than 0"),
  uom: z.string().min(1, "Select the unit"),
});
export type EnquiryLineValues = z.infer<typeof enquiryLineSchema>;
