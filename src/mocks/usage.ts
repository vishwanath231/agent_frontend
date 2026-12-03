// Mock of agent-backend app/api/usage.py over a deterministic set of LLM calls (snapshot: 10-Dec-2026 IST).
// The real aggregation happens in the backend (SQL + Decimal); this only stands in for it in mock mode and tests.
import { HttpResponse } from "msw";

interface Call { id: number; task: string | null; trace: string | null; agent: string; purpose: string; model: string; provider: string; tin: number; tout: number; cost: number; latency: number; ok: boolean; at: string }

const AGENTS: Record<string, string> = { "AG-02": "Sales & CRM", "AG-04": "Procurement & Supplier" };
const PLAN: [string, string, string, number][] = [
  ["AG-02", "sales.classify_mail", "claude-haiku-5-5", 0.012],
  ["AG-02", "sales.extract_enquiry", "claude-opus-5-5", 0.42],
  ["AG-02", "quotation_text", "claude-sonnet-5-5", 0.11],
  ["AG-04", "procurement.classify_mail", "claude-haiku-5-5", 0.011],
  ["AG-04", "procurement.extract_quote", "claude-opus-5-5", 0.38],
  ["AG-04", "rfq_email", "claude-sonnet-5-5", 0.09],
  ["AG-04", "procurement.extract_eta", "claude-haiku-5-5", 0.02],
  ["AG-02", "cover_email", "claude-sonnet-5-5", 0.07],
];
const END = Date.parse("2026-12-10T06:30:00Z");

export const usageCalls: Call[] = (() => {
  const out: Call[] = [];
  let id = 1;
  for (let day = 0; day < 30; day++) {
    const perDay = 3 + ((day * 7) % 5);
    for (let k = 0; k < perDay; k++) {
      const [agent, purpose, model, base] = PLAN[(day + k) % PLAN.length];
      const task = `TSK-2026-${String(9000 - day * 10 - k).padStart(4, "0")}`;
      const n = 1 + ((day + k) % 3);
      for (let c = 0; c < n; c++) {
        const tin = 2500 + ((day * 131 + k * 17 + c * 7) % 9000);
        const tout = 200 + ((day * 37 + k * 11) % 1200);
        out.push({ id: id++, task, trace: `trc-mock-${day}-${k}`, agent, purpose, model, provider: "anthropic", tin, tout,
          cost: Math.round(base * (0.6 + ((day + k + c) % 5) / 5) * 10000) / 10000, latency: 900 + ((day * 53 + k * 29 + c) % 4000),
          ok: (day + k + c) % 23 !== 0, at: new Date(END - day * 86_400_000 - k * 2_700_000 - c * 9000).toISOString() });
      }
    }
  }
  return out;
})();

const istDate = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 10);
const four = (n: number) => n.toFixed(4);
const pct = (a: number, b: number) => (b ? ((a * 100) / b).toFixed(2) : "0.00");

function windowCalls(days: number) {
  const today = istDate(new Date(END).toISOString());
  const dates = Array.from({ length: days }, (_, i) => istDate(new Date(Date.parse(`${today}T12:00:00Z`) - (days - 1 - i) * 86_400_000).toISOString()));
  return { dates, today, calls: usageCalls.filter((c) => istDate(c.at) >= dates[0]) };
}

function shares(calls: Call[], key: (c: Call) => string, total: number, label: (k: string) => string = (k) => k) {
  const m = new Map<string, { calls: number; cost: number }>();
  for (const c of calls) {
    const v = m.get(key(c)) ?? { calls: 0, cost: 0 };
    v.calls++;
    v.cost += c.cost;
    m.set(key(c), v);
  }
  return [...m.entries()].sort((a, b) => b[1].cost - a[1].cost).map(([k, v]) => ({ key: k, label: label(k), calls: v.calls, cost: four(v.cost), share_pct: pct(v.cost, total) }));
}

