import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Network, Workflow as WorkflowIcon } from "lucide-react";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Bone } from "@/components/feedback/skeletons";
import { Panel, KeyValueList } from "@/components/shared/section";
import { SimpleTable } from "@/components/shared/simple-table";
import { StatusBadge, TONE_CLASSES, humanize } from "@/components/shared/status-badge";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { agentName } from "@/lib/agents";
import { cn } from "@/lib/utils";
import { formatInr } from "@/utils/currency";
import { formatDateTime, formatDateTimeShort, formatDuration } from "@/utils/date";
import { formatNumber } from "@/utils/quantity";
import { useFlowCatalog, useFlowExecution } from "../api/flow-queries";
import type { FlowCatalog, FlowExecution, FlowLogEntry } from "../api/flow-types";
import { index, type Mode } from "../lib/build-graphs";
import { buildExecutionGraph, buildTaskGraph, durationMs, EXEC_STATUS, NOT_RECORDED, stepRuns, type PathView, type StepRun } from "../lib/execution";
import type { GNode } from "../lib/graph";
import { DetailsPanel } from "./details-panel";
import { FlowLegend } from "./flow-legend";
import { STATUS_ICON } from "./flow-visuals";
import { LazyFlowCanvas } from "./lazy-canvas";

const when = (v: string | null | undefined) => (v ? formatDateTimeShort(v) : NOT_RECORDED);

/** Execution flow of one workflow run or task, built only from persisted records (step log, tasks, model and tool
 * records, approvals, events). The designed workflow and the executed path are kept apart. */
export function ExecutionView({ taskId, workflowId, mode = "business", compact }: { taskId?: string; workflowId?: string; mode?: Mode; compact?: boolean }) {
  const cat = useFlowCatalog();
  const ex = useFlowExecution(taskId ? { task_id: taskId } : { workflow_id: workflowId });
  if (cat.isLoading || ex.isLoading) return <div className="grid gap-3"><Bone className="h-20 w-full rounded-lg" /><Bone className="h-[28rem] w-full rounded-lg" /></div>;
  if (cat.error || !cat.data) return <ErrorState error={cat.error} onRetry={() => void cat.refetch()} />;
  if (ex.error || !ex.data) return <ErrorState error={ex.error} onRetry={() => void ex.refetch()} />;
  return <ExecutionBody cat={cat.data} ex={ex.data} mode={mode} compact={compact} />;
}

