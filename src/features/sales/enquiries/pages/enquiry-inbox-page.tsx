import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, MailPlus, RotateCw } from "lucide-react";
import type { Enquiry } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { SlaBadge } from "@/components/shared/sla-badge";
import { ConfidenceIndicator, LOW_CONFIDENCE } from "@/components/shared/confidence-indicator";
import { DataTable, SortableHeader } from "@/components/data-table";
import { RowActions } from "@/components/data-table/row-actions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Pill } from "@/components/shared/status-badge";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { ViewTabs, useView, type ViewDef } from "@/components/shared/view-tabs";
import { useAuth } from "@/features/auth";
import { isDevEnv, useSystemInfo } from "@/hooks/use-system-info";
import { formatDate, formatDateTimeShort, isPastDate } from "@/utils/date";
import { useEnquiries, usePatchEnquiry } from "../../api/sales-queries";
import { EnquiryPreview } from "../components/enquiry-preview";

const STATUSES = ["received", "needs_info", "extracted", "pack_building", "quote_draft", "quoted", "won", "lost", "closed_not_enquiry"];
const CLOSED = ["won", "lost", "closed_not_enquiry"];

type View = "all" | "new" | "needs_info" | "open_rfqs";
/** Stage 3: the former RFQ management screen (UI-SA-03 list, /sales/rfqs) is the "Open RFQs" view of this queue. */
const VIEWS: readonly ViewDef<View>[] = [
  { value: "all", label: "All", screenId: "UI-SA-02" },
  { value: "new", label: "New", screenId: "UI-SA-02", description: "Captured and extracted, not yet in a quote pack" },
  { value: "needs_info", label: "Needs info", screenId: "UI-SA-02", description: "Waiting for missing or conflicting details" },
  { value: "open_rfqs", label: "Open RFQs", screenId: "UI-SA-03", description: "Every enquiry still being quoted, by quote-pack stage" },
];
const IN_VIEW: Record<View, (e: Enquiry) => boolean> = {
  all: () => true,
  new: (e) => e.status === "received" || e.status === "extracted",
  needs_info: (e) => e.status === "needs_info",
  open_rfqs: (e) => !CLOSED.includes(e.status),
};

type Row = Enquiry & { gaps: number; has_gaps: string; low_conf: string };

/**
 * UI-SA-02 Customer inquiry inbox: every captured enquiry/RFQ with gaps, confidence and status; preview drawer.
 * Views (Stage 3): All · New · Needs info · Open RFQs (UI-SA-03 list). Availability (UI-SA-07) is a panel on the enquiry.
 */
