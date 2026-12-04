import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { mockLogin, renderWithProviders } from "@/test/render";
import { featureLabel, formatCost, assignSeriesColors } from "../components/labels";
import { AiUsagePanel } from "../components/ai-usage-panel";

describe("AI usage (Agent monitor tab, formerly Operations & cost)", () => {
  it("shows API totals as returned and never sums money itself", async () => {
    await mockLogin("operator@company.example");
    server.use(
      http.get("/api/v1/usage/summary", () =>
        HttpResponse.json({
          days: 7, from: "2026-12-04", to: "2026-12-10", currency: "INR", as_of: "2026-12-10T06:30:00Z", basis: "Estimated",
          totals: { cost: "12.3456", cost_today: "0.1008", calls: 2144, failed: 69, failed_pct: "3.22", input_tokens: 40_000_000, output_tokens: 7_000_000, tokens: 47_000_000, avg_latency_ms: 3300, tasks: 875 },
          series: { features: ["a", "other"], points: [{ date: "2026-12-10", costs: { a: "0.1000", other: "0.0008" } }] },
          by_agent: [{ key: "AG-02", label: "Sales & CRM", calls: 10, cost: "7.0000", share_pct: "56.70" }],
          by_feature: [], by_model: [], by_provider: [],
        }),
      ),
    );
    renderWithProviders(<AiUsagePanel />, { route: "/platform/agents?tab=usage" });
    const totals = await screen.findByRole("region", { name: "Totals" });
    // ₹10 and above display at 2 dp (money convention); smaller amounts keep the API's 4 dp
    expect(await within(totals).findByText("₹12.35")).toBeInTheDocument();
    expect(within(totals).getByText(/Today ₹0.1008/)).toBeInTheDocument();
    expect(within(totals).getByText("2,144")).toBeInTheDocument();
    expect(within(totals).getByText("69 failed (3.22%)")).toBeInTheDocument();
    expect(within(totals).getByText("4.7 Cr")).toBeInTheDocument();
    expect(within(totals).getByText("3.3 s")).toBeInTheDocument();
    expect(screen.getByText("56.70%")).toBeInTheDocument();
    expect(screen.getAllByText("No calls in this period.")).toHaveLength(3); // empty feature, model and provider lists
  });

  it("offers a table view of the spend chart", async () => {
    await mockLogin("operator@company.example");
    const user = userEvent.setup();
    renderWithProviders(<AiUsagePanel />, { route: "/platform/agents?tab=usage" });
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
