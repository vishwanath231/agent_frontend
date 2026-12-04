import { useState, type ReactNode } from "react";
import type { PolicyEntry, Policies } from "@/api/types";
import { Panel } from "@/components/shared/section";
import { Pill, StatusBadge } from "@/components/shared/status-badge";
import { InlineWarning } from "@/components/shared/data-gaps";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { formatDateTime } from "@/utils/date";
import { usePolicies, usePolicyVersions } from "../api/policy-queries";
import { PolicyEditor } from "./policy-editor";
import { PolicyChangeDialog } from "./policy-change-dialog";

type Sub = "approvals" | "margin" | "weights" | "operational" | "history";

/**
 * UI-PL-06 policies workspace (S-5). Approval and financial policies (bands, matrix, communication approvals, expiry,
 * margin and validity, comparison weights) are edited by Finance / Management with a reason and a sign-off reference;
 * operational policies by the platform administrator. Every save is a new version; History shows each version with
 * the value it replaced. All rules are enforced by the API; the forms only collect input.
 */
export function PoliciesTab() {
  const { can } = useAuth();
  const q = usePolicies();
  const [sub, setSub] = useState<Sub>("approvals");
  if (!can("policies.read")) return <p className="text-[0.8125rem] text-muted-foreground">You do not have permission to read policies.</p>;
  if (q.isLoading) return <TableSkeleton rows={6} columns={2} withToolbar={false} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data;
  const has = (k: string) => !!p[k];
  return (
    <Tabs value={sub} onValueChange={(v) => setSub(v as Sub)}>
      <TabsList className="mb-3">
        <TabsTrigger value="approvals">Approval policies</TabsTrigger>
        <TabsTrigger value="margin">Margin and validity</TabsTrigger>
        <TabsTrigger value="weights">Comparison weights</TabsTrigger>
        <TabsTrigger value="operational">Operational</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
      <TabsContent value="approvals" className="grid gap-4">
        {has("approval_bands") && <PolicyCard name="approval_bands" entry={p.approval_bands}><BandsForm entry={p.approval_bands} /></PolicyCard>}
        {has("approval_matrix") && <PolicyCard name="approval_matrix" entry={p.approval_matrix}><MatrixView value={p.approval_matrix.value} /><PolicyEditor name="approval_matrix" entry={p.approval_matrix} canWrite={!!p.approval_matrix.can_edit} /></PolicyCard>}
        {has("communication_approvals") && <PolicyCard name="communication_approvals" entry={p.communication_approvals}><CommunicationView value={p.communication_approvals.value} /><PolicyEditor name="communication_approvals" entry={p.communication_approvals} canWrite={!!p.communication_approvals.can_edit} /></PolicyCard>}
        {has("approval_expiry_days") && <PolicyCard name="approval_expiry_days" entry={p.approval_expiry_days}><NumberFieldsForm entry={p.approval_expiry_days} name="approval_expiry_days" fields={[["days", "Approval expires after (days)", "1 to 30. Applies to approvals requested after the change."]]} /></PolicyCard>}
      </TabsContent>
      <TabsContent value="margin" className="grid gap-4">
        {has("quotation") && <PolicyCard name="quotation" entry={p.quotation}><QuotationForm entry={p.quotation} /></PolicyCard>}
      </TabsContent>
      <TabsContent value="weights" className="grid gap-4">
        {has("scoring_weights") && <PolicyCard name="scoring_weights" entry={p.scoring_weights}><WeightsForm entry={p.scoring_weights} /></PolicyCard>}
      </TabsContent>
      <TabsContent value="operational" className="grid gap-4">
        {Object.entries(p).filter(([, e]) => !e.financial).filter(([k]) => k !== "scoring_weights").map(([k, e]) => (
          <PolicyCard key={k} name={k} entry={e}><PolicyEditor name={k} entry={e} canWrite={!!e.can_edit} /></PolicyCard>
        ))}
      </TabsContent>
      <TabsContent value="history"><HistoryPanel policies={p} /></TabsContent>
    </Tabs>
  );
}

