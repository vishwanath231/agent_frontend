import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Followup, Quotation } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { ViewTabs, useView, type ViewDef } from "@/components/shared/view-tabs";
import { DataTable, SortableHeader } from "@/components/data-table";
import { useUrlState } from "@/hooks/use-url-state";
import { formatInr } from "@/utils/currency";
import { formatDate, formatDateTimeShort, isPastDate, todayIst } from "@/utils/date";
import { useFollowups, useQuotations } from "../../api/sales-queries";
import { FUP_OPEN } from "../components/followup-editor";

const STATUSES = ["draft", "blocked", "pending_approval", "approved", "changes_requested", "rejected", "sent", "revised", "won", "lost", "expired"];

type View = "all" | "draft" | "awaiting_approval" | "awaiting_customer" | "followups" | "closed";
/**
 * Stage 3 views. "Awaiting approval" also holds the quotation cover emails (sent only after AP-QUO-SEND), and
 * "Follow-ups due" is the former Communications screen (UI-SA-08, /sales/communications).
 */
const VIEWS: readonly ViewDef<View>[] = [
  { value: "all", label: "All", screenId: "UI-SA-06" },
  { value: "draft", label: "Draft", screenId: "UI-SA-06", description: "Drafts, blocked drafts and drafts sent back for changes" },
  { value: "awaiting_approval", label: "Awaiting approval", screenId: "UI-SA-08", description: "Waiting for AP-QUO-SEND, or approved and about to be sent" },
  { value: "awaiting_customer", label: "Awaiting customer", screenId: "UI-SA-06", description: "Sent to the customer, no decision yet" },
  { value: "followups", label: "Follow-ups", screenId: "UI-SA-08", description: "T+3 / T+7 follow-up drafts" },
  { value: "closed", label: "Closed", screenId: "UI-SA-06", description: "Won, lost or expired" },
];
const IN_VIEW: Record<Exclude<View, "followups">, (q: Quotation) => boolean> = {
  all: () => true,
  draft: (q) => ["draft", "blocked", "changes_requested", "rejected"].includes(q.status),
  awaiting_approval: (q) => ["pending_approval", "approved"].includes(q.status),
  awaiting_customer: (q) => ["sent", "revised"].includes(q.status),
  closed: (q) => ["won", "lost", "expired"].includes(q.status),
};
const FUP_KEYS = ["fstate"] as const;

/** UI-SA-06 quotation list: every draft and sent quotation with its approval state and validity, in work-queue views. */
export function QuotationsPage() {
  const [view, setView] = useView(VIEWS);
  return (
    <Page>
      <PageHeader title="Quotations" screenId="UI-SA-06" description="Agent drafts and sent quotations, and their follow-ups. Open one to review lines, terms, policy checks and the PDF before submitting for approval." />
      <ViewTabs label="Quotation views" views={VIEWS} value={view.value} onChange={setView} />
      {view.value === "followups" ? <FollowupQueue /> : <QuotationTable view={view.value} />}
    </Page>
  );
}

