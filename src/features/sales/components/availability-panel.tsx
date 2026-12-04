import { Link } from "react-router-dom";
import type { AvailabilityData, PeerEnvelope, SupplyMaterial } from "@/api/types";
import { AsOfTimestamp } from "@/components/shared/as-of-timestamp";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatNumber, formatQty } from "@/utils/quantity";
import { formatDate } from "@/utils/date";
import { cn } from "@/lib/utils";

const isEnv = (e: unknown): e is PeerEnvelope<AvailabilityData> => !!e && typeof e === "object" && "status" in (e as object);

/**
 * UI-SA-07: what can be promised and why. Shows the inventory system's formula exactly as returned
 * (available = on_hand − reserved − blocked − rejected; shortage = max(0, required − available − incoming by need-by)).
 * All figures come from the API; nothing is recomputed here.
 */
export function AvailabilityPanel({
  envelope,
  supply,
  lineLabel,
  showSupplyLink = true,
  compact,
}: {
  envelope: unknown;
  supply?: unknown;
  lineLabel?: string;
  showSupplyLink?: boolean;
  compact?: boolean;
}) {
  if (!isEnv(envelope))
    return (
      <div className="rounded-lg border border-dashed p-4 text-[0.8125rem] text-muted-foreground">
        {lineLabel && <div className="mb-1 font-medium text-foreground">{lineLabel}</div>}
        No stock check from the inventory system yet. Treated as a gap, not as zero stock.
      </div>
    );
  const d = envelope.data ?? {};
  const uom = d.uom ?? "";
  const rows: [string, string | undefined, "plus" | "minus" | "eq" | "base"][] = [
    ["On hand", d.on_hand, "base"],
    ["Reserved", d.reserved, "minus"],
    ["Blocked", d.blocked, "minus"],
    ["Rejected", d.rejected, "minus"],
    ["Available", d.available, "eq"],
    ["Incoming by need-by", d.incoming_within_need_by, "plus"],
  ];
  const shortage = Number(d.shortage_qty ?? 0);
  const supplyEnv = supply && typeof supply === "object" ? (supply as PeerEnvelope & { materials?: SupplyMaterial[] }) : null;
  const materials = supplyEnv?.materials ?? (supplyEnv?.data as { materials?: SupplyMaterial[] } | undefined)?.materials ?? [];

  return (
    <section className="rounded-lg border bg-card shadow-panel" aria-label={lineLabel ? `Availability for ${lineLabel}` : "Availability"}>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
        {lineLabel && <span className="text-[0.8125rem] font-semibold">{lineLabel}</span>}
        <span className="text-support text-muted-foreground">{[d.item_id, d.plant].filter(Boolean).join(" · ")}</span>
        <span className="ml-auto flex items-center gap-2">
          <SimulatedBadge mode={envelope.data_mode} />
          <StatusBadge status={envelope.status} />
        </span>
      </header>
      <div className={cn("grid gap-4 p-4", !compact && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <table className="w-full text-[0.8125rem]" aria-label="Availability calculation">
          <tbody>
            {rows.map(([label, v, kind]) => (
              <tr key={label} className={cn(kind === "eq" && "border-t font-semibold")}>
                <th scope="row" className="py-1 text-left font-normal text-subtle-foreground">
                  {label}
                </th>
                <td className="py-1 text-right tabular">
                  {v == null ? <span className="text-muted-foreground">not reported</span> : `${kind === "minus" ? "−" : kind === "plus" ? "+" : ""}${formatNumber(v)}`}
                </td>
              </tr>
            ))}
            <tr className="border-t">
              <th scope="row" className="py-1 text-left font-normal text-subtle-foreground">Required</th>
              <td className="py-1 text-right tabular">{d.required == null ? "—" : formatQty(d.required, uom)}</td>
            </tr>
            <tr>
              <th scope="row" className={cn("py-1.5 text-left font-semibold", shortage > 0 ? "text-danger" : "text-success")}>Shortage</th>
              <td className={cn("py-1.5 text-right font-semibold tabular", shortage > 0 ? "text-danger" : "text-success")}>
                {d.shortage_qty == null ? "—" : formatQty(d.shortage_qty, uom)}
              </td>
            </tr>
          </tbody>
        </table>
        <div className="grid content-start gap-3 text-[0.8125rem]">
          {d.formula && (
            <div>
              <div className="text-support font-medium text-muted-foreground">Formula (from the inventory system)</div>
              <code className="mt-1 block rounded-md bg-surface-secondary px-2.5 py-2 text-[0.75rem] leading-5 break-words text-subtle-foreground">{d.formula}</code>
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-support text-muted-foreground">
            {d.need_by && <span>Need by {formatDate(d.need_by)}</span>}
            <AsOfTimestamp at={d.as_of} mode={envelope.data_mode} source="Inventory system" />
          </div>
          {!!envelope.missing_fields?.length && <p className="text-support text-warning">Missing: {envelope.missing_fields.join(", ")}</p>}
          {materials.length > 0 && (
            <div>
              <div className="text-support font-medium text-muted-foreground">Material supply risk</div>
              <ul className="mt-1 grid gap-1">
                {materials.map((m, i) => (
                  <li key={`${m.item_id}-${i}`} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium">{m.item_id}</span>
                    <span className="tabular">{formatQty(m.shortage_qty, m.uom)} to buy</span>
                    {m.need_by && <span className="text-muted-foreground">by {formatDate(m.need_by)}</span>}
                    {showSupplyLink && m.shortage_id && (
                      <Link className="text-primary underline-offset-2 hover:underline" to={`/procurement/requisitions?tab=shortages&focus=${m.shortage_id}`}>
                        {m.shortage_id}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
