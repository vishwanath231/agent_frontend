// Builders: catalog (relationships read from the backend code) -> diagram model. They only draw relationships the
// catalog states; nothing is inferred from names. Business view = plain labels, fewer nodes; technical view = codes,
// capabilities, event types and every step.
import { roleLabel } from "@/constants/roles";
import type { FlowAgent, FlowCapability, FlowCatalog, FlowEvent, FlowSkill, FlowTool, FlowWorkflow } from "../api/flow-types";
import { GraphBuilder, type GNode, type Graph } from "./graph";

export type Mode = "business" | "technical";

// ------------------------------------------------------------------ indexes
interface Index {
  cap: Map<string, FlowCapability>;
  wf: Map<string, FlowWorkflow>;
  ev: Map<string, FlowEvent>;
  skill: Map<string, FlowSkill>;
  tool: Map<string, FlowTool>;
  agent: Map<string, FlowAgent>;
  /** Workflow step that enqueues a capability: cap -> [wf, step][] */
  stepOf: Map<string, [string, string][]>;
  /** Wait key -> [wf, step] of the steps that wait on it. */
  waiters: Map<string, [string, string][]>;
}

const cache = new WeakMap<FlowCatalog, Index>();

export function index(cat: FlowCatalog): Index {
  const hit = cache.get(cat);
  if (hit) return hit;
  const stepOf = new Map<string, [string, string][]>();
  const waiters = new Map<string, [string, string][]>();
  for (const w of cat.workflows) {
    for (const s of w.steps) {
      for (const c of s.capabilities) stepOf.set(c, [...(stepOf.get(c) ?? []), [w.id, s.name]]);
      for (const b of s.branches) if (b.key) waiters.set(b.key, [...(waiters.get(b.key) ?? []), [w.id, s.name]]);
    }
  }
  const ix: Index = {
    cap: new Map(cat.capabilities.map((c) => [c.name, c])),
    wf: new Map(cat.workflows.map((w) => [w.id, w])),
    ev: new Map(cat.events.map((e) => [e.type, e])),
    skill: new Map(cat.skills.map((s) => [s.id, s])),
    tool: new Map(cat.tools.map((t) => [t.id, t])),
    agent: new Map(cat.agents.map((a) => [a.id, a])),
    stepOf,
    waiters,
  };
  cache.set(cat, ix);
  return ix;
}

// ------------------------------------------------------------------ node factories
export const audienceLabel = (a: string) => (a === "record owner" ? "Record owner" : roleLabel(a));

export function agentNode(a: FlowAgent, mode: Mode): GNode {
  const assistant = a.kind === "assistant";
  return {
    id: `agent:${a.id}`,
    kind: assistant ? "agent" : "interface",
    label: a.label,
    sub: mode === "technical" ? `${a.id} · ${a.name}` : assistant ? "AI assistant" : "Restricted interface",
    badges: a.stub ? [{ text: "Simulated", tone: "simulated" }] : undefined,
    detail: { type: "agent", id: a.id },
  };
}

export function capNode(c: FlowCapability, mode: Mode, ix: Index): GNode {
  const agent = ix.agent.get(c.agent_id);
  const stub = agent?.stub;
  const badges: GNode["badges"] = [];
  if (stub) badges.push({ text: "Simulated", tone: "simulated" });
  if (c.availability?.status === "paused") badges.push({ text: "Paused", tone: "warning" });
  if (mode === "technical" && c.skills.some((s) => ix.skill.get(s.id)?.ai_powered)) badges.push({ text: "AI", tone: "info" });
  return {
    id: `cap:${c.name}`,
    kind: stub ? "interface" : "capability",
    label: c.title,
    sub: mode === "technical" ? c.name : stub ? agent?.label : undefined,
    badges: badges.length ? badges : undefined,
    detail: { type: "capability", id: c.name },
  };
}

function eventNode(type: string, ix: Index, mode: Mode): GNode {
  return { id: `ev:${type}`, kind: "event", label: ix.ev.get(type)?.label ?? type, sub: mode === "technical" ? type : "Event (asynchronous)", detail: { type: "event", id: type } };
}

function approvalNode(action: string, cat: FlowCatalog, mode: Mode): GNode {
  const a = cat.approvals.find((x) => x.action === action);
  return { id: `ap:${action}`, kind: "approval", label: a?.label ?? action, sub: mode === "technical" ? action : "Human approval", detail: { type: "approval", id: action } };
}

function personNode(audience: string[], kind?: string): GNode {
  const key = audience.join("+") || "people";
  return {
    id: `person:${key}`,
    kind: "person",
    label: audience.length ? audience.map(audienceLabel).join(", ") : "People",
    sub: "Notified",
    detail: { type: "person", id: key, lines: kind ? [kind] : undefined },
  };
}

export function stepNode(w: FlowWorkflow, s: FlowWorkflow["steps"][number], mode: Mode, ix: Index): GNode {
  const badges: GNode["badges"] = [];
  const peers = [...new Set(s.capabilities.map((c) => ix.cap.get(c)?.agent_id).filter((a): a is string => !!a && a !== w.owner_agent))];
  if (mode === "technical" && s.capabilities.length) badges.push(...s.capabilities.map((c) => ({ text: c, tone: "neutral" as const })));
  if (s.kind === "approval") for (const a of s.approvals ?? []) badges.push({ text: mode === "technical" ? a : "Approval", tone: "warning" });
  return {
    id: `step:${w.id}:${s.name}`,
    kind: "step",
    variant: s.kind,
    label: s.label,
    sub: mode === "technical" ? `${w.id} · ${s.name}` : peers.length ? `Asks ${peers.map((p) => ix.agent.get(p)?.label ?? p).join(", ")}` : undefined,
    badges: dedupeBadges(badges),
    detail: { type: "step", id: s.name, wf: w.id },
  };
}

