import { useEffect, useMemo, useState } from "react";
import { PdfPreview } from "@/components/shared/pdf-preview";
import { Link, useParams } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, FileText, RotateCw, Save, Send } from "lucide-react";
import type { Quotation } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { HashDisplay } from "@/components/shared/hash-display";
import { DataGaps, InlineWarning } from "@/components/shared/data-gaps";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatInr } from "@/utils/currency";
import { formatDate, formatDateTime } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useUrlState } from "@/hooks/use-url-state";
import { useEnquiry, useFollowups, usePatchQuotation, useQuotation, useRetryQuotationSend, useSubmitQuotation, type QuotationPatchBody } from "../../api/sales-queries";
import { AvailabilityPanel } from "../../components/availability-panel";
import { InternalCostDrawer } from "../components/internal-cost-drawer";
import { QuotationFollowups, followupsOf } from "../components/quotation-followups";
import { quotationSchema, type QuotationValues } from "../schemas/quotation-schema";
import { agentName } from "@/lib/agents";

const LOCKED = new Set(["won", "lost", "expired"]);
const TAB_KEYS = ["tab"] as const;
const SUBMITTABLE_BLOCK = new Set(["pending_approval", "sent", "won", "lost", "expired"]);

const flagText = (f: Quotation["policy_flags"][number]) => (typeof f === "string" ? f : [f.code, f.detail].filter(Boolean).join(": "));

/**
 * UI-SA-06 Quote builder: header and lines form, server-computed totals, PDF preview, policy chips, internal drawer.
 * Stage 3: the quotation's follow-ups (UI-SA-08, formerly /sales/communications) are its Follow-ups tab (`?tab=followups`).
 */
