import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/app/providers/theme-provider";
import { FLOW_CATALOG as CAT, FLOW_EXECUTIONS, FLOW_TASK_EXECUTIONS } from "@/mocks/flow";
import { mockLogin, renderWithProviders } from "@/test/render";
import type { FlowExecution } from "./api/flow-types";
import { buildAgentFlow, buildCrossAgent, buildOverview, buildSkillsTools, handoffClosure, index } from "./lib/build-graphs";
import { buildExecutionGraph, buildTaskGraph, stepRuns } from "./lib/execution";
import type { Graph } from "./lib/graph";
import { AgentFlowPage } from "./pages/agent-flow-page";

// React Flow measures with DOMMatrix and element sizes, which jsdom lacks (as its testing guide recommends).
beforeAll(() => {
  class DOMMatrixReadOnlyMock {
    m22 = 1;
    constructor(t?: string) { const s = t?.match(/scale\(([\d.]+)\)/)?.[1]; this.m22 = s ? Number(s) : 1; }
  }
  (globalThis as unknown as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly ??= DOMMatrixReadOnlyMock;
  Object.defineProperties(HTMLElement.prototype, {
    offsetHeight: { configurable: true, get() { return 600; } },
    offsetWidth: { configurable: true, get() { return 1000; } },
  });
});

const ALL_CATS = new Set(["ai", "deterministic", "read", "validation", "action", "external"] as const);
const ids = (g: Graph) => new Set(g.nodes.map((n) => n.id));
const edgeLabels = (g: Graph) => g.edges.map((e) => e.label ?? "");
function wellFormed(g: Graph) {
  const n = ids(g);
  for (const e of g.edges) {
    expect(n.has(e.source), `edge ${e.id} source ${e.source}`).toBe(true);
    expect(n.has(e.target), `edge ${e.id} target ${e.target}`).toBe(true);
  }
  expect(n.size).toBe(g.nodes.length); // no duplicate nodes
}

describe("Agent Flow graphs (from the catalog the backend derives from code)", () => {
  it("system overview: channels, assistants, restricted interfaces, AI services, approvals, data and outputs", () => {
    for (const mode of ["business", "technical"] as const) {
      const g = buildOverview(CAT, mode);
      wellFormed(g);
      const n = new Map(g.nodes.map((x) => [x.id, x]));
      expect(n.get("agent:AG-02")?.kind).toBe("agent");
      expect(n.get("agent:AG-04")?.kind).toBe("agent");
      // AG-03 / AG-05 / AG-08 are restricted interfaces, never drawn as autonomous agents
      for (const a of ["AG-03", "AG-05", "AG-08"]) expect(n.get(`agent:${a}`)?.kind).toBe("interface");
      for (const id of ["ch:email", "ch:console", "infra:engine", "infra:langchain", "infra:litellm", "infra:foundry", "ap:all", "data:mdm", "data:pg", "out:outlook"]) expect(n.has(id), id).toBe(true);
      // ERP is not applicable: no ERP system node or connection
      expect(g.nodes.some((x) => /\berp\b/i.test(x.id))).toBe(false);
      // assistants reach the interfaces through queued requests; an interface never queues work or calls anything: it
      // only answers, publishes the events its answers raise (AG-03's shortage -> AG-04) and reads master data
      expect(g.edges.some((e) => e.source === "agent:AG-02" && e.target === "agent:AG-03" && e.kind === "queued")).toBe(true);
      const fromIface = g.edges.filter((e) => ["agent:AG-03", "agent:AG-05", "agent:AG-08"].includes(e.source));
      expect(fromIface.every((e) => e.kind === "event" || e.kind === "data"), JSON.stringify(fromIface)).toBe(true);
    }
  });

  it("AG-02 flow has the real stock and approval branches", () => {
    const g = buildAgentFlow(CAT, "AG-02", "business");
    wellFormed(g);
    const labels = edgeLabels(g);
    expect(labels).toContain("Stock available (no shortage)");
    expect(labels).toContain("Stock short: calculate material");
    expect(labels).toContain("Approval granted");
    expect(labels).toContain("Approval rejected or changes requested");
    // stock short -> a procurement request (AG-04 receives the shortage event)
    expect(g.nodes.some((x) => x.id === "cap:PRC.HANDLE_PR")).toBe(true);
  });

  it("AG-04 flow has quote eligible / blocked outcomes and approval rejection paths", () => {
    const g = buildAgentFlow(CAT, "AG-04", "business");
    wellFormed(g);
    const labels = edgeLabels(g);
    expect(labels).toContain("Quotation eligible");
    expect(labels.some((l) => l.startsWith("Held by the SQ-0 guard"))).toBe(true);
    expect(labels).toContain("RFQ rejected: confirm again");
    expect(labels).toContain("PO approved");
    expect(g.nodes.find((x) => x.label === "Evidence-based review in the purchase queue")?.kind).toBe("outcome");
  });

  it("cross-agent Chapter 13: only implemented handoffs, events drawn apart from direct calls", () => {
    expect(handoffClosure(CAT, "WF-01")).toEqual(["WF-01", "WF-02", "WF-04"]);
    const g = buildCrossAgent(CAT, "XWF-01", "business");
    wellFormed(g);
    const kinds = new Set(g.edges.map((e) => e.kind));
    expect(kinds.has("event")).toBe(true);
    expect(kinds.has("queued")).toBe(true);
    // every event node is a real catalog event; every capability a real capability
    const evs = new Set(CAT.events.map((e) => e.type));
    const caps = new Set(CAT.capabilities.map((c) => c.name));
    for (const x of g.nodes) {
      if (x.id.startsWith("ev:")) expect(evs.has(x.id.slice(3)), x.id).toBe(true);
      if (x.id.startsWith("cap:")) expect(caps.has(x.id.slice(4)), x.id).toBe(true);
    }
    expect(g.nodes.some((x) => x.id === "ev:shortage.identified")).toBe(true);
  });

  it("skills and tools map: groups collapse, categories filter, ERP tool not available", () => {
    const full = buildSkillsTools(CAT, "all", "business", new Set(), new Set(ALL_CATS));
    wellFormed(full);
    const erp = full.nodes.find((x) => x.id === "tool:TL-PR-14");
    expect(erp).toBeDefined();
    expect(erp!.badges?.some((b) => /not available/i.test(b.text))).toBe(true);
    const groups = full.nodes.filter((x) => x.kind === "group");
    expect(groups.length).toBeGreaterThan(0);
    const collapsed = buildSkillsTools(CAT, "all", "business", new Set([groups[0].id]), new Set(ALL_CATS));
    expect(collapsed.nodes.length).toBeLessThan(full.nodes.length);
    expect(collapsed.nodes.find((x) => x.id === groups[0].id)?.expanded).toBe(false);
    const noAi = buildSkillsTools(CAT, "all", "business", new Set(), new Set([...ALL_CATS].filter((c) => c !== "ai")));
    const ai = new Set(CAT.skills.filter((s) => s.ai_powered).map((s) => `skill:${s.id}`));
    expect(noAi.nodes.some((x) => ai.has(x.id))).toBe(false);
    expect(full.nodes.some((x) => ai.has(x.id))).toBe(true);
  });
});

describe("Execution overlay (persisted records only)", () => {
  const wf = (id: string) => index(CAT).wf.get(id)!;

  it("completed WF-01 run: completed only where the step log shows it; unreached steps not executed", () => {
    const ex = FLOW_EXECUTIONS["WF-2026-0001"];
    const runs = stepRuns(wf("WF-01"), ex);
    const logged = new Set(ex.workflow!.log.map((e) => e.step));
    for (const [step, r] of runs) {
      if (r.status === "completed") expect(logged.has(step), step).toBe(true);
      if (!logged.has(step)) expect(r.status).toBe("skipped");
    }
    expect(runs.get("revise_wait")?.label).toBe("Not executed");
    expect(runs.get("supply")?.status).toBe("completed");
    const g = buildExecutionGraph(CAT, ex, "business", "both");
    wellFormed(g);
    expect(g.edges.filter((e) => e.kind === "actual").length).toBeGreaterThan(5);
  });

  it("waiting WF-02 run: the current wait is Waiting with no end time; later steps stay Pending", () => {
    const ex = FLOW_EXECUTIONS["WF-2026-0002"];
    const runs = stepRuns(wf("WF-02"), ex);
    expect(runs.get("track")).toMatchObject({ status: "waiting", end: null });
    expect(runs.get("done")?.status).toBe("pending");
    expect(runs.get("po_revise")?.status).toBe("pending");
  });

  it("synthetic run: nothing is inferred from the design", () => {
    const base = FLOW_EXECUTIONS["WF-2026-0001"];
    const ex: FlowExecution = {
      ...base, tasks: [], approvals: [],
      workflow: { ...base.workflow!, status: "waiting", current_step: "check_info", log: [
        { step: "extract", outcome: "waiting_tasks", detail: [], at: "2026-12-07T04:00:00+00:00" },
        { step: "check_info", outcome: "waiting_human", detail: "enquiry.info:ENQ-1", at: null },
      ] },
    };
    const runs = stepRuns(wf("WF-01"), ex);
    expect(runs.get("extract")).toMatchObject({ status: "completed", end: null }); // no task finish recorded
    expect(runs.get("identify")?.status).toBe("pending"); // designed next step, never logged
    expect(runs.get("check_info")).toMatchObject({ status: "waiting", start: null, end: null });
    const finished = stepRuns(wf("WF-01"), { ...ex, workflow: { ...ex.workflow!, status: "failed" } });
    expect(finished.get("check_info")?.status).toBe("failed");
    expect(finished.get("avail")?.label).toBe("Not executed");
  });

  it("standalone task: recorded skills shown; designed but unrecorded tools are 'Not recorded'", () => {
    const [id, ex] = Object.entries(FLOW_TASK_EXECUTIONS)[0];
    const g = buildTaskGraph(CAT, ex, "technical");
    wellFormed(g);
    expect(g.nodes[0].sub).toContain(id);
    for (const x of g.nodes) if (x.dim) expect(x.statusLabel).toBe("Not recorded");
  });

  it("fixtures carry no prompts, secrets or event payloads", () => {
    const bad = /prompt|secret|password|api_?key|credential|authorization|^token$/i;
    const walk = (v: unknown, path: string) => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
        expect(bad.test(k), `${path}.${k}`).toBe(false);
        walk(x, `${path}.${k}`);
      }
    };
    walk({ CAT, FLOW_EXECUTIONS, FLOW_TASK_EXECUTIONS }, "fixture");
    // event payloads stay on the server: the execution view gets type, label, producer and entity only
    for (const ex of [...Object.values(FLOW_EXECUTIONS), ...Object.values(FLOW_TASK_EXECUTIONS)]) for (const e of ex.events) expect(e).not.toHaveProperty("data");
  });
});

