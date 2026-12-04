import { useState } from "react";
import { Link } from "react-router-dom";
import { FileCheck2, Save, Send } from "lucide-react";
import type { SupplierFollowup } from "@/api/types";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { InlineWarning } from "@/components/shared/data-gaps";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth";
import { AuthorisationRecordPanel } from "@/features/platform/approvals/components/authorisation-record";
import { formatDateTime } from "@/utils/date";
import { cn } from "@/lib/utils";
import {
  useRequestSupplierFollowupApproval, useSaveSupplierFollowupDraft, useSendSupplierFollowup, useSupplierFollowupAuthorisation, useSupplierFollowups,
} from "../../api/procurement-queries";

/** Same lists as the backend (app/agents/procurement/supplier_followups.py). The server enforces them; these only pick buttons. */
export const SFU_OPEN = ["drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"];
const EDITABLE = SFU_OPEN;
const REQUESTABLE = ["drafted", "changes_requested", "rejected"];

/**
 * S-3 (F-02): supplier RFQ reminders (PR-BR-07) and delay follow-ups (WF-04). AG-04 drafts them; a purchase user edits,
 * requests AP-SUP-FUP-SEND, a different purchase user approves (separation of duties), and the execution service
 * sends the exact approved message once in the RFQ / PO thread. The recipient is fixed to the supplier master address.
 */
