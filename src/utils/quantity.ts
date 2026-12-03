// Quantities always carry their unit. Values arrive as decimal strings and are shown with Indian grouping.

export function formatNumber(v: string | number | null | undefined, maxDigits = 3): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : n.toLocaleString("en-IN", { maximumFractionDigits: maxDigits });
}

/** "500 pcs", "68 kg"; a missing unit is shown as such rather than dropped. */
export function formatQty(v: string | number | null | undefined, uom: string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  return `${formatNumber(v)} ${uom || "(unit missing)"}`;
}
