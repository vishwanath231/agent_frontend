import { ROLE_PERMS } from "@/mocks/data";
import { routes } from "@/app/router/router";
import type { RouteObject } from "react-router-dom";
import { ALL_SCREENS, NAV, SEARCH_SCREENS, matchScreen, showInNav } from "./screens";

const permsOf = (role: string) => Object.entries(ROLE_PERMS).filter(([, roles]) => roles.includes(role)).map(([p]) => p);
const sidebar = (role: string, env = "production") =>
  NAV.flatMap((s) => s.screens.filter((sc) => showInNav(sc, permsOf(role), [role], env)).map((sc) => sc.label));

describe("Stage 3 sidebar (role-based)", () => {
  it("has at most 16 items, plus the mail simulator in development builds", () => {
    expect(ALL_SCREENS.filter((s) => !s.devOnly)).toHaveLength(16);
    expect(ALL_SCREENS).toHaveLength(17);
  });

  it.each([
    ["sales_exec", ["Approvals", "Overview", "Enquiries", "Quotations", "Pipeline", "Customers", "Reports"]],
    ["sales_head", ["Approvals", "Overview", "Enquiries", "Quotations", "Pipeline", "Customers", "Reports", "Agent monitor", "Settings"]],
    ["purchase_exec", ["Approvals", "Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports"]],
    ["purchase_manager", ["Approvals", "Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports", "Agent monitor", "Settings"]],
    ["stores", ["Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports"]],
    ["finance", ["Approvals", "Overview", "Enquiries", "Quotations", "Pipeline", "Customers", "Reports", "Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports", "Audit log", "Settings"]],
    ["auditor", ["Approvals", "Overview", "Enquiries", "Quotations", "Pipeline", "Customers", "Reports", "Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports", "Agent monitor", "Audit log", "Settings"]],
    ["platform_admin", ["Agent monitor", "Audit log", "Settings"]],
  ])("%s sees exactly its work in production", (role, expected) => {
    expect(sidebar(role)).toEqual(expected);
  });

  it("shows the mail simulator only to operators and admins, and only outside production", () => {
    expect(sidebar("agent_operator", "development")).toContain("Mail simulator");
    expect(sidebar("platform_admin", "demo")).toContain("Mail simulator");
    expect(sidebar("agent_operator", "production")).not.toContain("Mail simulator");
    // Sales and purchase users hold mail.simulate for the "Simulate email" button, but get no sidebar item
    expect(sidebar("sales_exec", "development")).not.toContain("Mail simulator");
    expect(sidebar("purchase_manager", "development")).not.toContain("Mail simulator");
  });

  it("never gives a technical administrator sales or procurement work queues", () => {
    expect(sidebar("platform_admin")).not.toContain("Approvals");
  });
});

describe("screen-id traceability", () => {
  // Every documented screen the console had before Stage 3 (29 sidebar items) is still reachable by id.
  const BEFORE = [
    "UI-SA-01", "UI-SA-02", "UI-SA-03", "UI-SA-04", "UI-SA-05", "UI-SA-06", "UI-SA-07", "UI-SA-08", "UI-SA-09", "UI-SA-10",
    "UI-PR-01", "UI-PR-02", "UI-PR-03", "UI-PR-04", "UI-PR-06", "UI-PR-07", "UI-PR-08", "UI-PR-09", "UI-PR-10", "UI-PR-12", "UI-PR-13", "UI-PR-14",
    "UI-PL-02", "UI-PL-04", "PROPOSED-OPS-COST", "UI-PL-05", "UI-PL-07", "UI-PL-06", "UI-PL-08",
  ];
  it.each(BEFORE)("%s is a sidebar item, an unlisted screen or a hosted view/tab", (id) => {
    expect(SEARCH_SCREENS.map((s) => s.id)).toContain(id);
  });
  it("search entries are unique", () => {
    const ids = SEARCH_SCREENS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("routes", () => {
  const paths = (rs: RouteObject[]): string[] => rs.flatMap((r) => [...(r.path ? [r.path] : []), ...paths(r.children ?? [])]);
  const all = paths(routes);
  it("every sidebar and search target has a route", () => {
    for (const s of SEARCH_SCREENS) expect(all).toContain(s.path.split("?")[0].replace(/^\//, "") || "/");
  });
  it("detail routes outside an item's path still highlight it", () => {
    expect(matchScreen("/procurement/comparisons/CMP-2026-0061", ALL_SCREENS)?.screen.label).toBe("RFQs");
    expect(matchScreen("/procurement/quotations/SQ-2026-0090", ALL_SCREENS)?.screen.label).toBe("RFQs");
    expect(matchScreen("/procurement/delays/DLY-2026-0001", ALL_SCREENS)?.screen.label).toBe("Purchase orders");
    expect(matchScreen("/sales/enquiries/ENQ-2026-000418", ALL_SCREENS)?.screen.label).toBe("Enquiries");
    expect(matchScreen("/procurement/reports", ALL_SCREENS)?.screen.path).toBe("/procurement/reports");
  });
});