export function EnquiryInboxPage() {
  const { can } = useAuth();
  const nav = useNavigate();
  const sys = useSystemInfo();
  const [view, setView] = useView(VIEWS);
  const q = useEnquiries({ page_size: 100 });
  const [preview, setPreview] = useState<string | null>(null);
  const [closeId, setCloseId] = useState<Enquiry | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      (q.data?.items ?? []).filter(IN_VIEW[view.value]).map((e) => ({
        ...e,
        gaps: e.missing_fields.length + e.conflicts.length,
        has_gaps: e.missing_fields.length + e.conflicts.length ? "yes" : "no",
        low_conf: e.confidence != null && Number(e.confidence) < LOW_CONFIDENCE ? "yes" : "no",
      })),
    [q.data, view.value],
  );
  const capped = !!q.data && q.data.total > q.data.items.length;

  const columns = useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      {
        accessorKey: "id",
        header: ({ column }) => <SortableHeader column={column} title="Enquiry" />,
        cell: ({ row }) => (
          <Link to={`/sales/enquiries/${row.original.id}`} className="font-medium text-primary tabular hover:underline" onClick={(e) => e.stopPropagation()}>
            {row.original.id}
          </Link>
        ),
        meta: { label: "Enquiry" },
      },
      { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Received" />, cell: ({ getValue }) => <span className="tabular">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Received" } },
      {
        id: "customer",
        accessorFn: (r) => r.customer_name ?? r.customer_text ?? "",
        header: ({ column }) => <SortableHeader column={column} title="Customer" />,
        cell: ({ row }) =>
          row.original.customer_id ? (
            <span className="block max-w-[13.75rem] truncate">{row.original.customer_name ?? row.original.customer_id}</span>
          ) : (
            <span className="block max-w-[13.75rem] truncate">
              <Pill tone="warning" className="mr-1.5">New</Pill>
              {row.original.customer_text ?? "Unknown sender"}
            </span>
          ),
        meta: { label: "Customer" },
      },
      { accessorKey: "products", header: "Products", cell: ({ getValue }) => <span className="block max-w-[16.25rem] truncate text-subtle-foreground">{(getValue() as string) || "—"}</span>, meta: { label: "Products" } },
      {
        accessorKey: "quote_by",
        header: ({ column }) => <SortableHeader column={column} title="Quote by" />,
        cell: ({ row }) => {
          const v = row.original.quote_by;
          const late = v && isPastDate(v) && !["quoted", "won", "lost", "closed_not_enquiry"].includes(row.original.status);
          return <span className={late ? "font-medium text-danger tabular" : "tabular"}>{formatDate(v)}</span>;
        },
        meta: { label: "Quote by" },
      },
      { accessorKey: "status", header: "Status", cell: ({ getValue }) => <StatusBadge status={getValue() as string} />, filterFn: "equalsString", meta: { label: "Status" } },
      { id: "sla", accessorFn: (r) => r.sla?.state ?? "", header: "SLA", cell: ({ row }) => <SlaBadge sla={row.original.sla} showSegment={row.original.sla?.segment !== "quote_pack"} />, enableSorting: false, meta: { label: "SLA" } },
      {
        accessorKey: "gaps",
        header: ({ column }) => <SortableHeader column={column} title="Gaps" align="right" />,
        cell: ({ row }) =>
          row.original.gaps ? (
            <span className="text-warning tabular" title={[...row.original.missing_fields, ...row.original.conflicts.map((c) => `conflict: ${c.field ?? ""}`)].join(", ")}>
              {row.original.gaps}
            </span>
          ) : (
            <span className="text-muted-foreground tabular">0</span>
          ),
        meta: { align: "right", label: "Gaps" },
      },
      { accessorKey: "confidence", header: "Confidence", cell: ({ getValue }) => <ConfidenceIndicator value={getValue() as string | null} />, meta: { label: "Confidence" }, enableSorting: false },
      { accessorKey: "owner_user_id", header: "Owner", cell: ({ getValue }) => <span className="text-subtle-foreground">{(getValue() as string) ?? "Unassigned"}</span>, meta: { label: "Owner" } },
      { accessorKey: "has_gaps", header: "Has gaps", filterFn: "equalsString", meta: { label: "Has gaps" } },
      { accessorKey: "low_conf", header: "Low confidence", filterFn: "equalsString", meta: { label: "Low confidence" } },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            label={`Actions for ${row.original.id}`}
            actions={[
              { label: "Open 360", icon: <ExternalLink aria-hidden />, onSelect: () => nav(`/sales/enquiries/${row.original.id}`) },
              ...(can("sales.write") && !["closed_not_enquiry", "won", "lost"].includes(row.original.status)
                ? [{ label: "Mark as not an enquiry", onSelect: () => setCloseId(row.original), destructive: true }]
                : []),
            ]}
          />
        ),
      },
    ],
    [can, nav],
  );

  return (
    <Page>
      <PageHeader
        title="Customer enquiries"
        screenId="UI-SA-02"
        description="Every enquiry and RFQ captured from the sales mailbox, with what the agent extracted and what is still missing."
        meta={<AsOfTimestamp at={q.dataUpdatedAt ? new Date(q.dataUpdatedAt).toISOString() : null} />}
        actions={
          <>
            <Button variant="outline" onClick={() => void q.refetch()} disabled={q.isFetching}>
              <RotateCw aria-hidden className={q.isFetching ? "animate-spin" : undefined} /> Refresh
            </Button>
            {can("mail.simulate") && isDevEnv(sys.data?.env) && (
              <Button variant="outline" asChild>
                <Link to="/platform/mail-simulator?mailbox=sales"><MailPlus aria-hidden /> Simulate email</Link>
              </Button>
            )}
          </>
        }
      />
      <ViewTabs label="Enquiry views" views={VIEWS} value={view.value} onChange={setView} />
      <DataTable
        columns={columns}
        data={rows}
        isLoading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        onRowClick={(r) => setPreview(r.id)}
        isRowActive={(r) => r.id === preview}
        searchPlaceholder="Search enquiry ID, customer or product…"
        urlKey="enq"
        initialSorting={[{ id: "created_at", desc: true }]}
        initialHidden={["owner_user_id", "has_gaps", "low_conf"]}
        filters={[
          { columnId: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
          { columnId: "has_gaps", label: "Gaps", options: [{ value: "yes", label: "Has gaps" }, { value: "no", label: "No gaps" }] },
          { columnId: "low_conf", label: "Confidence", options: [{ value: "yes", label: `Below ${LOW_CONFIDENCE}` }, { value: "no", label: `${LOW_CONFIDENCE} or above` }] },
        ]}
        emptyTitle="No enquiries yet"
        emptyDescription="Enquiries appear here as soon as the agent captures them from the sales mailbox."
        caption="Customer enquiries"
      />
      {capped && <p className="mt-2 text-support text-muted-foreground">Showing the {q.data!.items.length} most recent of {q.data!.total} enquiries; views and search apply to these.</p>}

      <Sheet open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <SheetContent className="w-[32.5rem] gap-0 p-0 sm:max-w-[32.5rem]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="tabular">{preview}</SheetTitle>
            <SheetDescription>Preview without leaving the inbox</SheetDescription>
          </SheetHeader>
          {preview && <EnquiryPreview id={preview} />}
        </SheetContent>
      </Sheet>

      {closeId && <CloseEnquiryDialog enquiry={closeId} onDone={() => setCloseId(null)} />}
    </Page>
  );
}

function CloseEnquiryDialog({ enquiry, onDone }: { enquiry: Enquiry; onDone: () => void }) {
  const patch = usePatchEnquiry(enquiry.id);
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onDone()}
      title={`Mark ${enquiry.id} as not an enquiry?`}
      description="The message is re-labelled and the enquiry closed. The change is recorded in the audit log."
      confirmLabel="Mark as not an enquiry"
      destructive
      pending={patch.isPending}
      onConfirm={() => patch.mutateAsync({ body: { status: "closed_not_enquiry" }, rowVersion: enquiry.row_version })}
    />
  );
}
