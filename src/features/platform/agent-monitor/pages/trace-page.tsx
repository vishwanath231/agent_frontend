import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import type { Trace } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { Timeline, type TimelineItem } from "@/components/shared/timeline";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { actorKind } from "@/features/platform/audit/components/entity-history";
import { useTrace } from "../api/agent-queries";
import { agentName } from "@/lib/agents";

/** UI-PL-04 trace: every workflow, task, event, approval and audit entry that shares one trace id, in time order. */
export function TracePage() {
  const { id = "" } = useParams();
  const q = useTrace(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <TraceView t={q.data} />;
}

function TraceView({ t }: { t: Trace }) {
  const items = useMemo<TimelineItem[]>(() => {
    const out: (TimelineItem & { sort: string })[] = [];
    for (const w of t.workflows) out.push({ id: `w${w.id}`, sort: w.created_at, at: w.created_at, actor: w.definition, actorType: "system", title: <span>Workflow <Link className="text-primary hover:underline" to={`/platform/agents/workflows/${w.id}`}>{w.id}</Link> started</span>, status: <StatusBadge status={w.status} /> });
    for (const k of t.tasks) out.push({ id: `t${k.id}`, sort: k.created_at, at: k.created_at, actor: agentName(k.agent_id), actorType: "agent", title: <span><code className="text-[0.75rem]">{k.capability}</code> <Link className="text-primary hover:underline" to={`/platform/agents/tasks/${k.id}`}>{k.id}</Link></span>, status: <StatusBadge status={k.status} />, detail: k.workflow_step ?? undefined });
    for (const e of t.events) out.push({ id: `e${e.id}`, sort: e.occurred_at, at: e.occurred_at, actor: agentName(e.producer), actorType: "system", title: <span>Event <code className="text-[0.75rem]">{e.event_type}</code></span>, status: e.data_mode === "simulated" ? <Pill tone="simulated">Simulated</Pill> : undefined, reference: <RecordLink id={e.entity_id} /> });
    for (const a of t.approvals) out.push({ id: `a${a.id}`, sort: a.created_at, at: a.created_at, actor: agentName(a.requested_by), actorType: "agent", title: <span>{a.action} <RecordLink id={a.id} /></span>, status: <StatusBadge status={a.status} /> });
    for (const x of t.audit) out.push({ id: `x${x.id}`, sort: x.ts, at: x.ts, actor: agentName(x.actor), actorType: actorKind(x), title: x.action, reference: <RecordLink id={x.entity_id} /> });
    return out.sort((a, b) => a.sort.localeCompare(b.sort));
  }, [t]);
  return (
    <Page>
      <PageHeader title="Trace" screenId="UI-PL-04" meta={<><code className="break-all text-[0.75rem]">{t.trace_id}</code><span>{t.workflows.length} workflows · {t.tasks.length} tasks · {t.events.length} events · {t.approvals.length} approvals · {t.audit.length} audit entries</span></>} />
      <Panel title="Timeline"><Timeline items={items} empty="Nothing recorded for this trace." /></Panel>
    </Page>
  );
}
