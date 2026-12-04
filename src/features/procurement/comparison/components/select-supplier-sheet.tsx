import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { Comparison, ComparisonRow } from "@/api/types";
import { ApiError } from "@/api/error-mapper";
import { Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { InlineWarning } from "@/components/shared/data-gaps";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Field } from "@/components/forms/field";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatInr, formatUnitPrice } from "@/utils/currency";
import { cn } from "@/lib/utils";
import { useSelectSupplier } from "../../api/procurement-queries";

const ERR: Record<string, string> = {
  DEMAND_PROVISIONAL: "Demand is still provisional. Selection waits until the customer order is confirmed (OQ-12).",
  QUOTE_NOT_ACCEPTED: "That quotation is not accepted for comparison yet. Resolve it in the review queue first.",
  EXCEPTION_REASON_REQUIRED: "This supplier is not eligible. Give an exception reason (PR-BR-06).",
};

/**
 * UI-PR-09 Supplier selection as a side sheet of the comparison (Stage 3; formerly /procurement/selection/:id). The
 * comparison grid stays visible behind it. Selecting raises AP-SUP-SELECT; no PO is drafted until it is approved, and the
 * server re-checks permission, demand status and eligibility.
 */
export function SelectSupplierSheet({ c, open, onOpenChange }: { c: Comparison; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[30rem] gap-0 p-0 sm:max-w-[30rem]" data-screen-id="UI-PR-09">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>Select supplier · {c.id}</SheetTitle>
          <SheetDescription>Selecting raises an AP-SUP-SELECT approval. A non-eligible supplier needs band B3.</SheetDescription>
        </SheetHeader>
        {open && <SelectionForm key={c.row_version} c={c} />}
      </SheetContent>
    </Sheet>
  );
}

function SelectionForm({ c }: { c: Comparison }) {
  const nav = useNavigate();
  const select = useSelectSupplier(c.id);
  const rows = useMemo(() => [...c.rows].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)), [c.rows]);
  const rec = rows.find((r) => r.recommended);
  const [sq, setSq] = useState<string | null>(rec?.supplier_quotation_id ?? null);
  const [reason, setReason] = useState("");
  const [exception, setException] = useState("");
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const chosen = rows.find((r) => r.supplier_quotation_id === sq) ?? null;
  const overriding = !!chosen && !!rec && chosen.supplier_quotation_id !== rec.supplier_quotation_id;
  const needsException = !!chosen && !chosen.eligible;
  const errors = {
    sq: !chosen ? "Choose a quotation" : null,
    reason: reason.trim().length < 5 ? (overriding ? "Explain why you are not taking the recommendation (at least 5 characters)" : "Give the reason for this selection (at least 5 characters)") : null,
    exception: needsException && exception.trim().length < 5 ? "An exception reason is required for a non-eligible supplier" : null,
  };
  const valid = !errors.sq && !errors.reason && !errors.exception;
  const frozen = ["pending_selection", "selected"].includes(c.status);
  const provisional = c.pr.demand_status !== "confirmed";

  const submit = async () => {
    setServerError(null);
    try {
      const r = await select.mutateAsync({ supplier_quotation_id: chosen!.supplier_quotation_id, reason: reason.trim(), exception_reason: needsException ? exception.trim() : null });
      nav(`/platform/approvals/${r.approval_id}`);
    } catch (e) {
      setConfirm(false);
      setServerError(e instanceof ApiError ? ERR[e.code] ?? e.message : "The selection could not be submitted. Try again.");
    }
  };

  return (
    <div className="scrollbar-thin grid content-start gap-4 overflow-y-auto p-5">
      {frozen && <InlineWarning tone="info">A selection already exists for this comparison{c.selection_approval_id ? <> (approval <RecordLink id={c.selection_approval_id} />)</> : null}. It cannot be changed while it is pending or approved.</InlineWarning>}
      {provisional && <InlineWarning>Demand for {c.pr.id} is {c.pr.demand_status}. The server refuses selection until the order is confirmed, unless the PR was raised manually.</InlineWarning>}
      {serverError && <Alert variant="destructive"><AlertTitle>Selection not submitted</AlertTitle><AlertDescription>{serverError}</AlertDescription></Alert>}
      <fieldset disabled={frozen} className="grid gap-4">
        <legend className="sr-only">Quotation</legend>
        <div role="radiogroup" aria-label="Quotation" className="grid gap-2">
          {rows.map((r) => <Choice key={r.id} r={r} checked={sq === r.supplier_quotation_id} onSelect={() => setSq(r.supplier_quotation_id)} />)}
          {touched && errors.sq && <p className="text-support text-danger">{errors.sq}</p>}
        </div>
        {overriding && <InlineWarning>You are choosing a different supplier from the recommendation ({rec?.columns.supplier ?? rec?.supplier_id}). The reason goes into the approval package.</InlineWarning>}
        <Field label="Reason" htmlFor="sel-reason" required error={touched ? errors.reason : null}>
          <Textarea id="sel-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={touched && !!errors.reason} />
        </Field>
        {needsException && (
          <Field label="Exception reason" htmlFor="sel-exc" required hint={chosen?.ineligible_reason ?? undefined} error={touched ? errors.exception : null}>
            <Textarea id="sel-exc" rows={2} value={exception} onChange={(e) => setException(e.target.value)} aria-invalid={touched && !!errors.exception} />
          </Field>
        )}
        <SubmitButton pending={select.isPending} onClick={() => { setTouched(true); if (valid) setConfirm(true); }}><ShieldCheck aria-hidden /> Submit selection for approval</SubmitButton>
      </fieldset>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Select ${chosen?.columns.supplier ?? chosen?.supplier_id ?? ""}?`}
        description={<>This freezes the comparison and raises AP-SUP-SELECT{needsException ? " in band B3" : ""}. The PO is drafted only after approval.</>}
        confirmLabel="Submit for approval"
        pending={select.isPending}
        onConfirm={submit}
      />
    </div>
  );
}

function Choice({ r, checked, onSelect }: { r: ComparisonRow; checked: boolean; onSelect: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={checked} onClick={onSelect}
      className={cn("flex w-full items-start gap-3 rounded-md border border-hairline px-3 py-2.5 text-left text-[0.8125rem] transition-colors hover:bg-surface-hover", checked && "border-primary bg-primary-subtle/60")}>
      <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-border-strong", checked && "border-primary")}>{checked && <CheckCircle2 aria-hidden className="size-4 text-primary" />}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5"><span className="font-medium">{r.columns.supplier ?? r.supplier_id}</span>{r.recommended && <Pill tone="brand">Recommended</Pill>}{!r.eligible && <Pill tone="danger">Not eligible</Pill>}</span>
        <span className="mt-0.5 block text-muted-foreground tabular">Rank {r.rank ?? "—"} · landed {formatUnitPrice(r.columns.landed_cost)} · total {formatInr(r.columns.total)}</span>
      </span>
    </button>
  );
}
