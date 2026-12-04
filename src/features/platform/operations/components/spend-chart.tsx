import { useId, useMemo, useState } from "react";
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
  const gradientId = useId().replace(/:/g, "");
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
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
          {features.map((f) => (
            <li key={f} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: colors[f] }} />
              {featureLabel(f)}
            </li>
          ))}
        </ul>
        <ToggleGroupLite<View> label="Spend view" value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </div>

      {empty ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No AI calls in this period.</p>
      ) : view === "chart" ? (
        <figure aria-label="AI spend per day by feature" className="m-0">
          <ChartContainer config={config} className="aspect-auto h-[17.5rem] w-full">
            <AreaChart data={data} margin={{ left: 0, right: 12, top: 12, bottom: 0 }} accessibilityLayer>
              <defs>
                {features.map((f, i) => (
                  <linearGradient key={f} id={`${gradientId}-${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors[f]} stopOpacity={0.32} />
                    <stop offset="100%" stopColor={colors[f]} stopOpacity={0.03} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--hairline)" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={{ stroke: "var(--hairline)" }}
                tickMargin={8}
                minTickGap={16}
                tick={{ fontSize: 10, fill: "var(--subtle-foreground)" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tickCount={5}
                tickFormatter={formatCostTick}
                tick={{ fontSize: 10, fill: "var(--subtle-foreground)", fontFamily: "var(--font-mono)" }}
              />
              <ChartTooltip
                cursor={{ stroke: "var(--input)", strokeWidth: 1, strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as { date: string; raw: Record<string, string> };
                  return (
                    <div className="min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-float">
                      <p className="mb-1.5 font-medium text-foreground">{formatDate(row.date)}</p>
                      <ul className="space-y-1">
                        {[...features].reverse().map((f) => (
                          <li key={f} className="flex items-center gap-2">
                            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: colors[f] }} />
                            <span className="flex-1 text-muted-foreground">{featureLabel(f)}</span>
                            <span className="font-mono font-medium text-foreground">{row.raw[f] ? formatCost(row.raw[f]) : "—"}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                }}
              />
              {features.map((f, i) => (
                <Area
                  key={f}
                  dataKey={f}
                  type="monotone"
                  stackId="spend"
                  stroke={colors[f]}
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill={`url(#${gradientId}-${i})`}
                  fillOpacity={1}
                  dot={false}
                  activeDot={{ r: 3.5, strokeWidth: 1.75, stroke: colors[f], fill: "var(--card)" }}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ChartContainer>
          <figcaption className="sr-only">Use the Table view for exact amounts per day and feature.</figcaption>
        </figure>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.8125rem]">
            <caption className="sr-only">AI spend per day by feature (INR, estimated)</caption>
            <thead>
              <tr className="bg-surface-sunken text-left text-xs text-subtle-foreground">
                <th scope="col" className="h-9 px-4 font-medium">Day</th>
                {features.map((f) => <th key={f} scope="col" className="h-9 px-4 text-right font-medium">{featureLabel(f)}</th>)}
              </tr>
            </thead>
            <tbody>
              {series.points.map((p) => (
                <tr key={p.date} className="border-b border-hairline transition-colors last:border-0 hover:bg-surface-sunken/70">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal whitespace-nowrap">{formatDate(p.date)}</th>
                  {features.map((f) => <td key={f} className="px-4 py-2.5 text-right tabular">{p.costs[f] ? formatCost(p.costs[f]) : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