function dedupeBadges(b: GNode["badges"]): GNode["badges"] {
  if (!b?.length) return undefined;
  const seen = new Set<string>();
  return b.filter((x) => (seen.has(x.text) ? false : (seen.add(x.text), true)));
}

const BRANCH_EDGE: Record<string, "flow" | "branch"> = { goto: "flow", tasks: "flow", approved: "branch", rejected: "branch", event: "branch", human: "branch", finish: "flow" };

/** All steps of a workflow and its designed branches. End states (finish) become one end node. */
export function addWorkflowSteps(g: GraphBuilder, cat: FlowCatalog, w: FlowWorkflow, mode: Mode): void {
  const ix = index(cat);
  for (const s of w.steps) g.node(stepNode(w, s, mode, ix));
  for (const s of w.steps) {
    const decision = new Set(s.branches.map((b) => b.target ?? "")).size > 1;
    for (const b of s.branches) {
      const src = `step:${w.id}:${s.name}`;
      if (b.kind === "finish") {
        if (s.kind === "end") continue; // the end step itself is the end node
        const end = `end:${w.id}:${b.status ?? "completed"}`;
        g.node({ id: end, kind: "step", variant: "end", label: b.label, sub: mode === "technical" ? `${w.id} · finish ${b.status ?? ""}` : undefined, detail: { type: "step", id: s.name, wf: w.id } });
        g.edge(src, end, "flow", b.label);
        continue;
      }
      if (!b.target) continue;
      // Label branches only where there is a choice (decisions, approvals, waits); a plain sequence stays unlabelled.
      const label = decision || b.kind === "approved" || b.kind === "rejected" || b.kind === "human" || b.kind === "event" ? b.label : undefined;
      g.edge(src, `step:${w.id}:${b.target}`, BRANCH_EDGE[b.kind] ?? "flow", label);
    }
  }
  // Console actions that move a waiting run to another step directly (then advance it).
  if (mode === "technical") {
    for (const m of w.manual_resumes) for (const f of m.from) g.edge(`step:${w.id}:${f}`, `step:${w.id}:${m.to}`, "branch", m.source.label);
  }
}

/** Peer requests (other agents' capabilities) and events of a workflow's steps. */
function addStepHandoffs(g: GraphBuilder, cat: FlowCatalog, w: FlowWorkflow, mode: Mode, anchor: (step: string) => string): void {
  const ix = index(cat);
  for (const s of w.steps) {
    for (const cn of s.capabilities) {
      const c = ix.cap.get(cn);
      if (!c) continue;
      const peer = c.agent_id !== w.owner_agent;
      if (peer) {
        g.node(capNode(c, mode, ix));
        g.edge(anchor(s.name), `cap:${c.name}`, "queued", mode === "technical" ? "queued task" : undefined);
      }
      for (const e of c.events) {
        g.node(eventNode(e.type, ix, mode));
        g.edge(peer ? `cap:${c.name}` : anchor(s.name), `ev:${e.type}`, "event");
      }
    }
  }
}

