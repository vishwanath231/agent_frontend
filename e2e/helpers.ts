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

/** Loading placeholders: `Bone` (components/feedback/skeletons, `.skeleton-shimmer`) and the shadcn `Skeleton` (components/ui). */
export const SKELETONS = ".skeleton-shimmer, [data-slot=skeleton]";

/**
 * Wait until the page has finished loading and stopped changing, so checks such as axe measure the final rendered state:
 * no loading placeholder ({@link SKELETONS}) is left, no finite CSS/Web animation or transition is running (the 180 ms
 * page fade-up, a sheet's 500 ms slide-in) and the DOM has not changed for `quietMs`.
 *
 * It keeps checking until all three hold at once. A one-off snapshot of `document.getAnimations()` is not enough: a
 * skeleton swapped for content, or a sheet that mounts when its data arrives, starts animating after the snapshot.
 * Infinite animations (spinners, skeleton pulse) are ignored: they never finish.
 */
export async function settled(page: Page, { quietMs = 300, timeoutMs = 20_000 } = {}) {
  await page.evaluate(
    async ({ quietMs, timeoutMs, skeletons }) => {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const start = performance.now();
      let lastChange = start;
      const observer = new MutationObserver(() => {
        lastChange = performance.now();
      });
      observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      try {
        for (;;) {
          const running = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity);
          const loading = document.querySelectorAll(skeletons).length;
          const quietFor = performance.now() - lastChange;
          if (!running.length && !loading && quietFor >= quietMs) return;
          if (performance.now() - start > timeoutMs) {
            const names = running.map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty);
            throw new Error(`page not settled after ${timeoutMs} ms: ${loading} skeleton(s), running animations [${names.join(", ")}], last DOM change ${Math.round(quietFor)} ms ago`);
          }
          if (running.length) await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => undefined))), sleep(timeoutMs)]);
          else await sleep(loading ? 50 : quietMs - quietFor);
        }
      } finally {
        observer.disconnect();
      }
    },
    { quietMs, timeoutMs, skeletons: SKELETONS },
  );
}

/** Signs in through the login form. Mock mode accepts any password; live mode needs E2E_PASSWORD. */
export async function login(page: Page, email: string, password = process.env.E2E_PASSWORD ?? "mock-only") {
  // A live backend with DEMO_LOGIN_EMAIL would sign the demo account in automatically; these tests use the form.
  await page.addInitScript(() => localStorage.setItem("auth.demoAutoSignInPaused", "1"));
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
