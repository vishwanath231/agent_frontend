// Sign-out and route protection on the MSW fixtures. The backend still checks every API call; these tests cover what
// the console does: leave the app after sign-out, keep signed-out users on the login page, and not reopen private pages.
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

test.describe("Session and route protection", () => {
  test("a private page sends a signed-out user to the login page and back after sign-in", async ({ page }) => {
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/platform/approvals");
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform%2Fapprovals$/);
    await page.getByLabel("Work email").fill(USERS.salesHead);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/platform\/approvals$/);
  });

  test("the next parameter cannot send the user to another site", async ({ page, baseURL }) => {
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login?next=//evil.example/x");
    await page.getByLabel("Work email").fill(USERS.salesExec);
    await page.getByLabel("Password", { exact: true }).fill("mock-only");
    await page.getByRole("button", { name: "Sign in" }).click();
    // lands on /sales of the configured mock server (E2E_MOCK_URL), never on the external site
    await expect(page).toHaveURL(/\/sales(?:[/?#]|$)/);
    const landed = new URL(page.url());
    expect(landed.origin).toBe(new URL(baseURL!).origin);
    expect(landed.pathname).toMatch(/^\/sales(\/|$)/);
  });

  for (const where of ["user menu", "sidebar"] as const) {
    test(`sign out from the ${where} goes to the login page and private pages stay closed`, async ({ page }) => {
      await login(page, USERS.salesExec);
      await page.goto("/sales/enquiries");
      await expect(page.getByRole("main")).toBeVisible();

      if (where === "user menu") await page.getByRole("banner").getByRole("button", { name: /account menu/ }).click();
      else await page.locator('[data-slot="sidebar-footer"]').getByRole("button", { name: /Sales Executive \(demo\)/ }).click();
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