// ------------------------------------------------------------------ 1. System overview
export function buildOverview(cat: FlowCatalog, mode: Mode): Graph {
  const ix = index(cat);
  const g = new GraphBuilder();
  const tech = mode === "technical";
  const env = cat.environment;
  const capsOf = (a: FlowAgent) => a.capabilities.map((c) => ix.cap.get(c)).filter((c): c is FlowCapability => !!c);
  const assistants = cat.agents.filter((a) => a.kind === "assistant");

  // business input channels (from the triggers the code registers)
  const mailAgents = cat.agents.filter((a) => capsOf(a).some((c) => c.triggers.some((t) => t.kind === "event" && t.ref === "mail.received")));
  const apiSources = new Set<string>();
  for (const c of cat.capabilities) for (const t of c.triggers) if (t.kind === "api") apiSources.add(t.ref);
  for (const w of cat.workflows) {
    for (const t of w.started_by) if (t.kind === "api") apiSources.add(t.ref);
    for (const s of w.steps) for (const b of s.branches) for (const r of b.resumed_by ?? []) if (r.kind === "api") apiSources.add(r.ref);
  }
  const jobs = cat.jobs.filter((j) => j.enqueues.length || j.signals.length);
  if (mailAgents.length) {
    const mailbox = env.mail_mode === "outlook" ? "Outlook mailboxes" : env.mail_mode === "smtp" ? "Mailbox (SMTP/IMAP)" : "Mail simulator";
    g.node({ id: "ch:email", kind: "channel", variant: "email", label: "Customer and supplier email", sub: tech ? `${mailbox} · event mail.received` : mailbox, detail: { type: "channel", id: "email" } });
  }
  g.node({ id: "ch:console", kind: "channel", variant: "console", label: "People in the console", sub: `${apiSources.size} actions start or resume work`, detail: { type: "channel", id: "console", lines: [...apiSources].sort() } });
  if (jobs.length) g.node({ id: "ch:schedule", kind: "channel", variant: "schedule", label: "Scheduled jobs", sub: tech ? jobs.map((j) => j.id).join(", ") : `${jobs.length} jobs start agent work`, detail: { type: "channel", id: "schedule", lines: jobs.map((j) => `${j.id} ${j.name}`) } });

  for (const a of cat.agents) g.node(agentNode(a, mode));
  for (const a of mailAgents) g.edge("ch:email", `agent:${a.id}`, "event", tech ? "mail.received" : "Email received");

  for (const a of assistants) {
    const caps = capsOf(a);
    if (caps.some((c) => c.triggers.some((t) => t.kind === "api")) || cat.workflows.some((w) => w.owner_agent === a.id)) g.edge("ch:console", `agent:${a.id}`, "flow", "Console actions");
    if (jobs.some((j) => j.enqueues.some((c) => ix.cap.get(c)?.agent_id === a.id))) g.edge("ch:schedule", `agent:${a.id}`, "flow", "Scheduled");
  }

  // queued peer requests and event handoffs between agents
  for (const w of cat.workflows) {
    for (const s of w.steps) {
      for (const cn of s.capabilities) {
        const c = ix.cap.get(cn);
        if (c && c.agent_id !== w.owner_agent) g.edge(`agent:${w.owner_agent}`, `agent:${c.agent_id}`, "queued", tech ? c.name : c.title);
      }
    }
  }
  for (const c of cat.capabilities) for (const e of c.enqueues) { const t = ix.cap.get(e); if (t && t.agent_id !== c.agent_id) g.edge(`agent:${c.agent_id}`, `agent:${t.agent_id}`, "queued", tech ? e : t.title); }
  for (const e of cat.events) {
    const producers = new Set(e.producers.map((p) => (p.kind === "capability" ? ix.cap.get(p.ref)?.agent_id : p.agent)).filter((x): x is string => !!x));
    for (const p of producers) {
      for (const s of e.subscribers) {
        for (const cn of s.enqueues) { const t = ix.cap.get(cn); if (t && t.agent_id !== p) g.edge(`agent:${p}`, `agent:${t.agent_id}`, "event", tech ? e.type : e.label); }
        for (const key of s.signals) for (const [wid] of ix.waiters.get(key) ?? []) { const own = ix.wf.get(wid)?.owner_agent; if (own && own !== p) g.edge(`agent:${p}`, `agent:${own}`, "event", tech ? e.type : e.label); }
      }
    }
  }

  // workflow engine
  const owners = assistants.filter((a) => a.workflows.length);
  if (owners.length) {
    g.node({ id: "infra:engine", kind: "infra", variant: "engine", label: "Workflow engine", sub: tech ? "app.platform.workflow (Python)" : cat.workflows.map((w) => w.id).join(", "), detail: { type: "infra", id: "engine" } });
    for (const a of owners) g.edge(`agent:${a.id}`, "infra:engine", "flow", tech ? a.workflows.join(", ") : "Runs workflows");
    if (tech) for (const w of cat.workflows) { g.node({ id: `wf:${w.id}`, kind: "workflow", label: w.title, sub: w.id, detail: { type: "workflow", id: w.id } }); g.edge("infra:engine", `wf:${w.id}`, "flow"); }
  }

  // skills, tools and the model path
  const aiAgents = new Set<string>();
  for (const a of assistants) {
    const skills = a.skills.map((s) => ix.skill.get(s)).filter((s): s is FlowSkill => !!s);
    const tools = a.tools.map((t) => ix.tool.get(t)).filter((t): t is FlowTool => !!t);
    if (skills.length) {
      const ai = skills.filter((s) => s.ai_powered).length;
      g.node({ id: `grp:skills:${a.id}`, kind: "group", variant: "skills", label: `${a.label}: skills`, sub: `${skills.length} skills · ${ai} AI-powered`, detail: { type: "group", id: `skills:${a.id}` } });
      g.edge(`agent:${a.id}`, `grp:skills:${a.id}`, "call", "Uses");
      if (ai) aiAgents.add(a.id);
    }
    if (tools.length) {
      const actions = tools.filter((t) => t.classification === "action").length;
      g.node({ id: `grp:tools:${a.id}`, kind: "group", variant: "tools", label: `${a.label}: business tools`, sub: `${tools.length} tools · ${actions} action${actions === 1 ? "" : "s"}`, detail: { type: "group", id: `tools:${a.id}` } });
      g.edge(`agent:${a.id}`, `grp:tools:${a.id}`, "call", "Calls");
    }
  }
  if (aiAgents.size) {
    const lc = env.llm_runtime === "sdk" ? "Model client (SDK runtime)" : "LangChain runtime";
    g.node({ id: "infra:langchain", kind: "infra", variant: "runtime", label: lc, sub: tech ? `LLM_RUNTIME=${env.llm_runtime}` : "Structured model calls", detail: { type: "infra", id: "langchain" } });
    g.node({ id: "infra:litellm", kind: "infra", variant: "gateway", label: "LiteLLM gateway", sub: tech ? "Model aliases, budgets, guardrails" : "The only way to the models", detail: { type: "infra", id: "litellm" } });
    g.node({
      id: "infra:foundry", kind: "infra", variant: "model", label: "Microsoft Foundry", sub: "Claude models (gateway upstream)",
      badges: env.llm_mode === "mock" ? [{ text: "Mock output here", tone: "simulated" }] : undefined, detail: { type: "infra", id: "foundry" },
    });
    for (const a of aiAgents) g.edge(`grp:skills:${a}`, "infra:langchain", "call", "AI-powered skills");
    g.edge("infra:langchain", "infra:litellm", "call");
    g.edge("infra:litellm", "infra:foundry", "call");
  }

  // approvals, execution service, outlook and outputs
  const requested = new Set(cat.capabilities.flatMap((c) => c.approvals_requested));
  if (requested.size) {
    g.node({ id: "ap:all", kind: "approval", label: "Human approvals", sub: tech ? [...requested].sort().join(", ") : `${cat.approvals.length} approval types`, detail: { type: "approval", id: "all" } });
    for (const a of assistants) if (capsOf(a).some((c) => c.approvals_requested.length)) g.edge(`agent:${a.id}`, "ap:all", "approval", "Requests approval");
  }
  const sends = cat.capabilities.filter((c) => c.external_sends.length);
  if (sends.length) {
    const mailTool = cat.tools.find((t) => t.execution_service_only && t.external);
    g.node({ id: "out:outlook", kind: "output", variant: "outlook", label: env.mail_mode === "outlook" ? "Outlook: approved sends" : "Email: approved sends", sub: mailTool?.availability?.note ?? undefined, detail: { type: "output", id: "outlook" } });
    if (tech) {
      g.node({ id: "infra:exec", kind: "infra", variant: "execution", label: "Execution service", sub: "Sole external writer", detail: { type: "infra", id: "execution" } });
      g.edge("ap:all", "infra:exec", "approval", "Verified approval");
      g.edge("infra:exec", "out:outlook", "call", mailTool?.id);
    } else {
      g.edge("ap:all", "out:outlook", "approval", "Approved sends only");
    }
    for (const c of sends) for (const action of c.external_sends) {
      const label = cat.approvals.find((x) => x.action === action)?.label ?? action;
      g.node({ id: `out:send:${action}`, kind: "output", variant: "send", label, sub: tech ? `${action} · ${c.name}` : undefined, detail: { type: "output", id: action } });
      g.edge("out:outlook", `out:send:${action}`, "flow");
    }
  }
  const notifyAgents = cat.agents.filter((a) => capsOf(a).some((c) => c.notifications.length));
  if (notifyAgents.length) {
    const kinds = new Set(cat.capabilities.flatMap((c) => c.notifications.map((n) => n.kind)));
    g.node({ id: "out:notify", kind: "person", label: "Notifications to people", sub: `${kinds.size} kinds (alerts, reviews, daily reports)`, detail: { type: "person", id: "all", lines: [...kinds].sort() } });
    for (const a of notifyAgents) g.edge(`agent:${a.id}`, "out:notify", "notify");
  }

  // data
  g.node({ id: "data:mdm", kind: "data", variant: "mdm", label: "Master Data Management", sub: env.standalone ? "Maintained in the application" : "Master data (fixtures allowed outside live profiles)", detail: { type: "data", id: "mdm" } });
  g.node({ id: "data:pg", kind: "data", variant: "postgres", label: "PostgreSQL", sub: `${Object.keys(cat.schemas).length} schemas`, detail: { type: "data", id: "postgres" } });
  for (const a of cat.agents) if (a.data.includes("master_data")) g.edge(`agent:${a.id}`, "data:mdm", "data", tech ? "masterdata.usable" : "Reads master data");
  g.edge("data:mdm", "data:pg", "data");
  for (const a of assistants) if (g.has(`grp:tools:${a.id}`)) g.edge(`grp:tools:${a.id}`, "data:pg", "data", "Reads / writes records");
  if (g.has("infra:engine")) g.edge("infra:engine", "data:pg", "data", "Run state and step log");
  return g.build();
}

