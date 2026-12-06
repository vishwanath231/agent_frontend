import { TONE_CLASSES } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import type { EdgeKind, ExecStatus, Graph, NodeKind } from "../lib/graph";
import { EXEC_STATUS } from "../lib/execution";
import { EDGE_STYLE, EDGE_VARS, iconOf, KIND_TEXT, STATUS_ICON } from "./flow-visuals";

const NODE_ORDER: NodeKind[] = ["channel", "agent", "interface", "workflow", "step", "capability", "outcome", "skill", "tool", "group", "approval", "event", "infra", "data", "person", "output", "external"];
const EDGE_ORDER: EdgeKind[] = ["flow", "branch", "call", "queued", "event", "notify", "approval", "data", "external", "actual"];
const STATUS_ORDER: ExecStatus[] = ["pending", "running", "completed", "waiting", "failed", "skipped", "unknown"];

/** One legend for every view: only the items, connections and statuses present in the current diagram. */
export function FlowLegend({ graph, statuses = false, className }: { graph: Graph; statuses?: boolean; className?: string }) {
  const kinds = new Set(graph.nodes.map((n) => n.kind));
  const aiSkills = graph.nodes.some((n) => n.kind === "skill" && n.variant === "ai");
  const detSkills = graph.nodes.some((n) => n.kind === "skill" && n.variant === "deterministic");
  const edges = new Set(graph.edges.map((e) => e.kind));
  const shown = new Set(graph.nodes.map((n) => n.status).filter(Boolean));
  return (
    <section aria-label="Legend" className={cn("grid gap-3 rounded-lg border bg-card p-3 text-xs shadow-panel", className)} style={EDGE_VARS}>
      <div>
        <h3 className="mb-1.5 text-[0.6875rem] font-semibold tracking-wide text-subtle-foreground uppercase">Items</h3>
        <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
          {NODE_ORDER.filter((k) => kinds.has(k)).flatMap((k) => {
            if (k === "skill") {
              return [
                aiSkills && <LegendItem key="skill-ai" icon={iconOf({ kind: "skill", variant: "ai" })} text="AI-powered skill" />,
                detSkills && <LegendItem key="skill-det" icon={iconOf({ kind: "skill", variant: "deterministic" })} text="Deterministic skill (template, reference, rules)" />,
              ].filter(Boolean);
            }
            return [<LegendItem key={k} icon={iconOf({ kind: k })} text={KIND_TEXT[k]} dashed={k === "interface" || k === "event"} />];
          })}
        </ul>
      </div>
      {edges.size > 0 && (
        <div>
          <h3 className="mb-1.5 text-[0.6875rem] font-semibold tracking-wide text-subtle-foreground uppercase">Connections</h3>
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {EDGE_ORDER.filter((k) => edges.has(k)).map((k) => {
              const s = EDGE_STYLE[k];
              return (
                <li key={k} className="flex items-center gap-2" title={s.description}>
                  <svg aria-hidden width="34" height="8" className="shrink-0">
                    <line x1="1" y1="4" x2="27" y2="4" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" />
                    <path d="M27 1 L33 4 L27 7 Z" fill={s.stroke} />
                  </svg>
                  <span><span className="font-medium text-foreground">{s.label}</span> <span className="text-muted-foreground">· {s.description}</span></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {statuses && (
        <div>
          <h3 className="mb-1.5 text-[0.6875rem] font-semibold tracking-wide text-subtle-foreground uppercase">Execution status</h3>
          <ul className="flex flex-wrap gap-1.5">
            {STATUS_ORDER.filter((s) => shown.has(s) || s !== "unknown").map((s) => {
              const Icon = STATUS_ICON[s];
              return (
                <li key={s} className={cn("inline-flex h-5 items-center gap-1 rounded-md px-1.5 font-medium", TONE_CLASSES[EXEC_STATUS[s].tone], s === "skipped" && "opacity-80")}>
                  <Icon aria-hidden className="size-3" strokeWidth={2.25} />
                  {s === "waiting" ? "Waiting for approval or a person" : s === "failed" ? "Failed or blocked" : s === "skipped" ? "Not executed or cancelled" : EXEC_STATUS[s].label}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function LegendItem({ icon: Icon, text, dashed }: { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; text: string; dashed?: boolean }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cn("inline-flex size-5 items-center justify-center rounded border border-hairline bg-card", dashed && "border-dashed border-muted-foreground/60")}>
        <Icon aria-hidden className="size-3 text-muted-foreground" />
      </span>
      <span className="text-foreground">{text}</span>
    </li>
  );
}