export function usageSummary(days: number) {
  const { dates, today, calls } = windowCalls(days);
  const total = calls.reduce((s, c) => s + c.cost, 0);
  const failed = calls.filter((c) => !c.ok).length;
  const byFeature = shares(calls, (c) => c.purpose, total);
  const top = byFeature.slice(0, 4).map((f) => f.key);
  const points = dates.map((d) => {
    const costs: Record<string, number> = {};
    for (const c of calls.filter((x) => istDate(x.at) === d)) {
      const f = top.includes(c.purpose) ? c.purpose : "other";
      costs[f] = (costs[f] ?? 0) + c.cost;
    }
    return { date: d, costs: Object.fromEntries(Object.entries(costs).map(([k, v]) => [k, four(v)])) };
  });
  const hasOther = points.some((p) => "other" in p.costs);
  const tin = calls.reduce((s, c) => s + c.tin, 0);
  const tout = calls.reduce((s, c) => s + c.tout, 0);
  return HttpResponse.json({
    days, from: dates[0], to: today, currency: "INR", as_of: new Date(END).toISOString(),
    basis: "Estimated from token counts and list prices at call time (platform/llm.py); not an invoice.",
    totals: {
      cost: four(total), cost_today: four(calls.filter((c) => istDate(c.at) === today).reduce((s, c) => s + c.cost, 0)), calls: calls.length, failed,
      failed_pct: pct(failed, calls.length), input_tokens: tin, output_tokens: tout, tokens: tin + tout,
      avg_latency_ms: calls.length ? Math.round(calls.reduce((s, c) => s + c.latency, 0) / calls.length) : null, tasks: new Set(calls.map((c) => c.task)).size,
    },
    series: { features: [...top, ...(hasOther ? ["other"] : [])], points },
    by_agent: shares(calls, (c) => c.agent, total, (k) => AGENTS[k] ?? k),
    by_feature: byFeature,
    by_model: shares(calls, (c) => c.model, total),
    by_provider: shares(calls, (c) => c.provider, total),
  });
}

export function usageRuns(url: URL) {
  const days = Number(url.searchParams.get("days") ?? 7);
  const q = (url.searchParams.get("q") ?? "").toLowerCase();
  const agent = url.searchParams.get("agent");
  const status = url.searchParams.get("status");
  const page = Number(url.searchParams.get("page_no") ?? 1);
  const size = Number(url.searchParams.get("page_size") ?? 25);
  let calls = windowCalls(days).calls;
  if (agent) calls = calls.filter((c) => c.agent === agent);
  if (q) calls = calls.filter((c) => [c.task, c.trace, c.model, c.purpose].some((v) => v?.toLowerCase().includes(q)));
  const groups = new Map<string, Call[]>();
  for (const c of calls) groups.set(c.task ?? `call-${c.id}`, [...(groups.get(c.task ?? `call-${c.id}`) ?? []), c]);
  let items = [...groups.entries()].map(([key, cs]) => ({
    key, task_id: cs[0].task, trace_id: cs[0].trace, agent_id: cs[0].agent, agent_label: AGENTS[cs[0].agent] ?? cs[0].agent,
    started_at: cs.map((c) => c.at).sort()[0], features: [...new Set(cs.map((c) => c.purpose))].sort(), models: [...new Set(cs.map((c) => c.model))].sort(),
    calls: cs.length, input_tokens: cs.reduce((s, c) => s + c.tin, 0), output_tokens: cs.reduce((s, c) => s + c.tout, 0),
    cost: four(cs.reduce((s, c) => s + c.cost, 0)), latency_ms: cs.reduce((s, c) => s + c.latency, 0), failed: cs.filter((c) => !c.ok).length,
  }));
  if (status === "failed") items = items.filter((i) => i.failed > 0);
  if (status === "ok") items = items.filter((i) => i.failed === 0);
  items.sort((a, b) => b.started_at.localeCompare(a.started_at));
  return HttpResponse.json({ items: items.slice((page - 1) * size, page * size), total: items.length, page, page_size: size, currency: "INR" });
}
