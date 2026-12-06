import { ALL_SCREENS, matchScreen } from "./screens";
import { PAGE_HELP, findPageHelp, type PageHelpEntry } from "./page-help";

const entries = Object.entries(PAGE_HELP) as [string, PageHelpEntry][];
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const allText = (e: PageHelpEntry) => [e.purpose, ...e.capabilities, ...e.workflow.map((s) => s.label), e.next?.text ?? ""];

describe("page help coverage", () => {
  it("has an explanation for every sidebar item, including the development-only mail simulator", () => {
    expect(ALL_SCREENS).toHaveLength(21);
    expect(Object.keys(PAGE_HELP).sort()).toEqual(ALL_SCREENS.map((s) => s.path).sort());
  });

  it.each(ALL_SCREENS.map((s) => [s.label, s.path, s.icon] as const))("%s (%s) resolves with its sidebar icon", (_label, path, icon) => {
    const help = findPageHelp(path);
    expect(help?.path).toBe(path);
    expect(help?.icon).toBe(icon);
  });
});

describe("page help writing rules", () => {
  it.each(entries)("%s stays within about 100 words", (_path, e) => {
    expect(allText(e).reduce((n, t) => n + words(t), 0)).toBeLessThanOrEqual(100);
  });

  it.each(entries)("%s has a one- or two-sentence purpose, 3–4 capabilities and 3–5 steps", (_path, e) => {
    expect(e.purpose.split(/(?<=[.!?])\s+/).filter(Boolean).length).toBeLessThanOrEqual(2);
    expect(e.capabilities.length).toBeGreaterThanOrEqual(3);
    expect(e.capabilities.length).toBeLessThanOrEqual(4);
    expect(e.workflow.length).toBeGreaterThanOrEqual(3);
    expect(e.workflow.length).toBeLessThanOrEqual(5);
    for (const s of e.workflow) expect(words(s.label)).toBeLessThanOrEqual(8);
  });

  it.each(entries)("%s uses plain language: no agent, approval or workflow codes and no API details", (_path, e) => {
    for (const t of [e.title, ...allText(e)]) expect(t).not.toMatch(/\bAG-\d|\bAP-[A-Z]|\bWF-\d|\bUI-[A-Z]{2}-|\/api\/|endpoint|database|\bLLM\b/i);
  });

  it.each(entries.filter(([, e]) => e.next?.to))("%s links its next step to another sidebar page", (path, e) => {
    const target = matchScreen(e.next!.to!.split("?")[0], ALL_SCREENS);
    expect(target).not.toBeNull();
    expect(target!.screen.path).not.toBe(path);
    expect(e.next!.linkLabel).toBeTruthy();
  });
});

describe("findPageHelp", () => {
  it("matches the sidebar page itself, with or without a trailing slash", () => {
    expect(findPageHelp("/sales")?.title).toBe("Sales overview");
    expect(findPageHelp("/sales/enquiries/")?.title).toBe("Customer enquiries");
    expect(findPageHelp("/procurement")?.title).toBe("Procurement overview");
  });

  it("returns nothing for detail pages, so their headers stay unchanged", () => {
    for (const p of ["/sales/enquiries/ENQ-2026-000418", "/sales/quotations/QUO-2026-0142", "/procurement/comparisons/CMP-2026-0061",
      "/procurement/delays/DLY-2026-0001", "/platform/approvals/APR-2026-0301", "/platform/agents/tasks/T-1", "/platform/notifications", "/login"])
      expect(findPageHelp(p)).toBeNull();
  });

  it("keeps Master data's help on its record-type sub-paths", () => {
    expect(findPageHelp("/master-data/customers")?.path).toBe("/master-data");
    expect(findPageHelp("/master-data-archive")).toBeNull();
  });
});
