// Display formatting only. Amounts arrive from the API as decimal strings; the browser never computes or rounds money
// for business purposes (frontend CLAUDE.md rule 1). Indian digit grouping: ₹3,11,520.00.

export type MoneyInput = string | number | null | undefined;

const inrFormatters = new Map<number, Intl.NumberFormat>();
function formatter(digits: number) {
  let f = inrFormatters.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    inrFormatters.set(digits, f);
  }
  return f;
}

/** "₹3,11,520.00". Returns "—" for missing values; never invents zero. */
export function formatInr(value: MoneyInput, digits = 2): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  const sign = n < 0 ? "−" : "";
  return `${sign}₹${formatter(digits).format(Math.abs(n))}`;
}

/** Compact form for chart axes only: ₹31.4 L, ₹1.2 Cr. */
export function formatInrCompact(value: MoneyInput): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(1)} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  if (abs >= 1e3) return `₹${(n / 1e3).toFixed(1)} K`;
  return `₹${n.toFixed(0)}`;
}

/** Unit prices keep the API's precision (4 dp from the backend) but trim trailing zeros past 2 dp. */
export function formatUnitPrice(value: MoneyInput): string {
  if (value === null || value === undefined || value === "") return "—";
  const s = String(value);
  const [, dec = ""] = s.split(".");
  const digits = Math.max(2, dec.replace(/0+$/, "").length);
  return formatInr(value, Math.min(digits, 4));
}

export function formatPercent(value: MoneyInput, digits = 2): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: digits })}%`;
}
