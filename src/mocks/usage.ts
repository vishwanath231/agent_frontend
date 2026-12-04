// Mock of agent-backend app/api/usage.py over a deterministic set of LLM calls (snapshot: 10-Dec-2026 IST).
// The real aggregation happens in the backend (SQL + Decimal); this only stands in for it in mock mode and tests.
import { HttpResponse } from "msw";

interface Call { id: number; task: string | null; trace: string | null; agent: string; purpose: string; model: string; provider: string; tin: number; tout: number; cost: number; latency: number; ok: boolean; at: string; skill: string; alias: string; retries: number; route: string; error: string | null }

// Skill and alias each purpose runs under (real skill ids from agent-backend skills/*/SKILL.md).
const SKILL: Record<string, string> = {
  "sales.classify_mail": "SKL-SA-03", "sales.extract_enquiry": "SKL-SA-02", quotation_text: "SKL-SA-05", cover_email: "SKL-SA-05",
  "procurement.classify_mail": "SKL-PR-03", "procurement.extract_quote": "SKL-PR-02", rfq_email: "SKL-PR-04", "procurement.extract_eta": "SKL-PR-08",
};
const ALIAS: Record<string, string> = { "claude-haiku-5-5": "fast-model", "claude-sonnet-5-5": "standard-model", "claude-opus-5-5": "reasoning-model" };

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
          ok: (day + k + c) % 23 !== 0, at: new Date(END - day * 86_400_000 - k * 2_700_000 - c * 9000).toISOString(),
          skill: SKILL[purpose], alias: ALIAS[model], retries: (day + k + c) % 11 === 0 ? 1 : 0, route: (day + k + c) % 29 === 0 ? "fallback" : "primary",
          error: (day + k + c) % 23 !== 0 ? null : (day + k + c) % 2 ? "rate_limited" : "timeout" });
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
      cost_month_to_date: four(usageCalls.filter((c) => istDate(c.at).slice(0, 7) === today.slice(0, 7)).reduce((x, c) => x + c.cost, 0)),
      avg_cost_per_task: calls.length ? four(total / new Set(calls.map((c) => c.task)).size) : null,
    },
    series: { features: [...top, ...(hasOther ? ["other"] : [])], points },
    by_agent: shares(calls, (c) => c.agent, total, (k) => AGENTS[k] ?? k),
    by_feature: byFeature,
    by_model: shares(calls, (c) => c.model, total),
    by_provider: shares(calls, (c) => c.provider, total),
    by_skill: shares(calls, (c) => c.skill, total),
    cost_kind: "estimated",
    by_month: [...new Set(calls.map((c) => istDate(c.at).slice(0, 7)))].sort().map((m) => {
      const cs = calls.filter((c) => istDate(c.at).startsWith(m));
      return { month: m, calls: cs.length, input_tokens: cs.reduce((x, c) => x + c.tin, 0), output_tokens: cs.reduce((x, c) => x + c.tout, 0), cost: four(cs.reduce((x, c) => x + c.cost, 0)) };
    }),
  });
}

export function usageRuns(url: URL) {
  const days = Number(url.searchParams.get("days") ?? 7);
  const q = (url.searchParams.get("q") ?? "").toLowerCase();
  const agent = url.searchParams.get("agent");
  const status = url.searchParams.get("status");
  const page = Number(url.searchParams.get("page_no") ?? 1);
  const size = Number(url.searchParams.get("page_size") ?? 25);
  const model = url.searchParams.get("model");
  const from = url.searchParams.get("date_from");
  const to = url.searchParams.get("date_to");
  if (from && to && (from > to || (Date.parse(to) - Date.parse(from)) / 86_400_000 >= 90))
    return HttpResponse.json({ title: "date range must be 1 to 90 days, from before to", status: 422, code: "INVALID_RANGE" }, { status: 422, headers: { "Content-Type": "application/problem+json" } });
  let calls = from || to ? usageCalls.filter((c) => (!from || istDate(c.at) >= from) && (!to || istDate(c.at) <= to)) : windowCalls(days).calls;
  if (agent) calls = calls.filter((c) => c.agent === agent);
  if (model) calls = calls.filter((c) => c.model === model);
  if (q) calls = calls.filter((c) => [c.task, c.trace, c.model, c.purpose].some((v) => v?.toLowerCase().includes(q)));
  const groups = new Map<string, Call[]>();
  for (const c of calls) groups.set(c.task ?? `call-${c.id}`, [...(groups.get(c.task ?? `call-${c.id}`) ?? []), c]);
  let items = [...groups.entries()].map(([key, cs]) => ({
    key, task_id: cs[0].task, trace_id: cs[0].trace, agent_id: cs[0].agent, agent_label: AGENTS[cs[0].agent] ?? cs[0].agent,
    started_at: cs.map((c) => c.at).sort()[0], features: [...new Set(cs.map((c) => c.purpose))].sort(), models: [...new Set(cs.map((c) => c.model))].sort(),
    skills: [...new Set(cs.map((c) => c.skill))].sort(),
    calls: cs.length, input_tokens: cs.reduce((s, c) => s + c.tin, 0), output_tokens: cs.reduce((s, c) => s + c.tout, 0),
    tokens: cs.reduce((s, c) => s + c.tin + c.tout, 0),
    cost: four(cs.reduce((s, c) => s + c.cost, 0)), latency_ms: cs.reduce((s, c) => s + c.latency, 0), failed: cs.filter((c) => !c.ok).length,
  }));
  if (status === "failed") items = items.filter((i) => i.failed > 0);
  if (status === "ok") items = items.filter((i) => i.failed === 0);
  items.sort((a, b) => b.started_at.localeCompare(a.started_at));
  return HttpResponse.json({ items: items.slice((page - 1) * size, page * size), total: items.length, page, page_size: size, currency: "INR" });
}

