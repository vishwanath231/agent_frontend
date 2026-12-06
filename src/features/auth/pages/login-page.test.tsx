import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { server } from "@/mocks/server";
import { renderWithProviders } from "@/test/render";
import { AuthProvider } from "@/app/providers/auth-provider";
import { ThemeProvider } from "@/app/providers/theme-provider";
import { useAuth } from "../auth-context";
import { LoginPage } from "./login-page";

// The server's answer for its configured demo account; the page must take the email from here, never from code.
const DEMO = { enabled: true, email: "demo.account@test.example", name: "Demo Account" } as const;
const SESSION_USER = { id: "USR-T-01", email: DEMO.email, name: DEMO.name, roles: ["platform_admin"], permissions: ["approvals.read"], delegate_to: null, delegate_until: null };
const PAUSE_KEY = "auth.demoAutoSignInPaused";

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname}</output>;
}

function renderLogin() {
  return renderWithProviders(
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>,
    { route: "/login" },
  );
}

/** Signed out; the demo endpoints answer `demo`; returns the bodies POSTed to /auth/demo-login. */
function serve(demo: object) {
  const posted: unknown[] = [];
  server.use(
    http.get("*/api/v1/auth/me", () => HttpResponse.json({ status: 401, code: "UNAUTHENTICATED", detail: "login required" }, { status: 401 })),
    http.get("*/api/v1/auth/demo", () => HttpResponse.json(demo)),
    http.post("*/api/v1/auth/demo-login", async ({ request }) => {
      posted.push(await request.json());
      return HttpResponse.json({ user: SESSION_USER, csrf_token: "csrf-demo" });
    }),
  );
  return posted;
}

describe("Login page: demo sign-in", () => {
  beforeEach(() => localStorage.clear());

  it("signs in to the server's demo account automatically, sending its email and no password", async () => {
    const posted = serve(DEMO);
    renderLogin();
    expect(await screen.findByTestId("where")).toHaveTextContent("/approvals");
    expect(posted).toEqual([{ email: DEMO.email }]);
    expect(localStorage.getItem(PAUSE_KEY)).toBeNull();
  });

  it("after Sign out it only fills the email and offers the demo account; the password form stays", async () => {
    localStorage.setItem(PAUSE_KEY, "1");
    const posted = serve(DEMO);
    const user = userEvent.setup();
    renderLogin();
    await waitFor(() => expect(screen.getByLabelText("Work email")).toHaveValue(DEMO.email));
    expect(screen.getByLabelText("Password", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(posted).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Continue as demo account" }));
    expect(await screen.findByTestId("where")).toHaveTextContent("/approvals");
    expect(posted).toEqual([{ email: DEMO.email }]);
    expect(localStorage.getItem(PAUSE_KEY)).toBeNull(); // the next visit signs in automatically again
  });

  it("never replaces an email the device remembers for its user", async () => {
    localStorage.setItem(PAUSE_KEY, "1");
    localStorage.setItem("login.remembered", JSON.stringify({ email: "someone.else@test.example", role: "finance", accounts: {} }));
    serve(DEMO);
    renderLogin();
    expect(await screen.findByRole("button", { name: "Continue as demo account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Work email")).toHaveValue("someone.else@test.example");
  });

  it("shows nothing extra and signs in no one when the server offers no demo account", async () => {
    const posted = serve({ enabled: false });
    renderLogin();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Work email")).toHaveValue(""));
    expect(screen.queryByRole("button", { name: "Continue as demo account" })).not.toBeInTheDocument();
    expect(posted).toEqual([]);
  });

  it("Sign out pauses automatic demo sign-in on this device, so the next person gets the password form", async () => {
    serve(DEMO);
    function SignOut() {
      const { logout } = useAuth();
      return <button onClick={() => void logout()}>Sign out</button>;
    }
    const user = userEvent.setup();
    renderWithProviders(<AuthProvider><SignOut /></AuthProvider>);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(localStorage.getItem(PAUSE_KEY)).toBe("1"));
  });

  it("shows the server's refusal and keeps manual sign-in available", async () => {
    serve(DEMO);
    server.use(http.post("*/api/v1/auth/demo-login", () => HttpResponse.json({ status: 404, code: "DEMO_LOGIN_UNAVAILABLE", detail: "demo sign-in is not available" }, { status: 404 })));
    renderLogin();
    expect(await screen.findByRole("alert")).toHaveTextContent("demo sign-in is not available");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(screen.queryByTestId("where")).not.toBeInTheDocument();
  });
});
