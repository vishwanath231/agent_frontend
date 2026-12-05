import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/forms/field";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiError, describeError } from "@/api/error-mapper";
import { useSaveMd, type MdField, type MdRecord, type MdType } from "../api/master-data-queries";

type Draft = Record<string, string | boolean>;

/** Text for an input from a stored value (lists joined with "; ", date-times trimmed to the minute). */
export function toInput(f: MdField, v: unknown): string | boolean {
  if (f.kind === "bool") return v === true || (v == null && f.default === true);
  if (v == null) return f.default != null && f.kind !== "datetime" ? String(f.default) : "";
  if (Array.isArray(v)) return v.join("; ");
  if (f.kind === "datetime") return String(v).slice(0, 16);
  return String(v);
}

/** Client-side checks mirror the server's required fields only; the server validates everything else and has the final word. */
export function missingRequired(t: MdType, draft: Draft, creating: boolean): string[] {
  return t.fields
    .filter((f) => !f.readonly && f.required && !(f.generated && creating) && f.kind !== "bool")
    .filter((f) => String(draft[f.name] ?? "").trim() === "")
    .map((f) => f.label);
}

/**
 * Create or edit one master record from the type's field descriptors (UI generated from the API, no per-type forms).
 * Read-only fields are shown disabled; the key cannot change after creation. Blank optional values are sent as null.
 */
export function RecordForm({ t, record, open, onOpenChange }: { t: MdType; record: MdRecord | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const creating = !record;
  const save = useSaveMd(t.name);
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(t.fields.map((f) => [f.name, toInput(f, record?.[f.name])])));
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const missing = missingRequired(t, draft, creating);

  const submit = async () => {
    setTouched(true);
    setErrors([]);
    if (missing.length) return;
    const values: Record<string, unknown> = {};
    for (const f of t.fields) {
      if (f.readonly || (!creating && f.name === t.pk)) continue;
      const v = draft[f.name];
      const before = toInput(f, record?.[f.name]);
      if (!creating && v === before) continue;
      values[f.name] = typeof v === "string" && v.trim() === "" ? null : v;
    }
    try {
      await save.mutateAsync({ pk: record?._pk, rowVersion: record?._row_version, values });
      toast.success(creating ? `${t.label}: record created` : `${t.label}: changes saved`);
      onOpenChange(false);
    } catch (e) {
      const list = e instanceof ApiError && Array.isArray((e.body as { errors?: unknown }).errors) ? ((e.body as { errors: unknown[] }).errors.map(String)) : [];
      setErrors(list.length ? list : [describeError(e).message]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[40rem]">
        <DialogHeader>
          <DialogTitle>{creating ? `New: ${t.label}` : `Edit ${t.label} · ${record?._pk}`}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {t.fields.map((f) => {
            const id = `md-${f.name}`;
            const disabled = f.readonly || (!creating && f.name === t.pk);
            const err = touched && f.required && !disabled && !(f.generated && creating) && f.kind !== "bool" && String(draft[f.name] ?? "").trim() === "" ? `${f.label} is required` : null;
            if (f.kind === "bool")
              return (
                <div key={f.name} className="flex items-center gap-2 sm:col-span-2">
                  <Checkbox id={id} checked={draft[f.name] === true} disabled={disabled} onCheckedChange={(c) => setDraft({ ...draft, [f.name]: c === true })} />
                  <label htmlFor={id} className="text-sm">{f.label}</label>
                  {f.help && <span className="text-xs text-muted-foreground">({f.help})</span>}
                </div>
              );
            return (
              <Field key={f.name} label={f.label} htmlFor={id} required={f.required && !(f.generated && creating)} hint={f.help || undefined} error={err}>
                {f.kind === "enum" ? (
                  <select
                    id={id}
                    disabled={disabled}
                    value={String(draft[f.name] ?? "")}
                    onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
                    className="h-9 rounded-md border border-input bg-card px-2 text-sm disabled:opacity-70"
                  >
                    <option value="">—</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <Input
                    id={id}
                    disabled={disabled}
                    aria-invalid={!!err}
                    type={f.kind === "date" ? "date" : f.kind === "datetime" ? "datetime-local" : f.kind === "email" ? "email" : "text"}
                    inputMode={f.kind === "dec" || f.kind === "int" ? "decimal" : undefined}
                    placeholder={f.generated && creating ? "generated when blank" : undefined}
                    value={String(draft[f.name] ?? "")}
                    onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
                  />
                )}
              </Field>
            );
          })}
          {errors.length > 0 && (
            <Alert variant="destructive" className="sm:col-span-2">
              <AlertDescription>
                <ul className="list-disc pl-4">{errors.map((x) => <li key={x}>{x}</li>)}</ul>
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => onOpenChange(false)}>Cancel</Button>
            <SubmitButton type="submit" pending={save.isPending} pendingLabel="Saving">{creating ? "Create" : "Save changes"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