// GET /usage/operations: executions here are the mock's tasks (one per grouped run); the backend counts platform.tasks.
export function usageOperations(days: number, live: { running: number; pending: number }) {
  const { dates, today, calls } = windowCalls(days);
  const byTask = (cs: Call[]) => {
    const m = new Map<string, Call[]>();
    for (const c of cs) m.set(c.task ?? `call-${c.id}`, [...(m.get(c.task ?? `call-${c.id}`) ?? []), c]);
    return [...m.values()];
  };
  const fig = (cs: Call[]) => {
    const tasks = byTask(cs);
    const failed = tasks.filter((t) => t.every((c) => !c.ok)).length;
    const done = tasks.length - failed;
    const dur = tasks.length ? Math.round(tasks.reduce((x, t) => x + t.reduce((y, c) => y + c.latency, 0) + 400, 0) / tasks.length) : null;
    return { executions: tasks.length, completed: done, completed_with_gaps: tasks.filter((t) => t.length > 2).length, failed, cancelled: 0,
      success_rate_pct: tasks.length ? pct(done, done + failed) : null, avg_duration_ms: dur };
  };
  const agents = ["AG-02", "AG-04"].map((a) => {
    const cs = calls.filter((c) => c.agent === a);
    const f = fig(cs);
    const cost = cs.reduce((x, c) => x + c.cost, 0);
    const tin = cs.reduce((x, c) => x + c.tin, 0);
    const tout = cs.reduce((x, c) => x + c.tout, 0);
    return { agent_id: a, label: AGENTS[a], ...f, llm_calls: cs.length, llm_failed: cs.filter((c) => !c.ok).length, input_tokens: tin, output_tokens: tout,
      tokens: tin + tout, cost: four(cost), avg_cost_per_execution: f.executions ? four(cost / f.executions) : null };
  });
  const todayCost = calls.filter((c) => istDate(c.at) === today).reduce((x, c) => x + c.cost, 0);
  return HttpResponse.json({
    days, from: dates[0], to: today, as_of: new Date(END).toISOString(), currency: "INR",
    overview: { ...fig(calls), running_now: live.running, pending_now: live.pending, sla_breaches: { tasks: 1, workflows: 0, approvals: 1 } },
    agents,
    cost: {
      estimated: { today: four(todayCost), basis: "Estimated from token counts and list prices at call time (platform/llm.py); not an invoice." },
      provider_reported: { available: false, reason: "Provider-billed cost is not recorded by the application. The gateway's own spend log is in the separate litellm schema, which the application roles cannot read." },
      budget: { daily_inr: "2000.0000", used_today_pct: pct(todayCost, 2000), source: "LLM_DAILY_BUDGET_INR (application setting)" },
    },
    health: [
      { key: "api", label: "Backend API", status: "ok", detail: "Answering this request" },
      { key: "database", label: "PostgreSQL", status: "ok", detail: "Connected, version 18.4" },
      { key: "workers", label: "Agent execution service", status: "ok", detail: "2 worker(s) in this API process; 0 task(s) leased now", last_activity_at: new Date(END - 600_000).toISOString(), emergency_stop: false },
      { key: "scheduler", label: "Background scheduler", status: "ok", detail: "Scheduler runs in this API process", last_activity_at: new Date(END - 300_000).toISOString() },
      { key: "gateway", label: "LiteLLM gateway", status: "not_used", detail: "Not used: LLM_MODE=mock", reason: null },
      { key: "outlook", label: "Outlook mailbox", status: "not_used", detail: "Outlook is off; mail mode simulator; external sending off", last_activity_at: null, reason: null },
    ],
  });
}