// ------------------------------------------------------------------ 2. Individual agent flow
export function buildAgentFlow(cat: FlowCatalog, agentId: string, mode: Mode, scope = "all"): Graph {
  const ix = index(cat);
  const a = ix.agent.get(agentId);
  const g = new GraphBuilder();
  if (!a) return g.build();
  const tech = mode === "technical";
  const own = a.capabilities.map((c) => ix.cap.get(c)).filter((c): c is FlowCapability => !!c);
  const wfs = cat.workflows.filter((w) => w.owner_agent === agentId && (scope === "all" || scope === w.id));
  const inWf = new Set(cat.workflows.filter((w) => w.owner_agent === agentId).flatMap((w) => w.steps.flatMap((s) => s.capabilities)));
  const standalone = scope === "all" || scope === "standalone" ? own.filter((c) => !inWf.has(c.name)) : [];

  g.node(agentNode(a, mode));
  const sourceNode = (t: FlowCapability["triggers"][number]): string => {
    if (t.kind === "capability") {
      const c = ix.cap.get(t.ref);
      if (c) g.node(capNode(c, mode, ix));
      return `cap:${t.ref}`;
    }
    if (t.kind === "event") {
      g.node(eventNode(t.ref, ix, mode));
      const e = ix.ev.get(t.ref);
      for (const p of e?.producers ?? []) {
        if (p.kind === "capability") { const pc = ix.cap.get(p.ref); if (pc && pc.agent_id !== agentId) { g.node(capNode(pc, mode, ix)); g.edge(`cap:${pc.name}`, `ev:${t.ref}`, "event"); } }
        else if (p.kind === "platform" && t.ref === "mail.received") { g.node({ id: "ch:email", kind: "channel", variant: "email", label: "Email received", sub: tech ? p.ref : "Mailbox", detail: { type: "channel", id: "email" } }); g.edge("ch:email", `ev:${t.ref}`, "event"); }
      }
      return `ev:${t.ref}`;
    }
    const id = tech ? `src:${t.kind}:${t.ref}` : t.kind === "job" ? "ch:schedule" : "ch:console";
    g.node(tech
      ? { id, kind: "channel", variant: t.kind === "job" ? "schedule" : "console", label: t.label, sub: t.ref, detail: { type: "channel", id: t.kind === "job" ? "schedule" : "console", lines: [t.ref] } }
      : { id, kind: "channel", variant: t.kind === "job" ? "schedule" : "console", label: t.kind === "job" ? "Scheduled jobs" : "People in the console", detail: { type: "channel", id: t.kind === "job" ? "schedule" : "console" } });
    return id;
  };

  const addCapOutputs = (c: FlowCapability, from: string) => {
    (cat.outcomes[c.name] ?? []).forEach((o, i) => {
      const id = `outc:${c.name}:${i}`;
      g.node({ id, kind: "outcome", label: o.then, sub: tech ? `evidence: ${o.evidence}` : undefined, detail: { type: "outcome", id: `${c.name}:${i}` } });
      g.edge(from, id, "branch", o.when);
    });
    for (const e of c.enqueues) { const t = ix.cap.get(e); if (!t) continue; g.node(capNode(t, mode, ix)); g.edge(from, `cap:${e}`, t.agent_id === agentId ? "flow" : "queued", tech ? "enqueue" : undefined); }
    for (const w of c.workflow_starts) { const wf = ix.wf.get(w); if (!wf) continue; if (wfs.includes(wf)) g.edge(from, `step:${w}:${wf.first}`, "flow", `Starts ${w}`); else { g.node({ id: `wf:${w}`, kind: "workflow", label: wf.title, sub: w, detail: { type: "workflow", id: w } }); g.edge(from, `wf:${w}`, "flow", "Starts"); } }
    for (const e of c.events) {
      g.node(eventNode(e.type, ix, mode));
      g.edge(from, `ev:${e.type}`, "event");
      for (const s of ix.ev.get(e.type)?.subscribers ?? []) for (const cn of s.enqueues) { const t = ix.cap.get(cn); if (t && t.agent_id !== agentId) { g.node(capNode(t, mode, ix)); g.edge(`ev:${e.type}`, `cap:${cn}`, "event"); } }
    }
    for (const n of c.notifications) { const p = personNode(n.audience, n.kind); g.node(p); g.edge(from, p.id, "notify", tech ? n.kind : undefined); }
    for (const s of c.external_sends) {
      const label = cat.approvals.find((x) => x.action === s)?.label ?? s;
      g.node({ id: `out:send:${s}`, kind: "output", variant: "send", label, sub: tech ? s : "After approval", detail: { type: "output", id: s } });
      g.edge(from, `out:send:${s}`, "approval", tech ? s : "Approved send");
    }
  };

  for (const w of wfs) {
    addWorkflowSteps(g, cat, w, mode);
    addStepHandoffs(g, cat, w, mode, (s) => `step:${w.id}:${s}`);
    // one hop past the run's events: the other agents' work their subscriptions queue (e.g. a shortage -> AG-04's
    // purchase requisition). Only subscriptions the code registers.
    for (const s of w.steps) for (const cn of s.capabilities) for (const e of ix.cap.get(cn)?.events ?? []) {
      for (const sub of ix.ev.get(e.type)?.subscribers ?? []) for (const tn of sub.enqueues) {
        const t = ix.cap.get(tn);
        if (!t || t.agent_id === agentId) continue;
        g.node(capNode(t, mode, ix));
        g.edge(`ev:${e.type}`, `cap:${tn}`, "event", tech ? sub.name : undefined);
      }
    }
    g.edge(`agent:${agentId}`, `step:${w.id}:${w.first}`, "flow", tech ? w.id : w.title);
    for (const st of w.started_by) if (st.kind !== "capability" || ix.cap.get(st.ref)?.agent_id !== agentId || !own.some((c) => c.name === st.ref)) g.edge(sourceNode(st), `step:${w.id}:${w.first}`, "flow", "Starts");
    for (const s of w.steps) {
      for (const cn of s.capabilities) {
        const c = ix.cap.get(cn);
        if (!c || c.agent_id !== agentId) continue;
        const anchor = `step:${w.id}:${s.name}`;
        // outcomes, notifications and sends of the step's own capability (not its events: shown by the handoffs)
        (cat.outcomes[c.name] ?? []).forEach((o, i) => { const id = `outc:${c.name}:${i}`; g.node({ id, kind: "outcome", label: o.then, sub: tech ? `evidence: ${o.evidence}` : undefined, detail: { type: "outcome", id: `${c.name}:${i}` } }); g.edge(anchor, id, "branch", o.when); });
        for (const n of c.notifications) { const p = personNode(n.audience, n.kind); g.node(p); g.edge(anchor, p.id, "notify", tech ? n.kind : undefined); }
        for (const snd of c.external_sends) { const label = cat.approvals.find((x) => x.action === snd)?.label ?? snd; g.node({ id: `out:send:${snd}`, kind: "output", variant: "send", label, sub: tech ? snd : "After approval", detail: { type: "output", id: snd } }); g.edge(anchor, `out:send:${snd}`, "approval", tech ? snd : "Approved send"); }
        for (const t of c.triggers) if (t.kind !== "capability") g.edge(sourceNode(t), anchor, "flow", tech ? "re-run" : undefined);
      }
    }
  }

  for (const c of standalone) {
    g.node(capNode(c, mode, ix));
    const id = `cap:${c.name}`;
    g.edge(`agent:${agentId}`, id, "call");
    for (const t of c.triggers) g.edge(sourceNode(t), id, t.kind === "event" ? "event" : "flow");
    // who asks for it: steps of another agent's workflow that queue this capability
    for (const [wid, sname] of ix.stepOf.get(c.name) ?? []) {
      const w = ix.wf.get(wid);
      const s = w?.steps.find((x) => x.name === sname);
      if (!w || !s || w.owner_agent === agentId) continue;
      g.node(stepNode(w, s, mode, ix));
      g.edge(`step:${wid}:${sname}`, id, "queued", tech ? "queued task" : `${ix.agent.get(w.owner_agent)?.label ?? w.owner_agent} asks`);
    }
    addCapOutputs(c, id);
  }
  return g.build();
}