function QuotationTable({ view }: { view: Exclude<View, "followups"> }) {
  const nav = useNavigate();
  const q = useQuotations({});
  const data = useMemo(() => q.data?.items.filter(IN_VIEW[view]), [q.data, view]);
  const columns = useMemo<ColumnDef<Quotation, unknown>[]>(
    () => [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Quotation" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id} <span className="text-muted-foreground">v{row.original.version}</span></span>, meta: { label: "Quotation" } },
      { id: "customer", accessorFn: (r) => r.customer_name ?? r.customer_id ?? "", header: "Customer", cell: ({ getValue }) => <span className="block max-w-[13.75rem] truncate">{String(getValue()) || "—"}</span>, meta: { label: "Customer" } },
      { accessorKey: "enquiry_id", header: "Enquiry", cell: ({ getValue }) => <RecordLink id={getValue() as string} />, meta: { label: "Enquiry" } },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <span className="flex items-center gap-1.5"><StatusBadge status={row.original.status} />{row.original.partial && <Pill tone="warning">Partial</Pill>}</span>, filterFn: "equalsString", meta: { label: "Status" } },
      { accessorKey: "grand_total", header: ({ column }) => <SortableHeader column={column} title="Grand total" align="right" />, sortingFn: (a, b) => Number(a.original.grand_total) - Number(b.original.grand_total), cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, meta: { align: "right", label: "Grand total" } },
      { id: "gaps", accessorFn: (r) => r.gaps.length, header: ({ column }) => <SortableHeader column={column} title="Gaps" align="right" />, cell: ({ getValue }) => <span className={Number(getValue()) ? "text-warning tabular" : "text-muted-foreground tabular"}>{String(getValue())}</span>, meta: { align: "right", label: "Gaps" } },
      { accessorKey: "approval_id", header: "Approval", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Approval" } },
      { accessorKey: "contact_email", header: "Recipient", cell: ({ getValue }) => <span className="block max-w-[12.5rem] truncate text-subtle-foreground">{(getValue() as string) ?? "—"}</span>, meta: { label: "Recipient" } },
      { accessorKey: "valid_until", header: ({ column }) => <SortableHeader column={column} title="Valid until" />, cell: ({ getValue }) => <span className={isPastDate(getValue() as string) ? "text-danger tabular" : "tabular"}>{formatDate(getValue() as string)}</span>, meta: { label: "Valid until" } },
      { accessorKey: "sent_at", header: ({ column }) => <SortableHeader column={column} title="Sent" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{getValue() ? formatDateTimeShort(getValue() as string) : "—"}</span>, meta: { label: "Sent" } },
      { accessorKey: "updated_at", header: ({ column }) => <SortableHeader column={column} title="Updated" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Updated" } },
    ],
    [],
  );
  const capped = !!q.data && q.data.total > q.data.items.length;
  return (
    <>
      <DataTable
        key={view}
        columns={columns}
        data={data}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => nav(`/sales/quotations/${r.id}`)}
        urlKey="quo"
        searchPlaceholder="Search quotation, customer or enquiry…"
        initialSorting={[{ id: "updated_at", desc: true }]}
        initialHidden={view === "awaiting_approval" ? [] : ["contact_email"]}
        filters={[{ columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) }]}
        emptyTitle={view === "all" ? "No quotations yet" : "No quotations in this view"}
        emptyDescription="The agent drafts a quotation once an enquiry's quote pack is complete."
        caption="Quotations"
      />
      {capped && <p className="mt-2 text-support text-muted-foreground">Showing the {q.data!.items.length} most recent of {q.data!.total} quotations; views and search apply to these.</p>}
    </>
  );
}

/** Follow-ups across quotations (UI-SA-08 queue). Opening one goes to its quotation's Follow-ups tab. */
function FollowupQueue() {
  const nav = useNavigate();
  const q = useFollowups();
  const [u, setU] = useUrlState(FUP_KEYS);
  const state = u.fstate === "done" ? "done" : "open";
  const data = useMemo(() => q.data?.items.filter((f) => FUP_OPEN.includes(f.status) === (state === "open")), [q.data, state]);
  const columns = useMemo<ColumnDef<Followup, unknown>[]>(
    () => [
      { accessorKey: "id", header: "Follow-up", cell: ({ getValue }) => <span className="font-medium tabular">{getValue() as string}</span>, meta: { label: "Follow-up" } },
      { accessorKey: "kind", header: "Kind", cell: ({ getValue }) => humanize(getValue() as string), meta: { label: "Kind" } },
      { accessorKey: "quotation_id", header: "Quotation", cell: ({ row }) => <span className="tabular">{row.original.quotation_id} <span className="text-muted-foreground">v{row.original.quotation_version}</span></span>, meta: { label: "Quotation" } },
      { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
      { accessorKey: "due_date", header: ({ column }) => <SortableHeader column={column} title="Due" />, cell: ({ row }) => { const d = row.original.due_date; const due = FUP_OPEN.includes(row.original.status) && (isPastDate(d) || d === todayIst()); return <span className={due ? "font-medium text-warning tabular" : "tabular"}>{formatDate(d)}</span>; }, meta: { label: "Due" } },
      { accessorKey: "approval_id", header: "Approval", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Approval" } },
      { accessorKey: "owner_user_id", header: "Owner", cell: ({ getValue }) => <span className="text-subtle-foreground">{(getValue() as string) ?? "—"}</span>, meta: { label: "Owner" } },
    ],
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={data}
      isLoading={q.isLoading}
      error={q.error}
      onRetry={() => void q.refetch()}
      onRowClick={(f) => nav(`/sales/quotations/${f.quotation_id}?tab=followups&fup=${f.id}`)}
      urlKey="fq"
      searchPlaceholder="Search follow-up or quotation…"
      initialSorting={[{ id: "due_date", desc: state === "done" }]}
      toolbar={<ToggleGroupLite label="Follow-up state" value={state} onChange={(v) => setU({ fstate: v === "open" ? null : v })} options={[{ value: "open", label: "Open" }, { value: "done", label: "Sent / closed" }]} />}
      filters={[{ columnId: "status", label: "Status", options: (state === "open" ? FUP_OPEN : ["sent", "skipped", "cancelled"]).map((s) => ({ value: s, label: humanize(s) })) }]}
      emptyTitle={state === "open" ? "No follow-ups waiting" : "Nothing sent yet"}
      emptyDescription="Follow-up drafts appear three and seven days after a quotation is sent. Every send needs an AP-FUP-SEND approval."
      caption="Quotation follow-ups"
    />
  );
}
