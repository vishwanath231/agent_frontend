import { useCallback, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { Pill, StatusBadge } from "@/components/shared/status-badge";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { useView, ViewTabs, type ViewDef } from "@/components/shared/view-tabs";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/utils";
import { formatDateTimeShort } from "@/utils/date";
import { useFlowCatalog, useFlowRuns } from "../api/flow-queries";
import type { FlowCatalog } from "../api/flow-types";
import { buildAgentFlow, buildCrossAgent, buildOverview, buildSkillsTools, index, type Mode, type SkillToolCategory } from "../lib/build-graphs";
import { matches, type GNode, type Graph } from "../lib/graph";
import { DetailsPanel } from "../components/details-panel";
import { ExecutionView } from "../components/execution-view";
import { FlowLegend } from "../components/flow-legend";
import { LazyFlowCanvas } from "../components/lazy-canvas";

type View = "overview" | "agent" | "cross" | "tools" | "execution";
const VIEWS: readonly ViewDef<View>[] = [
  { value: "overview", label: "System overview", description: "Channels, assistants, interfaces, skills, tools, AI services, approvals, data and outputs" },
  { value: "agent", label: "Agent flow", description: "One assistant: triggers, workflow steps, decisions, approvals and outputs" },
  { value: "cross", label: "Cross-agent workflows", description: "Handoffs between the assistants and the interfaces: queued requests, events, notifications" },
  { value: "tools", label: "Skills and tools", description: "Assistant -> skills -> authorized tools -> data and outputs" },
  { value: "execution", label: "Execution flow", description: "One run from its persisted records: designed workflow and the executed path" },
];
const URL_KEYS = ["agent", "scope", "mode", "workflow", "task", "xwf"] as const;
const ALL_CATS: SkillToolCategory[] = ["ai", "deterministic", "read", "validation", "action", "external"];
const CAT_LABEL: Record<SkillToolCategory, string> = { ai: "AI-powered skills", deterministic: "Deterministic skills", read: "Read-only tools", validation: "Validation tools", action: "Action tools", external: "External integrations" };

/** PROPOSED-AGENT-FLOW: read-only visualisation of the agents, skills, tools and workflows as implemented in the code,
 * and of one run's execution from its persisted records. Nothing on this page changes data. */
export function AgentFlowPage() {
  const [view, setView] = useView(VIEWS);
  const [u, setU] = useUrlState(URL_KEYS);
  const mode: Mode = u.mode === "technical" ? "technical" : "business";
  const cat = useFlowCatalog();

  return (
    <Page>
      <PageHeader
        title="Agent Flow"
        screenId="PROPOSED-AGENT-FLOW"
        description="How the assistants, interfaces, skills, tools and workflows connect, as implemented. Read-only."
        actions={<ToggleGroupLite<Mode> label="Detail level" value={mode} onChange={(m) => setU({ mode: m === "business" ? null : m })} options={[{ value: "business", label: "Business view" }, { value: "technical", label: "Technical view" }]} />}
      />
      <ViewTabs views={VIEWS} value={view.value} onChange={setView} label="Agent Flow views" />
      {cat.isLoading ? <DetailSkeleton /> : cat.error || !cat.data ? <ErrorState error={cat.error} onRetry={() => void cat.refetch()} /> : (
        view.value === "execution"
          ? <ExecutionPicker workflow={u.workflow} task={u.task} mode={mode} onPick={(w) => setU({ workflow: w, task: null })} />
          : <DiagramView key={view.value} cat={cat.data} view={view.value} mode={mode} u={u} setU={setU} />
      )}
    </Page>
  );
}

function DiagramView({ cat, view, mode, u, setU }: { cat: FlowCatalog; view: Exclude<View, "execution">; mode: Mode; u: Record<(typeof URL_KEYS)[number], string>; setU: (p: Partial<Record<(typeof URL_KEYS)[number], string | null>>) => void }) {
  const ix = index(cat);
  const assistants = cat.agents.filter((a) => a.kind === "assistant");
  const agentId = ix.agent.get(u.agent)?.kind === "assistant" ? u.agent : assistants[0]?.id ?? "";
  const toolsAgent = u.agent === "all" || ix.agent.get(u.agent)?.kind === "assistant" ? u.agent || "all" : "all";
  const xwf = u.xwf || Object.keys(cat.cross_agent)[0] || cat.workflows[0]?.id || "";
  const [selected, setSelected] = useState<GNode | null>(null);
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [cats, setCats] = useState<Set<SkillToolCategory>>(() => new Set(ALL_CATS));

  // Memoised by the React Compiler on its inputs (catalog, view, mode, selection, expanded groups, filters).
  const graph: Graph =
    view === "overview" ? buildOverview(cat, mode)
    : view === "agent" ? buildAgentFlow(cat, agentId, mode, u.scope || "all")
    : view === "cross" ? buildCrossAgent(cat, xwf, mode)
    : buildSkillsTools(cat, toolsAgent, mode, collapsed, cats);

  const hits = useMemo(() => graph.nodes.filter((n) => matches(n, search)).map((n) => n.id), [graph, search]);
  const onToggle = useCallback((n: GNode) => setCollapsed((s) => { const next = new Set(s); if (next.has(n.id)) next.delete(n.id); else next.add(n.id); return next; }), []);

  const agent = ix.agent.get(agentId);
  const title = {
    overview: "System overview",
    agent: agent ? `${agent.label} (${agent.id})` : "Agent flow",
    cross: cat.cross_agent[xwf]?.title ?? ix.wf.get(xwf)?.title ?? "Cross-agent workflow",
    tools: "Skills and tools map",
  }[view];
  const description = {
    overview: "Business inputs on the left, outputs on the right. Simulated interfaces are drawn dashed: they answer requests, they do not act on their own.",
    agent: agent?.purpose ?? "",
    cross: cat.cross_agent[xwf]?.summary ?? ix.wf.get(xwf)?.summary ?? "",
    tools: "Select an item for its permissions, approval requirements, schema summary and last execution. Groups expand and collapse.",
  }[view];

  return (
    <div className="grid gap-4">
      <Panel
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {view === "agent" && (
              <>
                <Select value={agentId} onValueChange={(v) => setU({ agent: v, scope: null })}>
                  <SelectTrigger className="h-9 w-[13rem]" aria-label="Assistant"><SelectValue /></SelectTrigger>
                  <SelectContent>{assistants.map((a) => <SelectItem key={a.id} value={a.id}>{a.label}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={u.scope || "all"} onValueChange={(v) => setU({ scope: v === "all" ? null : v })}>
                  <SelectTrigger className="h-9 w-[15rem]" aria-label="Part of the assistant"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everything</SelectItem>
                    {(agent?.workflows ?? []).map((w) => <SelectItem key={w} value={w}>{w} {ix.wf.get(w)?.title}</SelectItem>)}
                    <SelectItem value="standalone">Capabilities outside workflows</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}
            {view === "cross" && (
              <Select value={xwf} onValueChange={(v) => setU({ xwf: v })}>
                <SelectTrigger className="h-9 w-[19rem]" aria-label="Workflow"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(cat.cross_agent).map(([id, x]) => <SelectItem key={id} value={id}>{x.title}</SelectItem>)}
                  {cat.workflows.map((w) => <SelectItem key={w.id} value={w.id}>{w.id} {w.title}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {view === "tools" && (
              <Select value={toolsAgent} onValueChange={(v) => setU({ agent: v === "all" ? null : v })}>
                <SelectTrigger className="h-9 w-[13rem]" aria-label="Assistant"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Both assistants</SelectItem>
                  {assistants.map((a) => <SelectItem key={a.id} value={a.id}>{a.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-9 w-[13rem] pl-8" placeholder="Find in diagram" aria-label="Find in diagram" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <span aria-live="polite" className="text-xs text-muted-foreground">{search.trim() ? `${hits.length} match${hits.length === 1 ? "" : "es"}` : ""}</span>
          </div>
        }
      >
        {view === "agent" && agent && <AgentSummary cat={cat} agentId={agent.id} />}
        {view === "tools" && (
          <div role="group" aria-label="Show" className="mb-3 flex flex-wrap gap-1.5">
            {ALL_CATS.map((c) => {
              const on = cats.has(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setCats((s) => { const next = new Set(s); if (on) next.delete(c); else next.add(c); return next; })}
                  className={cn("inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", on ? "border-tab/40 bg-tab-soft text-tab-ink" : "border-hairline text-muted-foreground hover:text-foreground")}
                >
                  {CAT_LABEL[c]}
                </button>
              );
            })}
          </div>
        )}
        <LazyFlowCanvas graph={graph} label={`${title} diagram`} selectedId={selected?.id} onSelect={setSelected} onToggle={view === "tools" ? onToggle : undefined} highlight={hits} fitKey={`${view}:${mode}:${agentId}:${u.scope}:${xwf}:${toolsAgent}`} />
      </Panel>
      <FlowLegend graph={graph} />
      <EnvironmentNote cat={cat} />
      <DetailsPanel cat={cat} node={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function AgentSummary({ cat, agentId }: { cat: FlowCatalog; agentId: string }) {
  const ix = index(cat);
  const a = ix.agent.get(agentId)!;
  const skills = a.skills.map((s) => ix.skill.get(s)).filter(Boolean);
  return (
    <div className="mb-3">
      <KeyValueList columns={3} items={[
        ["Agent", `${a.label} · ${a.id}`],
        ["Input types", [...new Set(a.triggers.map((t) => ({ event: "Events and email", api: "Console actions", job: "Scheduled jobs", capability: "Own capabilities" })[t.kind] ?? t.kind))].join(", ") || "—"],
        ["Triggers", a.triggers.map((t) => t.label).join("; ") || "—"],
        ["Skills", `${skills.length} (${skills.filter((s) => s!.ai_powered).length} AI-powered)`],
        ["Tools", `${a.tools.length} allowlisted`],
        ["Related agents", a.related_agents.map((r) => ix.agent.get(r)?.label ?? r).join(", ") || "—"],
        ["Workflows", a.workflows.map((w) => `${w} ${ix.wf.get(w)?.title ?? ""}`).join("; ") || "—"],
        ["Data dependencies", a.data.map((d) => cat.schemas[d] ?? d).join(", ") || "—"],
        ["Output actions", [...new Set(a.capabilities.flatMap((c) => ix.cap.get(c)?.external_sends ?? []))].map((s) => cat.approvals.find((x) => x.action === s)?.label ?? s).join("; ") || "—"],
      ]} />
    </div>
  );
}

function EnvironmentNote({ cat }: { cat: FlowCatalog }) {
  const e = cat.environment;
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>Environment {e.app_env}.</span>
      {e.llm_mode === "mock" ? <Pill tone="simulated">Model output simulated (mock)</Pill> : <span>Model calls through the gateway ({e.llm_runtime}).</span>}
      <span>Mail: {e.mail_mode}{e.external_send_allowed ? "" : ", external sending off"}.</span>
      <span>ERP: not applicable.</span>
      <span>Relationships are read from the deployed code; figures come from the run records.</span>
    </p>
  );
}

function ExecutionPicker({ workflow, task, mode, onPick }: { workflow: string; task: string; mode: Mode; onPick: (w: string) => void }) {
  const runs = useFlowRuns();
  const items = runs.data?.items ?? [];
  const current = task ? "" : workflow || items[0]?.id || "";
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={current || undefined} onValueChange={onPick} disabled={!items.length}>
          <SelectTrigger className="h-9 w-[24rem] max-w-full" aria-label="Workflow run"><SelectValue placeholder={runs.isLoading ? "Loading runs…" : "No workflow runs yet"} /></SelectTrigger>
          <SelectContent>
            {items.map((w) => (
              <SelectItem key={w.id} value={w.id}>{w.id} · {w.definition} · {w.status} · {formatDateTimeShort(w.created_at)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {task && <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">Task {task} <StatusBadge status="created" label="Task view" tone="brand" /></span>}
      </div>
      {task ? <ExecutionView taskId={task} mode={mode} /> : current ? <ExecutionView workflowId={current} mode={mode} /> : runs.isLoading ? <DetailSkeleton /> : <EmptyState title="No workflow runs yet" description="Runs appear here once an assistant starts a workflow." />}
    </div>
  );
}
