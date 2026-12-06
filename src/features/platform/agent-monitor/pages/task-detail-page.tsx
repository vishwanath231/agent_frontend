import { Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { Network, Workflow as WorkflowIcon } from "lucide-react";
import type { TaskDetail } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { JsonView } from "@/components/shared/json-view";
import { SimpleTable } from "@/components/shared/simple-table";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { ConfidenceIndicator } from "@/components/shared/confidence-indicator";
import { DataGaps } from "@/components/shared/data-gaps";
import { ProcessingIndicator } from "@/components/feedback/processing-indicator";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatInr } from "@/utils/currency";
import { formatDateTime, formatDateTimeShort, formatDuration } from "@/utils/date";
import { formatNumber } from "@/utils/quantity";
import { useTask } from "../api/agent-queries";
import { agentName } from "@/lib/agents";
import { Bone } from "@/components/feedback/skeletons";
import { LazyExecutionView } from "@/features/platform/agent-flow";

const ACTIVE = new Set(["created", "assigned", "in_progress", "waiting_peer", "retry_wait"]);

/** UI-PL-04 task detail: input, result envelope, LLM runs and tool calls for one agent task. */
export function TaskDetailPage() {
  const { id = "" } = useParams();
  const q = useTask(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <TaskView t={q.data} />;
}

function TaskView({ t }: { t: TaskDetail }) {
  const r = t.result ?? null;
  const duration = t.started_at && t.finished_at ? new Date(t.finished_at).getTime() - new Date(t.started_at).getTime() : null;
  return (
    <Page>
      <PageHeader
        title={t.id}
        screenId="UI-PL-04"
        meta={<><StatusBadge status={t.status} /><span>{agentName(t.agent_id)}</span><code className="text-[0.75rem]">{t.capability}</code>{r?.data_mode === "simulated" && <SimulatedBadge />}</>}
        actions={<>
          <Button variant="outline" asChild><Link to={t.workflow_id ? `/platform/agent-flow?view=execution&workflow=${t.workflow_id}` : `/platform/agent-flow?view=execution&task=${t.id}`}><WorkflowIcon aria-hidden /> View flow</Link></Button>
          {t.trace_id && <Button variant="outline" asChild><Link to={`/platform/agents/traces/${t.trace_id}`}><Network aria-hidden /> Trace</Link></Button>}
        </>}
      />
      {ACTIVE.has(t.status) && <ProcessingIndicator className="mb-4" status={t.status} step={t.workflow_step} since={t.started_at ?? t.created_at} attempts={t.attempts} maxAttempts={t.max_attempts} />}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          {r && (
            <Panel title="Result" actions={r.confidence != null ? <ConfidenceIndicator value={r.confidence} /> : undefined}>
              <div className="grid gap-3">
                {r.status && <div className="flex items-center gap-2 text-[0.8125rem]"><span className="text-muted-foreground">Envelope status</span><StatusBadge status={r.status} /></div>}
                {r.summary && <p className="text-[0.8125rem]">{r.summary}</p>}
                <DataGaps missing={r.missing_fields ?? []} />
                {r.data != null && <JsonView value={r.data} maxHeight="28rem" />}
              </div>
            </Panel>
          )}
          {t.error && <Panel title="Error"><JsonView value={t.error} className="border-danger/30" /></Panel>}
          <Tabs defaultValue="llm">
            <TabsList><TabsTrigger value="llm">LLM runs ({t.llm_runs.length})</TabsTrigger><TabsTrigger value="tools">Tool calls ({t.tool_calls.length})</TabsTrigger><TabsTrigger value="input">Input</TabsTrigger><TabsTrigger value="flow">Execution flow</TabsTrigger></TabsList>
            <TabsContent value="llm">
              <SimpleTable head={["Purpose", "Model", "Tokens in / out", "Cost", "Latency", "Status", "At"]} align={[0, 0, 1, 1, 1, 0, 0]}
                rows={t.llm_runs.map((l) => [l.purpose, <span>{l.provider} · <code className="text-[0.75rem]">{l.model}</code></span>, `${formatNumber(l.input_tokens)} / ${formatNumber(l.output_tokens)}`, formatInr(l.cost_inr), formatDuration(l.latency_ms), <span className="grid gap-0.5"><StatusBadge status={l.status} />{l.error && <span className="text-support text-danger">{l.error}</span>}</span>, formatDateTimeShort(l.created_at)])}
                empty="No LLM calls for this task." />
              <p className="mt-2 text-support text-muted-foreground">Prompts and completions are not exposed to the console; only the prompt hash and usage are recorded.</p>
            </TabsContent>
            <TabsContent value="tools">
              <SimpleTable head={["Tool", "Status", "Attempts", "Latency", "Input digest", "At"]} align={[0, 0, 1, 1, 0, 0]}
                rows={t.tool_calls.map((c) => [<span><code className="text-[0.75rem]">{c.tool_id}</code> {c.tool_name}</span>, <span className="grid gap-0.5"><StatusBadge status={c.status} />{c.error_code && <span className="text-support text-danger">{c.error_code}</span>}</span>, c.attempts, formatDuration(c.latency_ms), <code className="text-[0.6875rem] text-muted-foreground">{c.input_digest?.slice(0, 16) ?? "—"}</code>, formatDateTimeShort(c.created_at)])}
                empty="No tool calls for this task." />
            </TabsContent>
            <TabsContent value="input"><JsonView value={t.input ?? {}} maxHeight="32rem" /></TabsContent>
            <TabsContent value="flow">
              {/* Built from the persisted records only; the diagram library loads when this tab first opens. */}
              <Suspense fallback={<Bone className="h-[26rem] w-full rounded-lg" />}>
                <LazyExecutionView taskId={t.id} compact />
              </Suspense>
            </TabsContent>
          </Tabs>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Execution">
            <KeyValueList items={[
              ["Agent", agentName(t.agent_id)],
              ["Capability", <code className="text-[0.75rem]">{t.capability}</code>],
              ["Priority", t.priority],
              ["Attempts", `${t.attempts} of ${t.max_attempts}`],
              ["Requested by", agentName(t.requested_by)],
              ["Workflow", t.workflow_id ? <span><RecordLink id={t.workflow_id} /> {t.workflow_step && <span className="text-muted-foreground">· {t.workflow_step}</span>}</span> : "—"],
              ["Parent task", <RecordLink id={t.parent_task_id} />],
              ["Created", formatDateTime(t.created_at)],
              ["Started", formatDateTime(t.started_at)],
              ["Finished", formatDateTime(t.finished_at)],
              ["Duration", formatDuration(duration)],
              ["Timeout", `${t.timeout_s} s`],
              ["Deadline", formatDateTime(t.deadline_at)],
              ["Retry not before", formatDateTime(t.not_before)],
              ["Lease", t.lease_owner ? `${t.lease_owner} until ${formatDateTimeShort(t.lease_expires_at)}` : "—"],
              ["Idempotency key", t.idempotency_key ? <code className="break-all text-[0.6875rem]">{t.idempotency_key}</code> : "—"],
            ]} />
          </Panel>
          {r?.data_mode === "simulated" && <Pill tone="simulated">Result produced from simulated or fixture data</Pill>}
        </div>
      </div>
    </Page>
  );
}
