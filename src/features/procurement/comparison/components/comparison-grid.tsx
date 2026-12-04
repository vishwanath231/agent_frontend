import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Award } from "lucide-react";
import type { Comparison, ComparisonRow } from "@/api/types";
import { Pill, humanize } from "@/components/shared/status-badge";
import { formatInr, formatPercent, formatUnitPrice } from "@/utils/currency";
import { formatDate } from "@/utils/date";
import { formatNumber, formatQty } from "@/utils/quantity";
import { cn } from "@/lib/utils";

type Crit = { label: string; render: (r: ComparisonRow) => ReactNode; group?: string };

const CRITERIA: Crit[] = [
  { group: "Commercial", label: "Unit price", render: (r) => formatUnitPrice(r.columns.unit_price) },
  { label: "Landed unit cost", render: (r) => <span className="font-medium">{formatUnitPrice(r.columns.landed_cost)}</span> },
  { label: "Quantity", render: (r) => formatQty(r.columns.qty, r.columns.uom) },
  { label: "Freight", render: (r) => formatInr(r.columns.freight) },
  { label: "Other charges", render: (r) => formatInr(r.columns.other_charges) },
  { label: "Quoted total", render: (r) => formatInr(r.columns.total) },
  { label: "Payment terms", render: (r) => r.columns.payment_terms ?? "—" },
  { label: "Valid until", render: (r) => formatDate(r.columns.validity) },
  { group: "Delivery", label: "Lead time", render: (r) => (r.columns.lead_time_days == null ? "—" : `${r.columns.lead_time_days} days`) },
  { label: "Expected arrival", render: (r) => formatDate(r.columns.eta) },
  {
    label: "Against need-by",
    render: (r) =>
      r.columns.late_days && r.columns.late_days > 0 ? <Pill tone="danger">{r.columns.late_days} days late</Pill> : r.columns.vs_need_by ? <Pill tone="success">{humanize(String(r.columns.vs_need_by))}</Pill> : "—",
  },
  { group: "Supplier", label: "Approved for item", render: (r) => (r.columns.approved ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Not approved</Pill>) },
  { label: "On-time delivery", render: (r) => (r.columns.otd_pct == null ? <span className="text-muted-foreground">No history</span> : formatPercent(r.columns.otd_pct, 0)) },
  { label: "Quality incidents (12 m)", render: (r) => (r.columns.incidents_12m == null ? "—" : String(r.columns.incidents_12m)) },
  { label: "Spec match", render: (r) => r.columns.spec_match ?? "—" },
];

/**
 * UI-PR-08 comparison grid. Suppliers are columns, criteria are rows; the criteria column stays fixed while the
 * grid scrolls sideways. Scores, ranks and eligibility come from the server: nothing is recalculated here.
 */
