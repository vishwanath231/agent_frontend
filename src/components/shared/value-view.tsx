import type { ReactNode } from "react";
import { humanize } from "./status-badge";
import { RecordLink, hrefFor } from "./record-link";
import { SimulatedBadge } from "./simulated-badge";
import { formatInr } from "@/utils/currency";
import { formatDate, formatDateTime } from "@/utils/date";

const MONEY_KEYS = /(^|_)(amount|subtotal|total|grand_total|gst|tax|tax_total|cost|cost_total|price|unit_price|last_price|best_last_price|landed_cost|landed_unit_cost|value|freight|other_charges)$/;
const ID_RE = /^(ENQ|QUO|CUST|PR|RFQ|SQ|CMP|PO|SUP|DLY|APR|TSK|WF|MSG|THR|OPP|SHT)-\d{4}-\d+$|^SUP-\d+$|^CUST-\d+$/;

function scalar(key: string, v: unknown): ReactNode {
  if (v === null || v === undefined || v === "") return <span className="text-muted-foreground">—</span>;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  const s = String(v);
  if (key === "data_mode") return <SimulatedBadge mode={s} always label={s === "simulated" ? "Simulated" : "Live"} />;
  if (MONEY_KEYS.test(key) && /^-?\d+(\.\d+)?$/.test(s)) return <span className="tabular">{formatInr(s)}</span>;
  if (/_pct$/.test(key) && /^-?\d+(\.\d+)?$/.test(s)) return <span className="tabular">{s}%</span>;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return <span className="tabular">{formatDate(s)}</span>;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return <span className="tabular">{formatDateTime(s)}</span>;
  if (ID_RE.test(s) && hrefFor(s)) return <RecordLink id={s} />;
  if (/hash$/.test(key) && s.length > 24) return <code className="font-mono text-[0.75rem]" title={s}>{s.slice(0, 16)}…</code>;
  return <span className="break-words">{s}</span>;
}

/**
 * Generic, safe rendering of server-provided structured data (approval packages, envelopes): objects as definition
 * lists, arrays of objects as tables, scalars formatted (INR, IST dates, record links). Text only, never HTML.
 */
export function ValueView({ value, name = "", depth = 0 }: { value: unknown; name?: string; depth?: number }) {
  if (value === null || typeof value !== "object") return <>{scalar(name, value)}</>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-muted-foreground">None</span>;
    if (value.every((x) => x === null || typeof x !== "object")) return <span>{value.map((x, i) => <span key={i}>{i > 0 && ", "}{scalar(name, x)}</span>)}</span>;
    const objs = value.filter((x) => x && typeof x === "object" && !Array.isArray(x)) as Record<string, unknown>[];
    const cols = [...new Set(objs.flatMap((o) => Object.keys(o)))];
    const flat = cols.length <= 8 && objs.every((o) => Object.values(o).every((v) => v === null || typeof v !== "object" || (Array.isArray(v) && v.every((x) => typeof x !== "object"))));
    if (flat)
      return (
        <div className="overflow-x-auto rounded-md border border-hairline">
          <table className="w-full text-[0.75rem]">
            <thead className="bg-surface-secondary text-left text-subtle-foreground">
              <tr>{cols.map((c) => <th key={c} scope="col" className="px-2.5 py-1.5 font-medium">{humanize(c)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {objs.map((o, i) => (
                <tr key={i}>{cols.map((c) => <td key={c} className={`px-2.5 py-1.5 ${MONEY_KEYS.test(c) || /qty|_pct|days/.test(c) ? "text-right tabular" : ""}`}><ValueView value={o[c]} name={c} depth={depth + 1} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    return <div className="grid gap-2">{objs.map((o, i) => <div key={i} className="rounded-md border border-hairline p-2.5"><ValueView value={o} depth={depth + 1} /></div>)}</div>;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (!entries.length) return <span className="text-muted-foreground">None</span>;
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-[0.8125rem] sm:grid-cols-[minmax(7.5rem,max-content)_minmax(0,1fr)]">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{humanize(k)}</dt>
          <dd className="min-w-0">{depth > 4 ? <code className="text-[0.75rem]">{JSON.stringify(v)}</code> : <ValueView value={v} name={k} depth={depth + 1} />}</dd>
        </div>
      ))}
    </dl>
  );
}
