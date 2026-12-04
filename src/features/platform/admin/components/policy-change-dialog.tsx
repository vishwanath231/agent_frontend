import { useState } from "react";
import type { PolicyEntry } from "@/api/types";
import { InlineWarning } from "@/components/shared/data-gaps";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Field } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSavePolicy } from "../api/policy-queries";

/** Fields whose value differs between the policy in force and the proposed value (top level). */
export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>) {
  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

/** `datetime-local` input value (IST wall time) -> ISO string with the +05:30 offset; empty -> null (effective now). */
export function istLocalToIso(v: string): string | null {
  return v ? `${v.length === 16 ? `${v}:00` : v}+05:30` : null;
}

/**
 * Confirmation for a policy change (UI-PL-06 "change requires reason"; P-04 §5.1 / P-08 §10 sign-off recorded for
 * approval and financial policies). Shows what changes, then asks for the reason, the sign-off reference where
 * required and an optional effective time. The server re-validates everything and refuses stale edits (If-Match).
 */
export function PolicyChangeDialog({ name, entry, value, open, onOpenChange, onSaved }: {
  name: string;
  entry: PolicyEntry;
  value: Record<string, unknown>;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: () => void;
}) {
  const save = useSavePolicy();
  const [reason, setReason] = useState("");
  const [signOff, setSignOff] = useState("");
  const [effective, setEffective] = useState("");
  const changed = changedFields(entry.value, value);
  const needsSignOff = !!entry.requires_sign_off;
  const ok = reason.trim().length >= 5 && (!needsSignOff || signOff.trim().length > 0);
  const id = `pcd-${name}`;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (!o) { setReason(""); setSignOff(""); setEffective(""); } }}
      title={`Save ${name} as a new version?`}
      description={<>Changes: <strong>{changed.join(", ") || "none"}</strong>. Version {entry.version ?? "?"} stays in the history. {entry.financial ? "Pending approvals are re-checked against the new version; any whose approvers change must be decided again." : ""}</>}
      confirmLabel={effective ? "Schedule version" : "Save version"}
      pending={save.isPending}
      confirmDisabled={!ok || changed.length === 0}
      onConfirm={async () => {
        await save.mutateAsync({ key: name, value, rowVersion: entry.row_version ?? 0, reason: reason.trim(), signOffRef: signOff.trim() || null, effectiveFrom: istLocalToIso(effective) });
        onSaved?.();
      }}
    >
      <div className="grid gap-3">
        <Field label="Reason for the change" htmlFor={`${id}-reason`} required hint="At least 5 characters. Stored with the version and in the audit log.">
          <Textarea id={`${id}-reason`} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {needsSignOff && (
          <Field label="Sign-off reference" htmlFor={`${id}-signoff`} required hint="Finance / sponsor approval of this change (document, email or ticket reference).">
            <Input id={`${id}-signoff`} value={signOff} onChange={(e) => setSignOff(e.target.value)} />
          </Field>
        )}
        <Field label="Effective from (IST, optional)" htmlFor={`${id}-eff`} hint="Leave empty to apply now. A later time schedules the version; the newest due version wins.">
          <Input id={`${id}-eff`} type="datetime-local" value={effective} onChange={(e) => setEffective(e.target.value)} />
        </Field>
        {entry.scheduled && <InlineWarning tone="warning">Version {entry.scheduled.version} is already scheduled. Saving now creates a newer version, which wins once it is due.</InlineWarning>}
      </div>
    </ConfirmDialog>
  );
}
