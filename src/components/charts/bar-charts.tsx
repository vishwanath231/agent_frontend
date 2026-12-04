import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  /** Optional secondary text shown in the tooltip (e.g. a server-provided INR value). */
  note?: string;
}

/**
 * Horizontal bars for ordered stages (funnel-like). One brand colour; the label sits on the bar end.
 * Values are counts supplied by the API.
 */
export function StageBarChart({ data, height = 220, valueLabel = "Count", ariaLabel }: { data: BarDatum[]; height?: number; valueLabel?: string; ariaLabel: string }) {
  const config: ChartConfig = { value: { label: valueLabel, color: "var(--chart-1)" } };
  return (
    <figure aria-label={ariaLabel} className="m-0">
      <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 36, top: 4, bottom: 4 }} barCategoryGap={8} accessibilityLayer>
          <CartesianGrid horizontal={false} stroke="var(--hairline)" />
          <YAxis dataKey="label" type="category" tickLine={false} axisLine={false} width={96} tick={{ fontSize: 10, fill: "var(--subtle-foreground)" }} />
          <XAxis type="number" hide allowDecimals={false} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent hideIndicator formatter={(v, _n, item) => (
            <span className="tabular">
              {String(v)} {valueLabel.toLowerCase()}
              {(item.payload as BarDatum).note ? ` · ${(item.payload as BarDatum).note}` : ""}
            </span>
          )} />} />
          <Bar dataKey="value" fill="var(--color-value)" radius={4} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" className="fill-foreground font-mono" fontSize={10} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <figcaption className="sr-only">{data.map((d) => `${d.label}: ${d.value}`).join("; ")}</figcaption>
    </figure>
  );
}

/** Vertical columns (histogram buckets). */
export function ColumnChart({ data, height = 200, valueLabel = "Count", ariaLabel, color = "var(--chart-2)" }: { data: BarDatum[]; height?: number; valueLabel?: string; ariaLabel: string; color?: string }) {
  const config: ChartConfig = { value: { label: valueLabel, color } };
  return (
    <figure aria-label={ariaLabel} className="m-0">
      <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={data} margin={{ left: 0, right: 8, top: 16, bottom: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--subtle-foreground)" }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} tick={{ fontSize: 10, fill: "var(--subtle-foreground)", fontFamily: "var(--font-mono)" }} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent hideIndicator />} />
          <Bar dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            <LabelList dataKey="value" position="top" className="fill-foreground font-mono" fontSize={10} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <figcaption className="sr-only">{data.map((d) => `${d.label}: ${d.value}`).join("; ")}</figcaption>
    </figure>
  );
}
