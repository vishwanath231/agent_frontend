import type { ReactNode } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { ApprovalDetail } from "@/api/types";
import { ValueView } from "@/components/shared/value-view";
import { DataGaps } from "@/components/shared/data-gaps";
import { Pill } from "@/components/shared/status-badge";
import { formatInr } from "@/utils/currency";

/** P-04 §4 package order. Labels follow the specification's ten numbered sections. */
export const SECTIONS: [string, string][] = [
  ["1_request", "Decision asked"],
  ["2_artifact", "Artifact"],
  ["3_amounts", "Amounts and impact"],
  ["4_policy_checks", "Policy checks"],
  ["5_evidence", "Evidence and sources"],
  ["6_gaps_and_risks", "Missing data, conflicts and risks"],
  ["7_alternatives", "Alternatives"],
  ["8_recipients", "Recipients / counterparty"],
  ["9_effect_of_approval", "What happens on approval"],
  ["10_audit", "Audit"],
];

type Check = { code?: string; detail?: string; ok?: boolean; [k: string]: unknown };

function PolicyChecks({ value }: { value: unknown }) {
  const checks = (Array.isArray(value) ? value : []) as Check[];
  if (!checks.length) return <span className="text-muted-foreground">No checks recorded.</span>;
  return (
    <ul className="grid gap-1.5">
      {checks.map((c, i) => {
        const ok = c.code === "OK" || c.ok === true;
        return (
          <li key={i} className="flex items-start gap-2 text-[0.8125rem]">
            {ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
            <span><span className="font-medium">{ok ? "Pass" : c.code}</span>{c.detail ? ` — ${c.detail}` : ""}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Gaps({ value }: { value: unknown }) {
  const v = (value ?? {}) as { gaps?: string[]; partial?: boolean; conflicts?: unknown[]; [k: string]: unknown };
  const { gaps = [], partial, conflicts = [], ...rest } = v;
  return (
    <div className="grid gap-3">
      {gaps.length || conflicts.length ? <DataGaps missing={gaps} conflicts={conflicts as string[]} /> : <p className="text-[0.8125rem] text-success">No missing fields or conflicts reported.</p>}
      {partial && <Pill tone="warning">Partial: not every line is quoted</Pill>}
      {Object.keys(rest).length > 0 && <ValueView value={rest} />}
    </div>
  );
}

function Amounts({ value, currency }: { value: unknown; currency: string }) {
  const v = (value ?? {}) as Record<string, unknown>;
  const order = ["subtotal", "gst", "tax_total", "freight", "grand_total", "amount", "cost_total", "margin_pct", "min_margin_pct"];
  const keys = [...order.filter((k) => k in v), ...Object.keys(v).filter((k) => !order.includes(k) && k !== "currency")];
  return (
    <>
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {keys.map((k) => (
        <div key={k} className={k === "grand_total" ? "rounded-md bg-primary-subtle px-3 py-2" : "rounded-md bg-surface-secondary px-3 py-2"}>
          <dt className="text-support text-muted-foreground">{k.replace(/_/g, " ")}{k === "cost_total" || k.includes("margin") ? " (internal)" : ""}</dt>
          <dd className="text-[0.9375rem] font-semibold tabular">{/pct/.test(k) ? `${String(v[k])}%` : /^-?\d+(\.\d+)?$/.test(String(v[k])) ? formatInr(String(v[k])) : <ValueView value={v[k]} name={k} />}</dd>
        </div>
      ))}
    </dl>
    <p className="mt-2 text-support text-muted-foreground">Currency {String(v.currency ?? currency)}. Figures computed by the backend.</p>
    </>
  );
}

export function SectionBody({ k, value, approval }: { k: string; value: unknown; approval: ApprovalDetail }): ReactNode {
  if (value === undefined) return <span className="text-muted-foreground">Not provided in this package.</span>;
  if (k === "4_policy_checks") return <PolicyChecks value={value} />;
  if (k === "6_gaps_and_risks") return <Gaps value={value} />;
  if (k === "3_amounts") return <Amounts value={value} currency={approval.currency} />;
  if (k === "9_effect_of_approval" && typeof value === "string") return <p className="text-[0.8125rem]">{value}</p>;
  return <ValueView value={value} />;
}