function PolicyCard({ name, entry, children }: { name: string; entry: PolicyEntry; children: ReactNode }) {
  return (
    <Panel
      title={name}
      description={entry.description}
      actions={
        <span className="flex flex-wrap items-center gap-1.5">
          {entry.financial && <Pill tone="brand">Approval / financial</Pill>}
          {entry.versioned !== false && <Pill tone="neutral">Version {entry.version ?? "—"}</Pill>}
        </span>
      }
    >
      <div className="grid gap-3">
        <p className="text-support text-muted-foreground">
          {entry.effective_from ? `In force since ${formatDateTime(entry.effective_from)}` : "Code default"}{entry.updated_by ? ` · last change by ${entry.updated_by}` : ""}
        </p>
        {entry.scheduled && <InlineWarning tone="info">Version {entry.scheduled.version} is scheduled for {formatDateTime(entry.scheduled.effective_from)} (by {entry.scheduled.created_by}).</InlineWarning>}
        {entry.masked && <InlineWarning tone="info">Some values are hidden for your role (cost visibility).</InlineWarning>}
        {!entry.can_edit && <p className="text-support text-subtle-foreground">Read only. {entry.financial ? "Approval and financial policies are changed by Finance or Management with a recorded sign-off (policies.financial_write)." : `Changing this policy needs ${entry.edit_permission ?? "policies.write"}.`}</p>}
        {/* remount the form when the version in force changes, so it shows the new value */}
        <div key={`${entry.version}:${entry.row_version}`} className="grid gap-3">{children}</div>
      </div>
    </Panel>
  );
}

/** Text inputs bound to top-level fields of a policy value; values are sent as entered (the server validates). */
function useDraft(entry: PolicyEntry) {
  const [draft, setDraft] = useState<Record<string, unknown>>(entry.value);
  const [open, setOpen] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(entry.value);
  return { draft, setDraft, open, setOpen, dirty, reset: () => setDraft(entry.value) };
}

function FormActions({ name, entry, d, error }: { name: string; entry: PolicyEntry; d: ReturnType<typeof useDraft>; error?: string | null }) {
  if (!entry.can_edit) return null;
  return (
    <>
      {error && <p role="alert" className="text-support text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" disabled={!d.dirty} onClick={d.reset}>Discard</Button>
        <Button size="sm" disabled={!d.dirty || !!error} onClick={() => d.setOpen(true)}>Save {name}</Button>
      </div>
      <PolicyChangeDialog name={name} entry={entry} value={d.draft} open={d.open} onOpenChange={d.setOpen} onSaved={d.reset} />
    </>
  );
}

function BandsForm({ entry }: { entry: PolicyEntry }) {
  const d = useDraft(entry);
  const b1 = String(d.draft.B1_max ?? ""), b2 = String(d.draft.B2_max ?? "");
  // Input hint only; the server is the authority on validity.
  const error = b1 && b2 && Number(b1) >= Number(b2) ? "B1 limit must be below the B2 limit." : null;
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="B1 upper limit (INR, incl. GST)" htmlFor="band-b1"><Input id="band-b1" inputMode="decimal" value={b1} disabled={!entry.can_edit} onChange={(e) => d.setDraft({ ...d.draft, B1_max: e.target.value })} /></Field>
        <Field label="B2 upper limit (INR, incl. GST)" htmlFor="band-b2" hint="Above this is B3."><Input id="band-b2" inputMode="decimal" value={b2} disabled={!entry.can_edit} onChange={(e) => d.setDraft({ ...d.draft, B2_max: e.target.value })} /></Field>
      </div>
      <FormActions name="approval_bands" entry={entry} d={d} error={error} />
    </div>
  );
}

