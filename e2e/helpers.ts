import { expect, type Page } from "@playwright/test";

export const USERS = {
  salesExec: "sales.exec@company.example",
  salesExec2: "sales.exec2@company.example",
  salesHead: "sales.head@company.example",
  finance: "finance@company.example",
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

/** Calls the API from inside the page, so the request goes through MSW in mock mode (never a real backend or mailbox). */
export async function api<T = Record<string, unknown>>(page: Page, method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
  return page.evaluate(async ([m, u, b, h]) => {
    const r = await fetch(u as string, { method: m as string, headers: { "Content-Type": "application/json", "X-CSRF-Token": "mock-csrf", ...(h as Record<string, string>) }, body: b === undefined ? undefined : JSON.stringify(b) });
    const text = await r.text();
    return { status: r.status, body: (text ? JSON.parse(text) : {}) as unknown };
  }, [method, url, body, headers] as const) as Promise<{ status: number; body: T }>;
}
