// The mock API mirrors the backend's server-side checks, so mock mode never demonstrates behaviour the real system
// would refuse. (The real enforcement is in agent-backend; these tests cover the mock's fidelity.)
import { api } from "@/api/client";
import { ApiError } from "@/api/error-mapper";
import { mockLogin } from "@/test/render";
import { approvals } from "./data";

const decide = (id: string, body: Record<string, unknown>) => api.post(`/api/v1/approvals/${id}/decision`, body).catch((e: ApiError) => e);

describe("mock approval governance", () => {
  it("requires a session", async () => {
    await api.post("/api/v1/auth/logout").catch(() => undefined);
    const e = (await api.get("/api/v1/approvals").catch((x: unknown) => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(401);
  });
  it("refuses a user without the approver role", async () => {
    await mockLogin("sales.exec@company.example");
    const e = await decide("APR-2026-0301", { decision: "approve", reason: null, artifact_hash: approvals[0].artifact_hash });
    expect(e).toBeInstanceOf(ApiError);
    expect([403]).toContain((e as ApiError).status);
  });
  it("rejects a decision on a stale artifact hash", async () => {
    await mockLogin("sales.head@company.example");
    const e = await decide("APR-2026-0301", { decision: "approve", reason: null, artifact_hash: "deadbeef" });
    expect((e as ApiError).code).toBe("ARTIFACT_CHANGED");
  });
  it("requires a reason to reject", async () => {
    await mockLogin("sales.head@company.example");
    const e = await decide("APR-2026-0301", { decision: "reject", reason: "", artifact_hash: approvals[0].artifact_hash });
    expect((e as ApiError).code).toBe("REASON_REQUIRED");
  });
  it("refuses deciding an approval that is no longer pending", async () => {
    await mockLogin("purchase.manager@company.example");
    const e = await decide("APR-2026-0302", { decision: "approve", reason: null, artifact_hash: approvals[1].artifact_hash });
    expect((e as ApiError).code).toBe("APPROVAL_NOT_PENDING");
  });
  it("marks the approval actionable only for an eligible approver", async () => {
    await mockLogin("sales.exec@company.example");
    expect((await api.get<{ actionable: boolean }>("/api/v1/approvals/APR-2026-0301")).actionable).toBe(false);
    await mockLogin("sales.head@company.example");
    expect((await api.get<{ actionable: boolean }>("/api/v1/approvals/APR-2026-0301")).actionable).toBe(true);
  });
  it("hides cost and margin from users without sales.cost_view", async () => {
    await mockLogin("sales.exec@company.example");
    const a = await api.get<{ package: Record<string, Record<string, unknown>> }>("/api/v1/approvals/APR-2026-0301");
    expect(a.package["3_amounts"]).not.toHaveProperty("cost_total");
  });
});
