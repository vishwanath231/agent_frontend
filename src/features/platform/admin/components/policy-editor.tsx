import { useMemo, useState } from "react";
import type { PolicyEntry } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { changedFields, PolicyChangeDialog } from "./policy-change-dialog";

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

/**
 * JSON editor for structured policies (approval matrix, communication approvals, operational settings). The browser
 * only checks that the text is a JSON object; the server validates the content, stores a new version (with reason,
 * sign-off and effective time from the change dialog) and writes the audit entry.
 */
export function PolicyEditor({ name, entry, canWrite }: { name: string; entry: PolicyEntry; canWrite: boolean }) {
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
  const changed = parsed.ok ? changedFields(entry.value, parsed.value) : [];
  const id = `policy-${name}`;
  return (
    <div className="grid gap-3">
      <label htmlFor={id} className="sr-only">{name} policy JSON</label>
      <Textarea id={id} value={text} onChange={(e) => setText(e.target.value)} readOnly={!canWrite} spellCheck={false} rows={Math.min(24, Math.max(6, text.split("\n").length + 1))}
        className="font-mono text-[0.75rem] leading-relaxed" aria-invalid={!parsed.ok} aria-describedby={!parsed.ok ? `${id}-err` : undefined} />
      {!parsed.ok && <p id={`${id}-err`} className="text-support text-danger">{parsed.error}</p>}
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          {dirty && parsed.ok && <span className="text-support text-muted-foreground">Changed: {changed.join(", ") || "formatting only"}</span>}
          <Button variant="outline" size="sm" className="ml-auto" disabled={!dirty} onClick={() => setText(original)}>Discard</Button>
          <Button size="sm" disabled={!dirty || !parsed.ok || changed.length === 0} onClick={() => setConfirm(true)}>Save {name}</Button>
        </div>
      )}
      {parsed.ok && <PolicyChangeDialog name={name} entry={entry} value={parsed.value} open={confirm} onOpenChange={setConfirm} onSaved={() => setText(original)} />}
    </div>
  );
}
