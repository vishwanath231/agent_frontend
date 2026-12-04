const ACRONYMS: Record<string, string> = { rfq: "RFQ", po: "PO", eta: "ETA", pr: "PR", bom: "BOM", llm: "LLM" };

/** "sales.extract_enquiry" -> "Extract enquiry (sales)"; "rfq_email" -> "RFQ email". Display only. */
export function featureLabel(key: string): string {
  if (key === "other") return "Other";
  const [scope, name] = key.includes(".") ? key.split(".", 2) : [null, key];
  const words = name.split(/[_\s]+/).filter(Boolean).map((w) => ACRONYMS[w.toLowerCase()] ?? w.toLowerCase());
  const text = words.join(" ");
  const label = text.charAt(0).toUpperCase() + text.slice(1);
  return scope ? `${label} (${scope})` : label;
}

export const SERIES_COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];

/**
 * Colour follows the feature, not its rank: each feature prefers a slot from a hash of its key (next free slot on a
 * clash), so changing the time window does not repaint features that stay in the chart. "Other" is always neutral.
 */
export function assignSeriesColors(features: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const used = new Set<number>();
  for (const f of [...features].sort()) {
    if (f === "other") {
      out[f] = "var(--series-other)";
      continue;
    }
    let h = 0;
    for (const ch of f) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    let slot = h % SERIES_COLORS.length;
    for (let i = 0; i < SERIES_COLORS.length && used.has(slot); i++) slot = (slot + 1) % SERIES_COLORS.length;
    used.add(slot);
    out[f] = SERIES_COLORS[slot];
  }
  return out;
}

/** AI costs are often fractions of a rupee: show 4 dp below ₹10, 2 dp above (display only; values come from the API). */
export function formatCost(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  const digits = Math.abs(n) < 10 ? 4 : 2;
  const sign = n < 0 ? "−" : "";
  return `${sign}₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Axis ticks: short and readable. */
export function formatCostTick(n: number): string {
  if (n === 0) return "₹0";
  // Enough decimals that neighbouring ticks never print the same label (0.005 / 0.01 / 0.015 …), trailing zeros dropped.
  if (Math.abs(n) < 10) return `₹${Number(n.toFixed(Math.abs(n) < 0.01 ? 4 : Math.abs(n) < 1 ? 3 : 2))}`;
  if (Math.abs(n) < 1000) return `₹${Math.round(n)}`;
  return `₹${(n / 1000).toFixed(1)} K`;
}

/** Token counts: Indian compact (L = lakh, Cr = crore) for headlines. */
export function formatTokens(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(1)} Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)} L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} K`;
  return String(n);
}

export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}