// ------------------------------------------------------------------ 3. Cross-agent workflows
/** Workflows connected to `start` through implemented handoffs: a step's capability publishes an event whose subscriber
 * enqueues a capability that starts a workflow, or a step sends an approved email whose reply the same agent's mailbox
 * reader routes to a capability that starts a workflow. */
export function handoffClosure(cat: FlowCatalog, start: string): string[] {
  const ix = index(cat);
  const out: string[] = [];
  const queue = [start];
  const startsFrom = (cn: string, seen = new Set<string>()): string[] => {
    if (seen.has(cn)) return [];
    seen.add(cn);
    const c = ix.cap.get(cn);
    if (!c) return [];
    return [...c.workflow_starts, ...c.enqueues.flatMap((e) => startsFrom(e, seen))];
  };
  while (queue.length) {
    const id = queue.shift()!;
    if (out.includes(id)) continue;
    const w = ix.wf.get(id);
    if (!w) continue;
    out.push(id);
    for (const s of w.steps) {
      for (const cn of s.capabilities) {
        const c = ix.cap.get(cn);
        if (!c) continue;
        for (const e of c.events) for (const sub of ix.ev.get(e.type)?.subscribers ?? []) for (const t of sub.enqueues) queue.push(...startsFrom(t));
        if (c.external_sends.length) for (const r of replyReaders(cat, c.agent_id)) queue.push(...startsFrom(r.name));
      }
    }
  }
  return out;
}

