import { Download, Paperclip } from "lucide-react";
import type { MailMessage } from "@/api/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { KeyValueList } from "@/components/shared/section";
import { RecordLink } from "@/components/shared/record-link";
import { formatDateTime } from "@/utils/date";

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Original email (untrusted, rendered as text) and its attachments (download only, never rendered inline). */
export function SourcePane({ message, highlights }: { message: MailMessage | null | undefined; highlights?: string[] }) {
  if (!message) return <p className="text-[0.8125rem] text-muted-foreground">No source message is linked to this record.</p>;
  const atts = message.attachments ?? [];
  return (
    <Tabs defaultValue="email" className="gap-3">
      <TabsList>
        <TabsTrigger value="email">Email</TabsTrigger>
        <TabsTrigger value="files">Attachments ({atts.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="email" className="grid gap-3">
        <KeyValueList
          items={[
            ["From", message.from_addr],
            ["Subject", message.subject],
            ["Received", formatDateTime(message.received_at)],
            ["Message", <RecordLink key="m" id={message.id} type="mail_message" />],
          ]}
        />
        <UntrustedText text={message.body_text ?? message.snippet} highlights={highlights} maxHeight="32rem" />
      </TabsContent>
      <TabsContent value="files">
        {atts.length ? (
          <ul className="divide-y divide-hairline rounded-md border border-hairline">
            {atts.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-3 py-2.5 text-[0.8125rem]">
                <Paperclip aria-hidden className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.filename}</span>
                  <span className="text-support text-muted-foreground">{a.content_type} · {kb(a.size)} · {a.classification}</span>
                </span>
                <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`/api/v1/artifacts/${a.id}`} download={a.filename}>
                  <Download aria-hidden className="size-4" /> Download
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[0.8125rem] text-muted-foreground">No attachments.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}
