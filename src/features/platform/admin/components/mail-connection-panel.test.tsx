import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { mockLogin, renderWithProviders } from "@/test/render";
import { safeAuthorizeUrl } from "../api/mail-connection-queries";
import type { ReactNode } from "react";
import { AuthProvider } from "@/app/providers/auth-provider";
import { useAuth } from "@/features/auth";
import { MailConnectionPanel } from "./mail-connection-panel";

// Like the app's route guard: render once the session is known.
function SessionGate({ children }: { children: ReactNode }) {
  return useAuth().status === "authenticated" ? children : <p>loading session</p>;
}
const withSession = (ui: ReactNode) => <AuthProvider><SessionGate>{ui}</SessionGate></AuthProvider>;

const status = {
  provider: "outlook", enabled: true, configured: true, status: "error", account_email: "agent.demo@outlook.example",
  expected_email: "agent.demo@outlook.example", folder: "Agents", inbound_mailbox: "purchase", connected_at: "2026-12-07T04:00:00Z",
  last_sync_at: null, last_error: "<b>Microsoft sign-in expired</b>; reconnect the mailbox", send_enabled: false, allowed_recipients: [],
};

describe("Mail connection (PROPOSED B-04)", () => {
  it("shows the server's state, renders errors as text and never claims sending is on", async () => {
    await mockLogin("admin@company.example");
    server.use(http.get("/api/v1/mail/connections/outlook", () => HttpResponse.json(status)));
    renderWithProviders(withSession(<MailConnectionPanel />), { route: "/platform/admin?tab=mail" });
    expect(await screen.findByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText("Agents")).toBeInTheDocument();
    expect(screen.getByText(/Purchase mailbox/)).toBeInTheDocument();
    expect(screen.getByText("<b>Microsoft sign-in expired</b>; reconnect the mailbox")).toBeInTheDocument(); // as text
    expect(screen.getByText(/Off: approved mail stays in the simulator outbox/)).toBeInTheDocument();
    expect(screen.getByText(/every real send is refused/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reconnect/ })).toBeInTheDocument();
  });

  it("connect follows the server's sign-in URL and shows the callback result", async () => {
    await mockLogin("admin@company.example");
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const user = userEvent.setup();
    renderWithProviders(withSession(<MailConnectionPanel result="wrong_account" />), { route: "/platform/admin?tab=mail" });
    expect(await screen.findByText(/not the configured one/)).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: /Connect Outlook/ }));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith("/platform/admin?tab=mail&outlook=connected"));
    vi.unstubAllGlobals();
  });

  it("read-only roles see the state but get no buttons (the API refuses them too)", async () => {
    await mockLogin("operator@company.example"); // policies.read, not policies.write
    renderWithProviders(withSession(<MailConnectionPanel />), { route: "/platform/admin?tab=mail" });
    expect(await screen.findAllByText("Outlook mailbox")).not.toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Connect Outlook|Reconnect|Disconnect/ })).toBeNull();
  });

  it("only follows same-site paths or https sign-in URLs", () => {
    expect(safeAuthorizeUrl("https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize?x=1")).toMatch(/^https:/);
    expect(safeAuthorizeUrl("/platform/admin?tab=mail")).toBe("/platform/admin?tab=mail");
    expect(safeAuthorizeUrl("//evil.example")).toBeNull();
    expect(safeAuthorizeUrl("javascript:alert(1)")).toBeNull();
    expect(safeAuthorizeUrl("http://login.example")).toBeNull();
  });
});
