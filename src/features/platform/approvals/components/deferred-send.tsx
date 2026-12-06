import { useState } from "react";
import type { ApprovalDetail } from "@/api/types";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { InlineWarning } from "@/components/shared/data-gaps";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth";
import { formatDateTime } from "@/utils/date";
import { useSendWindowOverride } from "../api/approval-queries";

/**
 * P-01 §11: an approved send that fell outside the send window waits for the window opening. An approver of the
 * request may release it now with a reason; the server decides who may (requester excluded, except the administrator:
 * ADR-025) and re-validates the
 * approval and the content before sending.
 */
export function DeferredSend({ a }: { a: ApprovalDetail }) {
  const { user, can, hasRole } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const release = useSendWindowOverride(a.id);
  if (a.status !== "approved" || a.execution_status !== "deferred") return null;
  const requester = !!user && (a.requested_by === user.id || a.requested_for_user === user.id);
  const offer = can("approvals.decide") && (!requester || hasRole("platform_admin")); // ADR-025: the server allows the admin
  return (
    <InlineWarning tone="warning" className="mb-4">
      <p>
        Send deferred: outside the configured send window. It will be sent at <strong>{formatDateTime(a.send_deferred_until)}</strong>; the
        approval and the message are checked again at that time.
      </p>
      {offer && (
        <Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}>Send now (approver override)</Button>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={(o) => { setOpen(o); if (!o) setReason(""); }}
        title="Release this send now?"
        description="The message goes out immediately through the execution service. Your name and reason are recorded in the audit log."
        confirmLabel="Send now"
        pending={release.isPending}
        confirmDisabled={reason.trim().length < 5}
        onConfirm={async () => { await release.mutateAsync({ reason: reason.trim() }); setOpen(false); }}
      >
        <Field label="Reason for sending outside the window" htmlFor={`sw-${a.id}`} required hint="At least 5 characters.">
          <Textarea id={`sw-${a.id}`} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </InlineWarning>
  );
}
