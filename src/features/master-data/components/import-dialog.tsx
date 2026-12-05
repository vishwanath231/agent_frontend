import { useState } from "react";
import { toast } from "sonner";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Pill } from "@/components/shared/status-badge";
import { SimpleTable } from "@/components/shared/simple-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeError } from "@/api/error-mapper";
import { previewImport, useCommitImport, type ImportPreview, type MdType } from "../api/master-data-queries";

const TONE = { create: "success", update: "warning", unchanged: "neutral", error: "danger" } as const;

/**
 * Bulk import in two explicit steps: Preview (server validation of every row, nothing written), then Import (only when
 * every row is valid; all or nothing). Existing records change only when "Update existing records" is ticked.
 */
export function ImportDialog({ t, open, onOpenChange }: { t: MdType; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [update, setUpdate] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const commit = useCommitImport(t.name);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setError(null);
    setUpdate(false);
  };
  const runPreview = async () => {
    if (!file) return;
    setChecking(true);
    setError(null);
    try {
      setPreview(await previewImport(t.name, file, update));
    } catch (e) {
      setError(describeError(e).message);
      setPreview(null);
    } finally {
      setChecking(false);
    }
  };
  const runCommit = async () => {
    if (!file || !preview?.can_commit) return;
    try {
      const r = await commit.mutateAsync({ file, sha256: preview.sha256, updateExisting: update });
      toast.success(`${t.label}: ${r.created} created, ${r.updated} updated, ${r.unchanged} unchanged (source file ${r.artifact_id})`);
      reset();
      onOpenChange(false);
    } catch (e) {
      setError(describeError(e).message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (commit.isPending) return; if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[52rem]">
        <DialogHeader>
          <DialogTitle>Import {t.label}</DialogTitle>
          <DialogDescription>
            Use the template (.xlsx or .csv). Every row is checked first; nothing is written until you confirm, and any invalid row stops the
            whole import. Key: {t.key.join(", ")}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">File</span>
            <input
              type="file"
              accept=".csv,.xlsx"
              aria-label="Import file"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }}
              className="text-sm file:mr-3 file:rounded-md file:border file:bg-card file:px-3 file:py-1.5"
            />
          </label>
          <div className="flex items-center gap-2">
            <Checkbox id="md-update" checked={update} onCheckedChange={(c) => { setUpdate(c === true); setPreview(null); }} />
            <label htmlFor="md-update" className="text-sm">Update existing records (blank cells keep the stored value)</label>
          </div>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {preview && (
            <div className="grid gap-2" aria-live="polite">
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="font-medium">{preview.filename}</span>
                <span className="text-muted-foreground">· {preview.rows_total} row(s)</span>
                {(["create", "update", "unchanged", "error"] as const).map((a) => <Pill key={a} tone={TONE[a]}>{preview.summary[a]} {a}</Pill>)}
              </div>
              {preview.header_errors.length > 0 && (
                <Alert variant="destructive"><AlertDescription><ul className="list-disc pl-4">{preview.header_errors.map((h) => <li key={h}>{h}</li>)}</ul></AlertDescription></Alert>
              )}
              {preview.rows.length > 0 && (
                <SimpleTable
                  head={["Row", "Action", "Key", "Errors / changes"]}
                  empty="No rows"
                  rows={preview.rows.map((r) => [
                    String(r.row),
                    <Pill key="a" tone={TONE[r.action]}>{r.action}</Pill>,
                    Object.values(r.key).filter((v) => v != null).join(" · ") || "(new)",
                    r.errors.length ? r.errors.join("; ") : Object.entries(r.changes).map(([k, [a, b]]) => `${k}: ${String(a ?? "—")} → ${String(b ?? "—")}`).join("; ") || "—",
                  ])}
                />
              )}
              {preview.truncated && <p className="text-xs text-muted-foreground">Showing the first rows; the summary counts all of them.</p>}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={commit.isPending}>Cancel</Button>
          <SubmitButton type="button" variant="outline" pending={checking} disabled={!file} onClick={() => void runPreview()}>Preview</SubmitButton>
          <SubmitButton type="button" pending={commit.isPending} disabled={!preview?.can_commit} onClick={() => void runCommit()}>
            Confirm import
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
