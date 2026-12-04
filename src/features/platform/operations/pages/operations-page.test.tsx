import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { mockLogin, renderWithProviders } from "@/test/render";
import { featureLabel, formatCost, assignSeriesColors } from "../components/labels";
import { OperationsPage } from "./operations-page";

const SUMMARY = {
  days: 7, from: "2026-12-04", to: "2026-12-10", currency: "INR", as_of: "2026-12-10T06:30:00Z", basis: "Estimated", cost_kind: "estimated",
  totals: { cost: "12.3456", cost_today: "0.1008", calls: 2144, failed: 69, failed_pct: "3.22", input_tokens: 40_000_000, output_tokens: 7_000_000, tokens: 47_000_000, avg_latency_ms: 3300, tasks: 875, cost_month_to_date: "40.5000", avg_cost_per_task: "0.0141" },
  series: { features: ["a", "other"], points: [{ date: "2026-12-10", costs: { a: "0.1000", other: "0.0008" } }] },
  by_agent: [{ key: "AG-02", label: "Sales & CRM", calls: 10, cost: "7.0000", share_pct: "56.70" }],
  by_feature: [], by_model: [], by_provider: [], by_skill: [], by_month: [{ month: "2026-12", calls: 2144, input_tokens: 40_000_000, output_tokens: 7_000_000, cost: "12.3456" }],
};

describe("Operations & cost (restored screen)", () => {
  it("shows API totals as returned and never sums money itself", async () => {
    await mockLogin("operator@company.example");
    server.use(http.get("/api/v1/usage/summary", () => HttpResponse.json(SUMMARY)));
    renderWithProviders(<OperationsPage />, { route: "/platform/operations?tab=cost" });
    const totals = await screen.findByRole("region", { name: "Totals" });
    // ₹10 and above display at 2 dp (money convention); smaller amounts keep the API's 4 dp
    expect(await within(totals).findByText("₹12.35")).toBeInTheDocument();
    expect(within(totals).getByText(/Today ₹0.1008/)).toBeInTheDocument();
    expect(within(totals).getByText("₹40.50")).toBeInTheDocument();
    expect(within(totals).getByText("2,144")).toBeInTheDocument();
    expect(within(totals).getByText("69 failed (3.22%)")).toBeInTheDocument();
    expect(within(totals).getByText("4.7 Cr")).toBeInTheDocument();
    expect(within(totals).getByText("₹0.0141")).toBeInTheDocument();
    expect(screen.getByText("56.70%")).toBeInTheDocument();
    expect(screen.getAllByText("No calls in this period.").length).toBeGreaterThanOrEqual(3);
  });

  it("separates estimated cost, provider-reported cost (not available) and the configured budget", async () => {
    await mockLogin("operator@company.example");
    renderWithProviders(<OperationsPage />, { route: "/platform/operations?tab=cost" });
    expect(await screen.findByText(/not an invoice/)).toBeInTheDocument();
    expect(screen.getByText(/Provider-billed cost is not recorded/)).toBeInTheDocument();
    expect(screen.getAllByText("Not available").length).toBeGreaterThan(0);
    expect(screen.getByText(/₹2,000.00 per day/)).toBeInTheDocument();
  });

  it("shows execution figures from the API and unavailable rates as a dash, not zero", async () => {
    await mockLogin("operator@company.example");
    server.use(http.get("/api/v1/usage/operations", () => HttpResponse.json({
      days: 7, from: "2026-12-04", to: "2026-12-10", as_of: "2026-12-10T06:30:00Z", currency: "INR",
      overview: { executions: 0, completed: 0, completed_with_gaps: 0, failed: 0, cancelled: 0, success_rate_pct: null, avg_duration_ms: null, running_now: 2, pending_now: 5, sla_breaches: { tasks: 1, workflows: 0, approvals: 2 } },
      agents: [], cost: { estimated: { today: "0.0000", basis: "x" }, provider_reported: { available: false, reason: "r" }, budget: { daily_inr: null, reason: "No daily budget" } },
      health: [{ key: "gateway", label: "LiteLLM gateway", status: "unavailable", detail: "Readiness check: unreachable", reason: "ConnectError" }],
    })));
    renderWithProviders(<OperationsPage />, { route: "/platform/operations" });
    const kpis = await screen.findByRole("region", { name: "Operations overview" });
    expect(within(kpis).getAllByLabelText(/Not available: No finished executions/)).toHaveLength(2); // success rate and run time
    expect(within(kpis).getByText("3")).toBeInTheDocument(); // SLA breaches 1 + 0 + 2, all from the API
    expect(within(kpis).getByText("1 tasks · 0 workflows · 2 approvals")).toBeInTheDocument();
    const health = screen.getByRole("list", { name: "Component health" });
    expect(within(health).getByText("Not available")).toBeInTheDocument();
    expect(within(health).getByText(/ConnectError/)).toBeInTheDocument();
  });

  it("explains a failed load and offers a retry", async () => {
    await mockLogin("operator@company.example");
    server.use(http.get("/api/v1/usage/operations", () => HttpResponse.json({ title: "boom", status: 500, code: "INTERNAL" }, { status: 500, headers: { "Content-Type": "application/problem+json" } })));
    renderWithProviders(<OperationsPage />, { route: "/platform/operations" });
    expect(await screen.findByRole("alert", undefined, { timeout: 8000 })).toBeInTheDocument();
  });

  it("shows gateway key state as configured / not configured, never a key value", async () => {
    await mockLogin("operator@company.example");
    renderWithProviders(<OperationsPage />, { route: "/platform/operations?tab=gateway" });
    expect(await screen.findAllByText("Configured")).toHaveLength(2);
    expect(screen.getAllByText("Not configured").length).toBe(2);
    expect(document.body.textContent).not.toMatch(/sk-|api_key|master/i);
  });

  it("offers a table view of the daily cost chart", async () => {
    await mockLogin("operator@company.example");
    const user = userEvent.setup();
    renderWithProviders(<OperationsPage />, { route: "/platform/operations?tab=cost" });
    await user.click(await screen.findByRole("radio", { name: "Table" }));
    const table = await screen.findByRole("table", { name: /AI spend per day by feature/ });
    expect(within(table).getAllByRole("row").length).toBe(8); // header + 7 days
  });
});

describe("usage display helpers", () => {
  it("formats small costs with 4 dp and labels features", () => {
    expect(formatCost("0.1008")).toBe("₹0.1008");
    expect(formatCost("1234.5")).toBe("₹1,234.50");
    expect(featureLabel("sales.extract_enquiry")).toBe("Extract enquiry (sales)");
    expect(featureLabel("rfq_email")).toBe("RFQ email");
  });
  it("keeps a feature's colour when other features change", () => {
    const a = assignSeriesColors(["x.alpha", "y.beta", "other"]);
    const b = assignSeriesColors(["x.alpha", "z.gamma", "w.delta", "other"]);
    expect(a.other).toBe("var(--series-other)");
    expect(b["x.alpha"]).toBe(a["x.alpha"]);
  });
});
