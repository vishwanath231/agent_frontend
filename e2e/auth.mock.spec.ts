// Sign-out and route protection on the MSW fixtures. The backend still checks every API call; these tests cover what
// the console does: leave the app after sign-out, keep signed-out users on the login page, and not reopen private pages.
import { expect, test, type Page } from "@playwright/test";
import { login, USERS } from "./helpers";

test.describe("Session and route protection", () => {
  test("a private page sends a signed-out user to the login page and back after sign-in", async ({ page }) => {
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/platform/approvals/APR-2026-0301");
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform%2Fapprovals%2FAPR-2026-0301$/);
    await page.getByLabel("Work email").fill(USERS.salesHead);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/platform\/approvals\/APR-2026-0301$/);
  });

  test("a deep link the role cannot open is not followed: the user lands on their start page", async ({ page }) => {
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login?next=%2Fsales%2Fenquiries");
    await page.getByLabel("Work email").fill("stores@company.example");
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/procurement$/);
  });

  test("the next parameter cannot send the user to another site", async ({ page, baseURL }) => {
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login?next=//evil.example/x");
    await page.getByLabel("Work email").fill(USERS.salesExec);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByRole("button", { name: "Sign in" }).click();
    // lands on the start page (Approvals) of the configured mock server (E2E_MOCK_URL), never on the external site
    await expect(page).toHaveURL(/\/approvals$/);
    const landed = new URL(page.url());
    expect(landed.origin).toBe(new URL(baseURL!).origin);
    expect(landed.pathname).toBe("/approvals");
  });

  // The account menu in the top bar is the only sign-out entry point (the sidebar carries navigation only).
  for (const where of ["user menu"] as const) {
    test(`sign out from the ${where} goes to the login page and private pages stay closed`, async ({ page }) => {
      await login(page, USERS.salesExec);
      await page.goto("/sales/enquiries");
      await expect(page.getByRole("main")).toBeVisible();

      await page.getByRole("banner").getByRole("button", { name: /account menu/ }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();

      // Plain /login: the next person to sign in lands on their own start page, not the previous user's.
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

      await page.goBack();
      await expect(page).toHaveURL(/\/login/);
      await page.goto("/sales/enquiries");
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    });
  }

  test("an expired session (401) sends the user to the login page", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/enquiries");
    await expect(page.getByRole("main")).toBeVisible();
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.reload();
    await expect(page).toHaveURL(/\/login\?next=%2Fsales%2Fenquiries$/);
  });
});

