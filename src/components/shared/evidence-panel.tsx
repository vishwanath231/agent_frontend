import { FileText, Link2 } from "lucide-react";
import type { SourceRef } from "@/api/types";
import { RecordLink } from "./record-link";

/** Source references for extracted values (SA-FR-30 evidence and confidence review). */
export function EvidencePanel({ sources, fieldSources }: { sources?: SourceRef[]; fieldSources?: Record<string, string> }) {
  const fs = Object.entries(fieldSources || {});
  if (!sources?.length && !fs.length) return <p className="text-[0.8125rem] text-muted-foreground">No source references recorded.</p>;
  return (
    <div className="grid gap-3">
      {sources && sources.length > 0 && (
        <ul className="grid gap-1.5">
          {sources.map((s, i) => (
            <li key={i} className="flex items-center gap-2 text-[0.8125rem]">
              <FileText aria-hidden className="size-4 text-muted-foreground" />
              <span className="text-subtle-foreground">{s.kind ?? "source"}</span>
              <RecordLink id={s.ref} />
              {s.locator && <span className="rounded bg-surface-secondary px-1.5 font-mono text-[0.6875rem] text-subtle-foreground">{s.locator}</span>}
            </li>
          ))}
        </ul>
      )}
      {fs.length > 0 && (
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">Field source locations</caption>
          <thead>
            <tr className="text-left text-support text-muted-foreground">
              <th className="py-1 pr-3 font-medium">Field</th>
              <th className="py-1 font-medium">Source location</th>
            </tr>
          </thead>
          <tbody>
            {fs.map(([k, v]) => (
              <tr key={k} className="border-t border-hairline">
                <td className="py-1.5 pr-3 text-subtle-foreground">{k.replace(/_/g, " ")}</td>
                <td className="py-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[0.75rem]">
                    <Link2 aria-hidden className="size-3.5 text-muted-foreground" />
                    {v}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
