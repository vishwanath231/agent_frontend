import { expect, type Page } from "@playwright/test";

export const USERS = {
  salesExec: "sales.exec@company.example",
  salesHead: "sales.head@company.example",
  purchaseExec: "purchase.exec@company.example",
  purchaseManager: "purchase.manager@company.example",
  operator: "operator@company.example",
  admin: "admin@company.example",
  auditor: "auditor@company.example",
} as const;

/** Signs in through the login form. Mock mode accepts any password; live mode needs E2E_PASSWORD. */
export async function login(page: Page, email: string, password = process.env.E2E_PASSWORD ?? "mock-only") {
  await page.goto("/login");
  await page.evaluate(() => sessionStorage.removeItem("mock.session"));
  await page.goto("/login");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByRole("main")).toBeVisible();
}