test.describe("Default start page: Approvals", () => {
  const ROLES = [
    ["administrator", USERS.admin],
    ["sales executive", USERS.salesExec],
    ["purchase manager", USERS.purchaseManager],
    ["finance", USERS.finance],
    ["auditor", USERS.auditor],
  ] as const;
  for (const [who, email] of ROLES) {
    test(`the ${who} lands on /approvals after sign-in, with Approvals highlighted`, async ({ page }) => {
      await login(page, email);
      await expect(page).toHaveURL(/\/approvals$/);
      await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Approvals", exact: true })).toHaveAttribute("aria-current", "page");
    });
  }

  test("/ and the former queue address open /approvals (query kept); the dashboards stay in the sidebar", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/");
    await expect(page).toHaveURL(/\/approvals$/);
    await page.goto("/platform/approvals?tab=pending");
    await expect(page).toHaveURL(/\/approvals\?tab=pending$/);
    const nav = page.getByRole("navigation", { name: "Primary" });
    await nav.getByRole("link", { name: "Overview" }).first().click();
    await expect(page).toHaveURL(/\/sales$/);
    // an approval detail page keeps its address and highlights Approvals
    await page.goto("/platform/approvals/APR-2026-0301");
    await expect(nav.getByRole("link", { name: "Approvals", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("a role without approvals access lands on its first permitted page (Stores: Procurement overview)", async ({ page }) => {
    await login(page, "stores@company.example");
    await expect(page).toHaveURL(/\/procurement$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/procurement$/);
  });
});

/** An account-type card on the sign-in page (its name also appears in the form's "Account type:" line). */
const card = (page: Page, name: string) => page.getByRole("group", { name: "Account type" }).getByText(name, { exact: true });

/**
 * The browser's password manager, stubbed (Credential Management API): `saved` is what the browser would return for
 * navigator.credentials.get; offered credentials are recorded (id only). Later init scripts override earlier ones.
 */
async function passwordManager(page: Page, saved: { id: string; password: string } | null) {
  await page.addInitScript((s) => {
    const w = window as unknown as { PasswordCredential?: unknown; __offered: string[] };
    w.__offered = [];
    if (!w.PasswordCredential) w.PasswordCredential = class { constructor(d: object) { Object.assign(this, d); } };
    Object.defineProperty(navigator.credentials, "get", { configurable: true, value: async () => s });
    Object.defineProperty(navigator.credentials, "store", { configurable: true, value: async (c: { id: string }) => { w.__offered.push(c.id); return c; } });
  }, saved);
}

test.describe("Sign-in page", () => {
  test.beforeEach(async ({ page }) => {
    await passwordManager(page, null); // nothing saved in the browser unless a test says otherwise
    await page.goto("/login");
    await page.evaluate(() => {
      sessionStorage.removeItem("mock.session");
      localStorage.removeItem("login.remembered");
    });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("shows the configured account types, the administrator first, selected and marked Full Access", async ({ page }) => {
    const types = page.getByRole("group", { name: "Account type" }).getByRole("radio");
    await expect(types).toHaveCount(11);
    await expect(types.first()).toHaveAccessibleName("Administrator Full Access");
    await expect(types.first()).toBeChecked();
    await expect(page.getByText("Complete application management and business approval authority.")).toBeVisible();
    await expect(page.getByText("Account type: Administrator")).toBeVisible();
    // role information only: no account records or passwords in the page
    expect(await page.content()).not.toMatch(/mock-only|@company\.example/);
    await card(page, "Finance").click();
    await expect(page.getByRole("radio", { name: "Finance" })).toBeChecked();
    await expect(page.getByText("Account type: Finance")).toBeVisible();
  });

  test("password field: autofill attributes and the show/hide toggle", async ({ page }) => {
    await expect(page.getByLabel("Work email")).toHaveAttribute("autocomplete", "username");
    const pw = page.getByLabel("Password", { exact: true });
    await expect(pw).toHaveAttribute("autocomplete", "current-password");
    await pw.fill("secret-value");
    await expect(pw).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pw).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(pw).toHaveAttribute("type", "password");
  });

  test("browser-autofilled credentials (no input events) sign in with one click and land on /approvals", async ({ page }) => {
    await expect(page.getByLabel("Work email")).toBeFocused();
    // what a password manager does on page load: the DOM values change, React receives no input event
    await page.evaluate((email) => {
      const set = (sel: string, v: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(document.querySelector(sel), v);
      set('input[name="email"]', email);
      set('input[name="password"]', "mock-only");
    }, USERS.admin);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/approvals$/);
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Approvals", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("autofilled credentials also submit with the Enter key", async ({ page }) => {
    await page.evaluate((email) => {
      const set = (sel: string, v: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(document.querySelector(sel), v);
      set('input[name="email"]', email);
      set('input[name="password"]', "mock-only");
    }, USERS.salesHead);
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/approvals$/);
  });

  test("wrong credentials show an error and clear the password", async ({ page }) => {
    await page.getByLabel("Work email").fill("nobody@company.example");
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Email or password is incorrect" })).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("remembers only the user's own email on this device, and forgets it when unticked", async ({ page }) => {
    await page.getByLabel("Work email").fill(USERS.salesHead);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByLabel("Remember my email on this device").check();
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/approvals$/);
    const stored = await page.evaluate(() => localStorage.getItem("login.remembered"));
    expect(JSON.parse(stored!)).toEqual({ email: USERS.salesHead, role: "platform_admin", accounts: { sales_head: USERS.salesHead } });
    expect(stored).not.toContain("mock-only");

    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login");
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.salesHead);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Remember my email on this device")).toBeChecked();
    await page.getByLabel("Remember my email on this device").uncheck();
    expect(await page.evaluate(() => localStorage.getItem("login.remembered"))).toBeNull();
  });

  test("choosing the already-selected Administrator card fills its sign-in (demo build: demo email; focus on the password)", async ({ page }) => {
    await expect(page.getByRole("radio", { name: /Administrator/ })).toBeChecked();
    await card(page, "Administrator").click();
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.admin);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });

  test("a sign-in saved in the browser's password manager fills email and masked password; one click signs in", async ({ page }) => {
    await passwordManager(page, { id: USERS.admin, password: "saved-in-browser-1" });
    await page.reload();
    await card(page, "Administrator").click();
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.admin);
    const pw = page.getByLabel("Password", { exact: true });
    await expect(pw).toHaveValue("saved-in-browser-1");
    await expect(pw).toHaveAttribute("type", "password");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/approvals$/);
    // the page itself keeps no password: nothing in local or session storage
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    expect(storage).not.toContain("saved-in-browser-1");
  });

  test("with no saved sign-in for a card, the page says how to save one", async ({ page }) => {
    await card(page, "Auditor").click();
    await expect(page.getByRole("status").filter({ hasText: "No sign-in for Auditor is saved in this browser yet" })).toBeVisible();
    await card(page, "Quality").click();
    await expect(page.getByText("No sign-in for Auditor")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "No sign-in for Quality" })).toBeVisible();
  });

  test("after a remembered sign-in, the card of that account type fills its email again; the browser is offered the sign-in", async ({ page }) => {
    await card(page, "Auditor").click();
    await page.getByLabel("Work email").fill(USERS.auditor);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByLabel("Remember my email on this device").check();
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/approvals$/);
    expect(await page.evaluate(() => (window as unknown as { __offered: string[] }).__offered)).toEqual([USERS.auditor]);

    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login");
    await expect(page.getByRole("radio", { name: "Auditor" })).toBeChecked();
    await card(page, "Administrator").click();
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.admin);
    await card(page, "Auditor").click();
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.auditor);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });

  test("keyboard: Enter on the focused card fills its sign-in", async ({ page }) => {
    await page.getByRole("radio", { name: /Administrator/ }).focus();
    await page.keyboard.press("ArrowDown"); // selects the next card only
    await expect(page.getByRole("radio", { name: "Sales Head" })).toBeChecked();
    await expect(page.getByLabel("Work email")).toHaveValue("");
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Work email")).toHaveValue(USERS.salesHead);
  });
});
