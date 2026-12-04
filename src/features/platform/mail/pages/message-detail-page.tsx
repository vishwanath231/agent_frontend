import { Link, useParams } from "react-router-dom";
import { MessagesSquare } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { RecordLink } from "@/components/shared/record-link";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { humanize } from "@/components/shared/status-badge";
import { formatDateTime } from "@/utils/date";
import { useMailMessage } from "../api/mail-queries";
import { MessageCard } from "../components/thread-view";

/** One mail message with headers, classification, links and attachments (downloads only). */
export function MessageDetailPage() {
  const { id = "" } = useParams();
  const q = useMailMessage(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  const m = q.data;
  return (
    <Page>
      <PageHeader title={m.subject || "(no subject)"} meta={<span>{m.id}</span>}
        actions={m.thread_id && <Button variant="outline" asChild><Link to={`/platform/mail/threads/${m.thread_id}`}><MessagesSquare aria-hidden /> Whole thread</Link></Button>} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <MessageCard m={m} />
        <Panel title="Headers">
          <KeyValueList items={[
            ["Mailbox", humanize(m.mailbox)], ["Direction", m.direction === "in" ? "Received" : "Sent"], ["From", m.from_addr], ["To", m.to_addrs.join(", ") || "—"], ["Cc", m.cc_addrs.join(", ") || "—"],
            ["Received", formatDateTime(m.received_at)], ["Provider id", <code className="break-all text-[0.6875rem]">{m.provider_message_id}</code>], ["In reply to", m.in_reply_to ? <code className="break-all text-[0.6875rem]">{m.in_reply_to}</code> : "—"],
            ["Party", m.party_id ? <span>{m.party_type} <RecordLink id={m.party_id} /></span> : "Unknown"], ["Linked to", m.linked_entity_id ? <span>{m.linked_entity_type} <RecordLink id={m.linked_entity_id} /></span> : "—"],
            ["Processed", m.processed ? "Yes" : "Not yet"], ["Source", humanize(m.source)],
          ]} />
        </Panel>
      </div>
    </Page>
  );
}
