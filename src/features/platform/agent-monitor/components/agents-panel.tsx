import { Suspense, useState } from "react";
import { Bot, Boxes, Factory, Handshake, Landmark, PackageSearch, ShieldCheck, type LucideIcon } from "lucide-react";
import type { AgentStatus, Capability } from "@/api/types";
import { Pill, humanize } from "@/components/shared/status-badge";
import { ReasonDialog } from "@/components/forms/reason-dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bone } from "@/components/feedback/skeletons";
import { LazyAgentFlowPanel } from "@/features/platform/agent-flow";
import { agentName } from "@/lib/agents";
import { cn } from "@/lib/utils";
import { usePauseAgent } from "../api/agent-queries";

/** Icon per agent code (decorative); unknown agents get a generic bot. */
const AGENT_ICONS: Record<string, LucideIcon> = {
  "AG-02": Handshake,
  "AG-03": Boxes,
  "AG-04": PackageSearch,
  "AG-05": Factory,
  "AG-07": ShieldCheck,
  "AG-08": Landmark,
};
const iconFor = (id: string) => AGENT_ICONS[id] ?? Bot;

const ACRONYMS = new Set(["pr", "po", "rfq", "sla", "llm", "erp", "sku", "bom", "kpi"]);

/** "SALES.MONITOR_MAIL" → "Monitor mail", "PRC.RFQ_DRAFT" → "RFQ draft" (the code stays visible underneath). */
const capabilityTitle = (code: string) =>
  humanize(
    (code.includes(".") ? code.slice(code.indexOf(".") + 1) : code)
      .toLowerCase()
      .split("_")
      .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w))
      .join("_"),
  );

type PauseTarget = { capability: string | null; resume: boolean };

/**
 * Agents on the monitor as a roster and a detail panel: pick an agent on the left, see its state, task counts,
 * capabilities and allowed tools on the right. Pause/resume (agent or capability) needs a reason and is enforced
 * server-side (agents.control); stubs are simulated peers and cannot be paused here.
 */
export function AgentsPanel({ agents, canControl, preferred }: { agents: AgentStatus[]; canControl: boolean; preferred?: string | null }) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = agents.find((a) => a.agent_id === picked) ?? agents.find((a) => a.agent_id === preferred) ?? agents[0];
  if (!selected) return null;
  const assistants = agents.filter((a) => !a.stub);
  const systems = agents.filter((a) => a.stub);
  return (
    <div className="grid gap-4 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start">
      {/* Pinned beside the details while a long capability list scrolls. */}
      <nav aria-label="Agents" className="grid content-start gap-3 rounded-xl bg-card p-1.5 shadow-panel lg:sticky lg:top-[calc(var(--shell-top,3.5rem)+1rem)]">
        {assistants.length > 0 && <RosterGroup title="Assistants" agents={assistants} selected={selected.agent_id} onSelect={setPicked} />}
        {systems.length > 0 && <RosterGroup title="Connected systems (simulated)" agents={systems} selected={selected.agent_id} onSelect={setPicked} />}
      </nav>
      <AgentDetail key={selected.agent_id} a={selected} canControl={canControl} />
    </div>
  );
}

