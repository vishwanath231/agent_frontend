import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { formatDate } from "@/utils/date";
import type { UsageSummary } from "../api/usage-queries";
import { assignSeriesColors, featureLabel, formatCost, formatCostTick } from "./labels";

type View = "chart" | "table";

const shortDay = (iso: string) => formatDate(iso).slice(0, 6).replace("-", " "); // "07 Dec"

/**
 * Daily AI spend, stacked by feature (top four by spend, the rest as "Other"), for the selected window.
 * The plotted heights come from the API's per-day, per-feature amounts; nothing is summed here. A table view and a
 * legend carry the same data for readers who cannot use the colours.
 */
export function SpendChart({ series }: { series: UsageSummary["series"] }) {
  const [view, setView] = useState<View>("chart");
  const features = series.features;
  const colors = useMemo(() => assignSeriesColors(features), [features]);
  const config = useMemo<ChartConfig>(() => Object.fromEntries(features.map((f) => [f, { label: featureLabel(f), color: colors[f] }])), [features, colors]);
  const data = useMemo(
    () => series.points.map((p) => ({ date: p.date, day: shortDay(p.date), raw: p.costs, ...Object.fromEntries(features.map((f) => [f, Number(p.costs[f] ?? 0)])) })),
    [series.points, features],
  );
  const empty = features.length === 0;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-subtle-foreground" aria-label="Legend">
          {features.map((f) => (
            <li key={f} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: colors[f] }} />
              {featureLabel(f)}
            </li>
          ))}
        </ul>
        <ToggleGroupLite<View> label="Spend view" value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </div>

      {empty ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">No AI calls in this period.</p>
      ) : view === "chart" ? (
        <figure aria-label="AI spend per day by feature" className="m-0">
          <ChartContainer config={config} className="aspect-auto h-[280px] w-full">
            <AreaChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} width={64} fontSize={12} tickFormatter={formatCostTick} />
              <ChartTooltip
                cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as { date: string; raw: Record<string, string> };
                  return (
                    <div className="min-w-[180px] rounded-md border bg-popover px-3 py-2 text-[12px] shadow-md">
                      <div className="mb-1 font-medium">{formatDate(row.date)}</div>
                      {[...features].reverse().map((f) => (
                        <div key={f} className="flex items-center justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-subtle-foreground"><span aria-hidden className="size-2 rounded-full" style={{ background: colors[f] }} />{featureLabel(f)}</span>
                          <span className="tabular">{row.raw[f] ? formatCost(row.raw[f]) : "—"}</span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              {features.map((f) => (
                <Area key={f} dataKey={f} type="monotone" stackId="spend" stroke={colors[f]} strokeWidth={2} fill={colors[f]} fillOpacity={0.28} isAnimationActive={false} />
              ))}
            </AreaChart>
          </ChartContainer>
          <figcaption className="sr-only">Use the Table view for exact amounts per day and feature.</figcaption>
        </figure>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <caption className="sr-only">AI spend per day by feature (INR, estimated)</caption>
            <thead>
              <tr className="border-b text-left text-subtle-foreground">
                <th scope="col" className="px-3 py-2 font-medium">Day</th>
                {features.map((f) => <th key={f} scope="col" className="px-3 py-2 text-right font-medium">{featureLabel(f)}</th>)}
              </tr>
            </thead>
            <tbody>
              {series.points.map((p) => (
                <tr key={p.date} className="border-b last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal">{formatDate(p.date)}</th>
                  {features.map((f) => <td key={f} className="px-3 py-2 text-right tabular">{p.costs[f] ? formatCost(p.costs[f]) : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