export function ExecutionBody({ cat, ex, mode, compact }: { cat: FlowCatalog; ex: FlowExecution; mode: Mode; compact?: boolean }) {
  const [view, setView] = useState<PathView>("both");
  const [selected, setSelected] = useState<GNode | null>(null);
  const run = ex.workflow;
  const wf = run ? index(cat).wf.get(run.definition) : undefined;
  const graph = useMemo(() => (run ? buildExecutionGraph(cat, ex, mode, view) : buildTaskGraph(cat, ex, mode)), [cat, ex, mode, view, run]);
  const runs = useMemo(() => (wf ? stepRuns(wf, ex) : new Map<string, StepRun>()), [wf, ex]);
  const focusStep = ex.focus.kind === "task" ? ex.focus.task?.workflow_step : null;
  const highlight = useMemo(() => (focusStep && run ? [`step:${run.definition}:${focusStep}`] : []), [focusStep, run]);
  const selRun = selected?.detail.type === "step" && !selected.id.startsWith("end:") ? runs.get(selected.detail.id) ?? null : null;

  if (!run && !ex.tasks.length) return <EmptyState icon={<WorkflowIcon aria-hidden />} title="No execution record" description="Nothing is recorded for this item yet." />;

  return (
    <div className="grid gap-4">
      <Panel
        title={run ? `${run.id} · ${wf?.title ?? run.definition}` : `Task ${ex.focus.id}`}
        description={run ? "Designed workflow and the path this run actually took, from the persisted step log." : "This task does not belong to a workflow: its capability and what it recorded."}
        actions={
          <>
            {run && !compact && <ToggleGroupLite<PathView> label="Path shown" value={view} onChange={setView} options={[{ value: "both", label: "Designed and executed" }, { value: "designed", label: "Designed only" }, { value: "actual", label: "Executed only" }]} />}
            {ex.trace_id && <Link to={`/platform/agents/traces/${ex.trace_id}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"><Network aria-hidden className="size-3.5" /> Trace</Link>}
          </>
        }
      >
        <KeyValueList columns={compact ? 2 : 3} items={run ? [
          ["Status", <StatusBadge status={run.status} />],
          ["Current step", run.current_step ? wf?.steps.find((s) => s.name === run.current_step)?.label ?? humanize(run.current_step) : "—"],
          ["Waiting for", run.wait_kind ? `${humanize(run.wait_kind)}${run.wait_key && run.wait_kind !== "task" ? ` · ${run.wait_key}` : ""}` : "—"],
          ["Started", run.created_at ? formatDateTime(run.created_at) : NOT_RECORDED],
          ["Last update", run.updated_at ? formatDateTime(run.updated_at) : NOT_RECORDED],
          ["Record", run.entity_id ? `${humanize(run.entity_type ?? "")} ${run.entity_id}` : "—"],
        ] : [
          ["Status", <StatusBadge status={ex.focus.task?.status} />],
          ["Agent", agentLabel(cat, ex.focus.task?.agent_id)],
          ["Capability", ex.focus.task?.capability ?? "—"],
          ["Started", when(ex.focus.task?.started_at)],
          ["Finished", when(ex.focus.task?.finished_at)],
          ["Duration", durationMs(ex.focus.task?.started_at ?? null, ex.focus.task?.finished_at ?? null) != null ? formatDuration(durationMs(ex.focus.task!.started_at, ex.focus.task!.finished_at)) : NOT_RECORDED],
        ]} />
      </Panel>

      <LazyFlowCanvas
        graph={graph}
        label={run ? `Execution of ${run.id}: designed workflow ${run.definition} with the executed path` : `Execution of task ${ex.focus.id}`}
        selectedId={selected?.id}
        onSelect={setSelected}
        highlight={highlight}
        height={compact ? "26rem" : "34rem"}
        fitKey={`${run?.id ?? ex.focus.id}:${view}:${mode}`}
      />
      <FlowLegend graph={graph} statuses />

      {run && wf && <StepTable cat={cat} ex={ex} runs={runs} />}
      {!compact && <RelatedRecords cat={cat} ex={ex} />}
      <DetailsPanel cat={cat} node={selected} onClose={() => setSelected(null)} run={ex} stepRun={selRun} />
    </div>
  );
}

function StatusCell({ r }: { r: StepRun }) {
  const st = EXEC_STATUS[r.status];
  const Icon = STATUS_ICON[r.status];
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-xs font-medium whitespace-nowrap", TONE_CLASSES[st.tone], r.status === "skipped" && "opacity-80")}>
      <Icon aria-hidden className={cn("size-3", r.status === "running" && "animate-spin [animation-duration:1.6s]")} strokeWidth={2.25} />
      {r.label}
    </span>
  );
}

/** Records the persisted evidence ties to a step: the artefacts of its approvals, and the record named in the key the
 * step waited on (e.g. "rfq.submitted:RFQ-2026-0121"). Nothing is inferred from the run's own entity. */
function relatedRecords(log: FlowLogEntry[], step: string, r: StepRun): string {
  const out = r.approvals.map((a) => `${a.artifact_id} v${a.artifact_version}`);
  for (const e of log) {
    if (e.step !== step || (e.outcome !== "waiting_human" && e.outcome !== "waiting_event") || typeof e.detail !== "string") continue;
    const ref = e.detail.slice(e.detail.indexOf(":") + 1);
    if (e.detail.includes(":") && ref && !out.some((x) => x.startsWith(ref))) out.push(ref);
  }
  return out.join(", ");
}

/** The catalog's name for an agent or interface (the diagrams use the same), else the console's. */
const agentLabel = (cat: FlowCatalog, id: string | null | undefined) => (id && index(cat).agent.get(id)?.label) || agentName(id);

function StepTable({ cat, ex, runs }: { cat: FlowCatalog; ex: FlowExecution; runs: Map<string, StepRun> }) {
  const run = ex.workflow!;
  const wf = index(cat).wf.get(run.definition)!;
  const ix = index(cat);
  const firstVisit = (s: string) => run.log.findIndex((e) => e.step === s);
  const reached = wf.steps.filter((s) => (runs.get(s.name)?.visits ?? 0) > 0).sort((a, b) => firstVisit(a.name) - firstVisit(b.name));
  const notReached = wf.steps.filter((s) => (runs.get(s.name)?.visits ?? 0) === 0 && s.kind !== "end");
  const owner = ix.agent.get(wf.owner_agent)?.label ?? wf.owner_agent;
  const rows = reached.map((s, i) => {
    const r = runs.get(s.name)!;
    const llm = r.tasks.map((t) => t.llm).filter((x): x is NonNullable<typeof x> => !!x);
    const agents = [...new Set(r.tasks.map((t) => agentLabel(cat, t.agent_id)))];
    const skills = [...new Set(r.tasks.flatMap((t) => t.skills.map((k) => k.skill_id)))];
    const tools = [...new Set(r.tasks.flatMap((t) => t.tool_calls.map((k) => k.tool_id)))];
    const dur = durationMs(r.start, r.end);
    return [
      i + 1,
      <span className="grid"><span className="font-medium">{s.label}</span><code className="text-[0.6875rem] text-muted-foreground">{s.name}{r.visits > 1 ? ` · ${r.visits} visits` : ""}</code></span>,
      agents.length ? agents.join(", ") : `${owner} (workflow engine)`,
      r.tasks.length || skills.length || tools.length
        ? <span className="grid text-xs">{r.tasks.map((t) => <Link key={t.id} to={`/platform/agents/tasks/${t.id}`} className="text-primary hover:underline">{t.capability}</Link>)}{skills.length > 0 && <span className="text-muted-foreground">Skills {skills.join(", ")}</span>}{tools.length > 0 && <span className="text-muted-foreground">Tools {tools.join(", ")}</span>}</span>
        : "—",
      when(r.start),
      when(r.end),
      dur != null ? formatDuration(dur) : NOT_RECORDED,
      <StatusCell r={r} />,
      r.tasks.length ? r.tasks.reduce((n, t) => n + Math.max(0, t.attempts - 1), 0) : "—",
      r.tasks.some((t) => t.error) ? <span className="grid text-xs text-danger">{r.tasks.filter((t) => t.error).map((t) => <span key={t.id}>{t.error!.code}</span>)}</span> : "—",
      llm.length ? [...new Set(llm.flatMap((l) => l.models))].join(", ") || NOT_RECORDED : r.tasks.length ? "No model call" : "—",
      llm.length ? `${formatNumber(llm.reduce((n, l) => n + l.input_tokens, 0))} / ${formatNumber(llm.reduce((n, l) => n + l.output_tokens, 0))}` : "—",
      llm.length ? <span className="grid">{r.tasks.filter((t) => t.llm).map((t) => <span key={t.id}>{formatInr(t.llm!.cost_inr)}</span>)}</span> : "—",
      r.approvals.length ? <span className="grid">{r.approvals.map((a) => <Link key={a.id} to={`/platform/approvals/${a.id}`} className="inline-flex items-center gap-1 text-primary hover:underline">{a.action} <StatusBadge status={a.status} /></Link>)}</span> : "—",
      relatedRecords(run.log, s.name, r) || "—",
    ];
  });
  return (
    <section aria-labelledby="exec-steps" className="grid gap-2">
      <h3 id="exec-steps" className="text-sm font-semibold text-foreground">Executed steps <span className="font-normal text-muted-foreground">(from the step log, in the order first reached)</span></h3>
      <SimpleTable
        head={["#", "Step", "Agent", "Capability, skills, tools", "Start", "Completion", "Duration", "Status", "Retries", "Error", "Model", "Tokens in / out", "Cost", "Approval", "Related record"]}
        align={[0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0]}
        rows={rows}
        empty="The step log is empty: no step has run yet."
      />
      {notReached.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {run.status === "running" || run.status === "waiting" ? "Pending (designed, not reached yet): " : "Not executed in this run: "}
          {notReached.map((s) => s.label).join(" · ")}
        </p>
      )}
    </section>
  );
}

function RelatedRecords({ cat, ex }: { cat: FlowCatalog; ex: FlowExecution }) {
  const ix = index(cat);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Related runs (same trace or parent / child)">
        {ex.related_workflows.length ? (
          <ul className="grid gap-1.5 text-[0.8125rem]">
            {ex.related_workflows.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-2">
                <Link to={`/platform/agent-flow?view=execution&workflow=${w.id}`} className="font-medium text-primary hover:underline">{w.id}</Link>
                <span>{ix.wf.get(w.definition)?.title ?? w.definition}</span>
                <StatusBadge status={w.status} />
              </li>
            ))}
          </ul>
        ) : <p className="text-[0.8125rem] text-muted-foreground">None recorded.</p>}
      </Panel>
      <Panel title="Events recorded (asynchronous)">
        {ex.events.length ? (
          <ul className="grid gap-1.5 text-[0.8125rem]">
            {ex.events.slice(0, 40).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-2">
                <span className="font-medium">{e.label}</span>
                <code className="text-[0.6875rem] text-muted-foreground">{e.type}</code>
                <span className="text-muted-foreground">{agentLabel(cat, e.producer)} · {when(e.occurred_at)}</span>
                {e.data_mode === "simulated" && <span className={cn("rounded px-1 text-[0.625rem]", TONE_CLASSES.simulated)}>Simulated</span>}
                {e.dead_letter && <StatusBadge status="failed" label="Dead letter" />}
              </li>
            ))}
          </ul>
        ) : <p className="text-[0.8125rem] text-muted-foreground">None recorded.</p>}
      </Panel>
    </div>
  );
}
