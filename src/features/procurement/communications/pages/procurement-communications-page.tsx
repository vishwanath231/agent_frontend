import { useMemo } from "react";
import { Mail } from "lucide-react";
import type { MailMessage } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { Pill, humanize } from "@/components/shared/status-badge";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SFU_OPEN, SupplierFollowupsPanel } from "../components/supplier-followups";
import { useSupplierFollowups } from "../../api/procurement-queries";
import { useUrlState } from "@/hooks/use-url-state";
import { useMailMessages } from "@/features/platform/mail/api/mail-queries";
import { MessageCard, ThreadView } from "@/features/platform/mail/components/thread-view";
import { formatAge } from "@/utils/date";
import { cn } from "@/lib/utils";

const KEYS = ["thread", "dir", "q", "tab", "fup"] as const;
type ThreadRow = { id: string; subject: string; last: MailMessage; count: number; inbound: number; entity: string | null };

/**
 * UI-PR-13 supplier communications: the purchase mailbox grouped into threads (RFQs, replies, PO, confirmations).
 * Outbound mail is only ever sent by approved workflow steps; this screen reads, it does not compose.
 */
export function ProcurementCommunicationsPage() {
  const [u, setU] = useUrlState(KEYS);
  const dir = u.dir || "all";
  const q = useMailMessages({ mailbox: "purchase" });
  const threads = useMemo(() => {
    const by = new Map<string, ThreadRow>();
    for (const m of q.data?.items ?? []) {
      if (dir !== "all" && m.direction !== dir) continue;
      const key = m.thread_id ?? m.id;
      const t = by.get(key);
      if (!t) by.set(key, { id: key, subject: m.subject, last: m, count: 1, inbound: m.direction === "in" ? 1 : 0, entity: m.linked_entity_id });
      else { t.count += 1; t.inbound += m.direction === "in" ? 1 : 0; t.entity ??= m.linked_entity_id; if (m.received_at > t.last.received_at) t.last = m; }
    }
    const needle = u.q.trim().toLowerCase();
    return [...by.values()].filter((t) => !needle || `${t.subject} ${t.last.from_addr} ${t.entity ?? ""} ${t.id}`.toLowerCase().includes(needle)).sort((a, b) => b.last.received_at.localeCompare(a.last.received_at));
  }, [q.data, dir, u.q]);
  const selected = u.thread || threads[0]?.id || null;
  const selectedIsThread = !!selected && selected.startsWith("THR");
  const tab = u.tab === "followups" ? "followups" : "mailbox";
  const sfus = useSupplierFollowups();
  const openSfus = (sfus.data?.items ?? []).filter((f) => SFU_OPEN.includes(f.status)).length;
  return (
    <Page wide>
      <PageHeader title="Supplier communications" screenId="UI-PR-13" description="Purchase mailbox by thread. Outgoing RFQs, POs and follow-ups are sent only by approved workflow steps." />
      <Tabs value={tab} onValueChange={(v) => setU({ tab: v === "mailbox" ? null : v })}>
        <TabsList className="mb-4">
          <TabsTrigger value="mailbox">Mailbox</TabsTrigger>
          <TabsTrigger value="followups">Follow-ups ({openSfus})</TabsTrigger>
        </TabsList>
        <TabsContent value="followups">
          <SupplierFollowupsPanel selectedId={u.fup || null} onSelect={(id) => setU({ fup: id })} />
        </TabsContent>
        <TabsContent value="mailbox">
      <div className="grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)]">
        <Panel flush title="Threads" actions={<ToggleGroupLite label="Direction" value={dir} onChange={(v) => setU({ dir: v === "all" ? null : v })} options={[{ value: "all", label: "All" }, { value: "in", label: "Received" }, { value: "out", label: "Sent" }]} />}>
          <div className="border-b p-3"><Input type="search" aria-label="Search threads" placeholder="Search subject, supplier or record…" value={u.q} onChange={(e) => setU({ q: e.target.value })} /></div>
          {q.isLoading ? <div className="p-3"><FeedSkeleton rows={6} /></div> : q.error ? <ErrorState compact error={q.error} onRetry={() => void q.refetch()} /> : threads.length === 0 ? <EmptyState icon={<Mail aria-hidden />} title="No supplier mail" description="RFQs, replies and PO confirmations appear here." /> : (
            <ul className="max-h-[calc(100vh-300px)] divide-y overflow-y-auto scrollbar-thin">
              {threads.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setU({ thread: t.id })} aria-current={selected === t.id ? "true" : undefined}
                    className={cn("block w-full px-4 py-3 text-left text-[13px] hover:bg-surface-hover", selected === t.id && "bg-primary-subtle/60 shadow-[inset_3px_0_0_var(--brand)]")}>
                    <div className="flex items-center gap-2"><span className="truncate font-medium">{t.subject}</span><span className="ml-auto shrink-0 text-support text-muted-foreground">{formatAge(t.last.received_at)}</span></div>
                    <div className="mt-0.5 truncate text-muted-foreground">{t.last.direction === "in" ? t.last.from_addr : `To ${t.last.to_addrs.join(", ")}`}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-support">
                      <Pill tone="neutral">{t.count} message{t.count === 1 ? "" : "s"}</Pill>
                      {t.last.classification && <Pill tone="info">{humanize(t.last.classification)}</Pill>}
                      {t.entity && <span className="text-subtle-foreground">{t.entity}</span>}
                      {!t.last.processed && t.last.direction === "in" && <Pill tone="warning">Not processed</Pill>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="min-w-0">
          {!selected ? <Panel><EmptyState title="Select a thread" /></Panel> : selectedIsThread ? <ThreadView id={selected} /> : <SingleMessage id={selected} messages={q.data?.items ?? []} />}
        </div>
      </div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function SingleMessage({ id, messages }: { id: string; messages: MailMessage[] }) {
  const m = messages.find((x) => x.id === id);
  return m ? <MessageCard m={m} defaultBody /> : <Panel><EmptyState title="Message not found" /></Panel>;
}
