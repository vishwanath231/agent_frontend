import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Opportunity } from "@/api/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SubmitButton } from "@/components/feedback/submit-button";
import { humanize } from "@/components/shared/status-badge";
import { useSetStage } from "../../api/sales-queries";

/** Stage rules as published by the backend (app/agents/sales/service.py). Used only to offer valid moves; the API enforces. */
export const STAGE_TRANSITIONS: Record<string, string[]> = {
  new: ["qualified", "quoted", "lost"],
  qualified: ["quoted", "lost"],
  quoted: ["negotiation", "won", "lost"],
  negotiation: ["quoted", "won", "lost"],
  won: [],
  lost: [],
};
export const LOST_REASONS = ["price", "delivery", "specification", "competitor", "project_cancelled", "no_response", "other"];

const schema = z
  .object({
    stage: z.string().min(1, "Choose the new stage"),
    lost_reason: z.string(),
    lost_detail: z.string(),
    competitor: z.string(),
    customer_po_ref: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.stage === "lost" && !v.lost_reason) ctx.addIssue({ code: "custom", path: ["lost_reason"], message: "A lost reason is required (SA-BR-10)" });
    if (v.stage === "won" && !v.customer_po_ref.trim()) ctx.addIssue({ code: "custom", path: ["customer_po_ref"], message: "Enter the customer's PO reference to record the order" });
  });
type Values = z.infer<typeof schema>;

export function StageDialog({ opportunity, target, onClose }: { opportunity: Opportunity | null; target?: string | null; onClose: () => void }) {
  const m = useSetStage();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { stage: "", lost_reason: "", lost_detail: "", competitor: "", customer_po_ref: "" } });
  useEffect(() => {
    if (opportunity) form.reset({ stage: target ?? "", lost_reason: "", lost_detail: "", competitor: opportunity.competitor ?? "", customer_po_ref: "" });
  }, [opportunity, target, form]);
  if (!opportunity) return null;
  const allowed = STAGE_TRANSITIONS[opportunity.stage] ?? [];
  const stage = form.watch("stage");
  const submit = form.handleSubmit(async (v) => {
    await m.mutateAsync({
      id: opportunity.id,
      rowVersion: opportunity.row_version,
      body: {
        stage: v.stage,
        ...(v.stage === "lost" ? { lost_reason: v.lost_reason, lost_detail: v.lost_detail || undefined, competitor: v.competitor || undefined } : {}),
        ...(v.stage === "won" ? { customer_po_ref: v.customer_po_ref.trim() } : {}),
      },
    });
    onClose();
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !m.isPending && onClose()}>
      <DialogContent className="sm:max-w-[31.25rem]">
        <DialogHeader>
          <DialogTitle>Move {opportunity.id}</DialogTitle>
          <DialogDescription>
            Currently <strong>{humanize(opportunity.stage)}</strong>. {stage === "won" ? "Recording an order confirms the demand for procurement and cancels open follow-ups." : "Only valid moves are offered."}
          </DialogDescription>
        </DialogHeader>
        {allowed.length === 0 ? (
          <p className="text-[0.8125rem] text-muted-foreground">This opportunity is closed. No further stage changes are possible.</p>
        ) : (
          <Form {...form}>
            <form onSubmit={submit} className="grid gap-4" noValidate>
              <FormField control={form.control} name="stage" render={({ field }) => (
                <FormItem>
                  <FormLabel>New stage</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Choose stage" /></SelectTrigger></FormControl>
                    <SelectContent>{allowed.map((s) => <SelectItem key={s} value={s}>{humanize(s)}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              {stage === "lost" && (
                <>
                  <FormField control={form.control} name="lost_reason" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lost reason</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Choose reason" /></SelectTrigger></FormControl>
                        <SelectContent>{LOST_REASONS.map((r) => <SelectItem key={r} value={r}>{humanize(r)}</SelectItem>)}</SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="competitor" render={({ field }) => (
                    <FormItem><FormLabel>Competitor (optional)</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="lost_detail" render={({ field }) => (
                    <FormItem><FormLabel>Detail (optional)</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl></FormItem>
                  )} />
                </>
              )}
              {stage === "won" && (
                <FormField control={form.control} name="customer_po_ref" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer PO reference</FormLabel>
                    <FormControl><Input {...field} placeholder="e.g. KMS/PO/2026/1187" /></FormControl>
                    <FormDescription>A sales order reference is assigned by the backend.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} disabled={m.isPending}>Cancel</Button>
                <SubmitButton type="submit" pending={m.isPending} variant={stage === "lost" ? "destructive" : "default"}>{stage ? `Move to ${humanize(stage)}` : "Move"}</SubmitButton>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
