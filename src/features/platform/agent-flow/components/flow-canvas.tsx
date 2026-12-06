// The only module that imports the diagram library (@xyflow/react) and the layout engine (@dagrejs/dagre). It is
// loaded lazily (lazy-canvas.tsx), so neither is part of the login bundle or of any page until a diagram is shown.
import { createContext, memo, use, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Background,
  ControlButton,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import "@xyflow/react/dist/style.css";
import "./flow-canvas.css";
import { ChevronDown, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { TONE_CLASSES } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import type { GNode, Graph } from "../lib/graph";
import { EXEC_STATUS } from "../lib/execution";
import { EDGE_STYLE, EDGE_VARS, KIND_TEXT, NodeGlyph, STATUS_ICON } from "./flow-visuals";

export interface FlowCanvasProps {
  graph: Graph;
  /** Accessible name of the diagram. */
  label: string;
  selectedId?: string | null;
  onSelect?: (node: GNode | null) => void;
  /** Group nodes: expand / collapse. */
  onToggle?: (node: GNode) => void;
  /** Node ids matching the search (highlighted, and the view fits them). */
  highlight?: string[];
  colorMode?: "light" | "dark";
  height?: string;
  /** Re-fit when this changes (view, agent, mode). */
  fitKey?: string;
}

type RFNodeData = { node: GNode; match: boolean; width: number; height: number };
type RFNode = Node<RFNodeData, "flow">;

const Actions = createContext<{ onSelect?: (n: GNode) => void; onToggle?: (n: GNode) => void }>({});

const WIDTH: Partial<Record<GNode["kind"], number>> = { step: 196, event: 176, person: 176, outcome: 188, group: 204, infra: 196, data: 184 };
const nodeWidth = (n: GNode) => WIDTH[n.kind] ?? 212;
function nodeHeight(n: GNode, w: number): number {
  const chars = Math.max(18, Math.floor((w - 44) / 6.4));
  const lines = Math.min(3, Math.ceil(n.label.length / chars));
  let h = 18 + lines * 18;
  if (n.sub) h += Math.min(2, Math.ceil(n.sub.length / (chars + 4))) * 15;
  if (n.badges?.length) h += 22 * Math.ceil(n.badges.length / 2);
  if (n.status) h += 22;
  return h;
}

const FlowNodeView = memo(function FlowNodeView({ data, selected }: NodeProps<RFNode>) {
  const { node: n, match, width } = data;
  const { onToggle } = use(Actions);
  const st = n.status ? EXEC_STATUS[n.status] : null;
  const StIcon = n.status ? STATUS_ICON[n.status] : null;
  return (
    <div className="flow-node" data-kind={n.kind} data-variant={n.variant} data-selected={selected || undefined} data-match={match || undefined} data-dim={n.dim || undefined} style={{ width }}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="flex items-start gap-2">
        <NodeGlyph node={n} className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" strokeWidth={2.1} />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-3 font-medium text-foreground">{n.label}</div>
          {n.sub && <div className="line-clamp-2 text-[0.6875rem] leading-4 text-muted-foreground">{n.sub}</div>}
        </div>
        {n.kind === "group" && onToggle && (
          <button
            type="button"
            className="nodrag -mr-1 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-expanded={!!n.expanded}
            aria-label={`${n.expanded ? "Collapse" : "Expand"} ${n.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(n);
            }}
          >
            {n.expanded ? <ChevronDown aria-hidden className="size-3.5" /> : <ChevronRight aria-hidden className="size-3.5" />}
          </button>
        )}
      </div>
      {!!n.badges?.length && (
        <div className="mt-1 flex flex-wrap gap-1">
          {n.badges.map((b) => (
            <span key={b.text} className={cn("inline-flex h-4 items-center rounded px-1 text-[0.625rem] font-medium whitespace-nowrap", TONE_CLASSES[b.tone])}>{b.text}</span>
          ))}
        </div>
      )}
      {st && StIcon && (
        <div className={cn("flow-node-status mt-1 h-5 rounded-md px-1.5 text-[0.6875rem] font-medium", TONE_CLASSES[st.tone], n.status === "skipped" && "opacity-80")}>
          <StIcon aria-hidden className={cn("size-3", n.status === "running" && "animate-spin [animation-duration:1.6s]")} strokeWidth={2.25} />
          {n.statusLabel ?? st.label}
        </div>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
});

const nodeTypes = { flow: FlowNodeView };

// ------------------------------------------------------------------ layout (dagre, left to right)
export function layoutGraph(g: Graph, highlight: Set<string>): { nodes: RFNode[]; edges: Edge[] } {
  const d = new dagre.graphlib.Graph({ multigraph: true });
  d.setGraph({ rankdir: "LR", nodesep: 22, ranksep: 64, edgesep: 12, marginx: 12, marginy: 12 });
  d.setDefaultEdgeLabel(() => ({}));
  const size = new Map<string, { w: number; h: number }>();
  for (const n of g.nodes) {
    const w = nodeWidth(n);
    const s = { w, h: nodeHeight(n, w) };
    size.set(n.id, s);
    d.setNode(n.id, { width: s.w, height: s.h });
  }
  const designed = g.edges.some((e) => e.kind !== "actual");
  for (const e of g.edges) if (!designed || e.kind !== "actual") d.setEdge(e.source, e.target, { minlen: 1 }, e.id);
  dagre.layout(d);
  const nodes: RFNode[] = g.nodes.map((n) => {
    const p = d.node(n.id) as { x: number; y: number } | undefined;
    const s = size.get(n.id)!;
    return {
      id: n.id,
      type: "flow",
      position: { x: (p?.x ?? 0) - s.w / 2, y: (p?.y ?? 0) - s.h / 2 },
      data: { node: n, match: highlight.has(n.id), width: s.w, height: s.h },
      ariaLabel: `${KIND_TEXT[n.kind] ?? n.kind}: ${n.label}${n.sub ? `, ${n.sub}` : ""}${n.statusLabel ? `, ${n.statusLabel}` : n.status ? `, ${EXEC_STATUS[n.status].label}` : ""}`,
      draggable: false,
      connectable: false,
    };
  });
  const edges: Edge[] = g.edges.map((e) => {
    const s = EDGE_STYLE[e.kind];
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      type: "smoothstep",
      label: e.label,
      labelBgPadding: [4, 2] as [number, number],
      labelBgBorderRadius: 4,
      style: { stroke: s.stroke, strokeWidth: s.width, strokeDasharray: s.dash, strokeLinecap: "round", opacity: e.dim ? 0.35 : 1 },
      markerEnd: { type: MarkerType.ArrowClosed, color: s.stroke, width: 16, height: 16 },
      zIndex: e.kind === "actual" ? 2 : 0,
      focusable: false,
      selectable: false,
      data: { kind: e.kind },
    };
  });
  return { nodes, edges };
}

// ------------------------------------------------------------------ canvas
// Below this zoom a whole-diagram fit is unreadable: the diagram opens at READABLE_ZOOM on its first column (the inputs,
// left) instead, and Fit, the minimap or panning show the rest.
const FIT_FLOOR = 0.4;
const READABLE_ZOOM = 0.7;

/** Opening viewport: fit everything when that stays readable, else the start of the flow at a readable zoom. */
export function openingViewport(nodes: RFNode[], w: number, h: number): { x: number; y: number; zoom: number } | null {
  if (!nodes.length || !w || !h) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, n.position.x); y0 = Math.min(y0, n.position.y);
    x1 = Math.max(x1, n.position.x + n.data.width); y1 = Math.max(y1, n.position.y + n.data.height);
  }
  const fit = Math.min(w / ((x1 - x0) * 1.24), h / ((y1 - y0) * 1.24));
  if (fit >= FIT_FLOOR) return null;
  const first = nodes.filter((n) => n.position.x <= x0 + 260);
  const fy0 = Math.min(...first.map((n) => n.position.y));
  const fy1 = Math.max(...first.map((n) => n.position.y + n.data.height));
  return { x: 24 - x0 * READABLE_ZOOM, y: h / 2 - ((fy0 + fy1) / 2) * READABLE_ZOOM, zoom: READABLE_ZOOM };
}

function CanvasInner({ graph, label, selectedId, onSelect, onToggle, highlight = [], colorMode, height = "34rem", fitKey }: FlowCanvasProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();
  const [full, setFull] = useState(false);
  const hl = useMemo(() => new Set(highlight), [highlight]);
  const laid = useMemo(() => layoutGraph(graph, hl), [graph, hl]);
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const nodes = useMemo(() => laid.nodes.map((n) => (n.id === selectedId ? { ...n, selected: true } : n)), [laid, selectedId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const v = openingViewport(laid.nodes, wrap.current?.clientWidth ?? 0, wrap.current?.clientHeight ?? 0);
      void (v ? rf.setViewport(v) : rf.fitView({ padding: 0.12, duration: 0, maxZoom: 1.15 }));
    }, 30);
    return () => window.clearTimeout(t);
    // re-open on a new view or diagram, not on every highlight change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rf, fitKey, graph.nodes.length]);

  useEffect(() => {
    if (!highlight.length) return;
    const t = window.setTimeout(() => void rf.fitView({ nodes: highlight.map((id) => ({ id })), padding: 0.4, duration: 250, maxZoom: 1.2 }), 30);
    return () => window.clearTimeout(t);
  }, [rf, highlight]);

  useEffect(() => {
    const onFs = () => {
      setFull(document.fullscreenElement === wrap.current);
      window.setTimeout(() => void rf.fitView({ padding: 0.12, maxZoom: 1.15 }), 60);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [rf]);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  }, []);

  // Enter / Space on a focused node opens its details (nodes are focusable with Tab).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = (e.target as HTMLElement).closest(".react-flow__node");
    const id = el?.getAttribute("data-id");
    const n = id ? byId.get(id) : undefined;
    if (n) {
      e.preventDefault();
      onSelect?.(n);
    }
  };

  const actions = useMemo(() => ({ onSelect: (n: GNode) => onSelect?.(n), onToggle }), [onSelect, onToggle]);

  return (
    <Actions value={actions}>
      <div
        ref={wrap}
        role="group"
        aria-label={label}
        aria-roledescription="diagram"
        className="agent-flow-canvas relative w-full overflow-hidden rounded-lg border border-hairline"
        style={{ ...EDGE_VARS, height: full ? "100vh" : height }}
        onKeyDown={onKeyDown}
      >
        <ReactFlow<RFNode, Edge>
          nodes={nodes}
          edges={laid.edges}
          nodeTypes={nodeTypes}
          forceColorMode={colorMode}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable
          edgesFocusable={false}
          elementsSelectable
          deleteKeyCode={null}
          selectionKeyCode={null}
          multiSelectionKeyCode={null}
          minZoom={0.15}
          maxZoom={2}
          fitView
          fitViewOptions={{ padding: 0.12, maxZoom: 1.15 }}
          onlyRenderVisibleElements={graph.nodes.length > 120}
          attributionPosition="top-right"
          onNodeClick={(_, n) => onSelect?.(n.data.node)}
          onPaneClick={() => onSelect?.(null)}
          ariaLabelConfig={{
            "node.a11yDescription.default": "Press Enter or Space to show details. Tab moves to the next item.",
            "node.a11yDescription.keyboardDisabled": "Press Enter or Space to show details. Tab moves to the next item.",
            "controls.ariaLabel": "Diagram controls",
            "controls.zoomIn.ariaLabel": "Zoom in",
            "controls.zoomOut.ariaLabel": "Zoom out",
            "controls.fitView.ariaLabel": "Fit diagram to view",
            "minimap.ariaLabel": "Diagram overview map",
          }}
        >
          <Background gap={18} size={1} />
          <Controls showInteractive={false} position="bottom-left">
            <ControlButton onClick={toggleFull} aria-label={full ? "Exit full screen" : "Full screen"} title={full ? "Exit full screen" : "Full screen"}>
              {full ? <Minimize2 aria-hidden className="size-3" /> : <Maximize2 aria-hidden className="size-3" />}
            </ControlButton>
          </Controls>
          <MiniMap pannable zoomable position="bottom-right" nodeBorderRadius={4} />
        </ReactFlow>
      </div>
    </Actions>
  );
}

/** Read-only diagram: custom nodes, directed edges, automatic layout, zoom / pan / fit, minimap, full screen, keyboard
 * selection. No editing. */
export default function FlowCanvas(props: FlowCanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}
