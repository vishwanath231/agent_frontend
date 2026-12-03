import { formatInr, formatInrCompact, formatUnitPrice } from "./currency";
import { formatDate, formatDateTime, formatAge } from "./date";

describe("INR formatting (display only)", () => {
  it("uses Indian digit grouping", () => {
    expect(formatInr("311520.00")).toBe("₹3,11,520.00");
    expect(formatInr("12345678.5")).toBe("₹1,23,45,678.50");
  });
  it("never invents zero for missing values", () => {
    expect(formatInr(null)).toBe("—");
    expect(formatInr(undefined)).toBe("—");
    expect(formatInr("")).toBe("—");
  });
  it("shows negatives with a minus sign and passes non-numbers through", () => {
    expect(formatInr("-500")).toBe("−₹500.00");
    expect(formatInr("n/a")).toBe("n/a");
  });
  it("keeps API unit-price precision up to 4 dp", () => {
    expect(formatUnitPrice("412.5000")).toBe("₹412.50");
    expect(formatUnitPrice("412.1234")).toBe("₹412.1234");
  });
  it("compacts lakhs and crores for chart axes", () => {
    expect(formatInrCompact(3_140_000)).toBe("₹31.4 L");
    expect(formatInrCompact(12_000_000)).toBe("₹1.2 Cr");
  });
});

describe("IST dates", () => {
  it("shows UTC instants in IST", () => {
    expect(formatDateTime("2026-12-01T04:31:45Z")).toBe("01-Dec-2026 10:01 IST");
    // 20:00 UTC is already the next day in IST
    expect(formatDate("2026-12-07T20:00:00Z")).toBe("08-Dec-2026");
  });
  it("treats YYYY-MM-DD as an IST calendar date", () => {
    expect(formatDate("2026-12-18")).toBe("18-Dec-2026");
  });
  it("formats ages", () => {
    const now = new Date("2026-12-01T06:00:00Z");
    expect(formatAge("2026-12-01T05:02:00Z", now)).toBe("58 min");
    expect(formatAge("2026-12-01T03:50:00Z", now)).toBe("2 h 10 min");
    expect(formatAge(null, now)).toBe("—");
  });
});