/** The agent's mailbox reader(s): capabilities of that agent triggered by the mail.received event. */
function replyReaders(cat: FlowCatalog, agentId: string): FlowCapability[] {
  return cat.capabilities.filter((c) => c.agent_id === agentId && c.triggers.some((t) => t.kind === "event" && t.ref === "mail.received"));
}

export function buildCrossAgent(cat: FlowCatalog, scope: string, mode: Mode): Graph {
  const ix = index(cat);
  const g = new GraphBuilder();
  const tech = mode === "technical";
  const ids = scope.startsWith("XWF-") ? handoffClosure(cat, "WF-01") : [scope];
  const wfs = ids.map((i) => ix.wf.get(i)).filter((w): w is FlowWorkflow => !!w);
  const owners = new Set(wfs.map((w) => w.owner_agent));
  const anchorOf = (w: FlowWorkflow, step: string) => (tech ? `step:${w.id}:${step}` : `wf:${w.id}`);

  for (const w of wfs) {
    const owner = ix.agent.get(w.owner_agent);
    if (owner) g.node(agentNode(owner, mode));
    if (tech) {
      addWorkflowSteps(g, cat, w, mode);
      g.edge(`agent:${w.owner_agent}`, `step:${w.id}:${w.first}`, "flow", w.id);
    } else {
      g.node({ id: `wf:${w.id}`, kind: "workflow", label: w.title, sub: `${owner?.label ?? w.owner_agent} · ${w.steps.length} steps`, detail: { type: "workflow", id: w.id } });
      g.edge(`agent:${w.owner_agent}`, `wf:${w.id}`, "flow", "Runs");
    }
    addStepHandoffs(g, cat, w, mode, (s) => anchorOf(w, s));
    // approval checkpoints
    for (const s of w.steps) for (const ap of s.approvals ?? []) { g.node(approvalNode(ap, cat, mode)); g.edge(anchorOf(w, s.name), `ap:${ap}`, "approval", tech ? undefined : "Checkpoint"); }
    // capabilities of the run that notify people, send, or start another workflow
    for (const s of w.steps) {
      for (const cn of s.capabilities) {
        const c = ix.cap.get(cn);
        if (!c) continue;
        const from = c.agent_id !== w.owner_agent ? `cap:${c.name}` : anchorOf(w, s.name);
        for (const n of c.notifications) { const p = personNode(n.audience, n.kind); g.node(p); g.edge(from, p.id, "notify", tech ? n.kind : notifyLabel(n.kind)); }
        if (c.external_sends.length) {
          for (const snd of c.external_sends) { const label = cat.approvals.find((x) => x.action === snd)?.label ?? snd; g.node({ id: `out:send:${snd}`, kind: "output", variant: "send", label, sub: tech ? snd : undefined, detail: { type: "output", id: snd } }); g.edge(from, `out:send:${snd}`, "approval", tech ? snd : undefined); }
          // the reply comes back by email, outside the system, to the same agent's mailbox reader
          for (const r of replyReaders(cat, c.agent_id)) {
            const starts = startsVia(cat, r.name).filter((x) => ids.includes(x.wf));
            if (!starts.length) continue;
            const ext = `ext:reply:${c.agent_id}`;
            g.node({ id: ext, kind: "external", label: c.agent_id === "AG-04" ? "Supplier replies by email" : "Customer replies by email", sub: "Outside the system", detail: { type: "external", id: ext } });
            for (const snd of c.external_sends) g.edge(`out:send:${snd}`, ext, "external");
            g.node(capNode(r, mode, ix));
            g.edge(ext, `cap:${r.name}`, "event", tech ? "mail.received" : "Email received");
            for (const st of starts) {
              const via = st.via.length ? st.via[st.via.length - 1] : r.name;
              if (via !== r.name) { const vc = ix.cap.get(via); if (vc) { g.node(capNode(vc, mode, ix)); g.edge(`cap:${r.name}`, `cap:${via}`, "flow", tech ? "enqueue" : undefined); } }
              const tw = ix.wf.get(st.wf);
              if (tw) g.edge(`cap:${via}`, anchorOf(tw, tw.first), "flow", `Starts ${st.wf}`);
            }
          }
        }
      }
    }
  }

  // events: subscribers that start the other runs, or resume their waiting steps (signals)
  for (const e of cat.events) {
    const relevant = g.has(`ev:${e.type}`) || e.subscribers.some((s) => s.signals.some((k) => (ix.waiters.get(k) ?? []).some(([wid]) => ids.includes(wid))))
      || e.producers.some((p) => p.kind === "api" && p.agent && owners.has(p.agent) && e.subscribers.length > 0);
    if (!relevant) continue;
    g.node(eventNode(e.type, ix, mode));
    for (const p of e.producers) {
      if (p.kind === "capability") continue; // drawn from the step
      if (p.kind === "api") {
        const src = `src:api:${p.ref}`;
        g.node({ id: src, kind: "channel", variant: "console", label: p.label, sub: tech ? p.ref : p.agent ? `Recorded for ${ix.agent.get(p.agent)?.label ?? p.agent}` : "Console action", detail: { type: "channel", id: "console", lines: [p.ref] } });
        g.edge(src, `ev:${e.type}`, "event");
      }
    }
    for (const s of e.subscribers) {
      for (const cn of s.enqueues) {
        const c = ix.cap.get(cn);
        if (!c) continue;
        g.node(capNode(c, mode, ix));
        g.edge(`ev:${e.type}`, `cap:${cn}`, "event", tech ? s.name : undefined);
        for (const w of c.workflow_starts) { const tw = ix.wf.get(w); if (tw && ids.includes(w)) g.edge(`cap:${cn}`, anchorOf(tw, tw.first), "flow", `Starts ${w}`); }
      }
      for (const key of s.signals) {
        const targets = (ix.waiters.get(key) ?? []).filter(([wid]) => ids.includes(wid));
        if (!targets.length) {
          // a signal nothing waits on (e.g. demand.confirmed): shown on the subscriber, never as a connection
          const id = `sub:${e.type}:${s.name}`;
          g.node({ id, kind: "outcome", label: s.summary ? s.summary.replace(/^OQ-\d+:\s*/, "") : s.name, sub: tech ? `${s.name} · signal ${key} (no workflow waits on it)` : undefined, detail: { type: "event", id: e.type } });
          g.edge(`ev:${e.type}`, id, "event");
          for (const n of s.notifications) { const p = personNode(n.audience, n.kind); g.node(p); g.edge(id, p.id, "notify", tech ? n.kind : undefined); }
          continue;
        }
        for (const [wid, step] of targets) { const tw = ix.wf.get(wid)!; g.edge(`ev:${e.type}`, anchorOf(tw, step), "event", tech ? `signal ${key}` : "Resumes"); }
      }
      for (const n of s.signals.length ? [] : s.notifications) { const p = personNode(n.audience, n.kind); g.node(p); g.edge(`ev:${e.type}`, p.id, "notify", tech ? n.kind : undefined); }
    }
  }

  // completion: every run publishes workflow.finished from the engine
  const fin = ix.ev.get("workflow.finished");
  if (fin) {
    g.node(eventNode("workflow.finished", ix, mode));
    for (const w of wfs) {
      const ends = w.steps.filter((s) => s.kind === "end").map((s) => s.name);
      if (tech) for (const s of w.steps) for (const b of s.branches) if (b.kind === "finish") g.edge(s.kind === "end" ? `step:${w.id}:${s.name}` : `end:${w.id}:${b.status ?? "completed"}`, "ev:workflow.finished", "event");
      if (!tech) g.edge(`wf:${w.id}`, "ev:workflow.finished", "event", ends.length ? "Completed" : undefined);
    }
  }
  return g.build();
}

