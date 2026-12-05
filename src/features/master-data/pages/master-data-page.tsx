import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, FileSpreadsheet, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { Pill, humanize } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { SideMenu } from "@/components/shared/side-menu";
import { DataTable, SortableHeader } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { describeError } from "@/api/error-mapper";
import { formatDate } from "@/utils/date";
import { downloadMd, useMdRecord, useMdRecords, useMdTypes, useSetMdStatus, type MdField, type MdRecord, type MdType } from "../api/master-data-queries";
import { RecordForm } from "../components/record-form";
import { ImportDialog } from "../components/import-dialog";

const show = (f: MdField | undefined, v: unknown): string => {
  if (v == null || v === "") return "—";
  if (f?.kind === "bool") return v === true ? "Yes" : "No";
  if (Array.isArray(v)) return v.join("; ") || "—";
  if (f?.kind === "date" || f?.kind === "datetime") return formatDate(String(v));
  return String(v);
};

/**
 * Master Data (standalone operation, no ERP): maintain the records the agents use. One generic screen driven by the
 * API's type descriptors: list/search/filter, detail with audit history, create/edit, activate/deactivate, CSV/XLSX
 * export, import templates and a previewed, confirmed bulk import. Permissions come from the server.
 */
export function MasterDataPage() {
  const { type } = useParams();
  const nav = useNavigate();
  const types = useMdTypes();
  const list = types.data?.types ?? [];
  const current = list.find((t) => t.name === type) ?? list[0];
  return (
    <Page>
      <PageHeader
        title="Master data"
        screenId="PROPOSED-MDM"
        description="Customers, materials, suppliers, stock, prices, FX and credit maintained in this application (no ERP). Only active, maintained records are used by the agents in pilot and production."
      />
      {types.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {types.error && <p role="alert" className="text-sm text-destructive">{describeError(types.error).message}</p>}
      {current && (
        <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <SideMenu
            label="Master data types"
            items={list.map((t) => ({ value: t.name, label: t.label, description: t.group }))}
            value={current.name}
            onChange={(v) => nav(`/master-data/${v}`)}
          />
          <TypeView key={current.name} t={current} />
        </div>
      )}
    </Page>
  );
}

function TypeView({ t }: { t: MdType }) {
  const q = useMdRecords(t.name);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const fieldOf = useMemo(() => Object.fromEntries(t.fields.map((f) => [f.name, f])), [t]);
  const columns = useMemo<ColumnDef<MdRecord, unknown>[]>(() => [
    ...t.columns.filter((c) => c !== "active").map((c, i): ColumnDef<MdRecord, unknown> => ({
      id: c,
      accessorFn: (r) => show(fieldOf[c], r[c]),
      header: ({ column }) => <SortableHeader column={column} title={fieldOf[c]?.label ?? humanize(c)} />,
      cell: ({ row, getValue }) => (
        <span className={i === 0 ? "flex items-center gap-2 font-medium tabular" : "tabular"}>
          {String(getValue())}
          {i === 0 && <SimulatedBadge mode={row.original._data_mode} />}
        </span>
      ),
      meta: { label: fieldOf[c]?.label ?? c },
    })),
    {
      id: "status", accessorFn: (r) => (r.active ? "active" : "inactive"), header: "Status", filterFn: "equalsString",
      cell: ({ row }) => (row.original.active ? <Pill tone="success">Active</Pill> : <Pill tone="neutral">Inactive</Pill>), meta: { label: "Status" },
    },
  ], [t, fieldOf]);

  const download = (path: string, name: string) => void downloadMd(path, name).catch((e) => toast.error(describeError(e).message));
  return (
    <Panel
      title={t.label}
      description={t.used_by ? `Used by: ${t.used_by}` : undefined}
      actions={
        <>
          {t.can_write && t.can_create && <Button size="sm" onClick={() => setCreating(true)}><Plus aria-hidden /> New</Button>}
          {t.can_write && <Button size="sm" variant="outline" onClick={() => setImporting(true)}><Upload aria-hidden /> Import</Button>}
          <Button size="sm" variant="outline" onClick={() => download(`${t.name}/template?format=xlsx`, `${t.name}-template.xlsx`)}><FileSpreadsheet aria-hidden /> Template</Button>
          <Button size="sm" variant="outline" onClick={() => download(`${t.name}/export?format=xlsx`, `${t.name}.xlsx`)}><Download aria-hidden /> Export</Button>
        </>
      }
    >
      <p className="mb-3 text-[0.8125rem] text-muted-foreground">{t.description}</p>
      <DataTable
        columns={columns}
        data={q.data?.items}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        getRowId={(r) => r._pk}
        onRowClick={(r) => setOpen(r._pk)}
        urlKey={`md_${t.name}`}
        searchPlaceholder={`Search ${t.search.map((s) => fieldOf[s]?.label.toLowerCase() ?? s).join(", ")}…`}
        filters={[{ columnId: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]}
        emptyTitle={`No ${t.label.toLowerCase()} yet`}
        emptyDescription={t.can_write ? "Create records or import them from the template." : "Records are maintained by their business owners."}
        caption={t.label}
      />
      {open && <RecordSheet t={t} pk={open} onClose={() => setOpen(null)} />}
      {creating && <RecordForm t={t} record={null} open onOpenChange={(o) => !o && setCreating(false)} />}
      {importing && <ImportDialog t={t} open onOpenChange={(o) => !o && setImporting(false)} />}
    </Panel>
  );
}

function RecordSheet({ t, pk, onClose }: { t: MdType; pk: string; onClose: () => void }) {
  const d = useMdRecord(t.name, pk);
  const status = useSetMdStatus(t.name);
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const rec = d.data?.record;
  const toggle = async () => {
    if (!rec) return;
    try {
      await status.mutateAsync({ pk, rowVersion: rec._row_version, active: !rec.active, reason });
      toast.success(rec.active ? "Record deactivated: the agents no longer use it" : "Record activated");
      setReason("");
    } catch (e) {
      toast.error(describeError(e).message);
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[34rem]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">{t.label} · {pk} {rec && <SimulatedBadge mode={rec._data_mode} />}</SheetTitle>
          <SheetDescription>
            {rec ? `${rec.active ? "Active" : "Inactive"} · source ${String(rec._source_system ?? "—")} · verified ${show({ kind: "datetime" } as MdField, rec._as_of)}` : "Loading…"}
          </SheetDescription>
        </SheetHeader>
        {d.error && <p role="alert" className="px-4 text-sm text-destructive">{describeError(d.error).message}</p>}
        {rec && (
          <div className="grid gap-4 px-4 pb-6">
            <KeyValueList items={t.fields.map((f) => [f.label, show(f, rec[f.name])])} />
            {Object.keys(d.data?.references ?? {}).length > 0 && (
              <div className="text-[0.8125rem] text-muted-foreground">
                Referenced by: {Object.entries(d.data!.references).map(([k, n]) => `${humanize(k)} ${n}`).join(" · ")}. Records are never deleted; deactivate instead.
              </div>
            )}
            {d.data?.can_write && (
              <div className="grid gap-2 rounded-md border p-3">
                <Button size="sm" className="justify-self-start" onClick={() => setEditing(true)}>Edit</Button>
                {"active" in rec && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input aria-label="Reason for the status change" placeholder="Reason (at least 5 characters)" value={reason} onChange={(e) => setReason(e.target.value)} className="max-w-xs" />
                    <Button size="sm" variant="outline" disabled={reason.trim().length < 5 || status.isPending} onClick={() => void toggle()}>
                      {rec.active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                )}
              </div>
            )}
            <div>
              <h3 className="mb-2 text-sm font-semibold">History</h3>
              <ol className="grid gap-2">
                {(d.data?.history ?? []).map((h) => (
                  <li key={h.id} className="rounded-md border p-2 text-[0.8125rem]">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium">{humanize(h.action.replace("masterdata.", ""))}</span>
                      <span className="text-muted-foreground">{formatDate(h.ts)} · {h.actor}</span>
                    </div>
                    {h.details.reason && <div>Reason: {h.details.reason}</div>}
                    {h.details.changes && (
                      <div className="text-muted-foreground">
                        {Object.entries(h.details.changes).map(([k, [a, b]]) => `${k}: ${String(a ?? "—")} → ${String(b ?? "—")}`).join("; ")}
                      </div>
                    )}
                    {h.details.source && <div className="text-xs text-subtle-foreground">{h.details.source}</div>}
                  </li>
                ))}
                {(d.data?.history ?? []).length === 0 && <li className="text-[0.8125rem] text-muted-foreground">No change recorded in this application yet.</li>}
              </ol>
            </div>
          </div>
        )}
        {editing && rec && <RecordForm t={t} record={rec} open onOpenChange={(o) => !o && setEditing(false)} />}
      </SheetContent>
    </Sheet>
  );
}
