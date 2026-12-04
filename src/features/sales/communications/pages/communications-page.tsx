import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileCheck2, Save, Send } from "lucide-react";
import type { Followup } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { InlineWarning } from "@/components/shared/data-gaps";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useThread } from "@/features/platform/mail/api/mail-queries";
import { formatDate, formatDateTimeShort, isPastDate, todayIst } from "@/utils/date";
import { cn } from "@/lib/utils";
import { AuthorisationRecordPanel } from "@/features/platform/approvals/components/authorisation-record";
import { useEnquiry, useFollowup, useFollowupAuthorisation, useFollowups, useQuotation, useQuotations, useRequestFollowupApproval, useSaveFollowupDraft, useSendFollowup } from "../../api/sales-queries";

type Tab = "open" | "quotes" | "done";

/** Follow-ups not yet sent or closed (S-2: drafted -> pending_approval -> approved -> sent; failed can be retried). */
const OPEN = ["scheduled", "drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"];
const EDITABLE = ["drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"];

/**
 * UI-SA-08 Customer communication drafts. Follow-ups (T+3/T+7) are drafted by the sales assistant; quotation cover emails go
 * through AP-QUO-SEND. Recipients are fixed by the backend to the quotation's thread contact (no free recipients).
 */
export function SalesCommunicationsPage() {
  const fups = useFollowups();
  const quotes = useQuotations({});
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "open";
  const selectedId = sp.get("id");
  const items = useMemo(() => {
    const all = fups.data?.items ?? [];
    return tab === "done" ? all.filter((f) => !OPEN.includes(f.status)) : all.filter((f) => OPEN.includes(f.status));
  }, [fups.data, tab]);
  const coverDrafts = (quotes.data?.items ?? []).filter((q) => ["draft", "pending_approval", "changes_requested", "approved", "blocked"].includes(q.status));
  const selected = items.find((f) => f.id === selectedId) ?? (tab !== "quotes" ? items[0] : undefined);
  const set = (k: string, v: string | null) => setSp((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });

  return (
    <Page wide>
      <PageHeader title="Communications" screenId="UI-SA-08" description="Outbound customer drafts waiting for review. Every send goes through the backend execution service; nothing is sent from the browser." />
      <Tabs value={tab} onValueChange={(v) => setSp(new URLSearchParams({ tab: v }), { replace: true })} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">Follow-up drafts ({(fups.data?.items ?? []).filter((f) => OPEN.includes(f.status)).length})</TabsTrigger>
          <TabsTrigger value="quotes">Quotation covers ({coverDrafts.length})</TabsTrigger>
          <TabsTrigger value="done">Sent / closed</TabsTrigger>
        </TabsList>
        <TabsContent value={tab}>
      {tab === "quotes" ? (
        <Panel flush title="Quotation cover emails" description="Sent only after AP-QUO-SEND approval of the exact version">
          {quotes.isLoading ? <div className="p-4"><FeedSkeleton /></div> : coverDrafts.length ? (
            <ul className="divide-y">
              {coverDrafts.map((q) => (
                <li key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13px]">
                  <Link to={`/sales/quotations/${q.id}`} className="font-medium text-primary hover:underline tabular">{q.id} v{q.version}</Link>
                  <span className="text-subtle-foreground">{q.customer_name ?? q.customer_id}</span>
                  <StatusBadge status={q.status} />
                  <span className="text-muted-foreground">to {q.contact_email ?? "—"}</span>
                  {q.approval_id && <span className="ml-auto">Approval <RecordLink id={q.approval_id} /></span>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No quotation drafts waiting" />}
        </Panel>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
          <Panel flush title="Drafts" description={tab === "done" ? "History" : "Due date order"}>
            {fups.isLoading ? <div className="p-4"><FeedSkeleton /></div> : fups.error ? <div className="p-4"><ErrorState error={fups.error} onRetry={() => void fups.refetch()} compact /></div> : items.length ? (
              <ul className="scrollbar-thin max-h-[70vh] divide-y overflow-y-auto" role="listbox" aria-label="Follow-up drafts">
                {items.map((f) => (
                  <li key={f.id} role="none">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected?.id === f.id}
                      onClick={() => set("id", f.id)}
                      className={cn("grid w-full gap-0.5 px-4 py-3 text-left text-[13px] hover:bg-surface-hover", selected?.id === f.id && "bg-primary-subtle/60")}
                    >
                      <span className="flex items-center gap-2"><span className="font-medium">{humanize(f.kind)}</span><StatusBadge status={f.status} className="ml-auto" /></span>
                      <span className="text-subtle-foreground tabular">{f.quotation_id} v{f.quotation_version}</span>
                      <span className={cn("text-support tabular", isPastDate(f.due_date) || f.due_date === todayIst() ? "text-warning" : "text-muted-foreground")}>Due {formatDate(f.due_date)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={tab === "done" ? "Nothing sent yet" : "No drafts waiting"} description="Follow-up drafts appear three and seven days after a quotation is sent." />}
          </Panel>
          {selected ? <FollowupEditor key={`${selected.id}:${selected.row_version}`} f={selected} readOnly={tab === "done"} /> : <Panel><EmptyState title="Select a draft" /></Panel>}
        </div>
      )}
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function FollowupEditor({ f, readOnly }: { f: Followup; readOnly: boolean }) {
  const { can } = useAuth();
  const quotation = useQuotation(f.quotation_id);
  const enquiry = useEnquiry(quotation.data?.enquiry_id);
  const thread = useThread(enquiry.data?.thread_id);
  const detail = useFollowup(f.id);
  const auth = useFollowupAuthorisation(f.id);
  const save = useSaveFollowupDraft();
  const requestApproval = useRequestFollowupApproval();
  const send = useSendFollowup();
  const [subject, setSubject] = useState(f.draft_subject ?? "");
  const [body, setBody] = useState(f.draft_body ?? "");
  const [confirm, setConfirm] = useState(false);
  const writer = can("sales.write") && !readOnly;
  const editable = writer && EDITABLE.includes(f.status);
  const dirty = subject !== (f.draft_subject ?? "") || body !== (f.draft_body ?? "");
  const filled = subject.trim().length > 0 && body.trim().length > 0;
  const recipient = detail.data?.to ?? quotation.data?.contact_email;
  const canRequest = writer && !dirty && filled && ["drafted", "changes_requested", "rejected"].includes(f.status);
  const canSend = writer && !dirty && ["approved", "failed"].includes(f.status) && !!detail.data?.content_hash;
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-4">
      <Panel title="Thread context" description="Earlier messages in this customer thread (untrusted content, shown as text)">
        {thread.isLoading || enquiry.isLoading ? <FeedSkeleton rows={2} /> : thread.data?.messages.length ? (
          <ol className="grid gap-3">
            {thread.data.messages.slice(-3).map((m) => (
              <li key={m.id} className="grid gap-1">
                <div className="flex flex-wrap gap-x-3 text-support text-muted-foreground"><span className="font-medium text-foreground">{m.direction === "in" ? m.from_addr : "Our reply"}</span><span>{m.subject}</span><span className="ml-auto tabular">{formatDateTimeShort(m.received_at)}</span></div>
                <UntrustedText text={m.body_text ?? m.snippet} label={null} maxHeight="9rem" />
              </li>
            ))}
          </ol>
        ) : <p className="text-[13px] text-muted-foreground">No thread messages found.</p>}
      </Panel>
      <Panel
        title={`${humanize(f.kind)} · ${f.quotation_id} v${f.quotation_version}`}
        actions={<StatusBadge status={f.status} />}
      >
        <div className="grid gap-4">
          <KeyValueList columns={3} items={[
            ["To", recipient ?? "—"],
            ["Due", formatDate(f.due_date)],
            ["Quotation", <RecordLink key="q" id={f.quotation_id} />],
            ["Message version", <span key="v" className="tabular">{f.content_version}</span>],
            ["Approval", f.approval_id ? <Link key="a" to={`/platform/approvals/${f.approval_id}`} className="text-primary hover:underline tabular">{f.approval_id}</Link> : "—"],
          ]} />
          <Field label="Subject" htmlFor="fup-subject">
            <Input id="fup-subject" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!editable} />
          </Field>
          <Field label="Message" htmlFor="fup-body" hint="Keep figures as drafted; the backend re-checks numbers against the sent quotation.">
            <Textarea id="fup-body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} disabled={!editable} />
          </Field>
          {!readOnly && (
            <InlineWarning tone="info">
              Every customer follow-up needs an approval of the exact message (AP-FUP-SEND) before it can be sent. You may approve your
              own follow-up on the approval screen; the Sales Head can too. Saving a change after approval needs a new approval.
            </InlineWarning>
          )}
          {f.status === "pending_approval" && !dirty && (
            <InlineWarning tone="info">Waiting for approval. Open the approval to review the exact message and decide.</InlineWarning>
          )}
          {f.status === "failed" && <InlineWarning tone="warning">The last send attempt failed. Sending again uses the same approval and never sends twice.</InlineWarning>}
          {writer && (
            <div className="flex flex-wrap justify-end gap-2">
              {editable && dirty && (
                <Button variant="outline" disabled={!filled || save.isPending}
                  onClick={() => void save.mutateAsync({ id: f.id, rowVersion: f.row_version, subject: subject.trim(), body })}>
                  <Save aria-hidden /> Save draft
                </Button>
              )}
              {f.status === "pending_approval" && f.approval_id && !dirty && (
                <Button variant="outline" asChild><Link to={`/platform/approvals/${f.approval_id}`}><FileCheck2 aria-hidden /> Open approval</Link></Button>
              )}
              {canRequest && (
                <Button disabled={requestApproval.isPending} onClick={() => void requestApproval.mutateAsync({ id: f.id })}>
                  <FileCheck2 aria-hidden /> Request approval
                </Button>
              )}
              {["approved", "failed"].includes(f.status) && (
                <Button onClick={() => setConfirm(true)} disabled={!canSend || !recipient}><Send aria-hidden /> Send approved follow-up</Button>
              )}
            </div>
          )}
        </div>
      </Panel>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Send this approved follow-up?"
        description={<>The approved message (version {f.content_version}) will be sent to <strong>{recipient}</strong> in the quotation thread. This cannot be undone.</>}
        confirmLabel="Send follow-up"
        pending={send.isPending}
        onConfirm={() => send.mutateAsync({ id: f.id, artifactHash: detail.data?.content_hash ?? "" })}
      />
      <AuthorisationRecordPanel data={auth.data} isLoading={auth.isLoading} error={auth.error} />
    </div>
  );
}
