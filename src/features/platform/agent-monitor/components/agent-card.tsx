import { useState } from "react";
import { Pause, Play } from "lucide-react";
import type { AgentStatus } from "@/api/types";
import { Pill, humanize } from "@/components/shared/status-badge";
import { ReasonDialog } from "@/components/forms/reason-dialog";
import { Button } from "@/components/ui/button";
import { usePauseAgent } from "../api/agent-queries";
import { agentName } from "@/lib/agents";

/** One agent: pause state, task counts and capabilities. Pause/resume is enforced server-side (agents.control). */
export function AgentCard({ a, canControl }: { a: AgentStatus; canControl: boolean }) {
  const pause = usePauseAgent();
  const [target, setTarget] = useState<{ capability: string | null; resume: boolean } | null>(null);
  const counts = Object.entries(a.task_counts).filter(([, n]) => n > 0);
  return (
    <section className="rounded-lg border bg-card" aria-labelledby={`agent-${a.agent_id}`}>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <h3 id={`agent-${a.agent_id}`} className="text-panel">{agentName(a.agent_id)} <span className="font-normal text-muted-foreground">{a.name}</span></h3>
        {a.stub && <Pill tone="simulated">Stub</Pill>}
        {a.paused ? <Pill tone="warning" title={a.pause_reason ?? undefined}>Paused</Pill> : <Pill tone="success">Running</Pill>}
        {canControl && !a.stub && (
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => setTarget({ capability: null, resume: a.paused })}>
            {a.paused ? <><Play aria-hidden /> Resume agent</> : <><Pause aria-hidden /> Pause agent</>}
          </Button>
        )}
      </header>
      <div className="grid gap-3 px-4 py-3">
        {a.paused && a.pause_reason && <p className="text-[13px] text-warning">Paused: {a.pause_reason}</p>}
        <div className="flex flex-wrap gap-1.5 text-support">
          {counts.length ? counts.map(([s, n]) => <Pill key={s} tone={s === "failed" || s === "dead_letter" ? "danger" : "neutral"}>{humanize(s)} {n}</Pill>) : <span className="text-muted-foreground">No tasks</span>}
        </div>
        {a.capabilities.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-[13px] font-medium text-primary">{a.capabilities.length} {a.capabilities.length === 1 ? "capability" : "capabilities"}</summary>
            <ul className="mt-2 divide-y rounded-md border text-[13px]">
              {a.capabilities.map((c) => (
                <li key={c.name} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <code className="text-[12px]">{c.name}</code>
                  <Pill tone="neutral">{c.level}</Pill>
                  {c.paused && <Pill tone="warning" title={c.pause_reason ?? undefined}>Paused</Pill>}
                  <span className="min-w-0 flex-1 truncate text-muted-foreground" title={c.description}>{c.description}</span>
                  {canControl && !a.stub && <Button size="xs" variant="ghost" onClick={() => setTarget({ capability: c.name, resume: c.paused })}>{c.paused ? "Resume" : "Pause"}</Button>}
                </li>
              ))}
            </ul>
          </details>
        )}
        {a.llm_tool_allowlist.length > 0 && <p className="text-support text-muted-foreground">LLM tools allowed: {a.llm_tool_allowlist.join(", ")}</p>}
      </div>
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