function startsVia(cat: FlowCatalog, cn: string, via: string[] = [], seen = new Set<string>()): { wf: string; via: string[] }[] {
  if (seen.has(cn)) return [];
  seen.add(cn);
  const c = index(cat).cap.get(cn);
  if (!c) return [];
  return [...c.workflow_starts.map((wf) => ({ wf, via: [...via, cn] })), ...c.enqueues.flatMap((e) => startsVia(cat, e, [...via, cn], seen))];
}

const NOTIFY_LABELS: Record<string, string> = { supply_delay: "Supplier delay", pr_needs_info: "Requisition needs details", quote_review: "Quotation to review", comparison_ready: "Comparison ready", credit_hold: "Credit hold", rfq_draft: "RFQ draft ready" };
export const notifyLabel = (k: string) => NOTIFY_LABELS[k] ?? k.replace(/_/g, " ").replace(/^\w/, (x) => x.toUpperCase());

// ------------------------------------------------------------------ 4. Skills and tools map
export type SkillToolCategory = "ai" | "deterministic" | "read" | "validation" | "action" | "external";

export function skillCategory(s: FlowSkill): SkillToolCategory {
  return s.ai_powered ? "ai" : "deterministic";
}

export function toolCategories(t: FlowTool): SkillToolCategory[] {
  const out: SkillToolCategory[] = [t.classification === "validation" ? "validation" : t.classification === "action" ? "action" : "read"];
  if (t.external) out.push("external");
  return out;
}

