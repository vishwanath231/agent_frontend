import { ROLE_PERMS } from "@/mocks/data";
import { ACCOUNT_TYPES, DEFAULT_ACCOUNT_TYPE } from "@/features/auth/account-types";
import { ROLE_LABELS, allowedNext, landingPath } from "./roles";

const permsOf = (role: string) => Object.entries(ROLE_PERMS).filter(([, roles]) => roles.includes(role)).map(([p]) => p);
const roles = Object.keys(ROLE_LABELS);

describe("start page after sign-in", () => {
  it("is the Approvals queue for every role that may read approvals", () => {
    for (const r of roles.filter((x) => permsOf(x).includes("approvals.read"))) expect(landingPath([r], permsOf(r)), r).toBe("/approvals");
    expect(landingPath(["platform_admin"], permsOf("platform_admin"))).toBe("/approvals");
  });

  it("is the first sidebar page the user may open otherwise (Stores and Quality: Procurement overview)", () => {
    expect(roles.filter((r) => !permsOf(r).includes("approvals.read")).sort()).toEqual(["quality", "stores"]);
    expect(landingPath(["stores"], permsOf("stores"))).toBe("/procurement");
    expect(landingPath(["quality"], permsOf("quality"))).toBe("/procurement");
    expect(landingPath([], [])).toBe("/platform/notifications");
  });
});

describe("?next= deep links", () => {
  const sales = ["sales_exec", permsOf("sales_exec")] as const;
  const stores = ["stores", permsOf("stores")] as const;
  it("follows same-site pages the user may open, with their query", () => {
    expect(allowedNext("/sales/enquiries?view=open_rfqs", [sales[0]], sales[1])).toBe("/sales/enquiries?view=open_rfqs");
    expect(allowedNext("/platform/approvals/APR-2026-0301", [sales[0]], sales[1])).toBe("/platform/approvals/APR-2026-0301");
    expect(allowedNext("/procurement/rfqs", [stores[0]], stores[1])).toBe("/procurement/rfqs");
    expect(allowedNext("/no-such-page", [sales[0]], sales[1])).toBe("/no-such-page"); // the router shows Not found
  });

  it("ignores external, protocol-relative and login links, and pages the role cannot open", () => {
    for (const n of [null, "", "https://evil.example/x", "//evil.example/x", "/\\evil.example", "/login", "/login?next=/sales"])
      expect(allowedNext(n, [sales[0]], sales[1]), String(n)).toBeNull();
    expect(allowedNext("/approvals", [stores[0]], stores[1])).toBeNull();
    expect(allowedNext("/sales/enquiries", [stores[0]], stores[1])).toBeNull();
  });
});

describe("account types on the sign-in page", () => {
  it("are the configured roles except Stores, Quality, Agent Operator and Auditor; administrator first and selected by default", () => {
    const hidden = ["stores", "quality", "agent_operator", "auditor"];
    expect(ACCOUNT_TYPES.map((t) => t.role).sort()).toEqual(roles.filter((r) => !hidden.includes(r)).sort());
    expect(ACCOUNT_TYPES[0]).toMatchObject({ role: "platform_admin", featured: true, description: "Complete application management and business approval authority." });
    expect(ACCOUNT_TYPES.filter((t) => t.featured)).toHaveLength(1);
    expect(DEFAULT_ACCOUNT_TYPE).toBe("platform_admin");
  });

  it("hold role information only: no email addresses or passwords", () => {
    const text = JSON.stringify(ACCOUNT_TYPES.map(({ icon: _icon, ...t }) => t));
    expect(text).not.toMatch(/@|password/i);
  });
});
