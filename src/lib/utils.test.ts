import { cn } from "./utils";

describe("cn", () => {
  it("keeps a type-scale size next to a text colour (KPI emphasis kept its size)", () => {
    expect(cn("text-kpi", "text-warning")).toBe("text-kpi text-warning");
    expect(cn("text-support text-muted-foreground")).toBe("text-support text-muted-foreground");
  });
  it("still lets a later size replace an earlier one", () => {
    expect(cn("text-sm", "text-support")).toBe("text-support");
  });
});