export function ComparisonGrid({ c, selectedSq }: { c: Comparison; selectedSq?: string | null }) {
  const rows = [...c.rows].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const criteriaNames = Array.from(new Set(rows.flatMap((r) => Object.keys(r.scores?.criteria ?? {}))));
  const head = "sticky left-0 z-10 bg-card px-3 py-2 text-left text-[0.75rem] font-medium text-subtle-foreground shadow-[1px_0_0_var(--hairline)]";
  return (
    <div className="overflow-x-auto scrollbar-thin" role="region" aria-label="Supplier comparison" tabIndex={0}>
      <table className="w-full min-w-[45rem] border-separate border-spacing-0 text-[0.8125rem]">
        <thead>
          <tr>
            <th scope="col" className={cn(head, "w-[12.5rem] border-b bg-surface-secondary")}>Criterion</th>
            {rows.map((r) => (
              <th key={r.id} scope="col" className={cn("min-w-[11.25rem] border-b px-3 py-2.5 text-left align-top", r.recommended ? "bg-primary-subtle" : "bg-surface-secondary", selectedSq === r.supplier_quotation_id && "outline-2 -outline-offset-2 outline-primary")}>
                <div className="flex items-center gap-1.5">
                  {r.rank != null && <span className="inline-flex size-5 items-center justify-center rounded-full bg-card text-[0.6875rem] font-semibold tabular shadow-sm">{r.rank}</span>}
                  <span className="font-semibold">{r.columns.supplier ?? r.supplier_id}</span>
                  {r.recommended && <Award aria-label="Recommended" className="size-4 text-primary" />}
                </div>
                <div className="mt-0.5 text-support font-normal text-muted-foreground">
                  {r.supplier_id} · <Link to={`/procurement/quotations/${r.supplier_quotation_id}`} className="text-primary hover:underline">{r.supplier_quotation_id}</Link>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CRITERIA.map((k) => (
            <tr key={k.label} className="group">
              <th scope="row" className={cn(head, "border-b font-normal text-foreground", k.group && "border-t-2 border-t-hairline")}>
                {k.group && <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-subtle-foreground">{k.group}</div>}
                {k.label}
              </th>
              {rows.map((r) => <td key={r.id} className={cn("border-b px-3 py-2 tabular group-hover:bg-surface-hover", k.group && "border-t-2 border-t-hairline", r.recommended && "bg-primary-subtle/30")}>{k.render(r)}</td>)}
            </tr>
          ))}
          <tr>
            <th scope="row" className={cn(head, "border-b border-t-2 border-t-hairline font-normal text-foreground")}><div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-subtle-foreground">Scoring</div>Eligibility</th>
            {rows.map((r) => <td key={r.id} className="border-b border-t-2 border-t-hairline px-3 py-2">{r.eligible ? <Pill tone="success">Eligible</Pill> : <span className="grid gap-1"><Pill tone="danger">Not eligible</Pill><span className="text-support text-muted-foreground">{r.ineligible_reason}</span></span>}</td>)}
          </tr>
          {criteriaNames.map((n) => (
            <tr key={n}>
              <th scope="row" className={cn(head, "border-b font-normal text-foreground")}>{humanize(n)} <span className="text-muted-foreground">({formatNumber(c.weights[n] ?? r0(rows, n))})</span></th>
              {rows.map((r) => <td key={r.id} className="border-b px-3 py-2 tabular">{fmtScore(r.scores?.criteria?.[n])}</td>)}
            </tr>
          ))}
          <tr>
            <th scope="row" className={cn(head, "border-b font-semibold text-foreground")}>Total score</th>
            {rows.map((r) => <td key={r.id} className={cn("border-b px-3 py-2 text-[0.9375rem] font-semibold tabular", r.recommended && "text-primary")}>{fmtScore(r.total_score)}</td>)}
          </tr>
          <tr>
            <th scope="row" className={cn(head, "font-normal text-foreground")}>Risk flags</th>
            {rows.map((r) => <td key={r.id} className="px-3 py-2">{r.risk_flags.length ? <div className="flex flex-wrap gap-1">{r.risk_flags.map((f) => <Pill key={f} tone="warning">{humanize(f)}</Pill>)}</div> : <span className="text-muted-foreground">None</span>}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const r0 = (rows: ComparisonRow[], n: string) => rows.find((r) => r.scores?.weights?.[n] != null)?.scores?.weights?.[n] ?? "—";
// Scores are API decimal strings ("80.00"): shown exactly as computed by the server, never re-rounded.
const fmtScore = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "string" ? v : formatNumber(v as number, 2));

export function WeightsList({ weights }: { weights: Record<string, number> }) {
  const entries = Object.entries(weights);
  if (!entries.length) return <p className="text-[0.8125rem] text-muted-foreground">Weights not reported.</p>;
  return (
    <ul className="grid gap-2 text-[0.8125rem]">
      {entries.map(([k, v]) => (
        <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
          <span>{humanize(k)}</span>
          <span className="tabular text-muted-foreground">{formatNumber(v)}</span>
          <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-chart-2" style={{ width: `${Math.min(100, Number(v) <= 1 ? Number(v) * 100 : Number(v))}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
