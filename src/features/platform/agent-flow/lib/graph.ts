// Library-independent diagram model. The builders produce it from the catalog; only flow-canvas.tsx turns it into
// React Flow nodes, so the builders and their tests never load the diagram library.
import type { Tone } from "@/components/shared/status-badge";

export type NodeKind =
  | "channel" // business input: email, console, schedule
  | "agent" // AG-02 / AG-04 assistant
  | "interface" // AG-03 / AG-05 / AG-08 restricted standalone interface (simulated)
  | "capability"
  | "skill"
  | "tool"
  | "group" // collapsed skills or tools of an agent
  | "workflow"
  | "step"
  | "outcome" // a documented result of a capability
  | "approval"
  | "event" // asynchronous domain event (outbox)
  | "infra" // workflow engine, LangChain, LiteLLM, Microsoft Foundry, execution service
  | "data" // PostgreSQL, master data management, schemas
  | "output" // business output
  | "person" // people told by notification
  | "external"; // something outside the system (a customer or supplier reply)

export type EdgeKind =
  | "flow" // step sequence, trigger, start
  | "branch" // a conditional branch of a decision or approval
  | "call" // direct call: skill, tool, model
  | "queued" // queued peer task request (runtime.enqueue)
  | "event" // asynchronous domain event (publish / subscribe)
  | "notify" // notification to people
  | "approval" // approval request or checkpoint
  | "data" // reads / writes records
  | "external" // outside the system (email reply)
  | "actual"; // executed path (from the persisted step log)

/** Execution overlay (Task / workflow execution view). Colour is never the only cue: each has an icon and a label. */
export type ExecStatus = "pending" | "running" | "completed" | "waiting" | "failed" | "skipped" | "unknown";

export interface DetailRef {
  type: "agent" | "capability" | "skill" | "tool" | "group" | "workflow" | "step" | "outcome" | "approval" | "event" | "infra" | "data" | "channel" | "output" | "person" | "external";
  id: string;
  /** Workflow id for steps. */
  wf?: string;
  /** Extra text shown in the details panel (e.g. sources of a channel). */
  lines?: string[];
}

export interface GNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** Secondary line: a code in the technical view, a short description in the business view. */
  sub?: string;
  badges?: { text: string; tone: Tone }[];
  /** Step kind (decision, approval, human, event, end …) or skill / tool classification. */
  variant?: string;
  status?: ExecStatus;
  statusLabel?: string;
  /** Not part of the executed path (designed only). */
  dim?: boolean;
  /** Group nodes: expanded or collapsed. */
  expanded?: boolean;
  detail: DetailRef;
}

export interface GEdge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  label?: string;
  /** Executed path order numbers (actual edges). */
  order?: number[];
  dim?: boolean;
}

export interface Graph {
  nodes: GNode[];
  edges: GEdge[];
}

/** Accumulates nodes and edges with de-duplication (first node wins; edges are unique per source, target, kind). */
export class GraphBuilder {
  private n = new Map<string, GNode>();
  private e = new Map<string, GEdge>();

  node(node: GNode): string {
    if (!this.n.has(node.id)) this.n.set(node.id, node);
    return node.id;
  }

  has(id: string): boolean {
    return this.n.has(id);
  }

  get(id: string): GNode | undefined {
    return this.n.get(id);
  }

  edge(source: string, target: string, kind: EdgeKind, label?: string): void {
    if (source === target && kind !== "actual") return;
    const id = `${source}->${target}:${kind}`;
    const prev = this.e.get(id);
    if (prev) {
      if (label && prev.label && !prev.label.split(" · ").includes(label)) prev.label = `${prev.label} · ${label}`;
      else if (label && !prev.label) prev.label = label;
      return;
    }
    this.e.set(id, { id, source, target, kind, label });
  }

  build(): Graph {
    const nodes = [...this.n.values()];
    const ids = new Set(nodes.map((x) => x.id));
    return { nodes, edges: [...this.e.values()].filter((x) => ids.has(x.source) && ids.has(x.target)) };
  }
}

/** Keeps the nodes that match and the edges between them. */
export function filterGraph(g: Graph, keep: (n: GNode) => boolean): Graph {
  const nodes = g.nodes.filter(keep);
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: g.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
}

/** Case-insensitive match on label, secondary line and id (search box). */
export function matches(n: GNode, q: string): boolean {
  if (!q.trim()) return false;
  const t = q.trim().toLowerCase();
  return [n.label, n.sub ?? "", n.detail.id, ...(n.badges ?? []).map((b) => b.text)].some((s) => s.toLowerCase().includes(t));
}