function NumberFieldsForm({ entry, name, fields }: { entry: PolicyEntry; name: string; fields: [string, string, string][] }) {
  const d = useDraft(entry);
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([f, label, hint]) => (
          <Field key={f} label={label} htmlFor={`${name}-${f}`} hint={hint}>
            <Input id={`${name}-${f}`} inputMode="numeric" value={String(d.draft[f] ?? "")} disabled={!entry.can_edit}
              onChange={(e) => d.setDraft({ ...d.draft, [f]: /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value })} />
          </Field>
        ))}
      </div>
      <FormActions name={name} entry={entry} d={d} />
    </div>
  );
}

function QuotationForm({ entry }: { entry: PolicyEntry }) {
  const d = useDraft(entry);
  const set = (k: string, v: unknown) => d.setDraft({ ...d.draft, [k]: v });
  const masked = d.draft.min_margin_pct === null;
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Minimum margin (%)" htmlFor="q-margin" hint="Quotations below it need margin approval.">
          <Input id="q-margin" inputMode="decimal" value={masked ? "" : String(d.draft.min_margin_pct ?? "")} placeholder={masked ? "Hidden" : undefined} disabled={!entry.can_edit || masked} onChange={(e) => set("min_margin_pct", e.target.value)} />
        </Field>
        <Field label="Validity (days)" htmlFor="q-validity"><Input id="q-validity" inputMode="numeric" value={String(d.draft.validity_days ?? "")} disabled={!entry.can_edit} onChange={(e) => set("validity_days", /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value)} /></Field>
        <Field label="GST (%)" htmlFor="q-gst"><Input id="q-gst" inputMode="decimal" value={String(d.draft.gst_pct ?? "")} disabled={!entry.can_edit} onChange={(e) => set("gst_pct", e.target.value)} /></Field>
        <Field label="Payment terms" htmlFor="q-pay"><Input id="q-pay" value={String(d.draft.payment_terms ?? "")} disabled={!entry.can_edit} onChange={(e) => set("payment_terms", e.target.value)} /></Field>
        <Field label="Delivery terms" htmlFor="q-del"><Input id="q-del" value={String(d.draft.delivery_terms ?? "")} disabled={!entry.can_edit} onChange={(e) => set("delivery_terms", e.target.value)} /></Field>
        <Field label="Follow-up offsets (business days)" htmlFor="q-fup" hint="Follow-up sends always need approval (S-2).">
          <Input id="q-fup" value={Array.isArray(d.draft.followup_offsets_bd) ? (d.draft.followup_offsets_bd as number[]).join(", ") : ""} disabled={!entry.can_edit}
            onChange={(e) => set("followup_offsets_bd", e.target.value.split(",").map((x) => x.trim()).filter(Boolean).map((x) => (/^\d+$/.test(x) ? Number(x) : x)))} />
        </Field>
      </div>
      {!masked && <FormActions name="quotation" entry={entry} d={d} />}
    </div>
  );
}

const WEIGHTS: [string, string][] = [["price", "Price"], ["delivery", "Delivery"], ["quality", "Quality"], ["spec", "Specification"], ["reliability", "Reliability"], ["payment", "Payment terms"]];

function WeightsForm({ entry }: { entry: PolicyEntry }) {
  const d = useDraft(entry);
  const total = WEIGHTS.reduce((s, [k]) => s + (Number(d.draft[k]) || 0), 0);
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {WEIGHTS.map(([k, label]) => (
          <Field key={k} label={`${label} weight`} htmlFor={`w-${k}`}>
            <Input id={`w-${k}`} inputMode="numeric" value={String(d.draft[k] ?? "")} disabled={!entry.can_edit} onChange={(e) => d.setDraft({ ...d.draft, [k]: /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value })} />
          </Field>
        ))}
      </div>
      <p className="text-support text-muted-foreground">Total {total} (must be 100; price below 100, PR-BR-02).</p>
      <FormActions name="scoring_weights" entry={entry} d={d} error={total !== 100 ? "Weights must add up to 100." : null} />
    </div>
  );
}

