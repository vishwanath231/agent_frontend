import { ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Email bodies, supplier documents and other external content are untrusted (SA-FR-28): always rendered as plain
 * text inside <pre>, never as HTML and never with dangerouslySetInnerHTML. Optional highlight ranges mark source
 * evidence spans by string match (text nodes only).
 */
export function UntrustedText({
  text,
  highlights = [],
  className,
  label = "External content · shown as text",
  maxHeight = "24rem",
}: {
  text: string | null | undefined;
  highlights?: string[];
  className?: string;
  label?: string | null;
  maxHeight?: string;
}) {
  const body = text ?? "";
  const parts = splitHighlights(body, highlights.filter((h) => h && h.length > 1));
  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-surface-secondary/60", className)}>
      {label && (
        <div className="flex items-center gap-1.5 border-b border-hairline bg-card px-3 py-1.5 text-support text-muted-foreground">
          <ShieldAlert aria-hidden className="size-3.5" />
          {label}
        </div>
      )}
      <pre tabIndex={0} role="region" aria-label={label ?? "External content"} className="overflow-auto whitespace-pre-wrap break-words px-3 py-2.5 font-sans text-[0.8125rem] leading-relaxed text-foreground scrollbar-thin focus-visible:outline-2 focus-visible:outline-ring" style={{ maxHeight }}>
        {parts.length ? parts.map((p, i) => (p.hit ? <mark key={i} className="rounded-[3px] bg-brand-accent/45 px-0.5 text-foreground">{p.text}</mark> : <span key={i}>{p.text}</span>)) : <span className="text-muted-foreground">(empty)</span>}
      </pre>
    </div>
  );
}

function splitHighlights(text: string, needles: string[]): { text: string; hit: boolean }[] {
  if (!text) return [];
  if (!needles.length) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const n of needles) {
    const i = lower.indexOf(n.toLowerCase());
    if (i >= 0) ranges.push([i, i + n.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const out: { text: string; hit: boolean }[] = [];
  let pos = 0;
  for (const [s, e] of ranges) {
    if (s < pos) continue;
    if (s > pos) out.push({ text: text.slice(pos, s), hit: false });
    out.push({ text: text.slice(s, e), hit: true });
    pos = e;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), hit: false });
  return out;
}
