import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { GitCompareArrows, Plus, RotateCw, Send, Timer, Trash2 } from "lucide-react";
import type { Rfq, RfqSupplier } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { HashDisplay } from "@/components/shared/hash-display";
import { InlineWarning } from "@/components/shared/data-gaps";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { SupplierCombobox } from "@/components/forms/item-combobox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { ThreadView } from "@/features/platform/mail/components/thread-view";
import { EmptyState } from "@/components/feedback/states";
import { useUrlState } from "@/hooks/use-url-state";
import { useUrlTab } from "@/hooks/use-url-tab";
import { cn } from "@/lib/utils";
import { SupplierFollowupsPanel } from "../../communications/components/supplier-followups";
import { ComparisonSummary } from "../../comparison/components/comparison-summary";
import { formatDate, formatDateTimeShort } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useAddRfqSupplier, useCloseCollection, useRemoveRfqSupplier, useRetryRfqSend, useRfq, useSubmitRfq, useSupplierLookup } from "../../api/procurement-queries";

const TABS = ["suppliers", "quotes", "comparison", "reminders", "emails", "activity"] as const;
const KEYS = ["fup", "thread"] as const;

/**
 * UI-PR-06 RFQ page: header, supplier rows, draft preview per supplier, send approval and replies. Stage 3 tabs bring the
 * RFQ's supplier quotes (UI-PR-07), comparison (UI-PR-08), reminders and emails (UI-PR-13) into the record.
 */
