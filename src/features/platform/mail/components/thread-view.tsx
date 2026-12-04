import { ArrowDownLeft, ArrowUpRight, Paperclip } from "lucide-react";
import type { MailMessage, Thread } from "@/api/types";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { ConfidenceIndicator } from "@/components/shared/confidence-indicator";
import { Bone } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { formatDateTime } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useMailMessage, useThread } from "../api/mail-queries";

/** One message, with the full body fetched on demand. Body and headers are external content: rendered as text. */
export function MessageCard({ m, defaultBody }: { m: MailMessage; defaultBody?: boolean }) {
  const full = useMailMessage(defaultBody ? m.id : null);
  const msg = full.data ?? m;
  const inbound = m.direction === "in";
  return (
    <article className={cn("rounded-lg border bg-card shadow-panel", !inbound && "border-primary/25")} aria-label={`${inbound ? "Received" : "Sent"} ${m.subject}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2.5 text-[0.8125rem]">
        {inbound ? <ArrowDownLeft aria-label="Received" className="size-4 text-info" /> : <ArrowUpRight aria-label="Sent" className="size-4 text-primary" />}
        <span className="font-medium">{inbound ? msg.from_addr : `To ${msg.to_addrs.join(", ")}`}</span>
        <span className="text-muted-foreground">{formatDateTime(msg.received_at)}</span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          {msg.classification && <Pill tone="neutral">{humanize(msg.classification)}</Pill>}
          {msg.classification_confidence != null && <ConfidenceIndicator value={msg.classification_confidence} showBar={false} />}
          {msg.source !== "smtp" && msg.source !== "imap" && <Pill tone="simulated">{humanize(msg.source)}</Pill>}
          {msg.linked_entity_id && <RecordLink id={msg.linked_entity_id} />}
          <RecordLink id={msg.id} />
        </span>
      </header>
      <div className="grid gap-2 px-4 py-3">
        <div className="text-[0.8125rem] font-medium">{msg.subject}</div>
        {defaultBody ? (
          full.isLoading ? <Bone className="h-20 w-full" /> : full.error ? <ErrorState compact error={full.error} onRetry={() => void full.refetch()} /> : <UntrustedText text={msg.body_text ?? msg.snippet ?? ""} maxHeight="20rem" />
        ) : <UntrustedText text={msg.body_text ?? msg.snippet ?? ""} maxHeight="20rem" />}
        {(msg.attachments?.length ?? 0) > 0 && (
          <ul className="flex flex-wrap gap-2">
            {msg.attachments!.map((a) => <li key={a.id}><a className="inline-flex items-center gap-1 rounded-md border border-hairline px-2 py-1 text-[0.75rem] hover:bg-surface-hover" href={`/api/v1/artifacts/${a.id}`} download><Paperclip aria-hidden className="size-3.5" />{a.filename}</a></li>)}
          </ul>
        )}
        {!msg.attachments && msg.attachment_ids.length > 0 && <p className="text-support text-muted-foreground"><Paperclip aria-hidden className="mr-1 inline size-3.5" />{msg.attachment_ids.length} attachment(s)</p>}
      </div>
    </article>
  );
}

/** A mail thread: subject, party and entity links, then each message oldest first. */
export function ThreadView({ id }: { id: string }) {
  const q = useThread(id);
  if (q.isLoading) return <div className="grid gap-3"><Bone className="h-6 w-1/2" /><Bone className="h-40 w-full" /><Bone className="h-40 w-full" /></div>;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const t: Thread = q.data;
  return (
    <div className="grid gap-3">
      <div>
        <h2 className="text-section">{t.subject}</h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
          <span>{t.id}</span><StatusBadge status={t.mailbox} />
          {t.party_id && <span>Party <RecordLink id={t.party_id} /></span>}
          {t.entity_id && <span>Linked to <RecordLink id={t.entity_id} /></span>}
          <span>{t.messages.length} message{t.messages.length === 1 ? "" : "s"}</span>
        </div>
      </div>
      {t.messages.map((m) => <MessageCard key={m.id} m={m} />)}
    </div>
  );
}