export function QuoteBuilderPage() {
  const { id = "" } = useParams();
  const q = useQuotation(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <QuoteBuilder q={q.data} refetch={() => void q.refetch()} fetching={q.isFetching} />;
}

function toValues(q: Quotation): QuotationValues {
  return {
    payment_terms: q.payment_terms ?? "",
    delivery_terms: q.delivery_terms ?? "",
    notes: q.notes ?? "",
    exclusions: q.exclusions ?? "",
    validity_days: String(q.validity_days ?? 30),
    lines: (q.lines ?? []).map((l) => ({ line_no: l.line_no, unit_price: l.unit_price ?? "", qty: l.qty ?? "", promised_date: l.promised_date ?? "" })),
  };
}

function QuoteBuilder({ q, refetch, fetching }: { q: Quotation; refetch: () => void; fetching: boolean }) {
  const { can } = useAuth();
  const write = can("sales.write") && !LOCKED.has(q.status);
  const patch = usePatchQuotation(q.id);
  const submit = useSubmitQuotation(q.id);
  const retry = useRetryQuotationSend(q.id);
  const enquiry = useEnquiry(q.enquiry_id);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [u, setU] = useUrlState(TAB_KEYS);
  const pageTab = u.tab === "followups" ? "followups" : "quote";
  const fups = useFollowups();
  const form = useForm<QuotationValues>({ resolver: zodResolver(quotationSchema), defaultValues: toValues(q) });
  const lines = useFieldArray({ control: form.control, name: "lines" });
  // Keep the form in step with server truth after saves / background refreshes (unless the user has unsaved edits).
  useEffect(() => {
    if (!form.formState.isDirty) form.reset(toValues(q));
  }, [q.row_version]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = form.formState.isDirty;
  const flags = q.policy_flags ?? [];
  const byLine = useMemo(() => new Map((q.lines ?? []).map((l) => [l.line_no, l])), [q.lines]);

  const save = form.handleSubmit(async (v) => {
    const d = form.formState.dirtyFields;
    const body: QuotationPatchBody = {};
    if (d.payment_terms) body.payment_terms = v.payment_terms;
    if (d.delivery_terms) body.delivery_terms = v.delivery_terms;
    if (d.notes) body.notes = v.notes;
    if (d.exclusions) body.exclusions = v.exclusions;
    if (d.validity_days) body.validity_days = Number(v.validity_days);
    const changed = v.lines
      .map((l, i) => ({ l, dl: d.lines?.[i] }))
      .filter(({ dl }) => dl && (dl.unit_price || dl.qty || dl.promised_date))
      .map(({ l, dl }) => ({
        line_no: l.line_no,
        ...(dl?.unit_price && l.unit_price ? { unit_price: l.unit_price } : {}),
        ...(dl?.qty && l.qty ? { qty: l.qty } : {}),
        ...(dl?.promised_date ? { promised_date: l.promised_date } : {}),
      }));
    if (changed.length) body.lines = changed;
    const r = await patch.mutateAsync({ body, rowVersion: q.row_version });
    form.reset(toValues(r));
  });

  return (
    <Page wide>
      <PageHeader
        title={<>{q.id} <span className="text-muted-foreground">v{q.version}</span></>}
        screenId="UI-SA-06"
        description={q.customer_name ?? q.customer_id ?? "Customer not matched"}
        meta={
          <>
            <StatusBadge status={q.status} />
            {q.partial && <Pill tone="warning">Partial quote</Pill>}
            <span>Enquiry <RecordLink id={q.enquiry_id} /></span>
            {q.approval_id && <span>Approval <RecordLink id={q.approval_id} /></span>}
            {q.sent_at && <span>Sent {formatDateTime(q.sent_at)}</span>}
            <HashDisplay hash={q.content_hash} />
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={refetch} disabled={fetching} aria-label="Refresh"><RotateCw aria-hidden className={fetching ? "animate-spin" : undefined} /></Button>
            {q.status === "approved" && can("sales.write") && (
              <SubmitButton variant="outline" pending={retry.isPending} onClick={() => retry.mutate()}><RotateCw aria-hidden /> Retry send</SubmitButton>
            )}
            {write && (
              <SubmitButton variant="outline" pending={patch.isPending} pendingLabel="Saving" disabled={!dirty} onClick={() => void save()}>
                <Save aria-hidden /> Save{q.status === "sent" ? " as new version" : ""}
              </SubmitButton>
            )}
            {write && !SUBMITTABLE_BLOCK.has(q.status) && (
              <Button onClick={() => setConfirmSubmit(true)} disabled={dirty || submit.isPending}>
                <Send aria-hidden /> Submit for approval
              </Button>
            )}
          </>
        }
      />

      <Tabs value={pageTab} onValueChange={(v) => setU({ tab: v === "quote" ? null : v })}>
        <TabsList className="mb-2">
          <TabsTrigger value="quote">Quotation</TabsTrigger>
          <TabsTrigger value="followups">Follow-ups ({followupsOf(fups.data?.items, q.id).length})</TabsTrigger>
        </TabsList>
        {/* Kept mounted while hidden so unsaved edits survive a look at the follow-ups. */}
        <TabsContent value="quote" forceMount className="data-[state=inactive]:hidden">
      {flags.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-1.5" aria-label="Policy checks">
          <span className="mr-1 text-label text-subtle-foreground">Policy checks</span>
          {flags.map((f, i) => <Pill key={i} tone="warning">{flagText(f)}</Pill>)}
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-1.5"><span className="mr-1 text-label text-subtle-foreground">Policy checks</span><Pill tone="success">No policy flags</Pill></div>
      )}
      {q.status === "pending_approval" && write && <InlineWarning className="mb-4">This version is waiting for approval. Saving a change creates a new draft and supersedes the pending approval.</InlineWarning>}
      {q.status === "sent" && write && <InlineWarning tone="info" className="mb-4">This quotation was sent. Saving a change creates version {q.version + 1}, which needs a new approval before it can be sent.</InlineWarning>}
      {dirty && <InlineWarning tone="info" className="mb-4">You have unsaved changes. Amounts, tax and totals are recalculated by the server when you save.</InlineWarning>}
      <DataGaps className="mb-4" missing={q.gaps} missingLabel="Gaps in this draft" />

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Form {...form}>
          <form onSubmit={save} className="grid min-w-0 grid-cols-1 content-start gap-4" noValidate>
            <Panel title="Lines" flush>
              <div className="overflow-x-auto">
                <table className="w-full text-[0.8125rem]">
                  <thead className="bg-surface-secondary text-left text-[0.75rem] text-subtle-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">#</th>
                      <th scope="col" className="px-3 py-2 font-medium">Item / description</th>
                      <th scope="col" className="w-28 px-3 py-2 text-right font-medium">Qty</th>
                      <th scope="col" className="w-36 px-3 py-2 text-right font-medium">Unit price (₹)</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
                      <th scope="col" className="w-40 px-3 py-2 font-medium">Promised</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {lines.fields.map((f, i) => {
                      const l = byLine.get(f.line_no);
                      return (
                        <tr key={f.id} className="align-top">
                          <td className="px-3 py-2.5 text-muted-foreground tabular">{f.line_no}</td>
                          <td className="max-w-[20rem] px-3 py-2.5">
                            <div className="font-medium">{l?.item_id ?? <span className="text-warning">Item not identified</span>}</div>
                            <div className="text-support text-muted-foreground">{l?.description}</div>
                            {l?.gap && <div className="text-support text-warning">{l.gap}</div>}
                            {l?.earliest_finish && <div className="text-support text-muted-foreground">Earliest finish {formatDate(l.earliest_finish)}</div>}
                          </td>
                          <td className="px-3 py-2">
                            <FormField control={form.control} name={`lines.${i}.qty`} render={({ field }) => (
                              <FormItem>
                                <FormControl><Input aria-label={`Line ${f.line_no} quantity${l?.uom ? ` in ${l.uom}` : ""}`} disabled={!write} inputMode="decimal" className="h-8 text-right tabular" {...field} /></FormControl>
                                <div className="text-right text-support text-muted-foreground">{l?.uom ?? "(unit missing)"}</div>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </td>
                          <td className="px-3 py-2">
                            <FormField control={form.control} name={`lines.${i}.unit_price`} render={({ field }) => (
                              <FormItem>
                                <FormControl><Input aria-label={`Line ${f.line_no} unit price`} disabled={!write || !l?.item_id} inputMode="decimal" className="h-8 text-right tabular" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </td>
                          <td className={cn("px-3 py-2.5 text-right tabular", form.formState.dirtyFields.lines?.[i] && "text-muted-foreground")}>
                            {formatInr(l?.amount)}
                            {form.formState.dirtyFields.lines?.[i] && <div className="text-support">updates on save</div>}
                          </td>
                          <td className="px-3 py-2">
                            <FormField control={form.control} name={`lines.${i}.promised_date`} render={({ field }) => (
                              <FormItem>
                                <FormControl><Input type="date" aria-label={`Line ${f.line_no} promised date`} disabled={!write} className="h-8" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t bg-surface-secondary/50 text-[0.8125rem]">
                    <tr><td colSpan={4} className="px-3 py-1.5 text-right text-subtle-foreground">Subtotal</td><td className="px-3 py-1.5 text-right tabular">{formatInr(q.subtotal)}</td><td /></tr>
                    <tr><td colSpan={4} className="px-3 py-1.5 text-right text-subtle-foreground">GST</td><td className="px-3 py-1.5 text-right tabular">{formatInr(q.tax_total)}</td><td /></tr>
                    <tr className="font-semibold"><td colSpan={4} className="px-3 py-2 text-right">Grand total</td><td className="px-3 py-2 text-right tabular">{formatInr(q.grand_total)}</td><td /></tr>
                  </tfoot>
                </table>
              </div>
              <p className="border-t px-4 py-2 text-support text-muted-foreground">Prices come from the price list or the finance system's suggestion; changing a price below the margin policy opens an AP-DISC requirement. Totals are server-computed.</p>
            </Panel>

            <Panel title="Terms">
              <div className="grid gap-4 md:grid-cols-2">
                <FormField control={form.control} name="validity_days" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Validity (days)</FormLabel>
                    <FormControl><Input disabled={!write} inputMode="numeric" className="tabular" {...field} /></FormControl>
                    <p className="text-support text-muted-foreground">Valid until {formatDate(q.valid_until)}</p>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="payment_terms" render={({ field }) => (
                  <FormItem><FormLabel>Payment terms</FormLabel><FormControl><Input disabled={!write} {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="delivery_terms" render={({ field }) => (
                  <FormItem className="md:col-span-2"><FormLabel>Delivery terms</FormLabel><FormControl><Input disabled={!write} {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea disabled={!write} rows={3} {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="exclusions" render={({ field }) => (
                  <FormItem><FormLabel>Exclusions</FormLabel><FormControl><Textarea disabled={!write} rows={3} {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            </Panel>
            {can("sales.cost_view") && <InternalCostDrawer q={q} />}
          </form>
        </Form>

        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Tabs defaultValue="pdf">
            <TabsList>
              <TabsTrigger value="pdf">PDF preview</TabsTrigger>
              <TabsTrigger value="availability">Availability</TabsTrigger>
              <TabsTrigger value="versions">Versions ({q.revision_history.length + 1})</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>
            <TabsContent value="pdf" className="mt-3">
              <Panel
                flush
                title="Customer PDF"
                description={q.pdf_artifact_id ? "Rendered by the server from the saved version" : undefined}
                actions={q.pdf_artifact_id ? <Button variant="ghost" size="sm" asChild><a href={`/api/v1/sales/quotations/${q.id}/pdf`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Open</a></Button> : undefined}
              >
                {q.pdf_artifact_id ? (
                  <PdfPreview title={`PDF preview of ${q.id} version ${q.version}`} url={`/api/v1/sales/quotations/${q.id}/pdf`} version={q.row_version} className="rounded-b-lg" />
                ) : (
                  <div className="grid h-60 place-items-center text-[0.8125rem] text-muted-foreground"><span className="flex items-center gap-2"><FileText aria-hidden className="size-4" /> No PDF yet. It is rendered when the draft is saved.</span></div>
                )}
              </Panel>
            </TabsContent>
            <TabsContent value="availability" className="mt-3 grid gap-3">
              {enquiry.isLoading ? <DetailSkeleton /> : enquiry.data?.lines.map((l) => (
                <AvailabilityPanel key={l.id} envelope={l.availability} supply={l.supply} lineLabel={`Line ${l.line_no} · ${l.item_id ?? "item not matched"}`} compact />
              ))}
            </TabsContent>
            <TabsContent value="versions" className="mt-3">
              <Panel title="Version history">
                <ol className="grid gap-2 text-[0.8125rem]">
                  <li className="flex flex-wrap items-center gap-2"><span className="font-medium">v{q.version}</span><StatusBadge status={q.status} /><span className="text-muted-foreground">current</span><HashDisplay hash={q.content_hash} /></li>
                  {[...q.revision_history].reverse().map((r, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">v{String(r.version ?? "?")}</span>
                      {typeof r.status === "string" && <StatusBadge status={r.status} />}
                      <span className="text-muted-foreground">{r.at ? formatDateTime(r.at) : ""}{r.by ? ` · ${agentName(r.by)}` : ""}</span>
                      {typeof r.hash === "string" && <HashDisplay hash={r.hash} />}
                    </li>
                  ))}
                </ol>
              </Panel>
            </TabsContent>
            <TabsContent value="activity" className="mt-3">
              <Panel title="Activity"><EntityHistory entityIds={[q.id, q.approval_id]} filterable /></Panel>
            </TabsContent>
          </Tabs>
          <Panel title="Recipient">
            <KeyValueList items={[["To", q.contact_email ?? <span key="m" className="text-warning">No recipient on record</span>], ["Currency", q.currency], ["Workflow", <RecordLink key="w" id={q.workflow_id} type="workflow" />], ["Sent message", <RecordLink key="s" id={q.sent_message_id} type="mail_message" />]]} />
          </Panel>
          <p className="text-support text-muted-foreground">
            Submitting runs the commercial checks and opens AP-QUO-SEND (and AP-DISC when margin is below policy). Nothing is sent to the customer until an approver approves this exact version. <Link className="text-primary hover:underline" to="/platform/approvals">Approval queue</Link>
          </p>
        </div>
      </div>
        </TabsContent>
        <TabsContent value="followups">
          <QuotationFollowups quotationId={q.id} />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmSubmit}
        onOpenChange={setConfirmSubmit}
        title={`Submit ${q.id} v${q.version} for approval?`}
        description={<>The backend re-runs credit, margin, date and mandatory-field checks and creates the approval for version {q.version} (hash <code className="font-mono">{q.content_hash?.slice(0, 12)}</code>). The quotation is not sent until it is approved.</>}
        confirmLabel="Submit for approval"
        pending={submit.isPending}
        onConfirm={() => submit.mutateAsync()}
      />
    </Page>
  );
}
