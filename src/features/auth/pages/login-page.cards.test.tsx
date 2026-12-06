import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { server } from "@/mocks/server";
import { renderWithProviders } from "@/test/render";
import { AuthProvider } from "@/app/providers/auth-provider";
import { ThemeProvider } from "@/app/providers/theme-provider";
import { LoginPage } from "./login-page";

// A non-demo (production) build: cards have no demo email to fall back on. In development builds every card has one,
// so the "nothing saved" notice can only be checked here.
vi.mock("@/app/config/env", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/app/config/env")>()), DEMO_LOGIN: false }));

function renderLogin() {
  server.use(http.get("*/api/v1/auth/me", () => HttpResponse.json({ status: 401, code: "UNAUTHENTICATED", detail: "login required" }, { status: 401 })));
  return renderWithProviders(
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>,
    { route: "/login" },
  );
}

describe("Login page: account-type cards in a non-demo build", () => {
  beforeEach(() => localStorage.clear());

  it("offers no card for Stores, Quality, Agent Operator or Auditor", async () => {
    renderLogin();
    const group = await screen.findByRole("group", { name: "Account type" });
    expect(within(group).getAllByRole("radio")).toHaveLength(7);
    for (const name of ["Stores", "Quality", "Agent Operator", "Auditor"]) expect(within(group).queryByText(name, { exact: true })).not.toBeInTheDocument();
  });

  it("with no saved sign-in for a card, says how to save one and fills nothing", async () => {
    const user = userEvent.setup();
    renderLogin();
    const group = await screen.findByRole("group", { name: "Account type" });
    await user.click(within(group).getByText("Finance", { exact: true }));
    expect(await screen.findByText(/No sign-in for Finance is saved in this browser yet/)).toBeInTheDocument();
    expect(screen.getByLabelText("Work email")).toHaveValue("");
    await user.click(within(group).getByText("Management", { exact: true }));
    expect(await screen.findByText(/No sign-in for Management is saved/)).toBeInTheDocument();
    expect(screen.queryByText(/No sign-in for Finance/)).not.toBeInTheDocument();
  });
});
