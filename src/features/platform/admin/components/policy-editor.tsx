import { useMemo, useState } from "react";
import type { PolicyEntry } from "@/api/types";
import { InlineWarning } from "@/components/shared/data-gaps";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSavePolicy } from "../api/policy-queries";

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

/**
 * JSON editor for one policy. The browser only checks that the text is a JSON object; the server validates the
 * content, stores a new version and writes the audit entry. Changes apply to new work only.
 */
export function PolicyEditor({ name, entry, canWrite }: { name: string; entry: PolicyEntry; canWrite: boolean }) {
  const save = useSavePolicy();
  const original = useMemo(() => pretty(entry.value), [entry.value]);
  const [text, setText] = useState(original);
  const [confirm, setConfirm] = useState(false);
  const parsed = useMemo(() => {
    try {
      const v = JSON.parse(text);
      return v && typeof v === "object" && !Array.isArray(v) ? { ok: true as const, value: v as Record<string, unknown> } : { ok: false as const, error: "The policy must be a JSON object." };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Invalid JSON" };
    }
  }, [text]);
  const dirty = text !== original;
  const changedKeys = parsed.ok ? Array.from(new Set([...Object.keys(entry.value), ...Object.keys(parsed.value)])).filter((k) => JSON.stringify(entry.value[k]) !== JSON.stringify(parsed.value[k])) : [];
  const id = `policy-${name}`;
  return (
    <div className="grid gap-3">
      <label htmlFor={id} className="sr-only">{name} policy JSON</label>
      <Textarea id={id} value={text} onChange={(e) => setText(e.target.value)} readOnly={!canWrite} spellCheck={false} rows={Math.min(24, Math.max(6, text.split("\n").length + 1))}
        className="font-mono text-[12px] leading-relaxed" aria-invalid={!parsed.ok} aria-describedby={!parsed.ok ? `${id}-err` : undefined} />
      {!parsed.ok && <p id={`${id}-err`} className="text-support text-danger">{parsed.error}</p>}
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          {dirty && parsed.ok && <span className="text-support text-muted-foreground">Changed: {changedKeys.join(", ") || "formatting only"}</span>}
          <Button variant="outline" size="sm" className="ml-auto" disabled={!dirty || save.isPending} onClick={() => setText(original)}>Discard</Button>
          <Button size="sm" disabled={!dirty || !parsed.ok || changedKeys.length === 0} onClick={() => setConfirm(true)}>Save policy</Button>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Save the ${name} policy?`}
        description="The server validates the change, stores a new policy version and records it in the audit log. It applies to new work; approvals already raised keep the rules they were raised under."
        confirmLabel="Save policy"
        pending={save.isPending}
        onConfirm={async () => { if (parsed.ok) { await save.mutateAsync({ key: name, value: parsed.value }); } }}
      >
        <InlineWarning className="mt-2">Keys changed: {changedKeys.join(", ")}. The policy API does not take a change reason; the audit entry records who changed what.</InlineWarning>
      </ConfirmDialog>
    </div>
  );
}
