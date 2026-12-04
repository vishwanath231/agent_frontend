import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { Approval } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { InlineWarning } from "@/components/shared/data-gaps";
import { SlaBadge } from "@/components/shared/sla-badge";
import { DataTable, SortableHeader } from "@/components/data-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useNow } from "@/hooks/use-now";
import { formatInr } from "@/utils/currency";
import { formatAge, formatDateTimeShort, formatTimeLeft } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useApprovals, type ApprovalTab } from "../api/approval-queries";
import { DelegationPanel } from "../components/delegation-panel";
import { agentName } from "@/lib/agents";

const ACTIONS = ["AP-QUO-SEND", "AP-DISC", "AP-DEL-COMMIT", "AP-FUP-SEND", "AP-RFQ-SEND", "AP-SUP-SELECT", "AP-PO-ISSUE", "AP-SUP-FUP-SEND"];
const SOON_MS = 4 * 3600_000;

/** UI-PL-02 Approval queue (D-APR): what awaits my decision, with SLA clock. Bulk approval is intentionally absent. */
export function ApprovalQueuePage() {
  const { can } = useAuth();
  const nav = useNavigate();
  const now = useNow(30_000);
  const [sp, setSp] = useSearchParams();
  const decider = can("approvals.decide");
  const tab = sp.get("tab") ?? (decider ? "mine" : "pending");
  const apiTab: ApprovalTab = tab === "decided" ? "all" : tab === "pending" ? "pending" : "mine";
  const q = useApprovals(apiTab, tab !== "delegation");
  const rows = useMemo(() => (q.data?.items ?? []).filter((a) => (tab === "decided" ? a.status !== "pending" : true)), [q.data, tab]);
  // P-05 §6 escalation banner: approvals the server reports past their SLA (WF-01 §2.4), and expiry close to hand.
  const overdue = rows.filter((a) => a.status === "pending" && a.sla?.state === "overdue");
  const expiring = rows.filter((a) => a.status === "pending" && a.expires_at && new Date(a.expires_at).getTime() - now.getTime() < SOON_MS);

  const columns = useMemo<ColumnDef<Approval, unknown>[]>(
    () => [
      { accessorKey: "id", header: ({ column }) => <SortableHeader column={column} title="Approval" />, cell: ({ row }) => <span className="font-medium tabular">{row.original.id}</span>, meta: { label: "Approval" } },
      { accessorKey: "action", header: "Action", cell: ({ getValue }) => <span className="rounded bg-surface-secondary px-1.5 py-0.5 font-mono text-[0.6875rem] text-subtle-foreground">{String(getValue())}</span>, filterFn: "equalsString", meta: { label: "Action" } },
      { id: "entity", accessorFn: (r) => `${r.artifact_id} v${r.artifact_version}`, header: "Entity", cell: ({ row }) => <span className="flex items-center gap-1"><RecordLink id={row.original.artifact_id} type={row.original.artifact_type} /><span className="text-muted-foreground">v{row.original.artifact_version}</span></span>, meta: { label: "Entity" } },
      { accessorKey: "requested_by", header: "Requester", cell: ({ row }) => <span>{agentName(row.original.requested_by)}{row.original.requested_for_user ? <span className="text-muted-foreground"> · {row.original.requested_for_user}</span> : null}</span>, meta: { label: "Requester" } },
      { accessorKey: "amount", header: ({ column }) => <SortableHeader column={column} title="Amount" align="right" />, sortingFn: (a, b) => Number(a.original.amount ?? 0) - Number(b.original.amount ?? 0), cell: ({ getValue }) => <span className="tabular">{formatInr(getValue() as string)}</span>, meta: { align: "right", label: "Amount" } },
      { accessorKey: "band", header: "Band", cell: ({ getValue }) => (getValue() ? <Pill tone="brand">{String(getValue())}</Pill> : "—"), meta: { label: "Band" } },
      { accessorKey: "current_stage_roles", header: "Approver role", cell: ({ getValue }) => <span className="text-subtle-foreground">{(getValue() as string[]).join(" / ") || "—"}</span>, enableSorting: false, meta: { label: "Approver role" } },
      { accessorKey: "created_at", header: ({ column }) => <SortableHeader column={column} title="Age" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatAge(getValue() as string)}</span>, meta: { label: "Age" } },
      {
        id: "sla",
        accessorFn: (r) => (r.sla?.state === "overdue" ? "0" : "1") + (r.sla?.due_at ?? "9"),
        header: ({ column }) => <SortableHeader column={column} title="SLA" />,
        cell: ({ row }) => <SlaBadge sla={row.original.sla} now={now} />,
        meta: { label: "SLA" },
      },
      {
        id: "expires",
        accessorFn: (r) => r.expires_at ?? "",
        header: ({ column }) => <SortableHeader column={column} title="Expires in" />,
        cell: ({ row }) => {
          const a = row.original;
          if (a.status !== "pending" || !a.expires_at) return <span className="text-muted-foreground">{a.decided_at ? formatDateTimeShort(a.decided_at) : "—"}</span>;
          const left = new Date(a.expires_at).getTime() - now.getTime();
          return <span className={cn("tabular", left < 0 ? "font-medium text-danger" : left < SOON_MS ? "font-medium text-warning" : "text-subtle-foreground")}>{left < 0 ? "Expired" : formatTimeLeft(left)}</span>;
        },
        meta: { label: "Expires in" },
      },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <span className="flex items-center gap-1.5"><StatusBadge status={row.original.status} />{row.original.actionable && <Pill tone="brand">Yours</Pill>}</span>, meta: { label: "Status" } },
    ],
    [now],
  );

  return (
    <Page>
      <PageHeader title="Approvals" screenId="UI-PL-02" description="Every action awaiting a human decision. Open an approval to review the full package; each one is decided individually." />
      <Tabs value={tab} onValueChange={(v) => setSp({ tab: v }, { replace: true })} className="mb-4">
        <TabsList>
          {decider && <TabsTrigger value="mine">Waiting for me</TabsTrigger>}
          <TabsTrigger value="pending">All pending</TabsTrigger>
          <TabsTrigger value="decided">Decided</TabsTrigger>
          {decider && <TabsTrigger value="delegation">Delegation</TabsTrigger>}
        </TabsList>
        <TabsContent value={tab}>
      {tab === "delegation" ? (
        <DelegationPanel />
      ) : (
        <>
          {overdue.length > 0 && tab !== "decided" && (
            <InlineWarning tone="danger" className="mb-4">
              {overdue.length} approval{overdue.length > 1 ? "s have" : " has"} passed the SLA ({overdue.map((a) => a.id).join(", ")}). The approvers and the supervisor have been notified.
            </InlineWarning>
          )}
          {expiring.length > 0 && tab !== "decided" && (
            <InlineWarning tone="warning" className="mb-4">{expiring.length} approval{expiring.length > 1 ? "s are" : " is"} expired or expire within 4 hours. Expired approvals cannot be decided and must be re-requested.</InlineWarning>
          )}
          <DataTable
            columns={columns}
            data={rows}
            isLoading={q.isLoading}
            error={q.error}
            onRetry={() => void q.refetch()}
            onRowClick={(a) => nav(`/platform/approvals/${a.id}`)}
            urlKey={`apr${tab}`}
            searchPlaceholder="Search approval, entity or requester…"
            initialSorting={[{ id: tab === "decided" ? "created_at" : "sla", desc: tab === "decided" }]}
            filters={[{ columnId: "action", label: "Action", options: ACTIONS.map((a) => ({ value: a, label: a })) }]}
            emptyTitle={tab === "mine" ? "Nothing is waiting for your decision" : tab === "decided" ? "No decided approvals" : "No pending approvals"}
            emptyDescription={tab === "mine" ? "Approvals you are eligible to decide appear here." : undefined}
            caption="Approvals"
          />
          <p className="mt-2 text-support text-muted-foreground">Policy-check results are listed inside each approval package (the list endpoint does not return them).</p>
        </>
      )}
        </TabsContent>
      </Tabs>
    </Page>
  );
}
