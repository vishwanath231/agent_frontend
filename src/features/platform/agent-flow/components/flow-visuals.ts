// Icons, edge styles and names shared by the canvas, the legend and the details panel. No diagram-library import here,
// so the legend renders before (and without) the lazily loaded canvas.
import {
  Ban,
  Bell,
  BookText,
  Bot,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  Clock,
  Cog,
  CornerDownRight,
  Cpu,
  Database,
  Flag,
  GitBranch,
  Globe,
  HelpCircle,
  Layers,
  ListChecks,
  Loader2,
  Mail,
  Plug,
  Radio,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Workflow,
  Wrench,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { createElement, type CSSProperties } from "react";
import type { EdgeKind, ExecStatus, GNode, NodeKind } from "../lib/graph";

const KIND_ICON: Record<NodeKind, LucideIcon> = {
  agent: Bot, interface: Plug, capability: Cog, skill: Sparkles, tool: Wrench, group: Layers, workflow: Workflow, step: ListChecks,
  outcome: CornerDownRight, approval: ShieldCheck, event: Zap, infra: Server, data: Database, channel: Users, output: Send,
  person: Bell, external: Globe,
};
const STEP_ICON: Record<string, LucideIcon> = { decision: GitBranch, approval: ShieldCheck, human: UserRound, event: Radio, end: Flag, tasks: ListChecks, action: ListChecks };
const CHANNEL_ICON: Record<string, LucideIcon> = { email: Mail, console: Users, schedule: CalendarClock };
const INFRA_ICON: Record<string, LucideIcon> = { runtime: Cpu, gateway: Server, model: Sparkles, engine: Workflow, execution: ShieldCheck };

export function iconOf(n: Pick<GNode, "kind" | "variant">): LucideIcon {
  if (n.kind === "step") return STEP_ICON[n.variant ?? ""] ?? ListChecks;
  if (n.kind === "channel") return CHANNEL_ICON[n.variant ?? ""] ?? Users;
  if (n.kind === "infra") return INFRA_ICON[n.variant ?? ""] ?? Server;
  if (n.kind === "skill") return n.variant === "deterministic" ? BookText : Sparkles;
  return KIND_ICON[n.kind] ?? Cog;
}

/** The node's icon (decorative). */
export function NodeGlyph({ node, className, strokeWidth }: { node: Pick<GNode, "kind" | "variant">; className?: string; strokeWidth?: number }) {
  return createElement(iconOf(node), { "aria-hidden": true, className, strokeWidth });
}

export const STATUS_ICON: Record<ExecStatus, LucideIcon> = {
  pending: CircleDashed, running: Loader2, completed: CheckCircle2, waiting: Clock, failed: XCircle, skipped: Ban, unknown: HelpCircle,
};

export const KIND_TEXT: Record<NodeKind, string> = {
  agent: "AI assistant", interface: "Restricted interface (simulated)", capability: "Capability", skill: "Skill", tool: "Tool",
  group: "Group", workflow: "Workflow", step: "Workflow step", outcome: "Outcome", approval: "Human approval", event: "Event",
  infra: "Platform service", data: "Data", channel: "Input", output: "Output", person: "People notified", external: "Outside the system",
};

/** Edge appearance per relationship. Line pattern differs as well as colour, so the kinds stay apart without colour. */
export const EDGE_STYLE: Record<EdgeKind, { stroke: string; dash?: string; width: number; label: string; description: string }> = {
  flow: { stroke: "var(--flow-edge)", width: 1.5, label: "Sequence", description: "Next step, trigger or start" },
  branch: { stroke: "var(--flow-edge)", width: 1.5, label: "Branch", description: "Conditional path of a decision, approval or wait" },
  call: { stroke: "var(--flow-edge-muted)", width: 1.25, label: "Direct call", description: "Skill, tool or model call (synchronous)" },
  queued: { stroke: "var(--tone-info-solid)", dash: "2 5", width: 1.9, label: "Queued request", description: "A task queued for another agent or interface" },
  event: { stroke: "var(--tone-ai-solid)", dash: "7 5", width: 1.75, label: "Event (asynchronous)", description: "Published to the event outbox; subscribers react later" },
  notify: { stroke: "var(--tone-caution-solid)", dash: "10 4 2 4", width: 1.5, label: "Notification", description: "A person is told; no system call" },
  approval: { stroke: "var(--tone-caution-solid)", width: 1.75, label: "Approval", description: "Needs a human approval before it continues" },
  data: { stroke: "var(--flow-edge-muted)", dash: "3 3", width: 1.25, label: "Data", description: "Reads or writes records" },
  external: { stroke: "var(--muted-foreground)", dash: "4 6", width: 1.25, label: "Outside the system", description: "Happens outside the application (an email reply)" },
  actual: { stroke: "var(--tone-positive-solid)", width: 3, label: "Executed path", description: "Transitions recorded in the run's step log, numbered in order" },
};

/** Fallbacks for the two edge colours defined only inside the canvas. */
export const EDGE_VARS = {
  "--flow-edge": "color-mix(in oklab, var(--foreground) 55%, transparent)",
  "--flow-edge-muted": "color-mix(in oklab, var(--foreground) 32%, transparent)",
} as CSSProperties;
