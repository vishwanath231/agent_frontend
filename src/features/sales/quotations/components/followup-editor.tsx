import { useState } from "react";
import { Link } from "react-router-dom";
import { FileCheck2, Save, Send } from "lucide-react";
import type { Followup } from "@/api/types";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { InlineWarning } from "@/components/shared/data-gaps";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth";
import { useThread } from "@/features/platform/mail/api/mail-queries";
import { AuthorisationRecordPanel } from "@/features/platform/approvals/components/authorisation-record";
import { formatDate, formatDateTimeShort } from "@/utils/date";
import { useEnquiry, useFollowup, useFollowupAuthorisation, useQuotation, useRequestFollowupApproval, useSaveFollowupDraft, useSendFollowup } from "../../api/sales-queries";

/** Follow-ups not yet sent or closed (S-2: drafted -> pending_approval -> approved -> sent; failed can be retried). */
export const FUP_OPEN = ["scheduled", "drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"];
const EDITABLE = ["drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"];

/**
 * UI-SA-08 customer follow-up draft (T+3/T+7), drafted by the sales assistant. Recipients are fixed by the backend to the
 * quotation's thread contact (no free recipients); every send needs AP-FUP-SEND of the exact message (S-2).
 * Stage 3: moved from the retired Communications screen into the quotation's Follow-ups tab.
 */
export function FollowupEditor({ f, readOnly }: { f: Followup; readOnly: boolean }) {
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
        ) : <p className="text-[0.8125rem] text-muted-foreground">No thread messages found.</p>}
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