export function buildSkillsTools(cat: FlowCatalog, agentId: string, mode: Mode, collapsed: Set<string>, show: Set<SkillToolCategory>): Graph {
  const ix = index(cat);
  const g = new GraphBuilder();
  const tech = mode === "technical";
  const agents = cat.agents.filter((a) => a.kind === "assistant" && (agentId === "all" || a.id === agentId));
  for (const a of agents) {
    g.node(agentNode(a, mode));
    const skills = a.skills.map((s) => ix.skill.get(s)).filter((s): s is FlowSkill => !!s).filter((s) => show.has(skillCategory(s)));
    const tools = a.tools.map((t) => ix.tool.get(t)).filter((t): t is FlowTool => !!t).filter((t) => toolCategories(t).some((c) => show.has(c)));
    const sg = `grp:skills:${a.id}`;
    const tg = `grp:tools:${a.id}`;
    const skillsOpen = !collapsed.has(sg);
    const toolsOpen = !collapsed.has(tg);
    g.node({ id: sg, kind: "group", variant: "skills", label: "Skills", sub: `${skills.length} shown · ${skills.filter((s) => s.ai_powered).length} AI-powered`, expanded: skillsOpen, detail: { type: "group", id: `skills:${a.id}` } });
    g.node({ id: tg, kind: "group", variant: "tools", label: "Authorized tools", sub: `${tools.length} shown`, expanded: toolsOpen, detail: { type: "group", id: `tools:${a.id}` } });
    g.edge(`agent:${a.id}`, sg, "call");
    g.edge(`agent:${a.id}`, tg, "call");
    const placed = new Set<string>();
    if (skillsOpen) {
      for (const s of skills) {
        const badges: GNode["badges"] = [{ text: s.ai_powered ? "AI-powered" : humanKind(s.kind), tone: s.ai_powered ? "info" : "neutral" }];
        if (s.required) badges.push({ text: "Required", tone: "neutral" });
        if (s.enabled === false) badges.push({ text: "Disabled", tone: "warning" });
        g.node({ id: `skill:${s.id}`, kind: "skill", variant: s.ai_powered ? "ai" : "deterministic", label: humanSkill(s), sub: tech ? `${s.id} · v${s.version}${s.model_alias ? ` · ${s.model_alias}` : ""}` : undefined, badges, detail: { type: "skill", id: s.id } });
        g.edge(sg, `skill:${s.id}`, "call");
        if (s.ai_powered) {
          g.node({ id: "infra:model", kind: "infra", variant: "model", label: "AI model via LiteLLM gateway", sub: tech ? "LangChain -> LiteLLM -> Microsoft Foundry" : undefined, detail: { type: "infra", id: "litellm" } });
          g.edge(`skill:${s.id}`, "infra:model", "call", tech ? s.model_alias ?? undefined : undefined);
        }
        for (const tid of s.allowed_tools) {
          const t = ix.tool.get(tid);
          if (!t || !tools.includes(t) || !toolsOpen) continue;
          g.node(toolNode(t, mode));
          g.edge(`skill:${s.id}`, `tool:${t.id}`, "call", "Authorized");
          placed.add(t.id);
        }
      }
    }
    if (toolsOpen) {
      for (const t of tools) {
        g.node(toolNode(t, mode));
        g.edge(tg, `tool:${t.id}`, "call", placed.has(t.id) ? undefined : "Allowlisted");
        for (const d of t.data) {
          g.node({ id: `data:schema:${d}`, kind: "data", variant: "schema", label: cat.schemas[d] ?? d, sub: tech ? `PostgreSQL schema ${d}` : "PostgreSQL", detail: { type: "data", id: d } });
          g.edge(`tool:${t.id}`, `data:schema:${d}`, "data", t.effect === "read" ? "Reads" : "Writes");
        }
        if (t.external) {
          g.node({ id: "out:outlook", kind: "output", variant: "outlook", label: "Email to customers and suppliers", sub: t.availability?.note ?? undefined, detail: { type: "output", id: "outlook" } });
          g.edge(`tool:${t.id}`, "out:outlook", "approval", "After approval, via the execution service");
        }
      }
    }
  }
  return g.build();
}

function toolNode(t: FlowTool, mode: Mode): GNode {
  const badges: GNode["badges"] = [];
  badges.push(t.classification === "action" ? { text: "Action", tone: "danger" } : t.classification === "validation" ? { text: "Validation", tone: "brand" } : { text: "Read-only", tone: "neutral" });
  if (t.approval_controlled) badges.push({ text: "Approval-controlled", tone: "warning" });
  if (t.external) badges.push({ text: "External", tone: "info" });
  if (t.availability?.status === "not_available") badges.push({ text: "Not available", tone: "neutral" });
  return {
    id: `tool:${t.id}`,
    kind: "tool",
    variant: t.classification,
    label: humanTool(t),
    sub: mode === "technical" ? `${t.id} · ${t.name} · ${t.kind.toUpperCase()}` : undefined,
    badges,
    dim: t.availability?.status === "not_available",
    detail: { type: "tool", id: t.id },
  };
}

const humanKind = (k: string) => ({ template: "Template", reference: "Reference data", rules: "Rules", guardrail: "Guardrail", instruction: "Instructions" })[k] ?? k;
export const humanSkill = (s: FlowSkill) => s.name.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const humanTool = (t: FlowTool) => (t.description.split(/[.(]/)[0] || t.name).trim();