// GET /llm/gateway (no key values: `identities` says only whether a key is configured).
export function llmGateway() {
  return HttpResponse.json({
    mode: "mock", health: { mode: "mock", base_url: "http://127.0.0.1:4000", status: "not_used" },
    aliases: ["fast-model", "standard-model", "reasoning-model"],
    routing: [
      { skill_id: "SKL-PR-02", skill_name: "supplier-quote-extraction", version: "1.2.0", agents: ["AG-04"], purposes: ["procurement.extract_quote"], preferred: "standard-model", allowed: ["standard-model", "reasoning-model"], fallbacks: ["reasoning-model"], escalation: null, max_output_tokens: 4000, max_duration_s: 120 },
      { skill_id: "SKL-PR-03", skill_name: "supplier-mail-classification", version: "1.0.0", agents: ["AG-04"], purposes: ["procurement.classify_mail"], preferred: "fast-model", allowed: ["fast-model", "standard-model"], fallbacks: ["standard-model"], escalation: null, max_output_tokens: 800, max_duration_s: 30 },
      { skill_id: "SKL-SA-02", skill_name: "sales-enquiry-extraction", version: "1.1.0", agents: ["AG-02"], purposes: ["sales.extract_enquiry"], preferred: "standard-model", allowed: ["standard-model", "reasoning-model"], fallbacks: ["reasoning-model"], escalation: { to: "reasoning-model", below_confidence: 0.7 }, max_output_tokens: 4000, max_duration_s: 120 },
      { skill_id: "SKL-SA-03", skill_name: "sales-mail-classification", version: "1.0.0", agents: ["AG-02"], purposes: ["sales.classify_mail"], preferred: "fast-model", allowed: ["fast-model", "standard-model"], fallbacks: ["standard-model"], escalation: null, max_output_tokens: 800, max_duration_s: 30 },
    ],
    identities: { "AG-02": true, "AG-04": true, evaluation: false, dev: false },
    limits: { request_timeout_s: 60, max_retries: 2, retry_max_wait_s: 30, max_concurrency_per_agent: 4, admission_wait_s: 20, worker_count: 2, max_inflight_tasks_per_agent: 1, daily_budget_inr: 2000, fallback_enabled: true, escalation_enabled: true, note: "Gateway rate limits, budgets and model allowlists per key are in ../litellm-gateway/keys.yaml." },
    in_flight: {},
    agents: { "AG-02": { paused: false }, "AG-04": { paused: false } },
  });
}

// GET /llm/stats?minutes=
export function llmStats(minutes: number) {
  const since = END - minutes * 60_000;
  const calls = usageCalls.filter((c) => Date.parse(c.at) >= since);
  const group = (key: (c: Call) => string) => {
    const m = new Map<string, Call[]>();
    for (const c of calls) m.set(key(c), [...(m.get(key(c)) ?? []), c]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, cs]) => ({
      key: k, calls: cs.length, ok: cs.filter((c) => c.ok).length, input_tokens: cs.reduce((x, c) => x + c.tin, 0), output_tokens: cs.reduce((x, c) => x + c.tout, 0),
      cost_inr: four(cs.reduce((x, c) => x + c.cost, 0)), avg_latency_ms: Math.round(cs.reduce((x, c) => x + c.latency, 0) / cs.length),
    }));
  };
  const errors: Record<string, number> = {};
  for (const c of calls) if (c.error) errors[c.error] = (errors[c.error] ?? 0) + 1;
  const lat = calls.map((c) => c.latency).sort((a, b) => a - b);
  const q = (p: number) => (lat.length ? lat[Math.min(lat.length - 1, Math.floor(p * lat.length))] : 0);
  return HttpResponse.json({
    window_minutes: minutes, since: new Date(since).toISOString(), agent_id: null,
    totals: { calls: calls.length, failed: calls.filter((c) => !c.ok).length },
    by_alias: group((c) => c.alias), by_model: group((c) => c.model), by_agent: group((c) => c.agent),
    errors_by_category: errors, rate_limit_events: errors.rate_limited ?? 0, backpressure_events: errors.backpressure ?? 0,
    fallbacks: calls.filter((c) => c.route === "fallback").length, escalations: 0, retries: calls.reduce((x, c) => x + c.retries, 0),
    latency_ms: { p50: q(0.5), p95: q(0.95) },
  });
}
