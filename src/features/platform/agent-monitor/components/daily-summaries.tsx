import type { DailySummary, DailySummaryKpi } from "@/api/types";
import { Panel } from "@/components/shared/section";
import { Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimpleTable } from "@/components/shared/simple-table";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDateTimeShort, formatDuration } from "@/utils/date";
import { agentName } from "@/lib/agents";
import { useDailySummaries, useDailySummary } from "../api/agent-queries";

/** P-02 §10 section names, in the playbook's order. Figures are the API's; nothing is recomputed here. */
const KPI_LABEL: Record<string, string> = {
  enquiry_extraction_p95_min: "Enquiry extraction p95 (min)",
  quote_pack_p95_min: "Quote pack p95 (min)",
  unapproved_external_sends: "Unapproved external sends",
  followup_drafts_on_time_pct: "Follow-up drafts on time (%)",
  quote_field_error_pct: "Quote field error (%)",
  rfq_ageing: "RFQ replies outstanding",
  unapproved_po_sends: "Unapproved PO sends",
  extraction_accuracy_pct: "Quote extraction accuracy (%)",
  comparison_without_dropped_quotes_pct: "Comparisons without dropped quotes (%)",
};

function Kpi({ k, v }: { k: string; v: DailySummaryKpi }) {
  return (
    <div className="rounded-md border border-hairline px-3 py-2">
      <div className="text-support text-muted-foreground">{KPI_LABEL[k] ?? humanize(k)}</div>
      <div className="tabular text-[0.9375rem] font-medium">
        {v.value === null ? <span title={v.unavailable ?? "No data for the day"}>{v.unavailable ? "Unavailable" : "No data"}</span> : v.value}
      </div>
      <div className="text-support text-muted-foreground">
        Target {v.target} · {v.source}
        {v.sample !== undefined && ` · sample ${v.sample}`}
        {v.oldest_days != null && ` · oldest ${v.oldest_days} d`}
      </div>
      {v.unavailable && <div className="text-support text-muted-foreground">{v.unavailable}</div>}
    </div>
  );
}

function SummaryBody({ s }: { s: DailySummary }) {
  const p = s.pending_tasks;
  const c = s.critical_alerts;
  return (
    <div className="grid gap-4 overflow-y-auto px-4 pb-6 text-[0.8125rem]">
      <section aria-label="Completed tasks">
        <h3 className="mb-1 font-medium">Completed tasks: {s.completed_tasks.count}</h3>
        <div className="flex flex-wrap gap-1">{s.completed_tasks.key_ids.length ? s.completed_tasks.key_ids.map((id) => <RecordLink key={id} id={id} />) : <span className="text-muted-foreground">No records</span>}</div>
      </section>
      <section aria-label="Pending tasks">
        <h3 className="mb-1 font-medium">Pending tasks: {p.count}</h3>
        <p className="text-muted-foreground">
          {p.oldest ? <>Oldest {p.oldest.task_id} ({p.oldest.capability}), waiting {formatDuration(p.oldest.age_s * 1000)}. </> : "Nothing waiting. "}
          SLA risk: {p.sla_risk.overdue_count} past the deadline, {p.sla_risk.running_with_deadline} running with a deadline
          {p.sla_risk.next_due_at && <>, next due {formatDateTimeShort(p.sla_risk.next_due_at)}</>}.
        </p>
      </section>
      <section aria-label="Failed tasks">
        <h3 className="mb-1 font-medium">Failed tasks: {s.failed_tasks.count}</h3>
        <SimpleTable head={["Reason", "Count", "Tasks"]} rows={s.failed_tasks.reasons.map((r) => [<code className="text-[0.75rem]">{r.code}</code>, r.count, r.task_ids.join(", ")])} empty="No failed tasks." />
      </section>
      <section aria-label="Critical alerts">
        <h3 className="mb-1 font-medium">Critical alerts</h3>
        <dl className="mb-2 grid gap-1">
          <div className="flex gap-2">
            <dt className="w-40 shrink-0 text-muted-foreground">Open P1/P2</dt>
            <dd>{c.p1_p2.count ?? <span title={c.p1_p2.unavailable}>Unavailable</span>}</dd>
          </div>
          <div className="flex gap-2"><dt className="w-40 shrink-0 text-muted-foreground">Open SLA breaches</dt><dd className="tabular">{c.open_sla_breaches.count}</dd></div>
          <div className="flex gap-2"><dt className="w-40 shrink-0 text-muted-foreground">High-severity events</dt><dd className="tabular">{c.high_severity_events.count}</dd></div>
        </dl>
        {c.p1_p2.count === null && <p className="mb-2 text-support text-muted-foreground">P1/P2: {c.p1_p2.unavailable}.</p>}
        <h4 className="mb-1 text-support font-medium text-muted-foreground">Open SLA breaches</h4>
        <SimpleTable head={["Alert", "Record", "Due"]} rows={c.open_sla_breaches.items.map((a) => [
            <Pill tone="danger">SLA breach</Pill>,
            <RecordLink id={a.id} />,
            formatDateTimeShort(a.due_at),
          ])} empty="No open SLA breaches." />
        <h4 className="mt-2 mb-1 text-support font-medium text-muted-foreground">High-severity events</h4>
        <SimpleTable head={["Event", "Record", "When"]} rows={c.high_severity_events.items.map((e) => [
            <span className="flex items-center gap-1.5"><Pill tone={e.severity === "critical" ? "danger" : "warning"}>{humanize(e.severity)}</Pill><code className="text-[0.75rem]">{e.kind}</code></span>,
            e.entity ? <code className="text-[0.75rem]">{e.entity}</code> : <RecordLink id={e.id} />,
            formatDateTimeShort(e.at),
          ])} empty="No high-severity events." />
      </section>
      <section aria-label="Recommendations">
        <h3 className="mb-1 font-medium">Still awaiting a human: {s.recommendations.count}</h3>
        <SimpleTable head={["Waiting", "Record", "Detail"]} rows={s.recommendations.items.map((r) => r.type === "approval"
            ? ["Approval", <RecordLink id={r.id} />, `${r.action} since ${formatDateTimeShort(r.since)}`]
            : ["Workflow", <RecordLink id={r.id} />, r.wait ? humanize(r.wait) : "—"])} empty="Nothing awaiting a human." />
      </section>
      <section aria-label="Performance">
        <h3 className="mb-1 font-medium">Performance</h3>
        <div className="grid gap-2 sm:grid-cols-2">{Object.entries(s.performance).map(([k, v]) => <Kpi key={k} k={k} v={v} />)}</div>
      </section>
      <p className="text-support text-muted-foreground">As of {formatDateTimeShort(s.as_of)} IST · SHA-256 <code className="break-all text-[0.6875rem]">{s.sha256}</code></p>
    </div>
  );
}