export function RfqDetailPage() {
  const { id = "" } = useParams();
  const q = useRfq(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <RfqView r={q.data} />;
}

function RfqView({ r }: { r: Rfq }) {
  const { can } = useAuth();
  const write = can("procurement.write");
  const editable = write && ["draft", "pending_approval"].includes(r.status);
  const submit = useSubmitRfq(r.id);
  const retry = useRetryRfqSend(r.id);
  const close = useCloseCollection(r.id);
  const remove = useRemoveRfqSupplier(r.id);
  const [preview, setPreview] = useState<RfqSupplier | null>(r.suppliers[0] ?? null);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<"submit" | "close" | null>(null);
  const [tab, setTab] = useUrlTab(TABS);
  const [u, setU] = useUrlState(KEYS);
  const unapproved = r.suppliers.filter((s) => !s.approved);
  const shown = r.suppliers.find((s) => s.id === preview?.id) ?? r.suppliers[0] ?? null;
  return (
    <Page>
      <PageHeader
        title={<>{r.id} <span className="text-muted-foreground">v{r.version}</span></>}
        screenId="UI-PR-06"
        meta={<><StatusBadge status={r.status} /><span>PR <RecordLink id={r.pr_id} /></span>{r.approval_id && <span>Send approval <RecordLink id={r.approval_id} /></span>}<HashDisplay hash={r.content_hash} /></>}
        actions={
          <>
            {r.comparison_id && <Button variant="outline" asChild><Link to={`/procurement/comparisons/${r.comparison_id}`}><GitCompareArrows aria-hidden /> Comparison</Link></Button>}
            {write && r.status === "approved" && <SubmitButton variant="outline" pending={retry.isPending} onClick={() => retry.mutate()}><RotateCw aria-hidden /> Retry send</SubmitButton>}
            {write && ["sent", "open"].includes(r.status) && <Button variant="outline" onClick={() => setConfirm("close")}><Timer aria-hidden /> Close collection and compare</Button>}
            {editable && r.status === "draft" && <Button onClick={() => setConfirm("submit")} disabled={!r.suppliers.length}><Send aria-hidden /> Submit for send approval</Button>}
          </>
        }
      />
      {unapproved.length > 0 && <InlineWarning tone="danger" className="mb-4">{unapproved.length} supplier(s) on this RFQ are not approved: {unapproved.map((s) => s.supplier_id).join(", ")}. Each needs an exception reason (PR-BR-06) and selecting one later needs a B3 approval.</InlineWarning>}
      {r.status === "pending_approval" && <InlineWarning tone="info" className="mb-4">Waiting for AP-RFQ-SEND. Changing the supplier list now changes the RFQ hash; the pending approval then has to be requested again.</InlineWarning>}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-2">
          <TabsTrigger value="suppliers">Suppliers &amp; send</TabsTrigger>
          <TabsTrigger value="quotes">Supplier quotes ({r.quotations.length})</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="reminders">Reminders</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="suppliers">
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Request">
            <KeyValueList columns={3} items={[["Item", r.item_id ?? "—"], ["Quantity", formatQty(r.qty, r.uom)], ["Need by", formatDate(r.need_by)], ["Reply due", formatDate(r.due_date)], ["Delivery place", r.delivery_place], ["Specification", r.spec ?? "—"]]} />
            <p className="mt-3 text-support text-muted-foreground">Quantity and specification are copied from the requisition and cannot be edited in the RFQ.</p>
          </Panel>
          <Panel flush title={`Suppliers (${r.suppliers.length})`} actions={editable ? <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus aria-hidden /> Add supplier</Button> : undefined}>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead className="bg-surface-secondary text-left text-[0.75rem] text-subtle-foreground">
                  <tr><th className="px-3 py-2 font-medium">Supplier</th><th className="px-3 py-2 font-medium">Approval</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 font-medium">Sent</th><th className="px-3 py-2 text-right font-medium">Reminders</th><th className="px-3 py-2 font-medium">Reply</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {r.suppliers.map((s) => {
                    const quote = r.quotations.find((x) => x.supplier_id === s.supplier_id);
                    return (
                      <tr key={s.id} className={shown?.id === s.id ? "bg-primary-subtle/40" : undefined}>
                        <td className="px-3 py-2.5"><button type="button" className="text-left hover:underline" onClick={() => setPreview(s)}><span className="block font-medium">{s.supplier_id}</span><span className="block text-support text-subtle-foreground">{s.supplier_name}</span></button>{s.exception_reason && <div className="text-support text-warning">Exception: {s.exception_reason}</div>}</td>
                        <td className="px-3 py-2.5">{s.approved ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Not approved</Pill>}</td>
                        <td className="px-3 py-2.5"><StatusBadge status={s.status} /></td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular text-muted-foreground">{s.sent_at ? formatDateTimeShort(s.sent_at) : "—"}</td>
                        <td className="px-3 py-2.5 text-right tabular">{s.reminders_sent}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">{quote ? <RecordLink id={quote.id} /> : <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-2 py-2">{editable && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${s.supplier_id}`} disabled={remove.isPending} onClick={() => remove.mutate(s.supplier_id)}><Trash2 aria-hidden /></Button>}</td>
                      </tr>
                    );
                  })}
                  {!r.suppliers.length && <tr><td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">No suppliers yet. Add at least one before submitting.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Draft email" description={shown ? `To ${shown.supplier_name}. Sent only after AP-RFQ-SEND approval.` : undefined}>
            {shown ? (
              <div className="grid gap-2">
                <div className="text-[0.8125rem]"><span className="text-muted-foreground">Subject: </span><span className="font-medium">{shown.email_subject ?? "—"}</span></div>
                <UntrustedText text={shown.email_body ?? "No draft text yet."} label="Draft generated from template · shown as text" maxHeight="28rem" />
              </div>
            ) : <p className="text-[0.8125rem] text-muted-foreground">Add a supplier to see the draft.</p>}
          </Panel>
        </div>
      </div>
        </TabsContent>
        <TabsContent value="quotes">
          <Panel title={`Replies received (${r.quotations.length})`} description="Open a reply to see the source beside the extracted values and correct it." flush>
            {r.quotations.length ? (
              <ul className="divide-y divide-hairline text-[0.8125rem]">{r.quotations.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5"><Link className="font-medium text-primary hover:underline" to={`/procurement/quotations/${x.id}`}>{x.id}</Link><span>{x.supplier_name ?? x.supplier_id}</span><StatusBadge status={x.status} /><span className="ml-auto text-muted-foreground">{x.source_type.toUpperCase()}</span></li>)}</ul>
            ) : <p className="px-4 py-6 text-center text-[0.8125rem] text-muted-foreground">No replies yet.</p>}
          </Panel>
        </TabsContent>
        <TabsContent value="comparison"><ComparisonSummary comparisonId={r.comparison_id} /></TabsContent>
        <TabsContent value="reminders">
          <SupplierFollowupsPanel scope={{ rfq_id: r.id }} selectedId={u.fup || null} onSelect={(id) => setU({ fup: id })} emptyDescription="A reminder is drafted for each supplier that has not replied when the reply is due (PR-BR-07)." />
        </TabsContent>
        <TabsContent value="emails"><RfqEmails r={r} selected={u.thread || null} onSelect={(id) => setU({ thread: id })} /></TabsContent>
        <TabsContent value="activity"><Panel title="Activity"><EntityHistory entityIds={[r.id, r.approval_id]} filterable /></Panel></TabsContent>
      </Tabs>

      <AddSupplierDialog rfq={r} open={adding} onOpenChange={setAdding} />
      <ConfirmDialog
        open={confirm === "submit"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Submit ${r.id} for send approval?`}
        description={<>An AP-RFQ-SEND approval is created for this supplier list ({r.suppliers.length} supplier{r.suppliers.length === 1 ? "" : "s"}). Nothing is sent until it is approved.</>}
        confirmLabel="Submit for approval"
        pending={submit.isPending}
        onConfirm={() => submit.mutateAsync()}
      />
      <ConfirmDialog
        open={confirm === "close"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Close the response window now?"
        description={`Suppliers that have not replied are recorded as no response, and the procurement assistant compares the ${r.quotations.length} quote(s) received.`}
        confirmLabel="Close and compare"
        pending={close.isPending}
        onConfirm={() => close.mutateAsync()}
      />
    </Page>
  );
}

/** UI-PR-13 for this RFQ: one mail thread per invited supplier (the RFQ, reminders and the reply). Read-only. */
function RfqEmails({ r, selected, onSelect }: { r: Rfq; selected: string | null; onSelect: (id: string) => void }) {
  const withThread = r.suppliers.filter((s) => s.thread_id);
  const current = withThread.find((s) => s.thread_id === selected) ?? withThread[0];
  if (!withThread.length) return <Panel><EmptyState title="No emails yet" description="Each supplier's thread starts when the approved RFQ is sent." /></Panel>;
  return (
    <div className="grid gap-4 xl:grid-cols-[18.75rem_minmax(0,1fr)]">
      <Panel flush title="Supplier threads">
        <ul className="divide-y divide-hairline">
          {withThread.map((s) => (
            <li key={s.id}>
              <button type="button" aria-current={current?.id === s.id ? "true" : undefined} onClick={() => onSelect(s.thread_id!)}
                className={cn("grid w-full gap-0.5 px-4 py-3 text-left text-[0.8125rem] hover:bg-surface-hover", current?.id === s.id && "bg-accent font-medium shadow-[inset_2px_0_0_0_var(--primary)]")}>
                <span className="font-medium">{s.supplier_name}</span>
                <span className="flex items-center gap-2 text-subtle-foreground"><span className="tabular">{s.supplier_id}</span><StatusBadge status={s.status} className="ml-auto" /></span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="min-w-0">{current?.thread_id && <ThreadView id={current.thread_id} />}</div>
    </div>
  );
}

function AddSupplierDialog({ rfq, open, onOpenChange }: { rfq: Rfq; open: boolean; onOpenChange: (o: boolean) => void }) {
  const add = useAddRfqSupplier(rfq.id);
  const lookup = useSupplierLookup(rfq.item_id);
  const [sid, setSid] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const entry = lookup.data?.suppliers.find((s) => s.supplier_id === sid);
  const needsReason = !!sid && entry ? !entry.approved : false;
  const already = rfq.suppliers.some((s) => s.supplier_id === sid);
  const err = !sid ? "Choose a supplier" : already ? "This supplier is already on the RFQ" : needsReason && reason.trim().length < 5 ? "Unapproved suppliers need an exception reason (PR-BR-06)" : null;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!add.isPending) { onOpenChange(o); if (!o) { setSid(null); setReason(""); setTouched(false); } } }}>
      <DialogContent className="sm:max-w-[32.5rem]">
        <DialogHeader><DialogTitle>Add supplier to {rfq.id}</DialogTitle><DialogDescription>Suppliers set up for {rfq.item_id}. Adding a supplier changes the RFQ hash.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <Field label="Supplier" required error={touched && (!sid || already) ? err : null}>
            <SupplierCombobox itemId={rfq.item_id} value={sid} onChange={setSid} />
          </Field>
          {needsReason && (
            <>
              <InlineWarning tone="danger">This supplier is not approved for {rfq.item_id}. Selecting it later needs an exception approval (band B3).</InlineWarning>
              <Field label="Exception reason" htmlFor="exc" required error={touched ? err : null}>
                <Textarea id="exc" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={add.isPending}>Cancel</Button>
          <SubmitButton pending={add.isPending} onClick={async () => { setTouched(true); if (err) return; await add.mutateAsync({ supplier_id: sid!, exception_reason: needsReason ? reason.trim() : null }); onOpenChange(false); setSid(null); setReason(""); setTouched(false); }}>Add supplier</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