// The diagram library is a lazy chunk: its first import is slow when the machine is busy (cold transform).
const LAZY = { timeout: 20000 };

describe("Agent Flow page", () => {
  const renderPage = (route: string) => renderWithProviders(<ThemeProvider><AgentFlowPage /></ThemeProvider>, { route });

  it("renders the overview diagram; a node opens its details by click and by keyboard", async () => {
    await mockLogin("operator@company.example");
    renderPage("/platform/agent-flow");
    const diagram = await screen.findByRole("group", { name: "System overview diagram" }, LAZY);
    const node = await within(diagram).findByText("Inventory interface");
    fireEvent.click(node);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getAllByText(/Restricted standalone interface/).length).toBeGreaterThan(0);
    await userEvent.click(within(sheet).getByRole("button", { name: /close/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const el = within(diagram).getByText("Sales assistant").closest(".react-flow__node") as HTMLElement;
    fireEvent.keyDown(el, { key: "Enter" });
    expect(within(await screen.findByRole("dialog")).getByRole("heading", { name: "Sales assistant" })).toBeInTheDocument();
    expect(screen.getByText("ERP: not applicable.")).toBeInTheDocument();
  });

  it("switches to the technical view and the dark theme", async () => {
    localStorage.setItem("app-theme", "dark");
    await mockLogin("operator@company.example");
    renderPage("/platform/agent-flow?view=agent&agent=AG-04&mode=technical");
    const diagram = await screen.findByRole("group", { name: "Procurement assistant (AG-04) diagram" }, LAZY);
    await waitFor(() => expect(diagram.querySelector(".react-flow")).toHaveClass("dark"));
    expect(within(diagram).getAllByText(/PRC\./).length).toBeGreaterThan(0); // technical ids shown
    expect(screen.getByRole("radio", { name: "Technical view" })).toHaveAttribute("aria-checked", "true");
    localStorage.removeItem("app-theme");
  });

  it("execution view lists executed steps and leaves unrecorded values as 'Not recorded'", async () => {
    await mockLogin("operator@company.example");
    renderPage("/platform/agent-flow?view=execution&workflow=WF-2026-0002");
    expect(await screen.findByRole("heading", { name: /Executed steps/ }, LAZY)).toBeInTheDocument();
    expect(screen.getAllByText("Not recorded").length).toBeGreaterThan(0);
    expect(screen.getByText(/Pending \(designed, not reached yet\)/)).toBeInTheDocument();
  });

  it("is refused without agents.read", async () => {
    await mockLogin("sales.exec@company.example");
    renderPage("/platform/agent-flow");
    expect(await screen.findByText("Not permitted")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /diagram/ })).not.toBeInTheDocument();
  });
});

