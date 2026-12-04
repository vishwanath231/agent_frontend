import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import type { MailMessage } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { ConfidenceIndicator } from "@/components/shared/confidence-indicator";
import { DataTable, SortableHeader } from "@/components/data-table";
import { useAuth } from "@/features/auth";
import { formatDateTimeShort } from "@/utils/date";
import { useMailMessages } from "../api/mail-queries";

/** Mailboxes: every message in the mailboxes you can read (server-filtered by permission), newest first. */
export function MailboxesPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const q = useMailMessages();
  const columns = useMemo<ColumnDef<MailMessage, unknown>[]>(() => [
    { accessorKey: "received_at", header: ({ column }) => <SortableHeader column={column} title="Time (IST)" />, cell: ({ getValue }) => <span className="tabular text-muted-foreground">{formatDateTimeShort(getValue() as string)}</span>, meta: { label: "Time" } },
    { accessorKey: "mailbox", header: "Mailbox", cell: ({ getValue }) => humanize(getValue() as string), filterFn: "equalsString", meta: { label: "Mailbox" } },
    { accessorKey: "direction", header: "Direction", cell: ({ getValue }) => (getValue() === "in" ? <Pill tone="info">Received</Pill> : <Pill tone="brand">Sent</Pill>), filterFn: "equalsString", meta: { label: "Direction" } },
    { id: "party", accessorFn: (m) => (m.direction === "in" ? m.from_addr : m.to_addrs.join(", ")), header: "From / to", meta: { label: "From / to" } },
    { accessorKey: "subject", header: "Subject", cell: ({ row }) => <span className="block max-w-[26.25rem]"><span className="block truncate font-medium">{row.original.subject}</span><span className="block truncate text-support text-muted-foreground">{row.original.snippet}</span></span>, meta: { label: "Subject" } },
    { accessorKey: "classification", header: "Classified as", cell: ({ row }) => (row.original.classification ? <span className="inline-flex items-center gap-1.5">{humanize(row.original.classification)}{row.original.classification_confidence != null && <ConfidenceIndicator value={row.original.classification_confidence} showBar={false} />}</span> : "—"), filterFn: "equalsString", meta: { label: "Classified as" } },
    { accessorKey: "linked_entity_id", header: "Linked to", cell: ({ getValue }) => <RecordLink id={getValue() as string | null} />, meta: { label: "Linked to" } },
    { accessorKey: "source", header: "Source", cell: ({ getValue }) => (getValue() === "simulator" ? <Pill tone="simulated">Simulator</Pill> : humanize(getValue() as string)), meta: { label: "Source" } },
  ], []);
  const classes = Array.from(new Set((q.data?.items ?? []).map((m) => m.classification).filter(Boolean) as string[]));
  return (
    <Page wide>
      <PageHeader title="Mailboxes" description={`Messages in the ${[can("sales.read") && "sales", can("procurement.read") && "purchase"].filter(Boolean).join(" and ")} mailbox. Email content is untrusted and shown as text.`} />
      <DataTable columns={columns} data={q.data?.items} isLoading={q.isLoading} error={q.error} onRetry={() => void q.refetch()} onRowClick={(m) => nav(m.thread_id ? `/platform/mail/threads/${m.thread_id}` : `/platform/mail/${m.id}`)}
        urlKey="mb" searchPlaceholder="Search subject, sender or record…" initialSorting={[{ id: "received_at", desc: true }]}
        filters={[
          { columnId: "mailbox", label: "Mailbox", options: [{ value: "sales", label: "Sales" }, { value: "purchase", label: "Purchase" }] },
          { columnId: "direction", label: "Direction", options: [{ value: "in", label: "Received" }, { value: "out", label: "Sent" }] },
          { columnId: "classification", label: "Classification", options: classes.map((c) => ({ value: c, label: humanize(c) })) },
        ]}
        emptyTitle="No mail" caption="Mail messages" />
      <p className="mt-2 text-support text-muted-foreground">The latest 300 messages.</p>
    </Page>
  );
}