type Stages = string[][];
const stagesText = (s: unknown) => (Array.isArray(s) ? (s as Stages).map((st) => st.join(" or ")).join(" → ") : "—");

function MatrixView({ value }: { value: Record<string, unknown> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">Approvers per action and band</caption>
        <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-3 font-medium">Action</th><th className="py-1 pr-3 font-medium">B1</th><th className="py-1 pr-3 font-medium">B2</th><th className="py-1 pr-3 font-medium">B3</th><th className="py-1 font-medium">Requester may approve</th></tr></thead>
        <tbody className="divide-y divide-hairline">
          {Object.entries(value).map(([action, row]) => {
            const r = row as Record<string, unknown>;
            return <tr key={action}><td className="py-1.5 pr-3 font-mono text-[0.75rem]">{action}</td><td className="pr-3">{stagesText(r.B1)}</td><td className="pr-3">{stagesText(r.B2)}</td><td className="pr-3">{stagesText(r.B3)}</td><td>{r.requester_may_approve === true ? "Yes" : "No"}</td></tr>;
          })}
        </tbody>
      </table>
    </div>
  );
}

function CommunicationView({ value }: { value: Record<string, unknown> }) {
  return (
    <ul className="grid gap-1 text-[0.8125rem]">
      {Object.entries(value).map(([action, row]) => {
        const r = row as { roles?: Stages; requester_may_approve?: boolean };
        return <li key={action}><span className="font-mono text-[0.75rem]">{action}</span>: {stagesText(r.roles)}{r.requester_may_approve ? " (requester may approve)" : " (never the requester or editor)"}</li>;
      })}
    </ul>
  );
}

function HistoryPanel({ policies }: { policies: Policies }) {
  const keys = Object.entries(policies).filter(([, e]) => e.versioned !== false).map(([k]) => k);
  const [key, setKey] = useState(keys[0] ?? null);
  const q = usePolicyVersions(key);
  return (
    <div className="grid gap-3 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Panel flush title="Policy">
        <ul className="divide-y divide-hairline" aria-label="Policies">
          {keys.map((k) => (
            <li key={k}><button type="button" aria-current={k === key ? "true" : undefined} onClick={() => setKey(k)} className={`w-full px-4 py-2 text-left font-mono text-[0.75rem] hover:bg-surface-hover ${k === key ? "bg-primary-subtle/60" : ""}`}>{k}</button></li>
          ))}
        </ul>
      </Panel>
      <Panel title={`${key ?? ""} versions`} description="Newest first. Each version keeps the value it replaced, who changed it, why and the sign-off.">
        {q.isLoading ? <TableSkeleton rows={3} columns={3} withToolbar={false} /> : q.error ? <ErrorState error={q.error} compact /> : !q.data?.items.length ? <EmptyState title="No versions" /> : (
          <ol className="grid gap-3" aria-label="Versions">
            {q.data.items.map((v) => (
              <li key={v.version} className="rounded-md border border-hairline px-3 py-2 text-[0.8125rem]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Version {v.version}</span>
                  <StatusBadge status={v.state} />
                  <span className="text-muted-foreground">effective {formatDateTime(v.effective_from)}</span>
                  <span className="ml-auto text-subtle-foreground">{v.created_by} · {formatDateTime(v.created_at)}</span>
                </div>
                <p className="mt-1">Reason: {v.reason}{v.sign_off_ref ? ` · Sign-off ${v.sign_off_ref}` : ""}</p>
                <DiffList before={v.previous_value} after={v.value} />
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

function DiffList({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> }) {
  if (!before) return <p className="text-support text-muted-foreground">First version.</p>;
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (!keys.length) return <p className="text-support text-muted-foreground">No value change.</p>;
  return (
    <ul className="mt-1 grid gap-0.5 text-support">
      {keys.map((k) => <li key={k}><span className="font-mono">{k}</span>: <span className="text-danger line-through">{JSON.stringify(before[k])}</span> → <span className="text-success">{JSON.stringify(after[k])}</span></li>)}
    </ul>
  );
}
