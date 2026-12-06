// "About this page" (MSW fixtures): every sidebar page has the trigger beside its title, and it opens that page's own
// explanation without moving, reloading or resetting the page. Checked on desktop and phone widths, by keyboard, in the
// dark theme and with axe (WCAG 2.1 A/AA) while the panel is open. SCREENSHOTS=1 also writes docs/screenshots/page-help-*.png.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PAGE_HELP, type PageHelpEntry } from "../src/constants/page-help";
import { login, settled, USERS } from "./helpers";

const PAGES = Object.entries(PAGE_HELP) as [string, PageHelpEntry][];
const PHONE = { width: 390, height: 844 };
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function openPage(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("main h1").first()).toBeVisible({ timeout: 30_000 });
}

const trigger = (page: Page) => page.getByRole("button", { name: "About this page" });

async function openHelp(page: Page, title: string): Promise<Locator> {
  await trigger(page).click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toHaveAttribute("data-state", "open");
  await expect(dialog).toBeInViewport({ ratio: 1 }); // slide-in finished
  return dialog;
}

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The trigger's right edge is the header's right edge, and it sits in the header's first line. */
function expectTopRight(t: Box, header: Box) {
  expect(Math.abs(t.x + t.width - (header.x + header.width))).toBeLessThanOrEqual(1);
  expect(t.y - header.y).toBeLessThanOrEqual(16);
}

