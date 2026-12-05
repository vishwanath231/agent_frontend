import { useState } from "react";
import { FileDown, ShieldAlert, ShieldCheck } from "lucide-react";
import type { Conflict, SupplierQuotation } from "@/api/types";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDateTime } from "@/utils/date";
import { agentName } from "@/lib/agents";
import { useReviewSupplierQuote, type SqPatchBody } from "../../api/procurement-queries";

/** An SQ-0 review reason as stored by the server (supplier_quotations.conflicts, guard "SQ0/…"). */
export interface GuardReason extends Conflict {
  code: string;
  fingerprint: string;
  blocking?: boolean;
  guard: string;
  locator?: string;
  carried?: boolean;
  resolved?: GuardResolution;
  void_resolutions?: (GuardResolution & { voided?: string })[];
}
export interface GuardResolution {
  kind?: string;
  by?: string;
  at?: string;
  note?: string;
  evidence?: { artifact_id?: string; filename?: string; sha256?: string };
  corrected?: Record<string, string>;
}

export const isGuardReason = (c: unknown): c is GuardReason =>
  typeof c === "object" && c !== null && typeof (c as GuardReason).guard === "string" && (c as GuardReason).guard.startsWith("SQ0")
  && typeof (c as GuardReason).fingerprint === "string";
export const guardReasons = (q: SupplierQuotation): GuardReason[] => (q.conflicts ?? []).filter(isGuardReason);

export const REASON_LABELS: Record<string, string> = {
  DISCOUNT_UNSUPPORTED: "Discount or rebate stated",
  SHARED_CHARGE_UNALLOCATED: "Charge shared by several lines",
  CHARGE_UNCLASSIFIED: "Charge not captured",
  UOM_MISMATCH: "Unit differs from the RFQ",
  QTY_BASIS_MISMATCH: "Quantity basis differs from the RFQ",
  MULTI_LINE_DOCUMENT: "Several priced lines",
};

type CorrField = "unit_price" | "qty" | "uom" | "freight" | "other_charges" | "tax_amount" | "total";
const FIELD_LABELS: Record<CorrField, string> = {
  unit_price: "Net unit price (₹)", qty: "Quantity", uom: "Unit", freight: "Freight (₹)", other_charges: "Other charges (₹)",
  tax_amount: "Tax amount (₹)", total: "Quoted total (₹)",
};
const NUMERIC: CorrField[] = ["unit_price", "qty", "freight", "other_charges", "tax_amount", "total"];

/** Mirrors the server rule (quote_guard.REQUIRED_CORRECTIONS): the server is the authority and re-checks everything. */
export function requiredCorrections(r: GuardReason): CorrField[] {
  switch (r.code) {
    case "DISCOUNT_UNSUPPORTED": return ["unit_price"];
    case "UOM_MISMATCH": return ["uom", "unit_price"];
    case "QTY_BASIS_MISMATCH": return ["qty", "unit_price"];
    case "SHARED_CHARGE_UNALLOCATED":
    case "CHARGE_UNCLASSIFIED": return r.field === "freight" || r.field === "other_charges" ? [r.field] : ["unit_price", "total"];
    default: return ["unit_price"];
  }
}

const ACCEPT = ".pdf,.xlsx,.txt,.eml";
const MAX_BYTES = 10 * 1024 * 1024;

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error ?? new Error("The evidence file could not be read."));
    r.readAsDataURL(file);
  });
}

function currentValue(q: SupplierQuotation, f: CorrField): string {
  const v = (q as unknown as Record<string, unknown>)[f];
  return v == null ? "" : String(v);
}

/**
 * SQ-0 review reasons (SQ0/2): what the guard found, who resolved what with which evidence, and the only way to resolve a
 * reason — the supplier's corrected or clarifying document plus the corrected values it states. A note alone is refused
 * by the server; changing the values later re-opens the reason.
 */
