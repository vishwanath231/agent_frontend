import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { Timeline } from "@/components/shared/timeline";
import { RecordLink } from "@/components/shared/record-link";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth";
import { auditToTimeline, actorKind } from "@/features/platform/audit/components/entity-history";
import { useEntityHistory } from "@/features/platform/audit/api/audit-queries";
import { formatDate } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useSalesReport } from "../../api/sales-queries";

const LANES = [
  { id: "human", label: "Humans" },
  { id: "agent", label: "Sales assistant" },
  { id: "peer", label: "Other systems" },
  { id: "execution", label: "Execution" },
  { id: "system", label: "System" },
];

/** UI-SA-09 Activity history: immutable timeline per enquiry, quotation or customer, with actor swimlane filters. */
export function ActivityPage() {
  const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const entity = sp.get("entity") ?? "";
  const [input, setInput] = useState(entity);
  const [lanes, setLanes] = useState<string[]>(LANES.map((l) => l.id));
  const today = useSalesReport("activity");
  const hist = useEntityHistory(entity || null);
  const items = useMemo(() => {
    const rows = (hist.data?.items ?? []).filter((e) => lanes.includes(actorKind(e) ?? "system"));
    return auditToTimeline([...rows].reverse());
  }, [hist.data, lanes]);
  const open = (id: string) => {
    setInput(id);
    setSp({ entity: id }, { replace: true });
  };

  return (
    <Page>
      <PageHeader title="Activity" screenId="UI-SA-09" description="Immutable history per enquiry, quotation or customer: agent tasks, peer results, human decisions and sends." />
      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Find a record">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (input.trim()) open(input.trim().toUpperCase()); }}>
              <Input aria-label="Record ID" placeholder="ENQ-…, QUO-…, CUST-…" value={input} onChange={(e) => setInput(e.target.value)} />
              <Button type="submit" variant="outline" size="icon" aria-label="Show history"><Search aria-hidden /></Button>
            </form>
          </Panel>
          <Panel title="Today" description={today.data ? formatDate(today.data.date) : undefined}>
            {today.isLoading ? <FeedSkeleton rows={3} /> : today.error ? <ErrorState error={today.error} compact onRetry={() => void today.refetch()} /> : (
              <div className="grid gap-3 text-[13px]">
                <div>
                  <div className="mb-1 text-label text-subtle-foreground">Enquiries received ({today.data?.enquiries_received ?? 0})</div>
                  <div className="flex flex-wrap gap-1.5">{today.data?.enquiry_ids.map((id) => <button key={id} type="button" onClick={() => open(id)} className="rounded border px-1.5 py-0.5 tabular hover:bg-surface-hover">{id}</button>)}</div>
                </div>
                <div>
                  <div className="mb-1 text-label text-subtle-foreground">Quotations sent ({today.data?.quotations_sent ?? 0})</div>
                  <div className="flex flex-wrap gap-1.5">{today.data?.quotation_ids.map((id) => <button key={id} type="button" onClick={() => open(id)} className="rounded border px-1.5 py-0.5 tabular hover:bg-surface-hover">{id}</button>)}</div>
                </div>
              </div>
            )}
          </Panel>
        </div>
        <Panel
          title={entity ? <span className="flex items-center gap-2">History of <RecordLink id={entity} /></span> : "History"}
          actions={entity ? (
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by actor">
              {LANES.map((l) => {
                const on = lanes.includes(l.id);
                return (
                  <button key={l.id} type="button" aria-pressed={on} onClick={() => setLanes((s) => (on ? s.filter((x) => x !== l.id) : [...s, l.id]))}
                    className={cn("rounded-md border px-2 py-1 text-[12px] font-medium", on ? "border-primary/30 bg-primary-subtle text-primary" : "text-muted-foreground hover:bg-surface-hover")}>
                    {l.label}
                  </button>
                );
              })}
            </div>
          ) : undefined}
        >
          {!entity ? (
            <EmptyState title="Choose a record" description="Enter an ID or pick one of today's records to see its timeline." />
          ) : hist.isLoading ? (
            <FeedSkeleton />
          ) : hist.error ? (
            <ErrorState error={hist.error} onRetry={() => void hist.refetch()} />
          ) : (
            <>
              <Timeline items={items} empty="No recorded activity for this record and filter." />
              {can("agents.read") && hist.data?.items.some((e) => e.trace_id) && (
                <p className="mt-4 text-support text-muted-foreground">
                  Traces: {[...new Set(hist.data.items.map((e) => e.trace_id).filter(Boolean))].map((t) => <Link key={t} className="mr-2 text-primary hover:underline" to={`/platform/agents/traces/${t}`}>{t!.slice(0, 12)}…</Link>)}
                </p>
              )}
            </>
          )}
        </Panel>
      </div>
    </Page>
  );
}
