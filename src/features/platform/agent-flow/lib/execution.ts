// Execution overlay: the designed workflow (catalog) and the executed path (persisted step log, tasks, approvals).
// A step is "completed" only when the log shows it finished; nothing is marked from what the design expects. Missing
// evidence stays "Not recorded".
import type { FlowCatalog, FlowExecTask, FlowExecution, FlowWorkflow } from "../api/flow-types";
import { addWorkflowSteps, index, type Mode } from "./build-graphs";
import { GraphBuilder, type ExecStatus, type GEdge, type Graph } from "./graph";

export const EXEC_STATUS: Record<ExecStatus, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  pending: { label: "Pending", tone: "neutral" },
  running: { label: "Running", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  waiting: { label: "Waiting", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  skipped: { label: "Not executed", tone: "neutral" },
  unknown: { label: "Not recorded", tone: "neutral" },
};

const WAIT_LABEL: Record<string, string> = {
  waiting_approval: "Waiting for approval",
  waiting_human: "Waiting for a person",
  waiting_event: "Waiting for an event",
  waiting_tasks: "Running tasks",
};

const TASK_STATUS: Record<string, ExecStatus> = {
  completed: "completed", completed_with_gaps: "completed", failed: "failed", dead_letter: "failed", cancelled: "skipped",
  created: "pending", assigned: "running", in_progress: "running", waiting_peer: "running", retry_wait: "running",
  waiting_approval: "waiting",
};

/** Task status -> overlay status (unknown statuses are never guessed). */
export const taskExecStatus = (s: string): ExecStatus => TASK_STATUS[s] ?? "unknown";

export interface StepRun {
  step: string;
  status: ExecStatus;
  label: string;
  visits: number;
  /** Times the step log recorded this step (when its evaluation ended or its wait began). */
  logged: string[];
  outcome: string | null;
  tasks: FlowExecTask[];
  approvals: FlowExecution["approvals"];
  start: string | null;
  end: string | null;
}

/** Per designed step: what the records show. Steps the log never reached are "Pending" while the run is open and
 * "Not executed" once it has ended. */
export function stepRuns(w: FlowWorkflow, ex: FlowExecution): Map<string, StepRun> {
  const out = new Map<string, StepRun>();
  const run = ex.workflow;
  const log = run?.log ?? [];
  const open = run ? run.status === "running" || run.status === "waiting" : false;
  const finished = (st: string) => ["completed", "completed_with_gaps", "failed", "cancelled", "blocked"].includes(st);

  for (const s of w.steps) {
    const entries = log.map((e, i) => ({ e, i })).filter((x) => x.e.step === s.name);
    const tasks = ex.tasks.filter((t) => t.workflow_step === s.name);
    const ids = new Set(entries.flatMap(({ e }) => (Array.isArray(e.detail) ? e.detail : e.detail ? [e.detail] : [])));
    const approvals = ex.approvals.filter((a) => ids.has(a.id));
    let status: ExecStatus;
    let label: string;
    let outcome: string | null = null;
    if (!entries.length) {
      if (run && open && run.current_step === s.name && run.status === "running") { status = "running"; label = "Running"; }
      else if (open || !run) { status = "pending"; label = "Pending"; }
      else { status = "skipped"; label = "Not executed"; }
    } else {
      const last = entries[entries.length - 1];
      const later = last.i < log.length - 1;
      outcome = last.e.outcome;
      if (last.e.outcome === "done") { status = "completed"; label = "Completed"; }
      else if (last.e.outcome.startsWith("waiting_")) {
        if (later) { status = "completed"; label = "Completed"; }
        else if (run && run.status === "waiting") {
          status = last.e.outcome === "waiting_tasks" ? "running" : "waiting";
          label = WAIT_LABEL[last.e.outcome] ?? "Waiting";
        } else if (run && finished(run.status)) {
          status = run.status === "failed" ? "failed" : "skipped";
          label = run.status === "failed" ? "Failed" : run.status === "cancelled" ? "Cancelled" : "Stopped";
        } else { status = "unknown"; label = "Not recorded"; }
      } else if (last.e.outcome === "failed" || last.e.outcome === "blocked") { status = "failed"; label = last.e.outcome === "blocked" ? "Blocked" : "Failed"; }
      else if (last.e.outcome === "cancelled") { status = "skipped"; label = "Cancelled"; }
      else if (last.e.outcome === "completed" || last.e.outcome === "completed_with_gaps") { status = "completed"; label = last.e.outcome === "completed_with_gaps" ? "Completed with gaps" : "Completed"; }
      else { status = "unknown"; label = "Not recorded"; }
      // a failed task in the step is shown even when the run moved on
      if (status !== "failed" && tasks.some((t) => taskExecStatus(t.status) === "failed") && !later) { status = "failed"; label = "Failed"; }
    }
    const starts = tasks.map((t) => t.started_at).filter((x): x is string => !!x).sort();
    const ends = tasks.map((t) => t.finished_at).filter((x): x is string => !!x).sort();
    const tasksDone = tasks.length > 0 && tasks.every((t) => !!t.finished_at);
    const decided = approvals.map((a) => a.decided_at).filter((x): x is string => !!x).sort();
    out.set(s.name, {
      step: s.name,
      status,
      label,
      visits: entries.length,
      logged: entries.map(({ e }) => e.at).filter((x): x is string => !!x),
      outcome,
      tasks,
      approvals,
      // Start: first task start, else the first log record of the step. End: the last task finish (when all finished),
      // the approval decision, or the log record of a step that decided at once (goto / finish). A wait resolved by a
      // person or an event has no recorded end time.
      start: starts[0] ?? entries[0]?.e.at ?? null,
      end: status !== "completed" && status !== "failed" ? null
        : tasks.length ? (tasksDone ? ends[ends.length - 1] : null)
        : approvals.length ? decided[decided.length - 1] ?? null
        : outcome && !outcome.startsWith("waiting_") && entries.length ? last(entries).e.at : null,
    });
  }
  return out;
}

const last = <T,>(a: T[]): T => a[a.length - 1];

/** Consecutive step-log entries: the transitions the run actually took, in order. */
export function actualTransitions(ex: FlowExecution): { from: string; to: string; order: number }[] {
  const log = ex.workflow?.log ?? [];
  const out: { from: string; to: string; order: number }[] = [];
  for (let i = 0; i + 1 < log.length; i++) out.push({ from: log[i].step, to: log[i + 1].step, order: i + 1 });
  return out;
}

export type PathView = "both" | "designed" | "actual";

/** The workflow diagram with the execution overlay. Designed edges stay thin; executed transitions are drawn on top and
 * numbered in order. A transition the design has no branch for (a console action) is still drawn, labelled as such. */
export function buildExecutionGraph(cat: FlowCatalog, ex: FlowExecution, mode: Mode, view: PathView): Graph {
  const g = new GraphBuilder();
  const run = ex.workflow;
  const w = run ? index(cat).wf.get(run.definition) : undefined;
  if (!run || !w) return g.build();
  addWorkflowSteps(g, cat, w, mode);
  const base = g.build();
  const runs = stepRuns(w, ex);
  const trans = actualTransitions(ex);
  const visited = new Set((run.log ?? []).map((e) => e.step));
  const nodes = base.nodes
    .map((n) => {
      if (n.detail.type !== "step" || n.id.startsWith("end:")) return { ...n, dim: view !== "designed" && !reachedEnd(n.id, run) };
      const r = runs.get(n.detail.id);
      if (!r || view === "designed") return n;
      return { ...n, status: r.status, statusLabel: r.visits > 1 ? `${r.label} · ${r.visits} visits` : r.label, dim: r.status === "skipped" || r.status === "pending" };
    })
    .filter((n) => view !== "actual" || (n.detail.type === "step" && !n.id.startsWith("end:") ? visited.has(n.detail.id) : reachedEnd(n.id, run)));
  const ids = new Set(nodes.map((n) => n.id));
  const edges: GEdge[] = view === "actual" ? [] : base.edges.map((e) => ({ ...e, dim: view === "both" }));
  if (view !== "designed") {
    const byPair = new Map<string, number[]>();
    for (const t of trans) {
      const k = `${t.from}|${t.to}`;
      byPair.set(k, [...(byPair.get(k) ?? []), t.order]);
    }
    for (const [k, order] of byPair) {
      const [from, to] = k.split("|");
      const designed = w.steps.find((s) => s.name === from)?.branches.some((b) => b.target === to);
      edges.push({
        id: `actual:${k}`, source: `step:${w.id}:${from}`, target: `step:${w.id}:${to}`, kind: "actual", order,
        label: `${order.length > 3 ? `${order.slice(0, 3).join(", ")}…` : order.join(", ")}${designed ? "" : " · console action"}`,
      });
    }
    const end = run.log?.length ? last(run.log) : null;
    if (end && ["completed", "completed_with_gaps", "failed", "cancelled"].includes(end.outcome)) {
      const target = w.steps.find((s) => s.name === end.step)?.kind === "end" ? null : `end:${w.id}:${end.outcome}`;
      if (target && ids.has(target)) edges.push({ id: `actual:end`, source: `step:${w.id}:${end.step}`, target, kind: "actual", order: [run.log.length], label: String(run.log.length) });
    }
  }
  return { nodes, edges: edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
}

function reachedEnd(id: string, run: NonNullable<FlowExecution["workflow"]>): boolean {
  if (!id.startsWith("end:")) return true;
  const end = run.log?.length ? last(run.log) : null;
  return !!end && id.endsWith(`:${end.outcome}`);
}

/** Display helpers: "Not recorded" for anything the records do not have. */
export const NOT_RECORDED = "Not recorded";

export function durationMs(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const d = new Date(end).getTime() - new Date(start).getTime();
  return Number.isFinite(d) && d >= 0 ? d : null;
}

const SKILL_RUN: Record<string, ExecStatus> = { ok: "completed", error: "failed" };

/** A task outside a workflow: its capability, the skills and tools it recorded, and the child tasks it queued
 * (parent_task_id). Designed skills or tools without a record are shown as "Not recorded", never as executed. */
export function buildTaskGraph(cat: FlowCatalog, ex: FlowExecution, mode: Mode): Graph {
  const g = new GraphBuilder();
  const ix = index(cat);
  const t = ex.tasks.find((x) => x.id === ex.focus.id) ?? ex.tasks[0];
  if (!t) return g.build();
  const c = ix.cap.get(t.capability);
  const tech = mode === "technical";
  const st = taskExecStatus(t.status);
  const capId = `cap:${t.capability}`;
  g.node({ id: capId, kind: "capability", label: c?.title ?? t.capability, sub: tech ? `${t.capability} · ${t.id}` : t.id, status: st, statusLabel: EXEC_STATUS[st].label, detail: { type: "capability", id: t.capability } });
  if (t.requested_by) {
    const a = ix.agent.get(t.requested_by);
    const src = a ? `agent:${a.id}` : "ch:requester";
    g.node(a
      ? { id: src, kind: a.kind === "assistant" ? "agent" : "interface", label: a.label, sub: tech ? a.id : undefined, detail: { type: "agent", id: a.id } }
      : { id: src, kind: "channel", variant: "console", label: "Requested by a person or the platform", sub: tech ? t.requested_by : undefined, detail: { type: "channel", id: "console", lines: [t.requested_by] } });
    g.edge(src, capId, "flow");
  }
  const ranSkills = new Set(t.skills.map((s) => s.skill_id));
  for (const s of t.skills) {
    const k = ix.skill.get(s.skill_id);
    const ss = SKILL_RUN[s.status] ?? "unknown";
    g.node({ id: `skill:${s.skill_id}`, kind: "skill", variant: k?.ai_powered ? "ai" : "deterministic", label: k ? k.name.replace(/-/g, " ") : s.skill_id, sub: tech ? `${s.skill_id} v${s.version}${s.model ? ` · ${s.model}` : ""}` : undefined, status: ss, statusLabel: s.error_code ? `${EXEC_STATUS[ss].label} · ${s.error_code}` : EXEC_STATUS[ss].label, detail: { type: "skill", id: s.skill_id } });
    g.edge(capId, `skill:${s.skill_id}`, "call");
  }
  for (const s of c?.skills ?? []) {
    if (ranSkills.has(s.id)) continue;
    const k = ix.skill.get(s.id);
    g.node({ id: `skill:${s.id}`, kind: "skill", variant: k?.ai_powered ? "ai" : "deterministic", label: k ? k.name.replace(/-/g, " ") : s.id, sub: tech ? s.id : undefined, status: "unknown", statusLabel: NOT_RECORDED, dim: true, detail: { type: "skill", id: s.id } });
    g.edge(capId, `skill:${s.id}`, "call");
  }
  const called = new Set(t.tool_calls.map((x) => x.tool_id));
  for (const x of t.tool_calls) {
    const ts = x.status === "ok" ? "completed" : x.status === "error" || x.status === "denied" ? "failed" : "unknown";
    g.node({ id: `tool:${x.tool_id}`, kind: "tool", label: ix.tool.get(x.tool_id)?.description.split(/[.(]/)[0] ?? x.tool_name, sub: tech ? `${x.tool_id} · ${x.tool_name}` : undefined, status: ts, statusLabel: x.error_code ? `${EXEC_STATUS[ts].label} · ${x.error_code}` : EXEC_STATUS[ts].label, detail: { type: "tool", id: x.tool_id } });
    g.edge(capId, `tool:${x.tool_id}`, "call");
  }
  for (const x of c?.tools ?? []) {
    if (called.has(x.id)) continue;
    g.node({ id: `tool:${x.id}`, kind: "tool", label: ix.tool.get(x.id)?.description.split(/[.(]/)[0] ?? x.id, sub: tech ? x.id : undefined, status: "unknown", statusLabel: NOT_RECORDED, dim: true, detail: { type: "tool", id: x.id } });
    g.edge(capId, `tool:${x.id}`, "call");
  }
  for (const r of ex.related_tasks.filter((x) => x.parent_task_id === t.id)) {
    const rc = ix.cap.get(r.capability);
    const rs = taskExecStatus(r.status);
    g.node({ id: `task:${r.id}`, kind: rc && ix.agent.get(rc.agent_id)?.stub ? "interface" : "capability", label: rc?.title ?? r.capability, sub: tech ? `${r.capability} · ${r.id}` : r.id, status: rs, statusLabel: EXEC_STATUS[rs].label, detail: { type: "capability", id: r.capability } });
    g.edge(capId, `task:${r.id}`, rc && rc.agent_id !== t.agent_id ? "queued" : "flow");
  }
  return g.build();
}
