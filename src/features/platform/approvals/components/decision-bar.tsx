import { useState } from "react";
import { Check, FileEdit, Lock, X } from "lucide-react";
import type { ApprovalDetail } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { describeError } from "@/api/error-mapper";
import { useDecideApproval, type Decision } from "../api/approval-queries";

const LABEL: Record<Decision, string> = { approve: "Approve", reject: "Reject", request_changes: "Request changes" };

/**
 * Decision bar (UI-PL-03). Shown only when the API says the approval is actionable for this user and the artifact
 * still matches the hash the approval was requested for. Reject / request changes need a comment. The decision is
 * sent with the artifact hash; nothing is shown as decided until the server confirms.
 */
export function DecisionBar({ a }: { a: ApprovalDetail }) {
  const m = useDecideApproval(a.id);
  const [mode, setMode] = useState<Decision | null>(null);
  const [comment, setComment] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stale = a.artifact_changed === true;
  const unknown = a.artifact_changed === null;

  if (a.status !== "pending") return null;
  if (!a.actionable)
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-surface-secondary px-4 py-3 text-[13px] text-subtle-foreground">
        <Lock aria-hidden className="size-4" />
        You can view this approval but cannot decide it. It needs: {a.current_stage_roles.join(" or ") || "an eligible approver"}. Requesters cannot approve their own requests unless the approval policy allows it for this action.
      </div>
    );
  if (stale || unknown)
    return (
      <div role="alert" className="flex items-center gap-2 rounded-lg border border-danger/25 bg-danger-subtle px-4 py-3 text-[13px] text-danger">
        <Lock aria-hidden className="size-4" />
        {stale
          ? "The artifact changed after this approval was requested. Deciding is blocked; a new approval is created for the new version."
          : "The current artifact version could not be verified. Deciding is blocked until it can be checked. Refresh to retry."}
      </div>
    );

  const needsComment = mode === "reject" || mode === "request_changes";
  const commentErr = needsComment && comment.trim().length < 5 ? "A comment of at least 5 characters is required" : null;

  const send = async () => {
    setTouched(true);
    if (!mode || commentErr) return;
    setError(null);
    try {
      await m.mutateAsync({ decision: mode, reason: comment.trim() || null, artifact_hash: a.artifact_hash });
      setMode(null);
      setComment("");
    } catch (e) {
      const d = describeError(e);
      setError(d.code === "ARTIFACT_CHANGED" ? "The artifact changed while you were reviewing. Reload the approval; a new version needs a new approval." : `${d.title}: ${d.message}`);
      throw e;
    }
  };

  return (
    <div className="sticky bottom-3 z-10 rounded-lg border bg-card px-4 py-3 shadow-[0_4px_16px_rgba(16,24,40,0.08)]" role="region" aria-label="Decision">
      {needsComment && (
        <div className="mb-3 grid gap-1.5">
          <Label htmlFor="decision-comment">{mode === "reject" ? "Reason for rejection" : "What needs to change"} <span className="text-danger">*</span></Label>
          <Textarea id="decision-comment" autoFocus rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !!commentErr} />
          {touched && commentErr && <p role="alert" className="text-support text-danger">{commentErr}</p>}
        </div>
      )}
      {error && <p role="alert" className="mb-2 text-[13px] text-danger">{error}</p>}
      <div className="flex items-center gap-2">
        <span className="mr-auto min-w-0 truncate text-support text-muted-foreground">
          Deciding on {a.artifact_id} v{a.artifact_version} · hash <code className="font-mono">{a.artifact_hash.slice(0, 12)}</code>
        </span>
        <div className="flex shrink-0 items-center gap-2">
        {needsComment ? (
          <>
            <Button variant="outline" onClick={() => { setMode(null); setComment(""); setTouched(false); }} disabled={m.isPending}>Cancel</Button>
            <SubmitButton variant={mode === "reject" ? "destructive" : "default"} pending={m.isPending} onClick={() => void send().catch(() => undefined)}>
              {LABEL[mode!]}
            </SubmitButton>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => setMode("request_changes")}><FileEdit aria-hidden /> Request changes</Button>
            <Button variant="outline" className="text-danger hover:text-danger" onClick={() => setMode("reject")}><X aria-hidden /> Reject</Button>
            <Button onClick={() => setMode("approve")}><Check aria-hidden /> Approve</Button>
          </>
        )}
        </div>
      </div>
      <ConfirmDialog
        open={mode === "approve"}
        onOpenChange={(o) => !o && setMode(null)}
        title={`Approve ${a.action} for ${a.artifact_id} v${a.artifact_version}?`}
        description={<>Your approval is bound to this exact version (hash <code className="font-mono">{a.artifact_hash.slice(0, 16)}…</code>). {typeof a.package["9_effect_of_approval"] === "string" ? String(a.package["9_effect_of_approval"]) + "." : ""}</>}
        confirmLabel="Approve"
        pending={m.isPending}
        onConfirm={send}
      >
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      </ConfirmDialog>
    </div>
  );
}