async function axe(page: Page, include?: string) {
  await settled(page);
  const builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  const r = await (include ? builder.include(include) : builder).analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}]`);
}

test.describe("every sidebar page (platform admin sees all of them)", () => {
  for (const [path, help] of PAGES) {
    test(`${help.title} (${path})`, async ({ page }) => {
      await login(page, USERS.admin);
      await openPage(page, path);
      const url = page.url();

      // The page's own title, and the help never opens by itself.
      await expect(page.locator("main h1").first()).toHaveText(help.title);
      await expect(page.getByRole("dialog")).toHaveCount(0);

      // Highlighted trigger in the header's top-right corner, after and clear of every header action.
      const t = trigger(page);
      await expect(t).toBeVisible();
      await expect(t).toHaveText("About this page");
      const header = page.locator("main header").first();
      const tBox = (await t.boundingBox())!;
      expectTopRight(tBox, (await header.boundingBox())!);
      for (const other of await header.locator("button, a, [role=radiogroup], [role=combobox]").all()) {
        if ((await other.getAttribute("data-testid")) === "page-help-trigger" || !(await other.isVisible())) continue;
        expect(overlaps(tBox, (await other.boundingBox())!), `trigger overlaps ${await other.textContent()}`).toBe(false);
      }

      // The page's own explanation in a ~400 px right-hand panel.
      const dialog = await openHelp(page, help.title);
      await expect(dialog).toContainText(help.purpose);
      for (const c of help.capabilities) await expect(dialog).toContainText(c);
      for (const s of help.workflow) await expect(dialog).toContainText(s.label);
      const box = (await dialog.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(380);
      expect(box.width).toBeLessThanOrEqual(420);
      expect(Math.round(box.x + box.width)).toBe(1440);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      // Escape closes it, focus goes back to the trigger, and nothing navigated.
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(t).toBeFocused();
      expect(page.url()).toBe(url);
    });
  }

  test("detail pages keep their header unchanged", async ({ page }) => {
    await login(page, USERS.admin);
    for (const p of ["/sales/enquiries/ENQ-2026-000418", "/procurement/rfqs/RFQ-2026-0121", "/platform/approvals/APR-2026-0301"]) {
      await openPage(page, p);
      await expect(trigger(page)).toHaveCount(0);
    }
  });
});

test.describe("behaviour", () => {
  test("works from the keyboard", async ({ page }) => {
    await login(page, USERS.salesExec);
    await openPage(page, "/sales/quotations");
    await trigger(page).focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Quotations" });
    await expect(dialog).toHaveAttribute("data-state", "open");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true); // focus moved into the panel
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true); // and stays there
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test("keeps the page's search, view, scroll position and selection", async ({ page }) => {
    await login(page, USERS.salesExec);
    await openPage(page, "/sales/enquiries?view=open_rfqs");
    const search = page.getByPlaceholder("Search enquiry ID, customer or product…");
    await search.fill("ENQ");
    await expect(page).toHaveURL(/enq_q=ENQ/);
    const url = page.url();
    const main = page.locator("main#main");
    await main.evaluate((m) => m.scrollTo(0, 120));
    const scrolled = await main.evaluate((m) => m.scrollTop);

    const dialog = await openHelp(page, "Customer enquiries");
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expect(page.url()).toBe(url);
    await expect(search).toHaveValue("ENQ");
    await expect(page.getByRole("group", { name: "Enquiry views" }).getByRole("button", { name: /Open RFQs/ })).toHaveAttribute("aria-pressed", "true");
    expect(await main.evaluate((m) => m.scrollTop)).toBe(scrolled);
  });

  test("the next step links to the related page, and that page explains itself", async ({ page }) => {
    await login(page, USERS.salesExec);
    await openPage(page, "/sales");
    const dialog = await openHelp(page, "Sales overview");
    await dialog.getByRole("link", { name: "Open Enquiries" }).click();
    await expect(page).toHaveURL(/\/sales\/enquiries$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("main h1").first()).toHaveText("Customer enquiries");
    await expect(await openHelp(page, "Customer enquiries")).toContainText(PAGE_HELP["/sales/enquiries"].purpose);
  });

  test("offers no link to a page the user cannot open", async ({ page }) => {
    await login(page, USERS.salesExec); // no procurement access
    await openPage(page, "/sales/opportunities");
    const dialog = await openHelp(page, "Opportunities");
    await expect(dialog).toContainText("confirms the material demand for Procurement");
    await expect(dialog.getByRole("link")).toHaveCount(0);
  });

  test("tells automated work, a person's work and approvals apart", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    await openPage(page, "/procurement/rfqs");
    const steps = (await openHelp(page, "RFQs")).getByRole("list").last().getByRole("listitem");
    await expect(steps).toHaveCount(5);
    await expect(steps.nth(0)).toContainText("Automated");
    await expect(steps.nth(1)).toContainText("Approval");
    await expect(steps.nth(3)).toContainText("You");
  });
});

test.describe("phone width", () => {
  test.use({ viewport: PHONE });

  for (const path of ["/sales/enquiries", "/procurement/purchase-orders", "/platform/agents"] as const) {
    test(`icon-only trigger and bottom sheet on ${path}`, async ({ page }) => {
      const help = PAGE_HELP[path];
      await login(page, USERS.admin);
      await openPage(page, path);
      const t = trigger(page);
      await expect(t).toBeVisible();
      await expect(t).toHaveText(""); // the label is its accessible name, not visible text
      expectTopRight((await t.boundingBox())!, (await page.locator("main header").first().boundingBox())!);
      await t.hover();
      await expect(page.getByRole("tooltip")).toHaveText("About this page");

      const dialog = await openHelp(page, help.title);
      const box = (await dialog.boundingBox())!;
      expect(Math.round(box.width)).toBe(PHONE.width);
      expect(Math.round(box.y + box.height)).toBe(PHONE.height);
      expect(box.height).toBeLessThanOrEqual(PHONE.height * 0.86);
      expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await axe(page)).toEqual([]);

      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  }
});

test.describe("short screen (phone in landscape)", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("the explanation scrolls inside the panel, also by keyboard", async ({ page }) => {
    await login(page, USERS.admin);
    await openPage(page, "/platform/audit"); // no next-step link: the region itself must be focusable
    const dialog = await openHelp(page, "Audit log");
    const body = dialog.getByRole("region", { name: "Page explanation" });
    expect(await body.evaluate((b) => b.scrollHeight > b.clientHeight)).toBe(true);
    await body.focus();
    await page.keyboard.press("End");
    await expect.poll(() => body.evaluate((b) => b.scrollTop)).toBeGreaterThan(0);
    expect(await axe(page, "[data-testid=page-help-panel]")).toEqual([]);
  });
});

// Light theme: the whole screen (page + open panel) is scanned, as in a11y.spec.ts. Dark theme: the panel only, because some
// pages already have dark-theme contrast findings of their own (record links, brand pills, primary buttons) with the panel
// closed; those are outside this feature and listed in the implementation report.
test.describe("accessibility with the panel open", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const [user, path] of [[USERS.salesHead, "/sales/quotations"], [USERS.purchaseManager, "/procurement"], [USERS.auditor, "/platform/audit"]] as const) {
      test(`${path} in the ${theme} theme has no WCAG A/AA violations`, async ({ page }) => {
        await login(page, user);
        await page.evaluate((t) => localStorage.setItem("app-theme", t), theme);
        await openPage(page, path);
        expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
        expect(await axe(page, "[data-testid=page-help-trigger]")).toEqual([]); // the highlighted trigger itself
        await openHelp(page, PAGE_HELP[path].title);
        expect(await axe(page, theme === "dark" ? "[data-testid=page-help-panel]" : undefined)).toEqual([]);
      });
    }
  }
});

test.describe("screenshots", () => {
  test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to regenerate docs/screenshots/page-help-*.png");

  test("desktop, phone and dark", async ({ page }) => {
    await login(page, USERS.purchaseManager);
    await openPage(page, "/procurement/rfqs");
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-trigger-1440.png", clip: { x: 0, y: 0, width: 1440, height: 260 } });
    await openHelp(page, "RFQs");
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-1440.png" });

    await openPage(page, "/procurement"); // a header with its own actions (Refresh, Shortages)
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-trigger-actions-1440.png", clip: { x: 0, y: 0, width: 1440, height: 200 } });

    await page.evaluate(() => localStorage.setItem("app-theme", "dark"));
    await openPage(page, "/procurement");
    await openHelp(page, "Procurement overview");
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-dark-1440.png" });
    await page.evaluate(() => localStorage.setItem("app-theme", "light"));

    await page.setViewportSize(PHONE);
    await openPage(page, "/procurement/requisitions");
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-trigger-390.png" });
    await openHelp(page, "Requisitions");
    await settled(page);
    await page.screenshot({ path: "docs/screenshots/page-help-390.png" });
  });
});