export function SupplierFollowupsPanel({ selectedId, onSelect, scope, emptyDescription }: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Stage 3: shown inside an RFQ, PO or delay, the panel lists only that record's follow-ups (server-side filter). */
  scope?: { rfq_id?: string; po_id?: string; delay_id?: string };
  emptyDescription?: string;
}) {
  const q = useSupplierFollowups(scope);
  const items = q.data?.items ?? [];
  const selected = items.find((f) => f.id === selectedId) ?? items.find((f) => SFU_OPEN.includes(f.status)) ?? items[0];
  return (
    <div className="grid gap-4 xl:grid-cols-[25rem_minmax(0,1fr)]">
      <Panel flush title="Supplier follow-ups" description="Reminders and delay follow-ups drafted by the procurement agent">
        {q.isLoading ? <div className="p-3"><FeedSkeleton rows={4} /></div> : q.error ? <ErrorState compact error={q.error} onRetry={() => void q.refetch()} /> : items.length === 0 ? (
          <EmptyState title="No supplier follow-ups" description={emptyDescription ?? "Reminders are drafted when an RFQ reply is due; delay follow-ups when a PO is late."} />
        ) : (
          <ul className="max-h-[calc(100vh-18.75rem)] divide-y divide-hairline overflow-y-auto scrollbar-thin" role="listbox" aria-label="Supplier follow-ups">
            {items.map((f) => (
              <li key={f.id} role="none">
                <button type="button" role="option" aria-selected={selected?.id === f.id} onClick={() => onSelect(f.id)}
                  className={cn("grid w-full gap-0.5 px-4 py-3 text-left text-[0.8125rem] hover:bg-surface-hover", selected?.id === f.id && "bg-primary-subtle/60")}>
                  <span className="flex items-center gap-2"><span className="font-medium">{humanize(f.kind)} #{f.sequence}</span><StatusBadge status={f.status} className="ml-auto" /></span>
                  <span className="text-subtle-foreground tabular">{f.id} · {f.supplier_id} · {f.rfq_id ?? f.po_id}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {selected ? <SupplierFollowupEditor key={`${selected.id}:${selected.row_version}`} f={selected} /> : <Panel><EmptyState title="Select a follow-up" /></Panel>}
    </div>
  );
}

function SupplierFollowupEditor({ f }: { f: SupplierFollowup }) {
  const { can } = useAuth();
  const auth = useSupplierFollowupAuthorisation(f.id);
  const save = useSaveSupplierFollowupDraft();
  const requestApproval = useRequestSupplierFollowupApproval();
  const send = useSendSupplierFollowup();
  const [subject, setSubject] = useState(f.subject);
  const [body, setBody] = useState(f.body);
  const [confirm, setConfirm] = useState(false);
  const writer = can("procurement.write");
  const editable = writer && EDITABLE.includes(f.status);
  const dirty = subject !== f.subject || body !== f.body;
  const filled = subject.trim().length > 0 && body.trim().length > 0;
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-4">
      <Panel title={`${humanize(f.kind)} · ${f.id}`} actions={<StatusBadge status={f.status} />}>
        <div className="grid gap-4">
          <KeyValueList columns={3} items={[
            ["To", f.to ?? "—"],
            ["Supplier", <RecordLink key="s" id={f.supplier_id} type="supplier" />],
            [f.rfq_id ? "RFQ" : "Purchase order", <Link key="r" to={f.link} className="text-primary tabular hover:underline">{f.rfq_id ?? f.po_id}</Link>],
            ["Message version", <span key="v" className="tabular">{f.content_version}</span>],
            ["Approval", f.approval_id ? <Link key="a" to={`/platform/approvals/${f.approval_id}`} className="text-primary tabular hover:underline">{f.approval_id}</Link> : "—"],
            ["Sent", f.sent_at ? formatDateTime(f.sent_at) : "—"],
          ]} />
          <Field label="Subject" htmlFor="sfu-subject">
            <Input id="sfu-subject" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!editable} />
          </Field>
          <Field label="Message" htmlFor="sfu-body" hint="Sent in the same supplier thread. Recipient is the supplier master address.">
            <Textarea id="sfu-body" rows={9} value={body} onChange={(e) => setBody(e.target.value)} disabled={!editable} />
          </Field>
          {SFU_OPEN.includes(f.status) && (
            <InlineWarning tone="info">
              Needs an approval of the exact message (AP-SUP-FUP-SEND) by a purchase executive or purchase manager other than the
              person who requested it. Saving a change after approval needs a new approval.
            </InlineWarning>
          )}
          {f.status === "failed" && <InlineWarning tone="warning">The last send attempt failed. Sending again uses the same approval and never sends twice.</InlineWarning>}
          {f.status === "cancelled" && <InlineWarning tone="info">Closed without sending (supplier replied, RFQ closed or delay resolved).</InlineWarning>}
          {writer && (
            <div className="flex flex-wrap justify-end gap-2">
              {editable && dirty && (
                <Button variant="outline" disabled={!filled || save.isPending} onClick={() => void save.mutateAsync({ id: f.id, rowVersion: f.row_version, subject: subject.trim(), body })}>
                  <Save aria-hidden /> Save draft
                </Button>
              )}
              {f.status === "pending_approval" && f.approval_id && !dirty && (
                <Button variant="outline" asChild><Link to={`/platform/approvals/${f.approval_id}`}><FileCheck2 aria-hidden /> Open approval</Link></Button>
              )}
              {!dirty && filled && REQUESTABLE.includes(f.status) && (
                <Button disabled={requestApproval.isPending} onClick={() => void requestApproval.mutateAsync({ id: f.id })}><FileCheck2 aria-hidden /> Request approval</Button>
              )}
              {["approved", "failed"].includes(f.status) && (
                <Button onClick={() => setConfirm(true)} disabled={dirty || !f.to}><Send aria-hidden /> Send approved follow-up</Button>
              )}
            </div>
          )}
        </div>
      </Panel>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Send this approved supplier follow-up?"
        description={<>The approved message (version {f.content_version}) will be sent to <strong>{f.to}</strong> in the supplier thread. This cannot be undone.</>}
        confirmLabel="Send follow-up"
        pending={send.isPending}
        onConfirm={() => send.mutateAsync({ id: f.id, artifactHash: f.content_hash })}
      />
      <AuthorisationRecordPanel data={auth.data} isLoading={auth.isLoading} error={auth.error} />
    </div>
  );
}
