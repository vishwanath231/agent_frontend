import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { KeyValueList } from "@/components/shared/section";
import { Pill, StatusBadge, humanize } from "@/components/shared/status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { roleLabel } from "@/constants/roles";
import { formatDateTime, formatDuration } from "@/utils/date";
import { formatInr } from "@/utils/currency";
import { formatNumber } from "@/utils/quantity";
import type { FlowCatalog, FlowExecution, FlowSource } from "../api/flow-types";
import { audienceLabel, humanSkill, humanTool, index, notifyLabel } from "../lib/build-graphs";
import { durationMs, EXEC_STATUS, NOT_RECORDED, type StepRun } from "../lib/execution";
import type { GNode } from "../lib/graph";
import { KIND_TEXT, NodeGlyph } from "./flow-visuals";

const or = (v: ReactNode, fallback: ReactNode = "—") => (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length) ? fallback : v);
const list = (items: ReactNode[], empty = "None") => (items.length ? <ul className="grid gap-0.5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <span className="text-muted-foreground">{empty}</span>);
const code = (s: string) => <code className="text-[0.75rem] break-all">{s}</code>;
const when = (v: string | null | undefined) => (v ? formatDateTime(v) : NOT_RECORDED);
const src = (s: FlowSource) => <span>{s.label}{s.kind === "api" || s.kind === "job" ? <span className="text-muted-foreground"> · {code(s.ref)}</span> : null}</span>;
const counts = (m: Record<string, number> | undefined) => {
  const e = Object.entries(m ?? {}).filter(([, n]) => n > 0);
  return e.length ? <span className="flex flex-wrap gap-1">{e.map(([s, n]) => <StatusBadge key={s} status={s} label={`${humanize(s)} ${n}`} />)}</span> : <span className="text-muted-foreground">No runs recorded</span>;
};

/** Right-side details for the selected diagram item. Shows catalog facts and run figures only: never prompts,
 * credentials or business payloads (the API does not return them). */
export function DetailsPanel({ cat, node, onClose, run, stepRun }: { cat: FlowCatalog; node: GNode | null; onClose: () => void; run?: FlowExecution; stepRun?: StepRun | null }) {
  return (
    <Sheet open={!!node} onOpenChange={(o) => !o && onClose()} modal={false}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        {node && (
          <>
            <SheetHeader className="border-b bg-linear-to-r from-primary/[0.035] to-transparent pr-10">
              <p className="flex items-center gap-1.5 text-xs text-subtle-foreground"><NodeGlyph node={node} className="size-3.5" />{KIND_TEXT[node.kind]}</p>
              <SheetTitle className="text-base">{node.label}</SheetTitle>
              <SheetDescription className="break-all">{node.detail.wf ? `${node.detail.wf} · ${node.detail.id}` : node.detail.id}</SheetDescription>
              {node.badges && <div className="flex flex-wrap gap-1 pt-1">{node.badges.map((b) => <Pill key={b.text} tone={b.tone}>{b.text}</Pill>)}</div>}
            </SheetHeader>
            <div className="grid gap-4 p-4 text-[0.8125rem]">
              <Body cat={cat} node={node} run={run} stepRun={stepRun} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-semibold text-subtle-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Body({ cat, node, run, stepRun }: { cat: FlowCatalog; node: GNode; run?: FlowExecution; stepRun?: StepRun | null }) {
  const ix = index(cat);
  const d = node.detail;
  const agentLabel = (id: string) => ix.agent.get(id)?.label ?? id;
  const capLabel = (id: string) => <span>{ix.cap.get(id)?.title ?? id} <span className="text-muted-foreground">· {code(id)}</span></span>;
  const schemaLabel = (s: string) => cat.schemas[s] ?? s;
  const stepsOf = (cap: string) => (ix.stepOf.get(cap) ?? []).map(([w, s]) => `${w} · ${ix.wf.get(w)?.steps.find((x) => x.name === s)?.label ?? s}`);

  switch (d.type) {
    case "agent": {
      const a = ix.agent.get(d.id);
      if (!a) return null;
      return (
        <>
          {a.purpose && <p>{a.purpose}</p>}
          {a.stub && <p className="rounded-md bg-simulated-subtle px-3 py-2 text-simulated">Restricted standalone interface. It answers the assistants' queued requests from master data and fixtures; it is not an autonomous agent and makes no model calls.</p>}
          <KeyValueList items={[
            ["ID", code(a.id)],
            ["Type", a.kind === "assistant" ? "AI assistant" : "Restricted interface (simulated)"],
            ["Input types", or([...new Set(a.triggers.map((t) => humanize(t.kind)))].join(", "), "Requests from the assistants")],
            ["Workflows", or(a.workflows.map((w) => `${w} ${ix.wf.get(w)?.title ?? ""}`).join(", "))],
            ["Related agents", or(a.related_agents.map(agentLabel).join(", "))],
            ["Data used", or(a.data.map(schemaLabel).join(", "))],
          ]} />
          <Section title={`Triggers (${a.triggers.length})`}>{list(a.triggers.map(src), "Started only by the assistants or workflows")}</Section>
          <Section title={`Capabilities (${a.capabilities.length})`}>{list(a.capabilities.map(capLabel))}</Section>
          <Section title={`Skills (${a.skills.length})`}>{list(a.skills.map((s) => { const k = ix.skill.get(s); return <span>{k ? humanSkill(k) : s} <span className="text-muted-foreground">· {code(s)}{k?.ai_powered ? " · AI-powered" : ""}</span></span>; }))}</Section>
          <Section title={`Tools (${a.tools.length})`}>{list(a.tools.map((t) => { const x = ix.tool.get(t); return <span>{x ? humanTool(x) : t} <span className="text-muted-foreground">· {code(t)}</span></span>; }))}</Section>
        </>
      );
    }
    case "capability": {
      const c = ix.cap.get(d.id);
      if (!c) return null;
      const outcomes = cat.outcomes[c.name] ?? [];
      return (
        <>
          <p>{c.summary}</p>
          <KeyValueList items={[
            ["ID", code(c.name)],
            ["Owning agent", `${agentLabel(c.agent_id)} (${c.agent_id})`],
            ["Autonomy level", c.level],
            ["Timeout", `${c.timeout_s} s`],
            ["Availability", c.availability ? <span className="grid gap-0.5"><StatusBadge status={c.availability.status} />{c.availability.note && <span className="text-xs text-muted-foreground">{c.availability.note}</span>}</span> : "—"],
            ["Workflow steps", or(stepsOf(c.name).join(", "), "Not part of a workflow")],
            ["Data read / written", or(c.data.map(schemaLabel).join(", "))],
          ]} />
          <Section title="Code description"><p className="text-muted-foreground">{c.description || "—"}</p></Section>
          <Section title="Triggered by">{list(c.triggers.map(src), stepsOf(c.name).length ? "Its workflow step" : "Not triggered outside workflows")}</Section>
          {outcomes.length > 0 && <Section title="Outcomes (from the code)">{list(outcomes.map((o) => <span><span className="font-medium">{o.when}</span> → {o.then}</span>))}</Section>}
          <Section title="Hands off to">{list([
            ...c.enqueues.map((e) => <span>Queued request: {capLabel(e)}</span>),
            ...c.events.map((e) => <span>Event: {ix.ev.get(e.type)?.label ?? e.type} <span className="text-muted-foreground">· {code(e.type)}</span></span>),
            ...c.workflow_starts.map((w) => <span>Starts {w} {ix.wf.get(w)?.title}</span>),
            ...c.signals.map((k) => <span>Resumes runs waiting on {code(k)}</span>),
            ...c.notifications.map((n) => <span>Notifies {n.audience.map(audienceLabel).join(", ")}: {notifyLabel(n.kind)}</span>),
          ])}</Section>
          <Section title="Approvals">{list([
            ...c.approvals_requested.map((a) => <span>Requests {cat.approvals.find((x) => x.action === a)?.label ?? a} · {code(a)}</span>),
            ...c.approvals_required.map((a) => <span>Requires an approved {code(a)} before it acts</span>),
            ...c.external_sends.map((a) => <span>Sends email only through the execution service after {code(a)}</span>),
          ], "No approval involved")}</Section>
          <Section title="Skills and tools">{list([
            ...c.skills.map((s) => <span>{code(s.id)} {ix.skill.get(s.id)?.ai_powered ? "(AI-powered)" : ""}</span>),
            ...c.tools.map((t) => <span>{code(t.id)} {ix.tool.get(t.id) ? humanTool(ix.tool.get(t.id)!) : ""}</span>),
          ])}</Section>
          <Section title="Executions">
            <KeyValueList items={[["Tasks", counts(c.stats?.tasks)], ["Last status", c.stats?.last_status ? <StatusBadge status={c.stats.last_status} /> : NOT_RECORDED], ["Last run", when(c.stats?.last_at)]]} />
          </Section>
        </>
      );
    }
    case "skill": {
      const s = ix.skill.get(d.id);
      if (!s) return null;
      return (
        <>
          <p>{s.description}</p>
          <KeyValueList items={[
            ["ID", code(`${s.id} · v${s.version}`)],
            ["Kind", s.ai_powered ? "AI-powered (model call)" : `Deterministic (${s.kind})`],
            ["Owning agent", or(s.agents.map(agentLabel).join(", "))],
            ["Owner", or(s.owner)],
            ["Required", s.required ? "Yes (cannot be disabled)" : "No"],
            ["Enabled", s.enabled === false ? <Pill tone="warning">Disabled</Pill> : "Yes"],
            ["Used by", or((s.capabilities ?? []).map((c) => ix.cap.get(c)?.title ?? c).join(", "), s.always_include_for.length ? `Always included for ${s.always_include_for.map(agentLabel).join(", ")}` : "—")],
            ["Model alias", s.model_alias ? <span>{code(s.model_alias)}{s.fallback_aliases.length ? <span className="text-muted-foreground"> · fallback {s.fallback_aliases.join(", ")}</span> : null}</span> : "No model call"],
            ["Authorized tools", or(s.allowed_tools.join(", "), "None")],
            ["Approval actions", or(s.approval_actions.join(", "), "None")],
            ["Templates / references", `${s.templates} / ${s.references}`],
          ]} />
          <Section title="Output schema (fields)">{s.output_fields.length ? <p className="text-muted-foreground">{s.output_fields.join(", ")}</p> : <span className="text-muted-foreground">No structured output</span>}</Section>
          <Section title="Executions">
            <KeyValueList items={[["Runs", counts(s.stats?.executions)], ["Last status", s.stats?.last_status ? <StatusBadge status={s.stats.last_status === "ok" ? "completed" : s.stats.last_status} label={humanize(s.stats.last_status)} /> : NOT_RECORDED], ["Last run", when(s.stats?.last_at)]]} />
          </Section>
          <p className="text-xs text-muted-foreground">Prompt text is not shown here. Authorized people review skills under Settings.</p>
          <Link className="text-xs font-medium text-primary hover:underline" to={`/platform/admin/skills/${s.id}`}>Open skill detail</Link>
        </>
      );
    }
    case "tool": {
      const t = ix.tool.get(d.id);
      if (!t) return null;
      return (
        <>
          <p>{t.description}</p>
          <KeyValueList items={[
            ["ID", code(`${t.id} · ${t.name}`)],
            ["Kind", t.kind === "llm" ? "Model-callable read tool" : t.kind === "code" ? "Deterministic code tool" : "Execution-service action"],
            ["Classification", t.classification === "action" ? "Write / action" : t.classification === "validation" ? "Validation" : "Read-only"],
            ["Effect", humanize(t.effect)],
            ["Permissions", `Allowlisted for ${t.agents.map(agentLabel).join(", ")}${t.execution_service_only ? "; only the execution service may call it" : ""}${t.model_callable ? "; a model may request it inside an authorized skill" : ""}`],
            ["Approval", t.approval_controlled ? or(t.approval_actions.join(", "))
              : t.execution_service_only || t.external ? "Only through the execution service, which requires a verified approval; no approval action is linked to this tool in the code"
              : "Not required"],
            ["External integration", t.external ? "Yes" : "No"],
            ["Data", or(t.data.map(schemaLabel).join(", "))],
            ["Availability", t.availability ? <span className="grid gap-0.5"><StatusBadge status={t.availability.status} label={humanize(t.availability.status)} />{t.availability.note && <span className="text-xs text-muted-foreground">{t.availability.note}</span>}</span> : "—"],
            ["Timeout / retries", `${t.timeout_s} s / ${t.retry_attempts}`],
          ]} />
          <Section title="Input schema">{list(t.inputs.map((i) => <span>{code(i.name)} <span className="text-muted-foreground">{i.type}{i.required ? "" : " (optional)"}</span></span>), "No inputs")}</Section>
          <Section title="Output fields">{t.outputs.length ? <p className="text-muted-foreground">{t.outputs.join(", ")}</p> : <span className="text-muted-foreground">Not declared</span>}</Section>
          <Section title="Used by">{list([...t.used_by.map(capLabel), ...t.skills.map((s) => <span>Authorized in skill {code(s)}</span>)], "No current capability calls it (allowlisted only)")}</Section>
          <Section title="Calls">
            <KeyValueList items={[["Calls", counts(t.stats?.calls)], ["Last status", t.stats?.last_status ? <StatusBadge status={t.stats.last_status === "ok" ? "completed" : t.stats.last_status} label={humanize(t.stats.last_status)} /> : NOT_RECORDED], ["Last error", or(t.stats?.last_error_code)], ["Last call", when(t.stats?.last_at)]]} />
          </Section>
        </>
      );
    }
    case "step": {
      const w = d.wf ? ix.wf.get(d.wf) : undefined;
      const s = w?.steps.find((x) => x.name === d.id);
      if (!w || !s) return null;
      const stepLabel = (n: string | null) => (n ? w.steps.find((x) => x.name === n)?.label ?? n : "End");
      return (
        <>
          <p>{s.description}</p>
          <KeyValueList items={[
            ["Workflow", `${w.id} · ${w.title}`],
            ["Step ID", code(s.name)],
            ["Kind", humanize(s.kind)],
            ["Agents", or([...new Set([w.owner_agent, ...s.agents])].map(agentLabel).join(", "))],
            ["Capabilities", or(s.capabilities.map((c) => capLabel(c)))],
            ["Approvals", or((s.approvals ?? []).join(", "), "None")],
          ]} />
          <Section title="Branches">{list(s.branches.map((b) => (
            <span>
              <span className="font-medium">{b.label}</span> → {b.kind === "finish" ? humanize(b.status ?? "finished") : stepLabel(b.target)}
              {b.key && <span className="block text-xs text-muted-foreground">Waits on {code(b.key)}: {b.resumed_by?.length ? b.resumed_by.map((r) => r.label).join("; ") : "nothing in the code resumes it"}</span>}
            </span>
          )))}</Section>
          {w.manual_resumes.some((m) => m.from.includes(s.name)) && (
            <Section title="Console actions that move this step">{list(w.manual_resumes.filter((m) => m.from.includes(s.name)).map((m) => <span>{m.source.label} → {stepLabel(m.to)}</span>))}</Section>
          )}
          {stepRun && <StepRunDetails run={run} r={stepRun} />}
        </>
      );
    }
    case "workflow": {
      const w = ix.wf.get(d.id);
      if (!w) return null;
      return (
        <>
          <p>{w.summary}</p>
          <KeyValueList items={[["ID", code(w.id)], ["Owner", agentLabel(w.owner_agent)], ["Steps", w.steps.length], ["Approval checkpoints", or([...new Set(w.steps.flatMap((s) => s.approvals ?? []))].join(", "), "None")]]} />
          <Section title="Started by">{list(w.started_by.map(src))}</Section>
        </>
      );
    }
    case "approval": {
      const all = d.id === "all";
      const items = all ? cat.approvals : cat.approvals.filter((a) => a.action === d.id);
      return (
        <>
          <p className="text-muted-foreground">Approvals are bound to the artifact version and content hash; any edit supersedes a pending approval. The model never decides an approval.</p>
          {items.map((a) => (
            <Section key={a.action} title={`${a.label} · ${a.action}`}>
              <KeyValueList items={[
                ["Requested by", list(a.requested_by.map(src))],
                ["Gates", list(a.gates.map((g) => <span>{g.label}</span>))],
                ["Approver roles", a.roles ? <RolesView roles={a.roles} /> : <span className="text-muted-foreground">Visible to users who may read policies</span>],
              ]} />
            </Section>
          ))}
        </>
      );
    }
    case "event": {
      const e = ix.ev.get(d.id);
      if (!e) return null;
      return (
        <>
          <p className="rounded-md bg-tone-ai px-3 py-2 text-tone-ai-foreground">Asynchronous: published to the event outbox and delivered to subscribers later. It is not a direct call.</p>
          <KeyValueList items={[["Event type", code(e.type)]]} />
          <Section title="Published by">{list(e.producers.map((p) => <span>{p.label}{p.agent ? <span className="text-muted-foreground"> · {agentLabel(p.agent)}</span> : null}</span>))}</Section>
          <Section title="Subscribers">{list(e.subscribers.map((s) => (
            <span>
              {code(s.name)}{s.summary ? <span className="text-muted-foreground"> · {s.summary}</span> : null}
              <span className="block text-xs text-muted-foreground">
                {[...s.enqueues.map((c) => `queues ${c}`), ...s.signals.map((k) => `signals ${k}`), ...s.notifications.map((n) => `notifies ${n.audience.map(audienceLabel).join(", ")}`)].join("; ") || "records only"}
              </span>
            </span>
          )), "No subscriber (recorded for audit and the trace)")}</Section>
        </>
      );
    }
    case "infra":
      return <InfraBody cat={cat} id={d.id} />;
    case "data": {
      if (d.id === "postgres") return <><p>One PostgreSQL database with one schema per domain. The app runs with data-manipulation rights only.</p><Section title="Schemas">{list(Object.entries(cat.schemas).map(([k, v]) => <span>{v} <span className="text-muted-foreground">· {code(k)}</span></span>))}</Section></>;
      if (d.id === "mdm") return <p>Master data (customers, suppliers, items, stock, prices, FX) is maintained in the application: every change is audited and nothing is deleted. Agents read it through the master-data service; missing or stale values are reported as unavailable, never invented. No ERP is connected.</p>;
      return <><KeyValueList items={[["Schema", code(d.id)], ["Contents", schemaLabel(d.id)]]} /><Section title="Tools that use it">{list(cat.tools.filter((t) => t.data.includes(d.id)).map((t) => <span>{humanTool(t)} · {code(t.id)}</span>))}</Section></>;
    }
    case "outcome": {
      const [cap, i] = [d.id.slice(0, d.id.lastIndexOf(":")), Number(d.id.slice(d.id.lastIndexOf(":") + 1))];
      const o = cat.outcomes[cap]?.[i];
      if (!o) return null;
      return <KeyValueList items={[["Capability", capLabel(cap)], ["When", o.when], ["Then", o.then], ["Code evidence", code(o.evidence)]]} />;
    }
    case "channel":
      return <>{d.id === "email" && <p>Incoming email is stored, wrapped as untrusted content and published as the {code("mail.received")} event; each assistant's mailbox reader classifies it.</p>}{d.lines && <Section title="Sources">{list(d.lines.map((l) => code(l)))}</Section>}</>;
    case "output": {
      if (d.id === "outlook") {
        const t = cat.tools.find((x) => x.execution_service_only && x.external);
        return <><p>Every outgoing email goes through the execution service: verified approval, send window, emergency stop and an idempotent execution key.</p><KeyValueList items={[["Mode", t?.availability?.note ?? "—"], ["External sending", cat.environment.external_send_allowed ? "Allowed" : "Off"]]} /></>;
      }
      const a = cat.approvals.find((x) => x.action === d.id);
      return <KeyValueList items={[["Approval", a ? `${a.label} · ${a.action}` : d.id], ["Sent by", list(cat.capabilities.filter((c) => c.external_sends.includes(d.id)).map((c) => capLabel(c.name)))]]} />;
    }
    case "person":
      return <KeyValueList items={[["Who", d.id === "all" ? "The responsible users" : d.id.split("+").map(audienceLabel).join(", ")], ["Notification kinds", or((d.lines ?? []).map(notifyLabel).join(", "))]]} />;
    case "external":
      return <p>This happens outside the application: the customer or supplier answers by email. The reply arrives in the mailbox and is read like any other email.</p>;
    case "group": {
      const [kind, aid] = d.id.split(":");
      const a = ix.agent.get(aid);
      if (!a) return null;
      return kind === "skills"
        ? <Section title="Skills">{list(a.skills.map((s) => { const k = ix.skill.get(s); return <span>{k ? humanSkill(k) : s} <span className="text-muted-foreground">· {code(s)}{k?.ai_powered ? " · AI-powered" : ""}</span></span>; }))}</Section>
        : <Section title="Tools">{list(a.tools.map((t) => { const x = ix.tool.get(t); return <span>{x ? humanTool(x) : t} <span className="text-muted-foreground">· {code(t)} · {x?.classification}</span></span>; }))}</Section>;
    }
  }
  return null;
}

function RolesView({ roles }: { roles: Record<string, unknown> }) {
  const entries = Object.entries(roles);
  if (!entries.length) return <span className="text-muted-foreground">Not configured</span>;
  const fmt = (v: unknown): string => (Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? x.map((r) => roleLabel(String(r))).join(" or ") : typeof x === "string" ? roleLabel(x) : fmt(x))).join(", then ") : typeof v === "object" && v ? JSON.stringify(v) : String(v));
  return <ul className="grid gap-0.5">{entries.map(([k, v]) => <li key={k}><span className="font-medium">{humanize(k)}</span>: {fmt(v)}</li>)}</ul>;
}

function InfraBody({ cat, id }: { cat: FlowCatalog; id: string }) {
  const env = cat.environment;
  const text: Record<string, ReactNode> = {
    engine: `The existing Python workflow engine runs ${cat.workflows.map((w) => w.id).join(", ")}: each step returns the next step, queued tasks, an approval wait, a person wait or an event wait. The step log is persisted on the run.`,
    langchain: "Model calls run as structured-output requests through LangChain (no LangGraph, no LangSmith tracing, no LangChain retries). The SDK runtime is kept as the rollback.",
    litellm: "The self-hosted LiteLLM gateway is the only path to the models: aliases, budgets and guardrails. The application holds agent keys only; the upstream key stays in the gateway.",
    foundry: "Claude models deployed on Microsoft Foundry, behind the LiteLLM gateway (the gateway's upstream setting). The application never calls it directly.",
    execution: "The only component that performs external writes (email). It checks the verified approval, the send window, pauses and the emergency stop, and uses an idempotent execution key.",
  };
  return (
    <>
      <p>{text[id] ?? ""}</p>
      <KeyValueList items={[
        ["Environment", env.app_env],
        ["Model output", env.llm_mode === "mock" ? <Pill tone="simulated">Mock (no model calls)</Pill> : env.llm_mode],
        ["Model runtime", env.llm_runtime],
        ["Mail", env.mail_mode],
        ["External sending", env.external_send_allowed ? "Allowed" : "Off"],
        ["ERP", "Not applicable (not connected)"],
      ]} />
    </>
  );
}

function StepRunDetails({ r, run }: { r: StepRun; run?: FlowExecution }) {
  const st = EXEC_STATUS[r.status];
  const llm = r.tasks.map((t) => t.llm).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <Section title="This run">
      <KeyValueList items={[
        ["Status", <StatusBadge status={r.status === "skipped" ? "cancelled" : r.status === "waiting" ? "pending" : r.status === "unknown" ? "created" : r.status} tone={st.tone} label={r.label} />],
        ["Visits", r.visits || "Not reached"],
        ["Start", when(r.start)],
        ["Completion", when(r.end)],
        ["Duration", durationMs(r.start, r.end) != null ? formatDuration(durationMs(r.start, r.end)) : NOT_RECORDED],
        ["Tasks", or(r.tasks.map((t) => <span key={t.id}><Link className="text-primary hover:underline" to={`/platform/agents/tasks/${t.id}`}>{t.id}</Link> · {t.capability} · <StatusBadge status={t.status} /></span>), "None recorded")],
        ["Retries", r.tasks.length ? r.tasks.reduce((n, t) => n + Math.max(0, t.attempts - 1), 0) : NOT_RECORDED],
        ["Model", or([...new Set(llm.flatMap((l) => l.models))].join(", "), r.tasks.length ? "No model call recorded" : NOT_RECORDED)],
        ["Tokens in / out", llm.length ? `${formatNumber(llm.reduce((n, l) => n + l.input_tokens, 0))} / ${formatNumber(llm.reduce((n, l) => n + l.output_tokens, 0))}` : NOT_RECORDED],
        ["Cost", llm.length ? <span className="grid">{r.tasks.filter((t) => t.llm).map((t) => <span key={t.id}>{formatInr(t.llm!.cost_inr)} <span className="text-muted-foreground">· {t.id}</span></span>)}</span> : NOT_RECORDED],
        ["Approval", or(r.approvals.map((a) => <span key={a.id}><Link className="text-primary hover:underline" to={`/platform/approvals/${a.id}`}>{a.id}</Link> · {a.action} · <StatusBadge status={a.status} /></span>), "None")],
        ["Errors", or(r.tasks.filter((t) => t.error).map((t) => <span key={t.id} className="text-danger">{t.error!.code}: {t.error!.message}</span>), "None")],
        ["Related record", run?.workflow?.entity_id ? `${run.workflow.entity_type ?? ""} ${run.workflow.entity_id}` : "—"],
      ]} />
    </Section>
  );
}