/** Daily Activity Summaries (JOB-08, 19:00 IST) for AG-02 and AG-04, one per agent per day. */
export function DailySummaries({ enabled, selected, onSelect }: { enabled: boolean; selected: string | null; onSelect: (id: string | null) => void }) {
  const list = useDailySummaries(undefined, enabled);
  const detail = useDailySummary(selected);
  const s = detail.data;
  return (
    <>
      <Panel flush title="Daily activity summaries" description="Produced at 19:00 IST by JOB-08: the six P-02 §10 sections per agent. The business owner is notified once a day.">
        {list.error ? <ErrorState compact error={list.error} onRetry={() => void list.refetch()} /> : (
          <SimpleTable head={["Date", "Agent", "Produced", ""]}
            rows={(list.data?.items ?? []).map((i) => [
              <span className="tabular">{i.date}</span>,
              agentName(i.agent_id),
              <span className="tabular text-muted-foreground">{formatDateTimeShort(i.created_at)}</span>,
              <Button size="xs" variant="outline" onClick={() => onSelect(i.id)} aria-label={`Open ${i.agent_id} summary for ${i.date}`}>Open</Button>,
            ])}
            empty={list.isLoading ? "Loading…" : "No summaries yet. JOB-08 produces them at 19:00 IST."} />
        )}
      </Panel>
      <Sheet open={!!selected} onOpenChange={(o) => !o && onSelect(null)}>
        <SheetContent className="w-[40rem] sm:max-w-[40rem]">
          <SheetHeader>
            <SheetTitle>{s ? `${agentName(s.agent_id)} daily activity summary` : "Daily activity summary"}</SheetTitle>
            <SheetDescription>{s ? `${s.date} · ${s.timezone}` : selected}</SheetDescription>
          </SheetHeader>
          {detail.error ? <ErrorState compact error={detail.error} onRetry={() => void detail.refetch()} /> : s ? <SummaryBody s={s} /> : <p className="px-4 text-muted-foreground">Loading…</p>}
        </SheetContent>
      </Sheet>
    </>
  );
}
