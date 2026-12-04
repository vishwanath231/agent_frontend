import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider } from "@/app/providers/auth-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/features/auth";
import { mockLogin, renderWithProviders } from "@/test/render";
import { ComparisonPage } from "./comparison-page";

// Like the app's route guard: render once the session is known.
function SessionGate({ children }: { children: ReactNode }) {
  return useAuth().status === "authenticated" ? children : <p>loading session</p>;
}

const ui = (
  <TooltipProvider>
  <AuthProvider>
    <SessionGate>
      <Routes>
        <Route path="/procurement/comparisons/:id" element={<ComparisonPage />} />
        <Route path="/platform/approvals/:id" element={<p>approval page</p>} />
      </Routes>
    </SessionGate>
  </AuthProvider>
  </TooltipProvider>
);
// Stage 3: the former /procurement/selection/:id redirects here.
const route = "/procurement/comparisons/CMP-2026-0061?select=1";

describe("Supplier selection sheet on the comparison (UI-PR-09)", () => {
  it("does not open the selection for users without procurement.select (the API also refuses)", async () => {
    await mockLogin("stores@company.example"); // reads procurement, cannot select
    renderWithProviders(ui, { route });
    expect(await screen.findByText(/procurement\.select permission/, undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Quotation" })).toBeNull();
  });

  it("requires a reason, and an exception reason for a non-eligible supplier", async () => {
    await mockLogin("purchase.manager@company.example");
    const user = userEvent.setup();
    renderWithProviders(ui, { route });
    const group = await screen.findByRole("radiogroup", { name: "Quotation" }, { timeout: 5000 });
    await user.click(within(group).getByRole("radio", { name: /Not eligible/ }));
    expect(screen.getByLabelText(/Exception reason/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Submit selection for approval/ }));
    // No confirmation dialog until the form is valid
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("explains a server refusal instead of pretending the selection succeeded", async () => {
    await mockLogin("purchase.manager@company.example");
    const user = userEvent.setup();
    renderWithProviders(ui, { route });
    const group = await screen.findByRole("radiogroup", { name: "Quotation" }, { timeout: 5000 });
    await user.click(within(group).getByRole("radio", { name: /Recommended/ }));
    await user.type(screen.getByLabelText(/^Reason/), "Lowest landed cost and on-time history");
    await user.click(screen.getByRole("button", { name: /Submit selection for approval/ }));
    await user.click(await screen.findByRole("button", { name: "Submit for approval" }));
    // Chapter 13 snapshot: the customer order is not confirmed yet, so the API answers DEMAND_PROVISIONAL.
    await waitFor(() => expect(screen.getAllByText(/Demand is still provisional/).length).toBeGreaterThan(0));
    expect(screen.queryByText("approval page")).toBeNull();
  });
});
