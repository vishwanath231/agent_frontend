import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AuditEntry } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { JsonView } from "@/components/shared/json-view";
import { HashDisplay } from "@/components/shared/hash-display";
import { DataTable, SortableHeader } from "@/components/data-table";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDateTime, formatDateTimeShort } from "@/utils/date";
import { exportCsv } from "@/utils/export";
import { actorKind } from "../components/entity-history";
import { useAuditLog, useAuditVerify } from "../api/audit-queries";
import { agentName, agentIdFromName } from "@/lib/agents";

const KEYS = ["entity", "actor", "row"] as const;

/** UI-PL-05 Audit log: append-only, hash-chained record of every human and agent action. Read-only. */
export function AuditLogPage() {
  const [u, setU] = useUrlState(KEYS);
  const entity = useDebouncedValue(u.entity.trim(), 400);
  const actor = agentIdFromName(useDebouncedValue(u.actor.trim(), 400));
  const q = useAuditLog({ entity_id: entity || undefined, actor: actor || undefined, limit: 1000 });
  const [verifyOn, setVerifyOn] = useState(false);
  const verify = useAuditVerify(verifyOn);
  const selected = q.data?.items.find((e) => String(e.id) === u.row) ?? null;
  const columns = useMemo<ColumnDef<AuditEntry, unknown>[]>(() => [
    { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="#" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() as number}</span>, meta: { label: "#" } },
    { accessorKey: "ts", header: ({ column }) => <SortableHeader column={column} title="Time (IST)" />, cell: ({ getValue }) => <span className="tabular">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Time" } },
    { accessorKey: "actor", header: "Actor", cell: ({ row }) => <span className="inline-flex items-center gap-1.5">{agentName(row.original.actor)}<Pill tone={actorKind(row.original) === "agent" ? "brand" : "neutral"}>{row.original.actor_type}</Pill></span>, meta: { label: "Actor" } },
    { accessorKey: "action", header: "Action", cell: ({ getValue }) => <code className="text-[0.75rem]">{getValue() as string}</code>, meta: { label: "Action" } },
    { accessorKey: "entity_id", header: "Record", cell: ({ row }) => (row.original.entity_id ? <span className="inline-flex items-center gap-1.5"><span className="text-muted-foreground">{row.original.entity_type}</span><RecordLink id={row.original.entity_id} /></span> : "—"), meta: { label: "Record" } },
    { accessorKey: "hash", header: "Hash", cell: ({ getValue }) => <code className="text-[0.6875rem] text-muted-foreground">{(getValue() as string).slice(0, 12)}</code>, enableSorting: false, meta: { label: "Hash" } },
  ], []);
  const exportRows = () => exportCsv("audit-log", ["id", "ts", "actor", "actor_type", "action", "entity_type", "entity_id", "trace_id", "hash", "prev_hash", "details"],
    (q.data?.items ?? []).map((e) => [e.id, e.ts, e.actor, e.actor_type, e.action, e.entity_type, e.entity_id, e.trace_id, e.hash, e.prev_hash, JSON.stringify(e.details)]));
  return (
    <Page wide>
      <PageHeader title="Audit log" screenId="UI-PL-05" description="Append-only and hash-chained. Every entry links to the one before it, so any change to history breaks the chain."
        actions={<><Button variant="outline" onClick={exportRows} disabled={!q.data?.items.length}><Download aria-hidden /> Export CSV</Button><SubmitButton variant="outline" pending={verify.isFetching} onClick={() => (verifyOn ? void verify.refetch() : setVerifyOn(true))}><ShieldCheck aria-hidden /> Verify chain</SubmitButton></>} />
      {verify.data && (
        verify.data.intact
          ? <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-success/30 bg-success-subtle px-3 py-2.5 text-[0.8125rem] text-success"><ShieldCheck aria-hidden className="size-4" />Chain verified by the server: every entry matches its predecessor.</div>
          : <div role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-danger/30 bg-danger-subtle px-3 py-2.5 text-[0.8125rem] text-danger"><ShieldAlert aria-hidden className="size-4" />Chain broken at entry #{verify.data.first_bad_id}. History from that entry may have been altered. Report this to the platform owner.</div>
      )}
      <Panel className="mb-4" bodyClassName="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <Field label="Record id" htmlFor="au-entity" hint="Exact id, e.g. QUO-…, PO-…, APR-…"><Input id="au-entity" value={u.entity} onChange={(e) => setU({ entity: e.target.value })} /></Field>
        <Field label="Actor" htmlFor="au-actor" hint="A user id, or an assistant name such as Sales assistant"><Input id="au-actor" value={u.actor} onChange={(e) => setU({ actor: e.target.value })} /></Field>
        <Button variant="ghost" onClick={() => setU({ entity: null, actor: null })} disabled={!u.entity && !u.actor}>Clear</Button>
      </Panel>
      <DataTable columns={columns} data={q.data?.items} isLoading={q.isLoading} error={q.error} onRetry={() => void q.refetch()} onRowClick={(e) => setU({ row: String(e.id) })}
        urlKey="au" searchPlaceholder="Filter loaded entries…" initialSorting={[{ id: "id", desc: true }]} emptyTitle="No audit entries match" caption="Audit entries" />
      <p className="mt-2 text-support text-muted-foreground">Shows the latest 1,000 entries for the filters above.</p>
      <Sheet open={!!selected} onOpenChange={(o) => !o && setU({ row: null })}>
        <SheetContent className="w-[36.25rem] sm:max-w-[36.25rem]">
          <SheetHeader><SheetTitle>Audit entry #{selected?.id}</SheetTitle><SheetDescription><code className="text-[0.75rem]">{selected?.action}</code> · {formatDateTime(selected?.ts)}</SheetDescription></SheetHeader>
          {selected && (
            <div className="grid gap-3 overflow-y-auto px-4 pb-6 text-[0.8125rem]">
              <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
                <dt className="text-muted-foreground">Actor</dt><dd>{agentName(selected.actor)} ({selected.actor_type})</dd>
                <dt className="text-muted-foreground">Record</dt><dd>{selected.entity_type ?? "—"} <RecordLink id={selected.entity_id} /></dd>
                <dt className="text-muted-foreground">Trace</dt><dd>{selected.trace_id ? <Link className="break-all text-primary hover:underline" to={`/platform/agents/traces/${selected.trace_id}`}>{selected.trace_id}</Link> : "—"}</dd>
                <dt className="text-muted-foreground">IP</dt><dd>{selected.ip ?? "—"}</dd>
                <dt className="text-muted-foreground">Hash</dt><dd><HashDisplay hash={selected.hash} /></dd>
                <dt className="text-muted-foreground">Previous</dt><dd><HashDisplay hash={selected.prev_hash} /></dd>
              </dl>
              <div className="text-label">Details</div>
              <JsonView value={selected.details} maxHeight="50vh" />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </Page>
  );
}
