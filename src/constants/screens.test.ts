import { ROLE_PERMS } from "@/mocks/data";
import { routes } from "@/app/router/router";
import type { RouteObject } from "react-router-dom";
import { ALL_SCREENS, NAV, SEARCH_SCREENS, matchScreen, showInNav } from "./screens";

const permsOf = (role: string) => Object.entries(ROLE_PERMS).filter(([, roles]) => roles.includes(role)).map(([p]) => p);
const sidebar = (role: string, env = "production") =>
  NAV.flatMap((s) => s.screens.filter((sc) => showInNav(sc, permsOf(role), [role], env)).map((sc) => sc.label));

describe("Stage 3 sidebar (role-based)", () => {
  it("has 20 items in production (16 consolidated + Operations & cost + Mailboxes + Master data + Agent Flow), plus the mail simulator in development", () => {
    expect(ALL_SCREENS.filter((s) => !s.devOnly)).toHaveLength(20);
    expect(ALL_SCREENS).toHaveLength(21);
  });

  const SALES = ["Overview", "Enquiries", "Quotations", "Pipeline", "Customers", "Reports"];
  const PROC = ["Overview", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Reports"];
  const MD = "Master data"; // standalone master data: every business reader sees it; writing is decided by the server
  it.each([
    ["sales_exec", ["Approvals", ...SALES, MD]],
    ["sales_head", ["Approvals", ...SALES, MD, "Agent monitor", "Agent Flow", "Operations & cost", "Settings"]],
    ["purchase_exec", ["Approvals", ...PROC, MD]],
    ["purchase_manager", ["Approvals", ...PROC, MD, "Agent monitor", "Agent Flow", "Operations & cost", "Settings"]],
    ["stores", [...PROC, MD]],
    ["finance", ["Approvals", ...SALES, ...PROC, MD, "Audit log", "Settings"]],
    ["auditor", ["Approvals", ...SALES, ...PROC, MD, "Agent monitor", "Agent Flow", "Operations & cost", "Audit log", "Settings"]],
    ["agent_operator", ["Approvals", ...SALES, ...PROC, MD, "Agent monitor", "Agent Flow", "Operations & cost", "Settings"]],
    // ADR-025: the platform admin sees and does everything in every module
    ["platform_admin", ["Approvals", ...SALES, ...PROC, MD, "Agent monitor", "Agent Flow", "Operations & cost", "Mailboxes", "Audit log", "Settings"]],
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

  it("gives the platform admin every module and every permission, approvals included (ADR-025)", () => {
    expect(sidebar("platform_admin", "development")).toEqual(expect.arrayContaining(["Approvals", "Enquiries", "RFQs", "Operations & cost", "Mailboxes", "Mail simulator"]));
    expect([...permsOf("platform_admin")].sort()).toEqual(Object.keys(ROLE_PERMS).sort());
    for (const p of ["sales.write", "sales.cost_view", "customer.ar_view", "finance.override", "procurement.write", "procurement.select", "procurement.grn",
      "approvals.decide", "policies.financial_write", "policies.margin_view", "masterdata.credit_write"]) expect(permsOf("platform_admin")).toContain(p);
  });

  it("keeps Operations & cost and Agent Flow away from roles without agents.read", () => {
    for (const role of ["sales_exec", "purchase_exec", "stores", "finance"]) {
      expect(sidebar(role)).not.toContain("Operations & cost");
      expect(sidebar(role)).not.toContain("Agent Flow");
    }
  });

  it("shows Mailboxes in the sidebar only to the platform admin; other roles keep their navigation", () => {
    for (const role of ["sales_exec", "sales_head", "purchase_manager", "agent_operator", "auditor"]) expect(sidebar(role)).not.toContain("Mailboxes");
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