function RosterGroup({ title, agents, selected, onSelect }: { title: string; agents: AgentStatus[]; selected: string; onSelect: (id: string) => void }) {
  return (
    <div>
      <p className="label-caps px-2.5 pt-2 pb-1.5 text-subtle-foreground">{title}</p>
      <ul className="grid gap-1">
        {agents.map((a) => {
          const on = a.agent_id === selected;
          const Icon = iconFor(a.agent_id);
          return (
            <li key={a.agent_id}>
              <button
                type="button"
                onClick={() => onSelect(a.agent_id)}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "bg-primary-soft shadow-[inset_2px_0_0_0_var(--primary)]" : "hover:bg-muted",
                )}
              >
                <AgentIcon a={a} Icon={Icon} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", on ? "font-semibold text-primary" : "font-medium text-foreground")}>{agentName(a.agent_id)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.name}</span>
                </span>
                <StatusDot paused={a.paused} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AgentIcon({ a, Icon, large }: { a: AgentStatus; Icon: LucideIcon; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-lg",
        large ? "size-11" : "size-9",
        a.stub ? "bg-simulated-subtle text-simulated" : "bg-primary/10 text-primary",
      )}
    >
      <Icon className={large ? "size-5" : "size-[1.125rem]"} />
    </span>
  );
}

function StatusDot({ paused }: { paused: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className={cn("size-2 rounded-full", paused ? "bg-tone-caution-solid" : "bg-tone-positive-solid")} />
      <span className={paused ? "text-tone-caution-foreground" : "sr-only"}>{paused ? "Paused" : "Running"}</span>
    </span>
  );
}

function AgentDetail({ a, canControl }: { a: AgentStatus; canControl: boolean }) {
  const pause = usePauseAgent();
  const [target, setTarget] = useState<PauseTarget | null>(null);
  const counts = Object.entries(a.task_counts).filter(([, n]) => n > 0);
  const control = canControl && !a.stub;
  const headingId = `agent-${a.agent_id}`;
  return (
    <section aria-labelledby={headingId} className="min-w-0 overflow-hidden rounded-xl bg-card shadow-panel">
      <header className="flex flex-wrap items-center gap-3 bg-linear-to-r from-primary/[0.035] to-transparent px-5 py-4">
        <AgentIcon a={a} Icon={iconFor(a.agent_id)} large />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={headingId} className="text-base font-semibold text-foreground">{agentName(a.agent_id)}</h3>
            {a.stub && <Pill tone="simulated">Simulated</Pill>}
            {a.paused ? <Pill tone="warning">Paused</Pill> : <Pill tone="success">Running</Pill>}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">{a.name}</p>
        </div>
        {control && (
          <RunSwitch
            running={!a.paused}
            label={`${agentName(a.agent_id)} running`}
            busy={pause.isPending}
            onToggle={() => setTarget({ capability: null, resume: a.paused })}
            caption="Takes new tasks"
          />
        )}
      </header>

      <Tabs defaultValue="overview" className="px-5 pt-2 pb-5">
        <TabsList aria-label={`${agentName(a.agent_id)} details`}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="flow">Flow</TabsTrigger>
        </TabsList>
        <TabsContent value="flow">
          {/* Loaded on first open: the diagram library is not part of the agent monitor. */}
          <Suspense fallback={<Bone className="h-[26rem] w-full rounded-lg" />}>
            <LazyAgentFlowPanel agentId={a.agent_id} />
          </Suspense>
        </TabsContent>
        <TabsContent value="overview" className="grid gap-6">
        {a.paused && (
          <p role="status" className="rounded-lg bg-tone-caution px-3 py-2 text-sm text-tone-caution-foreground">
            No new tasks are claimed while this agent is paused{a.pause_reason ? `: ${a.pause_reason}` : "."}
          </p>
        )}

        <div>
          <h4 className="mb-2 text-xs font-medium text-subtle-foreground">Tasks</h4>
          {counts.length ? (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {counts.map(([status, n]) => {
                const bad = status === "failed" || status === "dead_letter";
                return (
                  <li key={status} className={cn("rounded-lg px-3 py-2.5", bad ? "bg-tone-negative" : "bg-surface-sunken")}>
                    <span className={cn("block text-lg leading-6 font-semibold tabular", bad ? "text-tone-negative-foreground" : "text-foreground")}>{n}</span>
                    <span className={cn("block truncate text-xs", bad ? "text-tone-negative-foreground" : "text-muted-foreground")}>{humanize(status)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No tasks yet.</p>
          )}
        </div>

        {a.capabilities.length > 0 && (
          <div>
            <h4 className="mb-2 flex items-center gap-2 text-xs font-medium text-subtle-foreground">
              Capabilities
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-medium text-muted-foreground tabular">{a.capabilities.length}</span>
            </h4>
            <ul className="grid gap-2 xl:grid-cols-2">
              {a.capabilities.map((c) => (
                <CapabilityTile key={c.name} c={c} control={control} busy={pause.isPending} onToggle={() => setTarget({ capability: c.name, resume: c.paused })} />
              ))}
            </ul>
          </div>
        )}

        {a.llm_tool_allowlist.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-medium text-subtle-foreground">Tools the model may call</h4>
            <ul className="flex flex-wrap gap-1.5">
              {a.llm_tool_allowlist.map((t) => (
                <li key={t} className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">{t}</li>
              ))}
            </ul>
          </div>
        )}
        </TabsContent>
      </Tabs>

      <ReasonDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`${target?.resume ? "Resume" : "Pause"} ${target?.capability ?? agentName(a.agent_id)}?`}
        description={target?.resume ? "Tasks start being claimed again." : "No new tasks are claimed until resumed. Running tasks finish."}
        confirmLabel={target?.resume ? "Resume" : "Pause"}
        destructive={!target?.resume}
        pending={pause.isPending}
        onConfirm={(reason) => pause.mutateAsync({ agentId: a.agent_id, capability: target?.capability, reason, resume: !!target?.resume })}
      />
    </section>
  );
}

/**
 * On = running. Flipping it never changes anything by itself: it opens the reason dialog, and the switch follows the
 * server's state once the pause/resume is confirmed (cancel leaves it as it was).
 */
function RunSwitch({ running, label, busy, onToggle, caption }: { running: boolean; label: string; busy: boolean; onToggle: () => void; caption?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2.5 rounded-lg">
      {caption && <span aria-hidden className="text-xs font-medium text-muted-foreground">{caption}</span>}
      <Switch checked={running} onCheckedChange={onToggle} disabled={busy} aria-label={label} title={running ? "Pause" : "Resume"} />
    </span>
  );
}

function CapabilityTile({ c, control, busy, onToggle }: { c: Capability; control: boolean; busy: boolean; onToggle: () => void }) {
  const title = capabilityTitle(c.name);
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col rounded-lg p-3.5 ring-1 transition-colors",
        c.paused ? "bg-tone-caution/40 ring-tone-caution-solid/30" : "bg-card ring-hairline hover:bg-surface-sunken/60",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <span title="Autonomy level" className="rounded bg-muted px-1.5 text-[0.6875rem] leading-[1.125rem] font-medium text-muted-foreground">{c.level}</span>
            {c.paused && <Pill tone="warning" title={c.pause_reason ?? undefined}>Paused</Pill>}
          </div>
          <code className="mt-0.5 block truncate text-[0.6875rem] text-subtle-foreground">{c.name}</code>
        </div>
        {control && <RunSwitch running={!c.paused} label={`${title} running`} busy={busy} onToggle={onToggle} />}
      </div>
      {c.description && !c.description.startsWith(c.name) && (
        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground" title={c.description}>{c.description}</p>
      )}
      {c.paused && c.pause_reason && <p className="mt-2 text-xs text-tone-caution-foreground">Paused: {c.pause_reason}</p>}
    </li>
  );
}