export function SqGuardReview({ q, canWrite }: { q: SupplierQuotation; canWrite: boolean }) {
  const reasons = guardReasons(q);
  const open = reasons.filter((r) => r.blocking && !r.resolved);
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = open.filter((r) => picked.includes(r.fingerprint));
  const need = Array.from(new Set(chosen.flatMap(requiredCorrections)));
  const [values, setValues] = useState<Partial<Record<CorrField, string>>>({});
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const review = useReviewSupplierQuote(q.id);
  if (!reasons.length) return null;

  const val = (f: CorrField) => values[f] ?? currentValue(q, f);
  const frozen = q.status === "superseded";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!chosen.length) return setError("Select the review reason(s) the evidence resolves.");
    if (!file) return setError("Upload the supplier's corrected or clarifying document.");
    if (file.size > MAX_BYTES) return setError("The evidence document is larger than 10 MB.");
    if (note.trim().length < 5) return setError("Say what the evidence shows (at least 5 characters).");
    const missing = need.filter((f) => !val(f).trim());
    if (missing.length) return setError(`Enter the corrected ${missing.map((f) => FIELD_LABELS[f].toLowerCase()).join(", ")}.`);
    const bad = need.filter((f) => NUMERIC.includes(f) && !/^\d+(\.\d{1,4})?$/.test(val(f).trim()));
    if (bad.length) return setError(`Enter numbers for ${bad.map((f) => FIELD_LABELS[f].toLowerCase()).join(", ")}.`);
    const body: SqPatchBody = { note: note.trim(), resolve: chosen.map((r) => r.fingerprint),
      evidence: { filename: file.name, content_type: file.type || "application/octet-stream", content_b64: await toBase64(file) } };
    for (const f of need) (body as unknown as Record<string, string>)[f] = val(f).trim();
    for (const f of ["tax_amount", "total"] as const) if (!need.includes(f) && values[f]?.trim()) body[f] = values[f]!.trim();
    try {
      await review.mutateAsync({ body, rowVersion: q.row_version });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The server refused the resolution.");
    }
  };

  return (
    <Panel id="sq-guard" title="Review reasons (SQ-0)" description="Found by the supplier-quotation safety guard. While a reason is open, this quotation is not scored, ranked or recommended.">
      <ul className="grid gap-3" aria-label="Review reasons">
        {reasons.map((r) => (
          <li key={r.fingerprint} className="rounded-md border border-hairline px-3 py-2.5 text-[0.8125rem]">
            <div className="flex flex-wrap items-center gap-2">
              {r.resolved ? <ShieldCheck aria-hidden className="size-4 text-success" /> : <ShieldAlert aria-hidden className="size-4 text-warning" />}
              <span className="font-medium">{REASON_LABELS[r.code] ?? r.code}</span>
              <span className="font-mono text-support text-subtle-foreground">{r.code}</span>
              {r.blocking ? (r.resolved ? <Pill tone="success">Resolved with evidence</Pill> : <Pill tone="danger">Open</Pill>) : <Pill tone="info">Information</Pill>}
              {r.carried && !r.resolved && <Pill tone="warning">Raised earlier, stays until resolved</Pill>}
            </div>
            {r.note && <p className="mt-1 text-muted-foreground">{r.note}</p>}
            {Array.isArray(r.values) && r.values.length > 0 && (
              <div className="mt-1.5"><span className="text-label text-muted-foreground">In the source{r.locator ? ` (${r.locator})` : ""}: </span>
                <UntrustedText text={String(r.values[0])} label={null} maxHeight="5rem" /></div>
            )}
            {r.resolved && (
              <div className="mt-2 rounded border border-success/25 bg-success-subtle px-2.5 py-2">
                Resolved by {agentName(r.resolved.by ?? "")}{r.resolved.at ? ` on ${formatDateTime(r.resolved.at)}` : ""}: {r.resolved.note}
                {r.resolved.corrected && Object.keys(r.resolved.corrected).length > 0 && (
                  <div className="mt-0.5 text-support">Corrected: {Object.entries(r.resolved.corrected).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(" · ")}</div>
                )}
                {r.resolved.evidence?.artifact_id && (
                  <a className="mt-1 inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline" href={`/api/v1/artifacts/${r.resolved.evidence.artifact_id}`} download>
                    <FileDown aria-hidden className="size-3.5" /> Evidence: {r.resolved.evidence.filename ?? r.resolved.evidence.artifact_id}
                  </a>
                )}
              </div>
            )}
            {(r.void_resolutions ?? []).map((v, i) => (
              <p key={i} className="mt-1 text-support text-subtle-foreground">Earlier resolution by {agentName(v.by ?? "")} voided: {v.voided}</p>
            ))}
          </li>
        ))}
      </ul>

      {canWrite && !frozen && open.length > 0 && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-hairline pt-4" noValidate aria-label="Resolve review reasons with evidence">
          <InlineWarning tone="info">
            A note alone cannot clear a review reason. Upload the supplier&apos;s corrected or clarifying document (not the original quotation) and enter the corrected values it states; the server checks that each corrected number appears in the document. Changing these values later re-opens the reason. Excluding a quotation from the comparison needs an approved business rule (Q-14) and is not available.
          </InlineWarning>
          <fieldset className="grid gap-2">
            <legend className="text-label text-muted-foreground">Reasons this evidence resolves</legend>
            {open.map((r) => (
              <label key={r.fingerprint} className="flex items-start gap-2 text-[0.8125rem]">
                <Checkbox checked={picked.includes(r.fingerprint)} aria-label={`${REASON_LABELS[r.code] ?? r.code}: ${String(r.values?.[0] ?? "")}`}
                  onCheckedChange={(on) => setPicked((p) => (on ? [...p, r.fingerprint] : p.filter((x) => x !== r.fingerprint)))} />
                <span><span className="font-medium">{REASON_LABELS[r.code] ?? r.code}</span> <span className="text-muted-foreground">({requiredCorrections(r).map((f) => FIELD_LABELS[f].toLowerCase()).join(", ")})</span></span>
              </label>
            ))}
          </fieldset>
          {need.length > 0 && (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
              {[...need, ...(["tax_amount", "total"] as CorrField[]).filter((f) => !need.includes(f))].map((f) => (
                <Field key={f} label={FIELD_LABELS[f]} htmlFor={`sqg-${f}`} required={need.includes(f)} hint={need.includes(f) ? "As stated in the evidence" : "Optional"}>
                  <Input id={`sqg-${f}`} inputMode={f === "uom" ? "text" : "decimal"} className="tabular" value={val(f)}
                    onChange={(e) => setValues((s) => ({ ...s, [f]: e.target.value }))} />
                </Field>
              ))}
            </div>
          )}
          <Field label="Evidence document" htmlFor="sqg-evidence" required hint="PDF, Excel, text or e-mail file from the supplier, up to 10 MB">
            <Input id="sqg-evidence" type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="What the evidence shows" htmlFor="sqg-note" required hint="Stored in the audit log with the evidence.">
            <Textarea id="sqg-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {error && <p role="alert" className="text-[0.8125rem] text-danger">{error}</p>}
          <div className="flex justify-end">
            <SubmitButton type="submit" pending={review.isPending}>Resolve with evidence</SubmitButton>
          </div>
        </form>
      )}
    </Panel>
  );
}