describe("Bundle boundaries", () => {
  const root = join(__dirname, "..", "..", "..");
  const files: string[] = [];
  (function walk(d: string) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)) files.push(p);
    }
  })(root);
  const rel = (p: string) => relative(root, p).split(sep).join("/");

  it("only the lazily loaded canvas imports the diagram library and the layout engine", () => {
    const importers = files.filter((p) => /from "@xyflow\/react|from "@dagrejs\/dagre|import "@xyflow/.test(readFileSync(p, "utf8"))).map(rel);
    expect(importers).toEqual(["features/platform/agent-flow/components/flow-canvas.tsx"]);
  });

  it("the route, the tabs and the canvas are code-split", () => {
    const router = readFileSync(join(root, "app/router/router.tsx"), "utf8");
    expect(router).toMatch(/import\("@\/features\/platform\/agent-flow\/pages\/agent-flow-page"\)/);
    const lazy = readFileSync(join(root, "features/platform/agent-flow/components/lazy-canvas.tsx"), "utf8");
    expect(lazy).toMatch(/lazy\(\(\) => import\("\.\/flow-canvas"\)\)/);
    // other screens import only the lazy entry points of the module
    for (const p of files.map(rel).filter((p) => !p.startsWith("features/platform/agent-flow/") && !p.startsWith("mocks/"))) {
      const src = readFileSync(join(root, p), "utf8");
      const m = src.match(/from "@\/features\/platform\/agent-flow([^"]*)"/g) ?? [];
      for (const x of m) expect(x, p).toBe('from "@/features/platform/agent-flow"');
    }
  });
});
