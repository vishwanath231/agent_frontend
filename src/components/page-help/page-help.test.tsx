import { useState, type ReactNode } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageHeader } from "@/components/shared/page-header";
import { AuthContext, type AuthContextValue } from "@/features/auth/auth-context";
import { PAGE_HELP } from "@/constants/page-help";
import { PAGE_HELP_NARROW_QUERY } from "./page-help-trigger";

function withSession(ui: ReactNode, permissions: string[]) {
  const value = { user: { id: "u1", email: "u@example.com", name: "U", roles: ["sales_exec"], permissions, delegate_to: null, delegate_until: null } } as unknown as AuthContextValue;
  return <AuthContext.Provider value={value}>{ui}</AuthContext.Provider>;
}

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname + l.search}</output>;
}

/** A sidebar page with its own state (a filter box) and a primary action, like the real list pages. */
function EnquiriesPage() {
  const [filter, setFilter] = useState("");
  return (
    <>
      <PageHeader title="Customer enquiries" actions={<button type="button">Refresh</button>} />
      <label>Filter <input value={filter} onChange={(e) => setFilter(e.target.value)} /></label>
      <Where />
    </>
  );
}

const app = (
  <Routes>
    <Route path="/sales/enquiries" element={<EnquiriesPage />} />
    <Route path="/sales/enquiries/:id" element={<PageHeader title="ENQ-2026-000418" />} />
    <Route path="/sales/quotations" element={<><h1>Quotations page</h1><Where /></>} />
  </Routes>
);

describe("About this page", () => {
  it("shows a closed trigger in the header's top-right corner, after (not replacing) the page's actions", () => {
    renderWithProviders(app, { route: "/sales/enquiries" });
    const trigger = screen.getByRole("button", { name: "About this page" });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("banner")).toContainElement(trigger);
    const refresh = screen.getByRole("button", { name: "Refresh" });
    expect(refresh.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("adds nothing to detail pages", () => {
    renderWithProviders(app, { route: "/sales/enquiries/ENQ-2026-000418" });
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "About this page" })).not.toBeInTheDocument();
  });

  it("opens the page's explanation as a titled, described dialog", async () => {
    const user = userEvent.setup();
    renderWithProviders(app, { route: "/sales/enquiries" });
    await user.click(screen.getByRole("button", { name: "About this page" }));
    const help = PAGE_HELP["/sales/enquiries"];
    const dialog = await screen.findByRole("dialog", { name: help.title });
    expect(dialog).toHaveAccessibleDescription(help.purpose);
    expect(within(dialog).getByText("About this page")).toBeInTheDocument();
    for (const h of ["Purpose", "What you can do", "How it works", "Next step"]) expect(within(dialog).getByRole("heading", { level: 3, name: h })).toBeInTheDocument();
    const [capabilities, steps] = within(dialog).getAllByRole("list");
    expect(within(capabilities).getAllByRole("listitem").map((li) => li.textContent)).toEqual(help.capabilities);
    expect(within(steps).getAllByRole("listitem")).toHaveLength(help.workflow.length);
    // automated work and a person's work are told apart
    const [received, extracted, corrected] = within(steps).getAllByRole("listitem");
    expect(within(received).queryByText(/^(Automated|You|Approval)$/)).not.toBeInTheDocument();
    expect(within(extracted).getByText("Automated", { exact: true })).toBeInTheDocument();
    expect(within(corrected).getByText("You", { exact: true })).toBeInTheDocument();
  });

  it("closes on Escape, returns focus to the trigger and keeps the page's state and URL", async () => {
    const user = userEvent.setup();
    renderWithProviders(app, { route: "/sales/enquiries?view=needs_info&enq_q=bearing" });
    await user.type(screen.getByLabelText("Filter"), "ENQ-41");
    const trigger = screen.getByRole("button", { name: "About this page" });
    await user.click(trigger);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(screen.getByLabelText("Filter")).toHaveValue("ENQ-41");
    expect(screen.getByTestId("where")).toHaveTextContent("/sales/enquiries?view=needs_info&enq_q=bearing");
  });

  it("closes from its close button", async () => {
    const user = userEvent.setup();
    renderWithProviders(app, { route: "/sales/enquiries" });
    await user.click(screen.getByRole("button", { name: "About this page" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("links the next step only for users who can open that page", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(withSession(app, ["approvals.read"]), { route: "/sales/enquiries" });
    await user.click(screen.getByRole("button", { name: "About this page" }));
    expect(within(await screen.findByRole("dialog")).queryByRole("link")).not.toBeInTheDocument();
    unmount();

    renderWithProviders(withSession(app, ["sales.read"]), { route: "/sales/enquiries" });
    await user.click(screen.getByRole("button", { name: "About this page" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("link", { name: "Open Quotations" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/sales/quotations");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("on a phone-width screen", () => {
    beforeEach(() => {
      vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
        matches: q === PAGE_HELP_NARROW_QUERY, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
      }) as MediaQueryList);
    });
    afterEach(() => vi.restoreAllMocks());

    it("uses an icon-only trigger with an accessible name and a tooltip, and opens a bottom sheet", async () => {
      const user = userEvent.setup();
      renderWithProviders(<TooltipProvider>{app}</TooltipProvider>, { route: "/sales/enquiries" });
      const trigger = screen.getByRole("button", { name: "About this page" });
      expect(trigger).not.toHaveTextContent("About this page");
      await user.hover(trigger);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("About this page");
      await user.click(trigger);
      expect(await screen.findByRole("dialog", { name: "Customer enquiries" })).toHaveClass("bottom-0");
    });
  });
});
